"""Annual ratings, indicators, comparator groups and cost tables."""
from zipfile import ZipFile
import re

from lxml import etree

TABLE='{urn:oasis:names:tc:opendocument:xmlns:table:1.0}'
OFFICE='{urn:oasis:names:tc:opendocument:xmlns:office:1.0}'
def value(c):
    raw=c.get(OFFICE+'value')
    if raw is not None:
        n=float(raw)
        return int(n) if n.is_integer() else n
    s=' '.join(''.join(p.itertext()) for p in c if p.tag.endswith('}p'))
    return ' '.join(s.split()) or None

def read_book(path):
    f=path
    data={}
    if f.suffix=='.ods':
        with ZipFile(f) as z:
            doc=etree.fromstring(z.read('content.xml'),parser=etree.XMLParser(resolve_entities=False,no_network=True))
        for sh in doc.iter(TABLE+'table'):
            name=sh.get(TABLE+'name')
            if not name or 'file:' in name or 'https:' in name:continue
            rows=[]
            for r in sh.iter(TABLE+'table-row'):
                row=[]
                for c in r:
                    if not c.tag.endswith('table-cell'):continue
                    row.extend([value(c)]*min(int(c.get(TABLE+'number-columns-repeated',1)),180))
                while row and row[-1] is None:row.pop()
                rows.append(row)
            data[name]=rows
    return data

def name(s):
    # Remove footnote superscripts from the ends of published names.
    return re.sub(r'[*\d]+$','',s.strip()).strip()

def num(x,unit=None):
    if x is None:return None
    if isinstance(x,str):
        x=x.strip()
        if re.fullmatch(r'[-+]?[\d,]+(?:\.\d+)?%?',x):
            # Text numbers are already in display units.
            return num(float(x.replace(',','').rstrip('%')))
        return x or None
    if unit=='%':x*=100
    x=round(x,6)
    return int(x) if x==int(x) else x

def column(rows,c,unit=None,idx=0):
    d={}
    for r in rows:
        key=name(r[idx])
        assert key not in d,key
        d[key]=num(r[c] if c<len(r) else None,unit)
    return d

# Match by measure name. New or renamed indicators require review.
FIELDS = {'IRS - Assaults checks': 'irs_assaults',
 'IRS - Data Quality Audit': 'irs_quality',
 'IRS - Self-harm checks': 'irs_harm',
 'Staff resignation rate': 'resignation',
 'Staff sickness': 'sickness',
 'Housed on first night of custodial release': 'housed',
 'Accredited programmes completions': 'programmes',
 'Employment at 6 months following custodial release': 'employment_6m',
 'Employment at 6 weeks following custodial release': 'employment_6w',
 'Family and Significant Others': 'family',
 'HMIP - Preparation for Release': 'hmip_release',
 'Keyworker Quality': 'keywork',
 'Keyworker Quality Invalid Notes': 'keywork_invalid',
 'OMiC Audit': 'omic',
 'HMIP - Purposeful Activity': 'hmip_activity',
 'MQPL - Purposeful Activity': 'mqpl_activity',
 'Prisoners on paid work ROTL - rate per 1,000 prisoners': 'rotl_work',
 'Percentage of prisoners in at least half time purposeful activity': 'activity',
 'HMIP - Respect': 'hmip_respect',
 'MQPL - Respect': 'mqpl_respect',
 'Racial disparity in the use of force applied in prisons': 'force',
 'Assaults on staff incidents': 'staff_assaults',
 'HMIP - Safety': 'hmip_safety',
 'MQPL - Safety & Security': 'mqpl_safety',
 'No months MDT checks not met': 'mdt_shortfall',
 'Prisoner on prisoner assaults incidents': 'prisoner_assaults',
 'Positive random mandatory drug testing (rMDT)': 'drug_tests',
 'Safety Audit/Risk Management Audit': 'safety_audit',
 'Self-harm incidents': 'harm',
 'The rate of absconds': 'absconds',
 'Escapes from closed prisons': 'escapes',
 'Release in error': 'error',
 'Security Audit': 'security'}


def extract(files, year, metrics, log):
    result = []
    unmapped = []

    def record(key, values, sheet, file='performance', ending=year):
        key = 'perf_' + key
        meta = metrics[key]
        assert values and not any('total' in k.lower() for k in values)
        for v in values.values():
            if isinstance(v, (float, int)):
                if meta['unit'] == '%':
                    assert 0 <= v <= 100, (key, v)
                if meta['unit'] == 'rating':
                    assert v in (1, 2, 3, 4), (key, v)
        row = dict(date=f'{ending}-03-31', period=f'{ending-1}–{ending%100:02d}', source=files[file].name,
                   sheet=sheet, values=values)
        if result and result[-1]['id'] == key:
            assert result[-1]['series'][-1]['date'] < row['date']
            result[-1]['series'].append(row)
            return
        result.append({k: meta[k] for k in ('group','label','unit','note')} | dict(id=key, series=[row]))

    if 'programmes' in files:
        table = read_book(files['programmes'])['5_3']
        assert table[5][0] == 'Prison' and table[7][0] == 'ALL PRISONS'
        end = next(i for i,r in enumerate(table) if r and r[0] == 'Wymott') + 1
        rows = table[11:end]
        assert 140 <= len(rows) <= 210 and rows[0][0] == 'Acklington'
        groups = {'Offender Behaviour Programme':'behaviour', 'Sexual Offending Treatment Programme':'treatment',
                  'Substance Misuse Programme':'substance', 'Next Generation Programmes':'next'}
        for i, date in enumerate(table[5]):
            if i < len(table[3]) and table[3][i]:
                group = groups[table[3][i].split(' [')[0]]
            if i < len(table[4]) and table[4][i]:
                kind = {'Completions':'', 'Milestones':'_milestones'}[table[4][i]]
            if isinstance(date, int):
                assert 2000 < date <= year
                values = column(rows,i)
                # The historical totals can include retired units and withheld
                # cells. Retain the estate reconciliation for the latest year.
                if date == year:
                    assert sum(v for v in values.values() if isinstance(v,(int,float))) == table[7][i]
                record('programme_' + group + kind, values, '5_3', 'programmes', date)
        assert len(result) == 6 and all(m['series'][-1]['date'] == f'{year}-03-31' for m in result)
        return result

    if 'costs' in files:
        book = read_book(files['costs'])
        sheet, rows = next((s, r) for s, r in book.items() if 'establishment' in s.lower())
        assert str(year-1) in rows[0][0] and rows[4][3:6] == [
            'Direct Resource Expenditure', 'Cost per Place', 'Cost per Prisoner']
        assert rows[4][7] == 'Overall Resource Expenditure'
        rows = [r for r in rows if len(r) >= 10 and isinstance(r[0],str) and r[0] != 'Totals'
                and isinstance(r[1] if r[1] is not None else r[9], (float,int))]
        assert 110 <= len(rows) <= 150
        for i, key in enumerate('cna population direct place_direct prisoner_direct - overall place prisoner'.split(), 1):
            if key != '-':
                values = column(rows,i)
                if i > 2:
                    values = {k: round(v,2) if isinstance(v,(int,float)) else v for k,v in values.items()}
                record('cost_'+key, values, sheet, 'costs')
        return result

    book = read_book(files['performance'])
    overview, indicators = book['Table_1'], book['Table_2']
    fy = f'{year-1}/{year%100:02d}'
    assert fy in overview[0][0] and overview[4][3:5] == ['Overall Performance Score', 'Overall Performance Rating']
    assert indicators[4][2:] == ['Performance Measure', 'Outturn', 'Target', 'Rating']
    rows = [r for r in overview[5:] if r]
    assert 110 <= len(rows) <= 145
    for i, field in enumerate(('function','area','score','rating','moderation'), 1):
        values = column(rows, i, '%' if i == 3 else None)
        if field == 'rating':
            # Historical units have published z codes in the time series table.
            history = book['Table_4']
            ratings = column([r for r in history[5:] if r], history[4].index(fy))
            assert {k:v for k,v in ratings.items() if isinstance(v,int)} == values
            for j, heading in enumerate(history[4]):
                if not re.fullmatch(r'\d{4}/\d\d', str(heading)):
                    continue
                ending = int(heading[:4])+1
                assert ending <= year and int(heading[-2:]) == ending % 100
                record(field, column([r for r in history[5:] if r], j), 'Table_4', ending=ending)
        else:
            record(field, values, 'Table_1')
    seen = set()
    records = [r for r in indicators[5:] if r]
    for title in dict.fromkeys(r[2] for r in records):
        if title not in FIELDS:
            unmapped.append('Annual indicator ' + str(title))
            continue
        key = FIELDS[title]
        seen.add(key)
        block = [r for r in records if r[2] == title]
        assert len(block) == len(rows)
        for i, mode in enumerate(('', '_target', '_rating'), 3):
            meta = metrics.get('perf_' + key + mode)
            if not meta:
                # Some outturns are ratings, repeated verbatim in the last column.
                values = column(block, i)
                if not mode or (any(isinstance(v,(int,float)) for v in values.values())
                                and values != column(block, 3)):
                    unmapped.append('Annual ' + (mode[1:] or 'outturn') + ' for ' + title)
                continue
            values = column(block, i, meta['unit'])
            if not mode or any(isinstance(v,(int,float)) for v in values.values()):
                record(key + mode, values, 'Table_2')
    if len(seen) < 20:
        raise ValueError('Annual indicator definitions have changed')
    rows = [r for r in book['Table_3'][5:] if r]
    assert book['Table_3'][4][4] == 'Date'
    for title in dict.fromkeys(r[2] for r in rows):
        key = 'date_' + re.sub('[^a-z0-9]+','_',title.lower()).strip('_')
        if 'perf_' + key in metrics:
            record(key, column([r for r in rows if r[2]==title],4), 'Table_3')
        else:
            unmapped.append('Assessment date for ' + title)
    assert 'Comparator' in book['Table_5'][4][0]
    peers = {r[0]:', '.join(n for n in r[1:] if n and n not in ('z','x')) for r in book['Table_5'][5:] if r}
    record('peers', peers, 'Table_5')
    if 'ycs' in files:
        table = read_book(files['ycs'])['Table_1']
        assert fy in table[0][0] and 'met expectations' in table[3][2]
        rows = [r for r in table[4:] if len(r)>10]
        record('youth_expectations',column(rows,2,'%'),'Table_1','ycs')
        record('youth_amended',column(rows,3),'Table_1','ycs')
        mapping = {m['label']: k[5:] for k,m in metrics.items() if k.startswith('perf_youth_')}
        for i, heading in enumerate(table[3][4:],4):
            label = re.sub(r' \[Note \d+\]','',heading.split('Indicator: ')[-1])
            if label in mapping:
                record(mapping[label], column(rows,i),'Table_1','ycs')
            else:
                unmapped.append('Youth indicator ' + label)
    if unmapped:
        for title in unmapped:
            log('Unmapped indicator: ' + title)
        raise ValueError(f'{len(unmapped)} unmapped indicators. ' + ' · '.join(unmapped))
    return result

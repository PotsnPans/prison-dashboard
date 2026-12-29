"""HMPPS staff in post, staffing targets and sickness tables."""
import html
import re
from collections import Counter, defaultdict
from datetime import datetime
from zipfile import ZipFile

MEASURES = {}
DATA = defaultdict(dict)


def define(key, label, unit, note, group='Workforce'):
    assert key not in MEASURES
    MEASURES[key] = dict(id='wf_' + key, group=group, label=label, unit=unit, note=note)


def add(key, day, prison, value, path, tab, fmt='%b %Y'):
    assert key in MEASURES
    # These HR sheets use the shorter name. HMIP site assessments remain separate.
    if prison == 'Grendon':
        prison = 'Grendon / Spring Hill'
    stamp = day.date().isoformat()
    source = path.name
    # More recent editions can revise a whole time series.
    if (key, stamp, prison) in DATA and DATA[key, stamp, prison]['source'] == source:
        assert DATA[key, stamp, prison]['value'] == value, (key, day, prison)
    DATA[key, stamp, prison] = dict(period=day.strftime(fmt).lstrip('0'), date=stamp,
                                    source=source, sheet=tab, value=value)


def save():
    by_id = defaultdict(dict)
    for (key, stamp, prison), row in sorted(DATA.items()):
        rec = by_id[key].setdefault((stamp, row['source'], row['sheet']),
            {k: v for k, v in row.items() if k != 'value'} | {'values': {}})
        rec['values'][prison] = row['value']
    out = []
    for key, meta in MEASURES.items():
        series = list(by_id[key].values())
        if not series:
            continue
        if not key.startswith(('hmip_','survey_')):
            meta = meta | {'note': meta['note'] + ' The HR row labelled Grendon is treated as a joint Grendon / Spring Hill return.'}
        out.append(meta | {'series': series})
    assert len(out) == 21
    return out


def sheets(path, pattern):
    """Read the displayed cells in the simple rectangular ODS releases. Never evaluate formulas."""
    with ZipFile(path) as z:
        xml = z.read('content.xml')
    for tag in re.finditer(br'<table:table\s[^>]*?\btable:name="([^"]+)"[^>]*>', xml):
        tab = html.unescape(tag[1].decode())
        if re.fullmatch(pattern, tab):
            yield tab, read_rows(xml[tag.end():xml.index(b'</table:table>', tag.end())])


def read_rows(body):
    for tr in re.finditer(br'<table:table-row(?:\s[^>]*?)?>(.*?)</table:table-row>', body, re.S):
        row = []
        for c in re.finditer(br'<table:(?:covered-)?table-cell\b([^>]*?)(?:/>|>(.*?)</table:(?:covered-)?table-cell>)', tr[1], re.S):
            text = html.unescape(re.sub(br'<.*?>', b'', c[2] or b'').decode()).strip()
            n = re.search(br'number-columns-repeated="(\d+)"', c[1])
            row += [text] * min(int(n[1]) if n else 1, 8)
            if len(row) >= 8:
                break
        if len(row) < 8:
            row += [''] * (8-len(row))
        yield row[:8]


def value(v):
    if not v:
        return None
    if re.fullmatch(r'[-+]?\d[\d,]*(?:\.\d+)?', v):
        x = float(v.replace(',', ''))
        return int(x) if x.is_integer() else x
    assert v in ('[c]', '[z]', '[x]', 'Not available', '-', '..'), v
    return v


def payroll(path):
    tab, rows = next(sheets(path, 'Data'))
    totals = defaultdict(dict)
    for row in rows:
        date, sector, _, _, prison, grade, raw, _ = row
        if sector not in ('HMPS', 'YCS'):
            continue
        assert grade not in totals[date, prison], row
        x = value(raw)
        assert isinstance(x, (int, float)), row
        totals[date, prison][grade] = x
    assert len({d for d, _ in totals}) >= 39 and len(totals) > 4000
    basis = ('Quarterly full-time equivalent (FTE) payroll staff receiving pay on the snapshot date. '
             'Public prisons and youth custody only. Grade figures are rounded before addition. '
             'Combined HR reporting units can cover more than one site.')
    define('staff', 'Total staff in post', 'FTE', 'All reported grades combined. ' + basis)
    define('officers', 'Prison officers, bands 3–5', 'FTE',
           'Includes specialists, supervising officers and custodial managers. ' + basis)
    grades = {
        'support': ('Operational support, band 2', 'Band 2 / Operational Support'),
        'prison_officer': ('Prison officers, bands 3–4', 'Bands 3-4 / Prison Officer (incl. specialists)'),
        'supervisors': ('Supervising officers, band 4', 'Band 4 / Supervising Officer'),
        'custodial': ('Custodial managers, band 5', 'Band 5 / Custodial Managers'),
        'managers': ('Operational managers, bands 6–8', 'Bands 6-8 / Managers'),
        'senior': ('Senior operational managers, bands 9–12', 'Bands 9-12 / Senior Managers'),
        'instructors': ('Instructional officers', 'Instructional Officer'),
        'psychology': ('Psychology staff', 'Psychology'),
        'chaplaincy': ('Chaplaincy staff', 'Chaplaincy'),
        'facilities': ('Industrial and facilities staff', 'Industrial / Facilities'),
        'admin': ('Administrative officers, band 3', 'Band 3 / Administrative Officer'),
        'exec': ('Executive officers, band 4', 'Band 4 / Executive Officer'),
        'other_managers': ('Non-operational managers, bands 5–8', 'Bands 5-8 / Managers'),
    }
    for key, (label, _) in grades.items():
        define(key, label, 'FTE', basis)
    for (date, prison), parts in totals.items():
        day = datetime.strptime(date, '%d/%m/%Y')
        add('staff', day, prison, round(sum(parts.values()), 1), path, tab)
        officers = [parts[grades[g][1]] for g in ('prison_officer', 'supervisors', 'custodial') if grades[g][1] in parts]
        if officers:
            add('officers', day, prison, round(sum(officers), 1), path, tab)
        for key, (_, name) in grades.items():
            if name in parts:
                add(key, day, prison, parts[name], path, tab)


def staffing(path):
    basis = ('Band 3–5 officers in public prisons. Hours adjusted to a 39-hour week. '
             'Detached duty and overtime are not reflected. A target describes the optimal regime, not a minimum safe staffing level.')
    define('adjusted', 'Officers in post, hours adjusted', 'FTE', basis)
    define('target', 'Officer staffing target', 'FTE', basis)
    define('gap', 'Officers above or below target', 'FTE',
           'Negative means below target. The published difference uses unrounded figures. ' + basis)
    keys = {'Staff in Post':'adjusted','Target Staffing':'target','Difference':'gap'}
    for tab, rows in sheets(path, 'Table_[456]'):
        if 'Difference between Target Staffing' not in next(rows)[0]:
            continue
        for group, metric, unit, date, raw, *_ in rows:
            if metric not in keys or 'Total' in group or group=='All establishments':
                continue
            day = datetime.strptime(date, '%d/%m/%Y')
            prison = re.sub(r'\d+$', '', group).strip()
            if day >= datetime(2026,6,30) and prison in ('Hollesley Bay', 'Warren Hill'):
                # The annex changed HR groupings mid-year. June had a partial transfer.
                if day.month == 6 or prison == 'Warren Hill':
                    continue
                prison = 'Hollesley'
            add(keys[metric],day,prison,value(raw),path,tab)
    for (key, date, prison), r in DATA.items():
        if key == 'gap' and isinstance(r['value'], (float,int)):
            adjusted = DATA['adjusted',date,prison]['value']
            target = DATA['target',date,prison]['value']
            assert abs(adjusted - target - r['value']) <= 1, (prison, date, adjusted, target, r)


def sickness(path):
    basis = ('Rolling 12 months ending on the reference date, public sector prisons. '
             'Staffing is measured in full-time equivalents (FTE). [c] means the value is suppressed.')
    define('sickness', 'Sickness days lost per staff member', 'days', 'Working days lost divided by average staff in post. ' + basis)
    define('lost', 'Total working days lost to sickness', 'days', basis)
    define('average_staff', 'Average staff in post', 'FTE', basis)
    lookup = {'Working Days Lost':'lost', 'Av Staff':'average_staff', 'Average Working Days Lost':'sickness'}
    for tab,rows in sheets(path,'Table_21'):
        if 'sickness' not in next(rows)[0].lower():
            continue
        for _, prison, raw, date, metric, *_ in rows:
            if metric not in lookup or 'Total' in prison or prison in ('','Unknown','Closed Prisons','Symptons Ill Definied/ Unknown'):
                continue
            day = datetime.strptime(date,'%d-%b-%Y')
            add(lookup[metric], day, prison, value(raw), path, tab)


def extract(files):
    MEASURES.clear()
    DATA.clear()
    payroll(files['staff'])
    staffing(files['targets'])
    sickness(files['absence'])
    return save()

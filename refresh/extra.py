"""Update HMIP inspection scores, staff survey summaries and PES attendance."""
from copy import deepcopy
import calendar
from collections import defaultdict
from datetime import date, datetime
from io import BytesIO
from pathlib import Path
import re
from tempfile import TemporaryDirectory

from lxml import etree, html
from openpyxl import load_workbook
from pypdf import PdfReader

from inspections import HMIP, SITEMAP, ARCHIVE_DATE
from moj_stats import FEEDS, latest, attachments
from performance_tables import read_book, column
from update import fetch, resolve, ingest


def site_name(text):
    name = re.sub(r'\s*(?:\[Note \d+\]|\(\d+\))\s*$', '', text.strip())
    if name == 'HMYOI Parc':
        return 'Parc YPU (YCS)'
    if name == 'HMP Parc':
        return 'Parc Adult'
    if name.startswith('HMP Usk and'):
        return 'Usk/Prescoed'
    name = re.sub(r'^(?:HMP(?:\s*[/&]\s*YOI)?|HMYOI)\s+', '', name)
    name = re.sub(r'\((?:Men|male)\)', '(Male)', name,flags=re.I)
    name = re.sub(r'\((?:Women|female)\)', '(Female)', name,flags=re.I)
    return {'Wetherby and Keppel':'Wetherby'}.get(name,name)


def merge(data, observations):
    """An inspection can be published after a newer inspection at another site.
    Rebuild affected slot indices only, preserving each source even on ties."""
    pending = defaultdict(dict)
    for field, name, day, value, index, sheet in observations:
        key = 'wf_' + field
        site = resolve(name)
        if site not in data['sites'] or date.fromisoformat(day) > date.today():
            raise ValueError(f'Check HMIP unit or period: {name} {day}')
        if (site, day) in pending[key]:
            raise ValueError(f'Duplicate HMIP record: {name} {day}')
        label = date.fromisoformat(day).strftime('%d %b %Y').lstrip('0')
        pending[key][site,day] = ((day, label, index, sheet), value, name)
    for key, updates in pending.items():
        slots = data['metrics'][key]['slots']
        records = {(site, slots[i][0]): (tuple(slots[i]), v, n)
                   for site, fields in data['series'].items() for i,v,n in fields.get(key, [])}
        records.update(updates)
        new = sorted({row[0] for row in records.values()})
        lookup = {slot:i for i,slot in enumerate(new)}
        slots[:] = [list(slot) for slot in new]
        rows = defaultdict(list)
        for (site,day), (slot,v,n) in records.items():
            rows[site].append([lookup[slot],v,n])
        for site, items in rows.items():
            data['series'].setdefault(site,{})[key] = sorted(items)


def scores(data, log):
    tree = etree.fromstring(fetch(SITEMAP), etree.XMLParser(resolve_entities=False, no_network=True))
    candidates = [x.text for x in tree.findall('{*}url/{*}loc')
                  if re.fullmatch(re.escape(HMIP) + r'hmipris_reports/annual-report-20\d\d-\d{2,4}/?', x.text)]
    if not candidates:
        raise ValueError('Missing HMIP annual reports')
    url = max(candidates)
    doc = html.fromstring(fetch(url).decode('utf-8-sig'))
    title = ' '.join(doc.xpath('//h1')[0].text_content().split())
    day = doc.xpath('//time/@datetime')[0][:10]
    links = {a.get('href'): ' '.join(a.text_content().split()) for a in doc.xpath('//main//a[@href]')
             if a.get('href').lower().endswith('.xlsx')
             and re.search(r'healthy prison assessments|HPAs?\b|judgements', a.text_content() + ' ' + a.get('href'), re.I)}
    if len(links) != 1:
        raise ValueError('Check HMIP assessment workbook links')
    link, description = next(iter(links.items()))
    if any(f[7] == link for f in data['files']):
        log('HMIP annual assessments unchanged')
        return
    path = 'hmip_annual/' + day + '-healthy-prison-assessments.xlsx'
    index = len(data['files'])
    book = load_workbook(BytesIO(fetch(link)), data_only=True, read_only=True, keep_links=False)
    observations = []
    try:
        for tab, offset, domains in [('1. Adult prisons',0,['safety','respect','activity','release']),
                                     ('2. CYP',-1,['safety','care','activity','resettlement'])]:
            rows = book[tab].iter_rows(min_row=2, max_col=24, values_only=True)
            header = next(rows)
            expected = ['safety','respect','purposeful activity','preparation for release'] if not offset else [
                'safety','care','purposeful activity','resettlement']
            assert [' '.join(h.split()).lower() for h in header[6+offset:10+offset]] == expected
            assert ' '.join(header[2+offset].split()).lower() == 'inspection date'
            assert 'previous' in header[11+offset].lower()
            for row in rows:
                if not row[0]:
                    continue
                prison = site_name(row[0])
                when = row[2+offset]
                assert isinstance(when,datetime) and when.date().isoformat() <= day
                for i,field in enumerate(domains):
                    score = row[6+i+offset]
                    assert score in (1,2,3,4)
                    observations.append(('hmip_'+field,prison,when.date().isoformat(),score,index,tab))
    finally:
        book.close()
    if len(observations) < 40:
        raise ValueError('Unexpectedly few HMIP scores')
    merge(data, observations)
    data['files'].append([path,description,day,'Health and inspections',title,url,'xlsx',link])
    log(f'{title}: {len(observations)} inspection scores')


def survey_results(file, index):
    # Q number, semantic check, labels, number of response options, prefix count
    questions = {
        'wellbeing': ('2', 'supporting staff well-being', 'very well', 5, 2),
        'morale': ('3', 'morale at work', 'very high', 5, 2),
        'priorities': ('5', 'top priorities', 'very clearly', 5, 2),
        'skills': ('6', 'knowledge and skills', 'strongly agree', 4, 2),
        'manager': ('8', 'support you receive from your line manager', 'very good', 5, 2),
        'know_procedure': ('10', 'formal procedure', 'yes', 2, 1),
        'raised_concerns': ('11', 'formally raised concerns', 'yes', 2, 1),
        'witnessed': ('18', 'inappropriately towards prisoners', 'yes', 3, 1),
    }
    name = site_name(file[4])
    reader = PdfReader(BytesIO(fetch(file[7])))
    s = ' '.join(page.extract_text() for page in reader.pages)
    s = re.sub(r'\.{2,}', ' ', s).lower()
    s = re.sub(r'\s+', ' ', s).strip()
    questionnaire = {m[1]:m[2] for m in re.finditer(r'\bq\s*(\d+[a-z]?)\s+(.*?)(?=\bq\s*\d+[a-z]?\s+|$)', s)}
    if 'morale at work' not in questionnaire.get('3',''):
        # Earlier short scrutiny visits used a different COVID-specific survey.
        raise ValueError('Unrecognised staff questionnaire: ' + file[7])
    for key, (q, wording, first, size, take) in questions.items():
        text = questionnaire.get(q, '')
        if wording not in text or first not in text:
            continue
        pairs = re.findall(r'(?<![<\d])(\d+)\s*\(\s*(\d+)\s*%\s*\)', text)
        if len(pairs) != size:
            continue
        total = sum(int(x) for x,_ in pairs)
        if not total or any(abs(100*int(c)/total-int(p)) > 1 for c,p in pairs):
            continue
        result = round(100*sum(int(c) for c,p in pairs[:take])/total, 1)
        yield ('survey_'+key, name, file[2], result, index, 'Staff survey Q'+q)
        if key == 'morale':
            yield ('survey_morale_n', name, file[2], total, index, 'Staff survey Q3')


def staff(data, log):
    seen = {slot[2] for slot in data['metrics']['wf_survey_morale']['slots']}
    surveys = 0
    # If a report replaces its PDF, only the latest attachment is current.
    latest_by_report = {}
    for i,file in enumerate(data['files']):
        if (file[2] < ARCHIVE_DATE or file[6] != 'pdf' or 'hmip_surveys/' not in file[0]
                or 'staff' not in (file[1] + ' ' + file[0]).lower()):
            continue
        latest_by_report[file[5]] = i
    for i in latest_by_report.values():
        if i in seen:
            continue
        file = data['files'][i]
        records = list(survey_results(file,i))
        if not any(row[0] == 'survey_morale' for row in records):
            raise ValueError('Check survey response counts at ' + file[7])
        merge(data, records)
        surveys += 1
    log(f'HMIP staff surveys updated: {surveys}')


def attendance(data, log):
    collection, slug, folder, section, _ = FEEDS['Performance']
    (year,_),url = latest(fetch, collection, slug)
    end = f'{year}-03-31'
    if end < data['metrics']['perf_attendance']['slots'][-1][0]:
        return
    asset, meta = attachments(fetch, url, section, {'pes':'attendance at education courses'})['pes']
    if any(f[7] == asset for f in data['files']):
        log('PES attendance unchanged')
        return
    with TemporaryDirectory() as temp:
        path = Path(temp)/'attendance.ods'
        path.write_bytes(fetch(asset))
        book = read_book(path)
    candidates = [(name, rows) for name,rows in book.items() if len(rows)>10 and
                  'Prisoner Education Service' in str(rows[:4]) and 'PEF' not in str(rows[:4])]
    if len(candidates) != 1:
        raise ValueError('Check attendance reporting periods')
    sheet, rows = candidates[0]
    heading = rows[0][0]
    assert 'Attendance' in heading and f'{year-1}/{year%100:02d}' in heading
    assert rows[4][:4] == ['Prison Name','Priority Area','Performance Measure','Outturn']
    values = column([r for r in rows[5:] if r],3,'%')
    assert 50 <= len(values) <= 150
    numeric = [v for v in values.values() if isinstance(v,(float,int))]
    assert len(numeric) >= 40 and all(0 <= v <= 100 for v in numeric)
    span = re.search(r'([A-Za-z]+)\s*[-–]\s*March ' + str(year),heading)
    if span:
        start = list(calendar.month_name).index(span[1])
        if start == 4:
            period = f'{year-1}–{year%100:02d}'
        elif start > 3:
            raise ValueError('Check PES start month')
        else:
            period = f'{calendar.month_abbr[start]}–Mar {year}'
    elif heading.endswith(f'{year-1}/{year%100:02d}'):
        period = f'{year-1}–{year%100:02d}'
    else:
        raise ValueError('Check PES reporting period')
    key = f'01_raw/{folder}/{meta[1]}/attendance.ods'
    spec = dict(id='perf_attendance', unit='%', group='Education',
                series=[dict(date=end, period=period, sheet=sheet, source=key, values=values)])
    ingest(data,[spec],{key:[key,*meta,asset]})
    log(f'{len(values)} PES attendance records: {period}')


def refresh(data, log):
    errors = []
    for function in (scores, staff, attendance):
        try:
            # Work on isolated release tables so a later mapping failure cannot leak a partial import.
            affected = {k for k in data["metrics"] if k.startswith(("wf_hmip_","wf_survey_")) or k=="perf_attendance"}
            staged = data | {"files":list(data["files"]), "metrics":data["metrics"].copy(),
                             "series":{k:{key:list(rows) if key in affected else rows for key,rows in fields.items()}
                                       for k,fields in data["series"].items()}}
            for key in affected:
                staged["metrics"][key]=deepcopy(data["metrics"][key])
            function(staged, log)
            data.update(staged)
        except Exception as exc:
            message = f'{function.__name__}: {type(exc).__name__} {exc}'
            log(message)
            errors.append(message)
    return errors

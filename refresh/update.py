"""Read the existing standalone site, validate official releases and update only its data."""
import base64
import copy
from datetime import date
from functools import lru_cache
import gzip
import json
from pathlib import Path
import re
import sys
import time
import traceback
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

HERE = Path(__file__).resolve().parent
SITE = HERE.parent / 'index.html'
ALIASES = json.loads((HERE / 'aliases.json').read_text())
PAYLOAD = re.compile(r'(<script id="payload"[^>]*>)([^<]+)(</script>)')
ALLOWED = {'www.gov.uk', 'assets.publishing.service.gov.uk', 'www.assets.publishing.service.gov.uk',
           'data.justice.gov.uk', 'www.cqc.org.uk', 'hmiprisons.justiceinspectorates.gov.uk',
           'cdn.websitebuilder.service.justice.gov.uk', 'www.justiceinspectorates.gov.uk'}

def check_url(url):
    parts = urlsplit(url)
    if parts.scheme != 'https' or parts.netloc not in ALLOWED:
        raise ValueError('Unexpected publication host')

class Redirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)

@lru_cache(24)
def fetch(url):
    check_url(url)
    for attempt in range(3):
        try:
            request = Request(url, headers={'User-Agent':'Debriefed-Prisons/1.0 (+https://github.com/PotsnPans/prison-dashboard)'})
            with build_opener(Redirects).open(request, timeout=40) as r:
                limit = 64 * 1024**2
                content = r.read(limit + 1)
                if not 0 < len(content) <= limit:
                    raise ValueError('Unexpected download size')
                return content
        except OSError:
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)

def resolve(n):
    if re.fullmatch(r'(?i)(?:HMYOI\s+Parc|Parc\s+YOI)', str(n).strip()):
        return 'parcypu'
    s = str(n).lower().strip()
    s = re.sub(r'\[[^\]]+\]|[†‡*]|[\u00b9\u00b2\u00b3\u2070-\u2079]', '', s)
    s = re.sub(r'\b(?:hmp\s*(?:[/&]|and)\s*yoi|hmyoi|hm yoi|hmpyoi|hmp|hm prison)\s+', '', s)
    s = re.sub(r'^(?:yoi)\s+| (?:irp )?survey$', '', s)
    s = re.sub(r'\s+(?:prison|hmp|hmyoi|yoi|\(ycs\)|prison and young offender institut(?:e|ion))$', '', s)
    return ALIASES.get(re.sub('[^a-z0-9]', '', s))

def mapped(raw, key, group):
    k = resolve(raw)
    if k in ('parc', 'feltham'):
        adult = key.startswith('perf_') and not key.startswith(('perf_youth', 'perf_cost'))
        if key.startswith('saf_'):
            adult = group == 'Security' or (group == 'Safety' and not key.startswith(('saf_death','saf_natural','saf_self')))
        if key.startswith('reoff_youth'):
            return 'parcypu' if k == 'parc' else 'felthama'
        if adult or key.startswith('reoff_'):
            return 'parcadult' if k == 'parc' else 'felthamb'
    return k

def ingest(data, measures, sources):
    """Accept new periods and latest-period revisions. Keep history and joint units intact."""
    files, series = data['files'], data['series']
    added = 0
    for spec in measures:
        key = spec['id']
        m = data['metrics'][key]
        if m['unit'] != spec['unit'] or m['group'] != spec['group']:
            raise ValueError(f'{key} changed definition')
        slots = m['slots']
        for row in sorted(spec['series'], key=lambda x:x['date']):
            day = row['date']
            if slots and day < slots[-1][0]:
                continue
            if date.fromisoformat(day) > date.today():
                raise ValueError(f'Future observation for {key}')
            revision = bool(slots and day == slots[-1][0])
            mapped_rows = {}
            unknown = set()
            for raw, value in row['values'].items():
                k = mapped(raw, key, m['group'])
                if k not in data['sites']:
                    if value not in (None,'z'):
                        unknown.add(raw)
                    continue
                if k in mapped_rows:
                    if value in (None,'z'):
                        continue
                    if mapped_rows[k][0] not in (None,'z',value):
                        raise ValueError(f'Ambiguous rows for {k} in {key}')
                mapped_rows[k] = (value,raw)
            if unknown:
                raise ValueError(f'Unmapped units for {key}: {sorted(unknown)[:5]}')
            if not mapped_rows:
                continue
            if revision and row['period'] != slots[-1][1]:
                raise ValueError(f'Period definition changed for {key}')
            slot = len(slots)-int(revision)
            old = {k:records[key][-1][1:] for k,records in series.items()
                   if key in records and records[key][-1][0] == slot}
            if revision and old.keys() - mapped_rows.keys():
                raise ValueError(f'Revision for {key} drops existing units')
            file = list(sources[row['source']])
            if len(file)==7:
                file.append(file[5])
            check_url(file[5])
            check_url(file[7])
            idx = next((i for i,f in enumerate(files) if f[7]==file[7]),None)
            if idx is None:
                idx = len(files)
                files.append(file)
            item = [day,row['period'],idx,row['sheet']]
            if revision:
                slots[-1] = item
            else:
                slots.append(item)
            for k,(value,raw) in mapped_rows.items():
                records = series.setdefault(k,{}).setdefault(key,[])
                point = [slot,value,raw]
                if k in old:
                    records[-1] = point
                else:
                    records.append(point)
            added += 1
    return added

CHECKS = re.compile(r'<script id="checks" type="application/json">([^<]*)</script>')

def decode(doc):
    data = json.loads(gzip.decompress(base64.b64decode(PAYLOAD.search(doc)[2])))
    if match := CHECKS.search(doc):
        data['checks'] = json.loads(match[1])
    return data

def encode(doc,data):
    # Keep run dates separate so a routine check leaves the large compressed file block unchanged.
    stamp = '<script id="checks" type="application/json">'+json.dumps(data['checks'])+'</script>'
    doc = CHECKS.sub('',doc)
    doc = doc.replace('<script id="payload"',stamp+'<script id="payload"')
    raw = json.dumps({k:v for k,v in data.items() if k!='checks'},ensure_ascii=False,allow_nan=False,separators=(',',':')).encode()
    payload = base64.b64encode(gzip.compress(raw,compresslevel=6,mtime=0)).decode()
    return PAYLOAD.sub(lambda m:m[1]+payload+m[3],doc,count=1)

def validate(data):
    total = 0
    for k,fields in data['series'].items():
        assert k in data['sites']
        for key,records in fields.items():
            slots = data['metrics'][key]['slots']
            prev = -1
            for t,v,raw in records:
                assert prev <= t < len(slots) and t >= 0 and 0 <= slots[t][2] < len(data['files'])
                prev = t
                total += type(v) in (int,float)
    assert total > 650000 and len(data['metrics']) >= 377
    data['counts'] = dict(values=total,surveys=sum(map(len,data['surveys'].values())))
    for k,items in data['surveys'].items():
        assert k in data['sites'] and all(0<=x['source']<len(data['files']) for x in items)
    for k in data['reports']:
        assert k in data['sites']

def main():
    if not __debug__:
        raise RuntimeError('Checks require normal Python mode')
    doc = SITE.read_text('utf8')
    data = decode(doc)
    data.setdefault('checks',{})
    failures = []
    for name,module in [('Monthly population','monthly'),('National figures','national'),
                        ('HMPPS statistics','moj_stats'),('Inspection reports and surveys','inspections'),
                        ('Inspection scores, staff survey and attendance','extra'),
                        ('Proven reoffending','reoffending'),('CQC care directory','care')]:
        if sys.argv[1:] and module not in sys.argv[1:]:
            continue
        print('Checking',name,flush=True)
        try:
            candidate = copy.deepcopy(data)
            warnings = __import__(module).refresh(candidate,print)
            validate(candidate)
            candidate['checks'][name] = {'date':date.today().isoformat(),'ok':True}
            if warnings:
                failures.append(name)
                candidate['checks'][name] = {'date':data['checks'].get(name,{}).get('date'),'ok':False}
            data = candidate
        except Exception:
            traceback.print_exc()
            failures.append(name)
            data['checks'][name] = {'date':data['checks'].get(name,{}).get('date'),'ok':False}
            print('::warning::Kept previously validated data for '+name)
    validate(data)
    new = encode(doc,data)
    assert decode(new)==data
    if new != doc:
        SITE.write_text(new,encoding='utf8',newline='\n')
    if failures:
        print('Review required:',failures)
        sys.exit(2)

if __name__ == '__main__':
    sys.modules['update'] = sys.modules[__name__]
    main()

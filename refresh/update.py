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
    if key.startswith('op_') and raw == 'Grendon (Grendon/Spring Hill)':
        # These tables also publish a distinct Spring Hill row.
        return 'grendon'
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

def match_slot(slots, at_day, rows, row, files, asset):
    """Match a reporting window. Never use the last row as a proxy for edition."""
    same = [i for i in at_day if slots[i][1] == row['period']]
    if not same:
        if at_day:
            raise ValueError(f"Period definition changed on {row['date']}: {row['period']}")
        return None
    if len(same) == 1:
        return same[0]
    exact = [i for i in same if files[slots[i][2]][7] == asset and slots[i][3] == row['sheet']]
    if len(exact) == 1:
        return exact[0]
    # Some workforce returns keep individual prisons in a separate edition.
    # Only replace an edition if its reporting units match unambiguously.
    incoming = set(row['values'])
    matching = [i for i in same if {point[2] for point in rows[i].values()} == incoming]
    if len(matching) != 1:
        raise ValueError(f"Ambiguous source editions for {row['period']} in {row['sheet']}")
    return matching[0]


def map_values(data, key, group, row, prior):
    # Some names (e.g. Feltham) referred to a joint unit in earlier periods.
    # Keep the established mapping for this period rather than applying today's.
    original = {record[2]: k for k, record in prior.items()}
    values, unknown = {}, set()
    for raw, value in row['values'].items():
        k = original.get(raw) or mapped(raw, key, group)
        if k not in data['sites']:
            if value not in (None, 'z'):
                unknown.add(raw)
            continue
        if k in values:
            if value in (None, 'z'):
                continue
            if values[k][0] not in (None, 'z', value):
                raise ValueError(f'Ambiguous rows for {k} in {key}')
        values[k] = (value, raw)
    if unknown:
        raise ValueError(f'Unmapped units for {key}: {sorted(unknown)[:5]}')
    # A blank cell (e.g. retired units in the rolling safety tables) has no
    # result to withdraw. Zero and suppression markers are published cells.
    missing = {k for k in prior.keys() - values.keys() if prior[k][1] is not None}
    if missing:
        names = [data['sites'][k].get('name', k) for k in sorted(missing)[:5]]
        raise ValueError(f"Possible withdrawal in {key}, {row['period']}. Missing units: {', '.join(names)}")
    return values


def ingest(data, measures, sources):
    """Reconcile new and overlapping periods atomically, retaining the source of each revision."""
    files = list(data['files'])
    indices = {f[7]: i for i, f in enumerate(files)}
    series = {site: fields.copy() for site, fields in data['series'].items()}
    metrics = data['metrics'].copy()
    changes, redactions = [], set()
    accepted = 0
    for spec in measures:
        key = spec['id']
        m = metrics[key]
        if m['unit'] != spec['unit'] or m['group'] != spec['group']:
            raise ValueError(f'{key} changed definition')
        slots = list(m['slots'])
        by_day = {}
        for i, slot in enumerate(slots):
            by_day.setdefault(slot[0], []).append(i)
        rows = [{} for _ in slots]
        duplicates = set()
        for k, fields in series.items():
            for point in fields.get(key, []):
                i = point[0]
                if k in rows[i]:
                    duplicates.add(i)
                rows[i][k] = point
        updated = {}
        for row in sorted(spec['series'], key=lambda x: x['date']):
            day = row['date']
            if date.fromisoformat(day) > date.today():
                raise ValueError(f'Future observation for {key}')
            file = list(sources[row['source']])
            if len(file) == 7:
                file.append(file[5])
            check_url(file[5])
            check_url(file[7])
            matches = by_day.get(day, [])
            i = match_slot(slots, matches, rows, row, files, file[7])
            if i in duplicates or i in updated:
                raise ValueError(f'Ambiguous prior or incoming rows for {key} on {day}')
            prior = rows[i] if i is not None else {}
            values = map_values(data, key, m['group'], row, prior)
            if prior:
                # An extra blank row for a retired site conveys no new result.
                values = {k: pair for k, pair in values.items() if k in prior or pair[0] is not None}
            if not values:
                continue
            if file[7] not in indices:
                indices[file[7]] = len(files)
                files.append(file)
            idx = indices[file[7]]
            item = [day, row['period'], idx, row['sheet']]
            if i is None:
                i = len(slots)
                by_day.setdefault(day, []).append(i)
                slots.append(item)
                rows.append({})
            else:
                old_idx, sheet = slots[i][2:]
                if all(k in prior and v == prior[k][1] for k,(v,_) in values.items()):
                    continue  # A reprinted period is not a correction.
                if file[2] and files[old_idx][2] and file[2] < files[old_idx][2]:
                    raise ValueError(f'Older release would replace {key} on {day}')
                if any(values.keys() & rows[j].keys() for j in matches if j != i):
                    raise ValueError(f'Overlapping reporting units for {key} on {day}')
                for k, (_, before, _) in prior.items():
                    if k not in values:
                        continue
                    after = values[k][0]
                    if before == after:
                        continue
                    withdrawn = type(before) in (int, float) and type(after) not in (int, float)
                    if withdrawn:
                        redactions.add((key, k, day))
                    changes.append(dict(checked=date.today().isoformat(), metric=key, site=k,
                                        day=day, period=row['period'], before=None if withdrawn else before,
                                        after=after, withdrawn=withdrawn, priorSource=old_idx, priorSheet=sheet,
                                        source=idx, sheet=row['sheet']))
                slots[i] = item
            updated[i] = values
            accepted += 1
        if not updated:
            continue
        # Reindex on insertions into history, without mutating a prior snapshot.
        order = sorted(range(len(slots)), key=lambda t: slots[t][0])
        mapping = {t: i for i, t in enumerate(order)}
        metrics[key] = m | {'slots': [slots[i] for i in order]}
        points = {}
        for k, fields in series.items():
            if key in fields:
                points[k] = [[mapping[t], v, raw] for t,v,raw in fields[key] if t not in updated]
        for i, values in updated.items():
            for k, (v, raw) in values.items():
                points.setdefault(k, []).append([mapping[i], v, raw])
        for k, records in points.items():
            series.setdefault(k, {})[key] = sorted(records, key=lambda p: p[0])
    data.update(files=files, series=series, metrics=metrics)
    if changes:
        revisions = data.get('revisions', []) + changes
        # A now-withheld value must not be recoverable from the revision table.
        if redactions:
            revisions = [r | {'before': None, 'after': None, 'redacted': True}
                         if (r['metric'], r['site'], r['day']) in redactions and not r['withdrawn'] else r
                         for r in revisions]
        data['revisions'] = revisions
    return accepted


CHECKS = re.compile(r'<script id="checks" type="application/json">([^<]*)</script>')

def decode(doc):
    data = json.loads(gzip.decompress(base64.b64decode(PAYLOAD.search(doc)[2])))
    if match := CHECKS.search(doc):
        data['checks'] = json.loads(match[1])
    return data

def encode(doc,data):
    # Keep run dates separate so a routine check leaves the large compressed file block unchanged.
    stamp = '<script id="checks" type="application/json">'+json.dumps(data['checks']).replace('<','\\u003c')+'</script>'
    doc = CHECKS.sub('',doc)
    doc = doc.replace('<script id="payload"',stamp+'<script id="payload"')
    raw = json.dumps({k:v for k,v in data.items() if k!='checks'},ensure_ascii=False,allow_nan=False,separators=(',',':')).encode()
    payload = base64.b64encode(gzip.compress(raw,compresslevel=6,mtime=0)).decode()
    return PAYLOAD.sub(lambda m:m[1]+payload+m[3],doc,count=1)

def validate(data):
    history=data['estateHistory']
    assert history and history[-1]==data['estate']
    dates=[r['date'] for r in history]
    assert dates==[s[0] for s in data['metrics']['population']['slots']]
    assert len(set(d[:7] for d in dates))==len(dates)
    for r in history:
        check_url(r['url'])
        assert all(type(r[k]) is int and r[k]>0 for k in ('capacity','uncrowded','baseline','population','units'))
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
    for row in data.get('revisions', []):
        assert row['metric'] in data['metrics'] and row['site'] in data['sites']
        assert all(0 <= row[key] < len(data['files']) for key in ('source', 'priorSource'))
        assert not row['withdrawn'] or row['before'] is None
        assert not row.get('redacted') or (row['before'] is None and row['after'] is None)

def public_warning(message):
    """Keep the review description useful, without publishing local paths or tracebacks."""
    text = ' '.join(str(message).split())
    if not text or re.search(r'[a-zA-Z]:[\\/]|(?:^|[\s\'"])/(?:home|tmp|Users|var)/', text):
        return 'The source could not be validated. Check the refresh log.'
    return text[:360]


def record_check(previous, candidate, name, warnings, today):
    """Record successful checks independently from the last actual data change."""
    status = dict(previous.get('checks', {}).get(name, {}))
    status.update(attempt=today, ok=not warnings, warnings=list(dict.fromkeys(map(public_warning, warnings))))
    status.setdefault('date', None)
    if not warnings:
        status['date'] = today
    if candidate is not previous:
        changes = {}
        files = list(range(len(previous['files']), len(candidate['files'])))
        if files:
            changes['files'] = files
        rows = candidate.get('revisions', [])[len(previous.get('revisions', [])):]
        if rows:
            changes.update(revised=len(rows), withdrawn=sum(row['withdrawn'] for row in rows))
        for label, field in [('national', 'national'), ('reports', 'reports'),
                             ('surveys', 'surveys'), ('care', 'health')]:
            old, new = previous.get(field, {}), candidate.get(field, {})
            if old != new:
                changes[label] = sum(old.get(k) != new.get(k) for k in old.keys() | new.keys())
        if previous.get('healthDate') != candidate.get('healthDate'):
            changes['directory'] = candidate['healthDate']
        if previous.get('estateHistory') != candidate.get('estateHistory'):
            old={row['date']:row for row in previous.get('estateHistory',[])}
            changes['bulletins']=sum(r!=old.get(r['date']) for r in candidate['estateHistory'])
        if previous['metrics'] != candidate['metrics'] or previous['series'] != candidate['series']:
            def totals(data):
                return (sum(len(m['slots']) for m in data['metrics'].values()),
                        sum(len(r) for fields in data['series'].values() for r in fields.values()))
            old_periods, old_records = totals(previous)
            periods, records = totals(candidate)
            changes.update(periods=periods - old_periods, records=records - old_records)
        if changes:
            status.update(changed=today, changes=changes)
    candidate.setdefault('checks', {})[name] = status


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
                        ('Proven reoffending','reoffending'),('CQC care directory','care'),
                        ('Population groups and releases','operational')]:
        if sys.argv[1:] and module not in sys.argv[1:]:
            continue
        print('Checking',name,flush=True)
        try:
            candidate = copy.deepcopy(data)
            warnings = __import__(module).refresh(candidate,print) or []
            validate(candidate)
            record_check(data, candidate, name, warnings, date.today().isoformat())
            if warnings:
                failures.append(name)
            data = candidate
        except Exception as exc:
            traceback.print_exc()
            failures.append(name)
            warning = str(exc) if isinstance(exc, ValueError) else f'{type(exc).__name__}. Check the refresh log.'
            record_check(data, data, name, [warning], date.today().isoformat())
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

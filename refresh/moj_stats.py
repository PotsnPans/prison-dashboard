"""Discover new MoJ publications. Read only published spreadsheet values.

GOV.UK attachments get new asset URLs on replacement. Check all seven release
pages, then download only those sets where the attachment identifiers changed.
Do not guess a mapping for unfamiliar formats or headings.
"""
import calendar
import hashlib
import re
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urljoin, urlsplit
from zipfile import ZipFile

from lxml import html

import performance_tables
import safety_tables
import workforce_tables

GOV = 'https://www.gov.uk'
PERFORMANCE = 'prison-and-probation-trusts-performance-statistics'
QUARTER = r'(march|june|september|december)-(\d{4})'
ANNUAL = r'\d{4}-to-(\d{4})'
# Collection slug, release slug, file topic, section and attachment title tests.
FEEDS = {
    'Safety': ('safety-in-custody-statistics', 'safety-in-custody-quarterly-update-to-' + QUARTER,
               '03_safety', 'Safety in custody', {
                   'summary': 'safety in custody summary', 'deaths': 'deaths in prison custody',
                   'events': 'deaths data tool'}),
    'Workforce': ('national-offender-management-service-workforce-statistics',
                  'hm-prison-probation-service-workforce-quarterly-' + QUARTER, '06_workforce', 'Workforce', {
                      'staff': 'time series of hmpps staff in post',
                      'absence': 'hmpps workforce statistics .*accessible',
                      'targets': '.*officer.*(?:staffing|recruitment).*accessible'}),
    'Youth': ('youth-justice-statistics',
              'safety-in-the-children-and-young-people-secure-estate-update-to-' + QUARTER,
              '17_youth_custody', 'Youth custody', {
                  'assaults': '.*assaults and self.harm', 'force': '.*separation and use of force'}),
    'Performance': (PERFORMANCE, 'prison-performance-ratings-' + ANNUAL,
                    '05_performance', 'Performance and costs', {
                        'performance': 'annual prison performance ratings', 'ycs': 'ycs annex'}),
    'Costs': (PERFORMANCE, 'prison-performance-data-' + ANNUAL, '05_performance', 'Performance and costs', {
        'costs': 'costs per prison place and prisoner by individual prison'}),
    'Programmes': ('hmpps-annual-offender-equalities-report','hmpps-offender-equalities-annual-report-' + ANNUAL,
                   '08_equalities_programmes', 'Equality and programmes', {
                       'programmes': '.*chapter 5 .*prison accredited programmes'}),
    'Digest': (PERFORMANCE, r'hmpps-annual-digest-april-\d{4}-to-march-(\d{4})',
               '04_annual_digest', 'Annual prison digest', {
                   'crowding': '.*chapter 5 .*crowding', 'cas2': '.*chapter 7 .*cas-2',
                   'finds': '.*chapter 4 .*finds in prison (?!.*data tool)',
                   'escapes': '.*escapes data tool',
                   'protesting-behaviour': '.*protesting behaviour data tool',
                   'finds-in-prison-incidents': '.*finds in prison .*incidents data tool',
                   'finds-in-prison-drug-type': '.*finds in prison .*drug type data tool'}),
}

def clean(element):
    return ' '.join(element.text_content().split())


def latest(fetch, collection, slug):
    root = html.fromstring(fetch(GOV + '/government/collections/' + collection))
    releases = {}
    for href in root.xpath('//main//a/@href'):
        url = urljoin(GOV, href)
        match = re.fullmatch(re.escape(GOV) + r'/government/(?:statistics|publications)/' + slug, url)
        if match:
            year = int(match.groups()[-1])
            month = (list(calendar.month_name).index(match[1].title())
                     if len(match.groups()) == 2 else 3)
            releases[year, month] = url
    if not releases:
        raise ValueError('No recognised release link in ' + collection)
    return max(releases.items())


def attachments(fetch, url, section, patterns):
    raw = fetch(url)
    tree = html.fromstring(raw)
    release = clean(tree.xpath('//main//h1')[0])
    published = re.search(rb'"datePublished"\s*:\s*"(\d{4}-\d\d-\d\d)', raw)[1].decode()
    found = {}
    for link in tree.xpath('//main//a[@href]'):
        asset = link.get('href').split('#')[0]
        if not asset.startswith('https://assets.publishing.service.gov.uk/'):
            continue
        ext = urlsplit(asset).path.split('.')[-1].lower()
        if ext not in ('ods', 'xlsx'):
            continue
        titles = link.xpath('ancestor::section[1]//h3')
        if not titles:
            continue
        title = clean(titles[0])
        for key, pattern in patterns.items():
            if re.match(pattern, title, re.I):
                if key in found and found[key][0] != asset:
                    raise ValueError('Ambiguous attachment for ' + key)
                found[key] = asset, [title, published, section, release, url, ext]
    if patterns.keys() != found.keys():
        raise ValueError('Unrecognised attachment(s): ' + ', '.join(sorted(patterns.keys() - found.keys())))
    return found


def signature(assets):
    payload = '\n'.join(sorted(asset for asset, _ in assets.values()))
    return hashlib.sha256(payload.encode()).hexdigest()[:16]


def parse(topic, paths, year, metrics, log):
    if topic == 'Safety':
        return [*safety_tables.incidents(paths['summary']),
                *safety_tables.deaths(paths['deaths'], paths['events'])]
    if topic == 'Workforce':
        return workforce_tables.extract(paths)
    if topic == 'Youth':
        return list(safety_tables.youth(paths['assaults'], paths['force']))
    if topic == 'Digest':
        return [*safety_tables.accommodation(paths['crowding'], paths['cas2']),
                *safety_tables.items(paths['finds']), *safety_tables.security(paths, year)]
    return performance_tables.extract(paths, year, metrics, log)


PRIMARY = {'Programmes': 'perf_programme_behaviour', 'Safety': 'saf_assaults_month', 'Workforce': 'wf_staff', 'Youth': 'saf_youth_assaults',
           'Performance': 'perf_rating', 'Digest': 'saf_crowding', 'Costs': 'perf_cost_prisoner'}


def refresh_topic(topic, data, log, fetch, ingest):
    collection, slug, folder, section, patterns = FEEDS[topic]
    (year, month), url = latest(fetch, collection, slug)
    period = safety_tables.month(year, month)[1].isoformat()
    current = data['metrics'][PRIMARY[topic]]['slots'][-1][0]
    if period < current:
        log(f'{topic}: collection ends at {period}, retained newer extract ({current})')
        return
    assets = attachments(fetch, url, section, patterns)
    stamp = signature(assets)
    prefix = f'01_raw/{folder}/{period}/{stamp}/'
    known = {f[7] for f in data['files'] if len(f) > 7}
    if period == current and all(asset in known for asset, _ in assets.values()):
        log(f'{topic}: unchanged through {period}')
        return
    sources = {}
    paths = {}
    with TemporaryDirectory() as temp:
        for key, (asset, meta) in assets.items():
            path = Path(temp) / (key + '.' + meta[-1])
            path.write_bytes(fetch(asset))
            with ZipFile(path) as archive:
                if sum(info.file_size for info in archive.infolist()) > 400_000_000:
                    raise ValueError('Unexpected workbook size')
            sources[prefix + path.name] = [prefix + path.name, *meta, asset]
            paths[key] = path
        measures = parse(topic, paths, year, data['metrics'], log)
    for m in measures:
        if m['id'] not in data['metrics'] or m['unit'] != data['metrics'][m['id']]['unit']:
            raise ValueError('Unexpected measure: ' + m['id'])
        for row in m['series']:
            row['source'] = prefix + row['source']
            assert row['source'] in sources
        if m['id'] == PRIMARY[topic]:
            assert m['series'][-1]['date'] == period, (m['id'], period)
        if topic == 'Workforce':
            assert m['series'][-1]['date'] == period, m['id']
    assert any(m['id'] == PRIMARY[topic] for m in measures)
    # ingest can discover an ambiguity deep in a workbook. Copy the touched
    # lists before merging, so a rejected release cannot leave a partial update.
    touched = {m['id'] for m in measures}
    metrics = data['metrics'].copy()
    for key in touched:
        metrics[key] = metrics[key] | {'slots': list(metrics[key]['slots'])}
    series = {site: {key: list(items) if key in touched else items for key,items in fields.items()}
              for site,fields in data['series'].items()}
    staged = data | dict(files=list(data['files']), metrics=metrics, series=series)
    ingest(staged, measures, sources)
    data.update(staged)
    log(f'{topic}: validated {len(measures)} measures for release to {period}')


def refresh(data, log):
    from update import fetch, ingest
    if not __debug__:
        raise RuntimeError('Workbook validation requires Python without -O')
    errors = []
    for topic in FEEDS:
        try:
            refresh_topic(topic, data, log, fetch, ingest)
        except Exception as exc:
            message = f'{topic}: {type(exc).__name__} {exc}'
            log(message)
            errors.append(message)
    return errors

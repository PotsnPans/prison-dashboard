"""Refresh CQC registrations for prisons in England from the public care directory."""
from collections import defaultdict
import csv
from datetime import date, datetime
from html.parser import HTMLParser
from io import StringIO
import re
from urllib.parse import urljoin, urlsplit

from update import fetch, resolve

PAGE = 'https://www.cqc.org.uk/about-us/transparency/using-cqc-data'
NAME = re.compile(r'\b(?:H\.?\s*M\.?\s*P(?:YOI)?|HMYOI|YOI|prison|prisons|young offender[s’]* institut(?:e|ion))\b', re.I)
EXCLUDE = re.compile(r'\bIRC\b|immigration removal|short[- ]term holding', re.I)
FIELDS = {'Name','Also known as','Address','Postcode','Location URL','Service types','Provider name'}


class DirectoryLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = set()

    def handle_starttag(self, tag, attrs):
        if tag != 'a':
            return
        url = urljoin(PAGE, dict(attrs).get('href') or '')
        parts = urlsplit(url)
        if parts.scheme != 'https' or parts.netloc != 'www.cqc.org.uk':
            return
        file = parts.path.rsplit('/', 1)[-1]
        m = re.fullmatch(r'(\d{1,2}_[A-Za-z]+_\d{4})_CQC_directory(?:_\d+)?\.csv', file, re.I)
        if m:
            self.links.add((datetime.strptime(m[1], '%d_%B_%Y').date(), url))


def clean(pc):
    return re.sub('[^a-z0-9]', '', pc.lower())


# Specific alternative labels from this publication. All require matching postcodes.
ALIASES = {
    'HMP Moorlands': 'Moorland',
    'H M Forest Bank Prison': 'Forest Bank',
    'HMP Prison Winson Green': 'Birmingham',
    'HMP Bronzfield': 'Bronzefield',
    'DrPA Secure - HMP Channing Wood': 'Channings Wood',
    'HMP Highpoint North': 'Highpoint',
    'HMP Highpoint South': 'Highpoint',
    'Stoke Heath Young Offenders Institute': 'Stoke Heath',
    'HMP & FYOI at Feltham': 'Feltham',
    'HMP YOI Isis': 'Isis',
}

# Alternate postal addresses reviewed against register, NHS directory and
# guidance. Check a named prison, specific CQC postcode and address fragment.
VARIANTS = {
    ('fivewells','nn82ng'): 'millers park',
    ('wandsworth','sw183hu'): 'heathfield road',
    ('humber','hu152jh'): 'hmp humber',
    ('wormwoodscrubs','w120an'): 'du cane road',
    ('isis','se280fd'): 'belmarsh way',
    ('isis','se280fg'): 'western way',
    ('feltham','tw134np'): 'bedfont road',
    ('fosseway','le184ws'): 'tigers road',
    ('frankland','dh15ya'): 'hmp frankland',
}


def location_key(row):
    name = row['Name'].strip()
    label = ALIASES.get(name, name)
    # Remove provider descriptors but retain unit qualifiers such as "(Men)".
    label = re.sub(r'^(?:DrPA Secure - |Dental Department -? ?|Healthcare |Smile Dental Care |'
                   r'DaVita \(UK\) Ltd - |We are With You - |Chopra & Associates |Young Offenders Institute )',
                   '', label, flags=re.I)
    label = re.sub(r'^(?:H M Prison |Her Majesty.s Prison )','', label, flags=re.I)
    label = re.sub(r'\s*(?:\((?:Healthcare|Health Care Centre|Prison Healthcare|Mental Health Team.*)\)'
                   r'|-\s*Mental Health Team.*|-\s*Prison Healthcare Department| Social Care)$', '', label, flags=re.I)
    key = resolve(label)
    if name == 'Charis Investments Ltd' and row['Address'].startswith('HMP Isis,'):
        key = resolve('Isis')
    return key


def match(row, by_postcode, sites, related):
    key = location_key(row)
    if key not in sites or sites[key]['kind'] == 'Historical':
        return None
    if any(sites.get(k, {}).get('country') != 'England' for k in related.get(key, [key])):
        return None
    pc = clean(row['Postcode'])
    members = by_postcode.get(pc, set())
    if key in members:
        return key, 'Name and postcode' if len(members) == 1 else 'Named site at shared postcode'
    if members and key in related and set(related[key]) == members:
        return key, 'Combined site and postcode'
    address = VARIANTS.get((key,pc))
    if address and address in row['Address'].lower():
        if key == 'frankland':
            # A hospital team explicitly names Frankland in BOTH its label and
            # address. Another Frankland record instead names Low Newton in
            # the address and is deliberately left out.
            return key, 'Named site in address · different postcode'
        if key in related:
            return key, 'Combined site · different postcode'
        if key == 'fosseway':
            return key, 'Name and NHS postcode'
        return key, 'Name and address · different postcode'
    return None


def parse(data, raw, day):
    rows = csv.reader(StringIO(raw.decode('utf-8-sig'), newline=''), strict=True)
    title, _, stamp, _, headers = (next(rows) for _ in range(5))
    if title[0].strip() != 'CQC Locations data' or not stamp[0].startswith('This data was produced on '):
        raise ValueError('CQC directory contents changed')
    if datetime.strptime(stamp[0], 'This data was produced on %d %B %Y').date() != day:
        raise ValueError('CQC directory date differs from filename')
    if len(set(headers)) != len(headers) or not FIELDS.issubset(headers):
        raise ValueError('CQC directory columns changed')
    postcodes = defaultdict(set)
    for k, site in data['sites'].items():
        if site.get('postcode') and site.get('country') == 'England':
            postcodes[clean(site['postcode'])].add(k)

    old = {r['url']:k for k, entries in data['health'].items() for r in entries}
    new = defaultdict(list)
    urls = set()
    skipped = 0
    for cells in rows:
        if not cells:
            continue
        if len(cells) != len(headers):
            raise ValueError('Incomplete CQC directory row')
        row = dict(zip(headers, cells))
        label = ' '.join((row['Name'],row['Also known as'],row['Address']))
        if EXCLUDE.search(label) or not (NAME.search(label) or 'Prison healthcare' in row['Service types'].split('|')):
            continue
        hit = match(row, postcodes, data['sites'], data['related'])
        if not hit:
            skipped += 1
            continue
        key, method = hit
        url = row['Location URL'].strip()
        if url in urls or not re.fullmatch(r'https://www\.cqc\.org\.uk/location/[a-zA-Z0-9-]+', url):
            raise ValueError('Duplicate or unexpected CQC registration')
        if old.get(url,key) != key:
            raise ValueError('CQC registration changed establishment')
        urls.add(url)
        types = dict.fromkeys(s.strip() for s in row['Service types'].split('|') if s.strip())
        if not types or not row['Provider name'].strip():
            raise ValueError('Incomplete CQC service registration')
        new[key].append(dict(name=row['Name'], type=', '.join(types), provider=row['Provider name'],
                             url=url, match=method, postcode=row['Postcode']))
    # The CQC directory is a complete replacement. Stop for review on truncation
    # or a large change in the mapping, before removing any earlier records.
    if len(new) < 100 or len(new) < .95*len(data['health']) or len(urls.intersection(old)) < .9*len(old):
        raise ValueError('CQC directory coverage changed substantially')
    for items in new.values():
        items.sort(key=lambda r:(r['type']!='Prison healthcare',r['type'],r['provider'],r['name']))
    return dict(sorted(new.items())), skipped


def refresh(data, log):
    links = DirectoryLinks()
    links.feed(fetch(PAGE).decode('utf-8'))
    links.close()
    if not links.links:
        raise ValueError('CQC directory link not found')
    day, url = max(links.links)
    if day > date.today() or sum(d == day for d, _ in links.links) != 1:
        raise ValueError('Unexpected or ambiguous CQC directory release date')
    latest = data.get('healthDate') or max(f[2] for f in data['files'] if f[5] == PAGE and f[6] == 'csv')
    if day.isoformat() < latest:
        log('CQC lists an older release. Keeping the directory from ' + latest)
        return
    if day.isoformat() == data.get('healthDate') and any(f[7] == url for f in data['files']):
        log('CQC directory unchanged since ' + latest)
        return
    records, skipped = parse(data, fetch(url), day)
    data['health'] = records
    data['healthDate'] = day.isoformat()
    data['healthUnmatched'] = skipped
    if not any(f[7] == url for f in data['files']):
        data['files'].append([f'{day}-care-directory.csv','CQC care directory - csv',day.isoformat(),
                              'Health and inspections','Using CQC data',PAGE,'csv',url])
    count = sum(map(len, records.values()))
    log(f'CQC {day}: {count} linked registrations across {len(records)} reporting units, {skipped} unassigned')

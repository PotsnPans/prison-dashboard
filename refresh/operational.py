"""Official establishment-level population and release tables for England and Wales."""
import calendar
import json
import re
from collections import defaultdict
from datetime import date
from io import BytesIO
from zipfile import ZipFile

from moj_stats import GOV, QUARTER, attachments, latest, signature
from safety_tables import tables

SHEETS = {'population': 'Table_1_Q_13', 'releases': 'Table_3_Q_9', 'sds40': 'Table_8'}
GROUPS = {
    'op_nat_total': 'All nationalities',
    'op_nat_british': 'British nationals',
    'op_nat_foreign': 'Foreign nationals',
    'op_nat_unknown': 'Nationality not recorded',
}
NOTES = {
    'op_nat_total': ('Population by nationality · total',
        'Everyone recorded in Table 1.Q.13 at the snapshot date, including those whose nationality was not recorded. Use this denominator for nationality shares.'),
    'op_nat_british': ('British nationals',
        'People recorded as British nationals in the quarter-end prison population.'),
    'op_nat_foreign': ('Foreign nationals',
        'People recorded as foreign nationals in the quarter-end prison population. Nationality is distinct from country of birth.'),
    'op_nat_unknown': ('Nationality not recorded',
        'People for whom nationality was not recorded at the quarter end. Included in the total population for this table.'),
    'op_releases': ('Prison releases · quarterly',
        'Releases from determinate and indeterminate sentences during the quarter. Counts describe activity and may include SDS40 releases. Do not add the two series.'),
    'op_sds40': ('SDS40 releases · monthly',
        'Releases under the Standard Determinate Sentence 40% scheme by releasing prison. September 2024 starts on 10 September. These releases can overlap with quarterly prison releases.'),
}
# The transparency releases are indexed separately from the quarterly collection.
SDS_SEARCH = (GOV + '/api/search.json?filter_organisations=ministry-of-justice'
              '&fields=title%2Clink%2Cpublic_timestamp%2Ccontent_store_document_type&count=1000'
              '&filter_content_store_document_type=transparency'
              '&filter_content_store_document_type=statistical_data_set'
              '&filter_content_store_document_type=corporate_report')
MONTHS = {name.lower(): i for names in (calendar.month_name, calendar.month_abbr)
          for i, name in enumerate(names) if name}
MONTHS['sept'] = 9


def definition(key):
    label, note = NOTES[key]
    return dict(group='Population' if key in GROUPS else 'Outcomes', unit='count',
                label=label, note=note, slots=[])


def month_end(year, month):
    return date(year, month, calendar.monthrange(year, month)[1])


def read_cell(text):
    if re.fullmatch(r'\d+|\d{1,3}(?:,\d{3})+', text):
        return int(text.replace(',', ''))
    if text in ('[c]', '[z]', '[x]', '[u]', '[w]', '[low]'):
        return text
    raise ValueError(f'Unexpected count or missing-value code {text!r}')


def release_column(text, quarterly):
    text = re.sub(r'\s*\[rev\]$', '', text, flags=re.I).lower()
    match = re.fullmatch(r'(?:([a-z]+) to )?([a-z]+) (\d{4})', text)
    if not match or bool(match[1]) != quarterly:
        raise ValueError('Unrecognised release period ' + text)
    month, year = MONTHS[match[2]], int(match[3])
    label = calendar.month_abbr[month] + ' ' + str(year)
    if quarterly:
        if month % 3 or MONTHS[match[1]] != month - 2:
            raise ValueError('Expected calendar quarter ' + text)
        label = calendar.month_abbr[month - 2] + '–' + label
    return month_end(year, month), label


def extract(kind, workbook, source):
    """Keep the exact workbook units and cell codes. Never infer a suppressed cell."""
    tab = SHEETS[kind]
    with ZipFile(workbook) as archive:
        if sum(info.file_size for info in archive.infolist()) > 400_000_000:
            raise ValueError('Unexpected workbook size')
    rows = tables(workbook, [tab])[tab]
    title = rows[0][0]
    term = {'population': 'nationality group', 'releases': 'determinate and indeterminate sentences',
            'sds40': 'SDS40'}[kind]
    if term not in title or 'England and Wales' not in title:
        raise ValueError(f'Unexpected subject for {tab}')
    h, = [i for i, r in enumerate(rows) if r and r[0] == 'Sex']
    header = rows[h]
    if header[1] not in ('Prison', 'Prison name', 'Releasing Prison'):
        raise ValueError(f'Unexpected unit column in {tab}')
    values = {}
    for row in rows[h+1:]:
        if not row:
            continue
        if (len(row) != len(header) or row[0] not in ('Male', 'Female')
                or not row[1] or row[1] in values):
            raise ValueError(f'Unrecognised or repeated establishment in {tab}: {row[:2]}')
        values[row[1]] = [read_cell(cell) for cell in row[2:]]
    if len(values) < 90:
        raise ValueError(f'Incomplete establishment table {tab}')

    columns = header[2:]
    measures = defaultdict(list)

    def collect(key, day, label, column):
        measures[key].append(dict(date=day.isoformat(), period=label, source=source, sheet=tab,
                                  values={name: cells[column] for name, cells in values.items()}))

    if kind == 'population':
        match = re.search(r'as at (\d{1,2}) ([A-Za-z]+) (\d{4})', title)
        if not match or sorted(columns) != sorted(GROUPS.values()):
            raise ValueError('Unrecognised population table layout')
        snapshot = date(int(match[3]), MONTHS[match[2].lower()], int(match[1]))
        if snapshot.month % 3 or snapshot != month_end(snapshot.year, snapshot.month):
            raise ValueError('Expected a quarter-end population')
        # Older editions put the published denominator last instead of first.
        total = columns.index(GROUPS['op_nat_total'])
        for name, cells in values.items():
            if all(isinstance(v, int) for v in cells) and sum(cells) != 2 * cells[total]:
                raise ValueError('Population categories do not reconcile for ' + name)
        for key, name in GROUPS.items():
            collect(key, snapshot, snapshot.strftime('%d %b %Y'), columns.index(name))
    else:
        quarterly = kind == 'releases'
        if not quarterly and columns[-1] == 'Total SDS40 Releases':
            columns = columns[:-1]  # never treat a rolling total as another month
        if not columns:
            raise ValueError('No release periods in ' + tab)
        previous = None
        for index, text in enumerate(columns):
            day, label = release_column(text, quarterly)
            point = day.year * 12 + day.month
            if previous is not None and point - previous != (3 if quarterly else 1):
                raise ValueError('Unexpected release sequence in ' + tab)
            collect('op_' + kind, day, label, index)
            previous = point
    return dict(measures)


def merge(data, measures, sources):
    """Stage the affected lists only. A malformed sheet must not alter other feeds."""
    from update import ingest
    metrics = data['metrics'].copy()
    specs = []
    for key, series in measures.items():
        meta = definition(key)
        current = metrics.get(key, meta)
        metrics[key] = current | {'slots': list(current['slots'])}
        specs.append(dict(id=key, group=meta['group'], unit=meta['unit'], series=series))
    series = {site: {key: list(rows) if key in measures else rows for key, rows in fields.items()}
              for site, fields in data['series'].items()}
    candidate = data | dict(files=list(data['files']), metrics=metrics, series=series)
    ingest(candidate, specs, sources)
    data.update(candidate)


def discover_sds(fetch):
    links = {}
    for row in json.loads(fetch(SDS_SEARCH))['results']:
        link = row['link']
        match = re.fullmatch(r'/government/publications/standard-determinate-sentence-sds40-'
                             r'release-data-[a-z]+-\d{4}-to-' + QUARTER, link)
        if match:
            links[int(match[2]), MONTHS[match[1]]] = GOV + link
    if not links:
        raise ValueError('No SDS40 releases found in the MoJ transparency index')
    return max(links.items())


def discover_management(fetch):
    return latest(fetch, 'offender-management-statistics-quarterly',
                  'offender-management-statistics-quarterly-[a-z]+-to-' + QUARTER)


def refresh_table(data, fetch, kind, assets, expected, log):
    """Check the rolling workbook and reject changes in source layout or coverage."""
    from update import mapped
    key = 'op_nat_total' if kind == 'population' else 'op_' + kind
    slots = data['metrics'][key]['slots']
    asset, meta = assets[kind]
    if expected < slots[-1][0]:
        raise ValueError(f'Publication index ends at {expected}, retained newer data')
    if expected == slots[-1][0] and asset == data['files'][slots[-1][2]][7]:
        log(f'{kind} unchanged through {expected}')
        return []
    if meta[-1] != 'ods':
        raise ValueError('Expected OpenDocument spreadsheet')
    folder = '13_release_and_recall' if kind == 'sds40' else '02_offender_management'
    source = f'01_raw/{folder}/{meta[1]}/{signature({kind: assets[kind]})}/{kind}.ods'
    measures = extract(kind, BytesIO(fetch(asset)), source)
    if measures[key][-1]['date'] != expected:
        raise ValueError(f'Expected {kind} data to {expected}')
    warnings = []
    if kind != 'population':
        # Publishers can omit a prison from an entire rolling window once
        # its releases fall to zero. Keep the earlier source for those periods
        # and import the new periods without imputing missing prison rows.
        slot_index = {s[0]: i for i, s in enumerate(slots)}
        keep = []
        for row in measures[key]:
            i = slot_index.get(row['date'])
            if i is not None:
                prior = {site: value for site, records in data['series'].items()
                         for t, value, _ in records.get(key, []) if t == i}
                incoming = {mapped(name, key, 'Outcomes'): v for name, v in row['values'].items()}
                dropped = prior.keys() - incoming.keys()
                if dropped:
                    if (any(prior[k] != 0 for k in dropped)
                            or any(prior.get(k) != v for k, v in incoming.items())):
                        warnings.append(f'{kind} {row["date"]}: changed data with missing prisons, '
                                        'retained previous publication')
                    continue
            keep.append(row)
        measures[key] = keep
    merge(data, measures, {source: [source, *meta, asset]})
    log(f'Validated {kind} through {expected}')
    return warnings


def refresh(data, log):
    from update import fetch
    errors = []
    for title, discover, patterns in [
        ('Offender management', discover_management,
         {'population': r'prison population: \d', 'releases': r'prison releases: [a-z]+'}),
        ('Release and recall', discover_sds,
         {'sds40': r'standard determinate sentences? \(SDS40\):'}),
    ]:
        try:
            (year, month), url = discover(fetch)
            assets = attachments(fetch, url, title, patterns)
        except Exception as exc:
            errors.append(f'{title}: {type(exc).__name__} {exc}')
            continue
        for kind in patterns:
            try:
                # The quarterly publication includes a population snapshot
                # one quarter after the release reporting period.
                end = month_end(year, month)
                if kind == 'population':
                    end = month_end(year + (month == 12), (month + 2) % 12 + 1)
                errors.extend(refresh_table(data, fetch, kind, assets, end.isoformat(), log))
            except Exception as exc:
                errors.append(f'{kind}: {type(exc).__name__} {exc}')
    for warning in errors:
        log(warning)
    return errors

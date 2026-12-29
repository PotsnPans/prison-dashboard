"""Annual establishment breakdowns in the MoJ proven reoffending releases.

Only the current adult methodology and the youth accommodation series are
extended. The separate historical sentence-length series remains unchanged.
"""
import csv
from datetime import date
from io import BytesIO, StringIO
import math
import re
from urllib.parse import urljoin, urlsplit
from zipfile import ZipFile

from lxml import html
from openpyxl import load_workbook

from update import fetch, ingest


COLLECTION = "https://www.gov.uk/government/collections/proven-reoffending-statistics"
KEYS = (("rate", "%"), ("cohort", "count"), ("people", "count"),
        ("offences", "count"), ("frequency", "per person"))


def _page(url):
    return html.fromstring(fetch(url).decode("utf-8-sig"))


def _releases(min_year):
    # The January–March bulletin carries the annual April–March prison tools.
    releases = {}
    for link in _page(COLLECTION).xpath("//main//a[@href]"):
        url = urljoin(COLLECTION, link.get("href"))
        text = " ".join(link.text_content().split())
        m = re.search(r"proven reoffending.*january.*march\s+(20\d\d)\b", text, re.I)
        if not m:
            m = re.search(r"/government/statistics/proven-reoffending-statistics-january-.*march-(20\d\d)\b", url)
        if m and int(m[1]) >= min_year:
            year = int(m[1])
            if year in releases and url != releases[year]:
                raise ValueError(f"Ambiguous reoffending releases for {year}")
            releases[year] = url
    if not releases:
        raise ValueError("Annual reoffending publications not found on GOV.UK")
    for year, url in sorted(releases.items()):
        doc = _page(url)
        title = " ".join(doc.xpath("//h1")[0].text_content().split())
        published = min(date.fromisoformat(s[:10]) for s in doc.xpath("//time/@datetime")).isoformat()
        files = {}
        for link in doc.xpath("//main//a[@href]"):
            label = " ".join(link.text_content().split())
            if not label:
                continue
            href = urljoin(url, link.get("href"))
            name = urlsplit(href).path.split("/")[-1]
            text = label.lower()
            if "adult releasing prison data tool" in text:
                category = "adult"
            elif "youth accommodation data tool" in text:
                category = "youth"
            elif "csv format of data tool" in text:
                category = "csv"
            else:
                continue
            ext = "zip" if category == "csv" else "xlsx"
            if not name.lower().endswith("." + ext) or (category in files and files[category][-1] != href):
                raise ValueError(f"Unexpected {category} reoffending attachment on {url}")
            files[category] = [f"reoffending/{published}/{name}", label, published,
                               "Reoffending", title, url, ext, href]
        if set(files) != {"adult", "youth", "csv"}:
            raise ValueError(f"Missing annual prison tools or CSV companion on {url}")
        yield year, files


def _checked_sheet(book, archive, youth):
    title = "Accessible Table" if youth else "Data"
    prefix = "prsqyouthoffendingdata" if youth else "prsqadultreleasingprisondata"
    members = [f for f in archive.infolist() if f.filename.lower().endswith(".csv")
               and re.sub("[^a-z]", "", f.filename.split("/")[-1].lower()).startswith(prefix)]
    if len(members) != 1 or members[0].file_size > 5_000_000:
        raise ValueError(f"Check CSV companion for {title}")
    rows = list(book[title].values)
    raw = csv.reader(StringIO(archive.read(members[0]).decode("utf-8-sig")))
    for i, (cells, record) in enumerate(zip(rows, raw, strict=True), 1):
        for j, (cell, value) in enumerate(zip(cells, record, strict=True)):
            if youth and j >= 6 and isinstance(cell, (float, int)):
                # The CSV rounds the rate to one decimal and frequency to two.
                same = abs(float(value) - cell) <= (0.050001 if j == 6 else 0.005001)
            else:
                same = ("" if cell is None else str(cell)) == value
            if not same:
                raise ValueError(f"{title} differs from the published CSV at row {i}, column {j+1}")
    return rows[1:]


def _adults(book, rows, cohort):
    # The Data tab also contains aggregate categories. Never sum these together.
    records = {}
    for row in rows:
        if row[0] == "Reoffence rate by Prison Category and Releasing Prison" and row[6] == cohort:
            if row[2] in records:
                raise ValueError(f"Duplicate prison in {cohort}: {row[2]}")
            records[row[2]] = row[3:6]
    pivot = list(book["Pivot"].values)
    header = next(r for r in pivot if r[1] == "Releasing Prison" and r[2] == "Values")
    col = header.index(cohort)
    for i, row in enumerate(pivot):
        name = row[1]
        if name not in records or "Proportion" not in str(row[2]):
            continue
        rate, frequency, offences, people, total = [r[col] for r in pivot[i:i + 5]]
        if (None if total == ".." else total, people, offences) != records.pop(name):
            raise ValueError(f"Adult prison pivot counts disagree for {name}")
        yield name, rate, total, people, offences, frequency
    if records:
        raise ValueError(f"Missing adult pivot results for {len(records)} prisons")


def _read(file, archive, year, youth):
    cohort = f"Apr {year-1} to Mar {year}"
    book = load_workbook(BytesIO(fetch(file[-1])), read_only=True, data_only=True)
    records = {}
    try:
        rows = _checked_sheet(book, archive, youth)
        if youth:
            values = ((r[2], r[6], r[3], r[4], r[5], r[7]) for r in rows if r[0] == cohort and
                      (r[1] == "Young Offenders Institute" or r[1:3] == ("Secure Training Centre", "Oakhill")))
        else:
            values = _adults(book, rows, cohort)
        for name, rate, total, people, offences, frequency in values:
            if not name or name == "Total" or name in records:
                raise ValueError(f"Invalid reoffending unit in {cohort}: {name}")
            for n in (total, people, offences):
                if n not in (None, "..", "*", "-") and (type(n) is not int or n < 0):
                    raise ValueError(f"Unexpected reoffending count for {name}")
            if ((type(total) is int and type(people) is int and people > total)
                    or (type(people) is int and type(offences) is int and people > offences)):
                raise ValueError(f"Inconsistent cohort, people or reoffence count for {name}")
            for value, num, denom, scale in ((rate, people, total, 100), (frequency, offences, people, 1)):
                if value in (None, "*", "-"):
                    continue
                if not (type(num) is int and type(denom) is int and denom >= 30
                        and math.isclose(value, scale * num / denom)):
                    raise ValueError(f"Unverified reoffending rate or denominator for {name}")
            records[name] = rate, total, people, offences, frequency
    finally:
        book.close()
    if len(records) < (3 if youth else 90):
        raise ValueError(f"Unexpectedly few establishment rows for {cohort}")
    prefix = "reoff_youth_" if youth else "reoff_"
    for j, (key, unit) in enumerate(KEYS):
        row = dict(period=f"{year-1}–{str(year)[2:]}", date=f"{year}-03-31", source=file[0],
                   sheet="Accessible Table" if youth else "Pivot", values={k: v[j] for k, v in records.items()})
        yield dict(id=prefix + key, group="Outcomes", unit=unit, series=[row])


def refresh(data, log):
    latest = [data["metrics"][k]["slots"][-1] for k in ("reoff_rate", "reoff_youth_rate")]
    for year, files in _releases(min(int(s[0][:4]) for s in latest)):
        if all(data["files"][s[2]][7] == files[group][7] for s, group in zip(latest, ("adult", "youth"))):
            log(f"Annual reoffending tools unchanged for year ending March {year}")
            continue
        with ZipFile(BytesIO(fetch(files["csv"][-1]))) as archive:
            measures = [*_read(files["adult"], archive, year, False),
                        *_read(files["youth"], archive, year, True)]
        ingest(data, measures, {f[0]: f for f in files.values()})
        log(f"Checked adult and youth prison cohorts for year ending March {year} against published CSVs")

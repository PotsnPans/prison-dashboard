"""Refresh HM Inspectorate of Prisons reports and published survey summaries."""
from datetime import date, datetime
from io import BytesIO
import re
from urllib.parse import unquote, urljoin, urlsplit

from lxml import etree, html
from openpyxl import load_workbook

from update import fetch, resolve


HMIP = "https://hmiprisons.justiceinspectorates.gov.uk/"
CDN = "https://cdn.websitebuilder.service.justice.gov.uk/"
SITEMAP = HMIP + "wp-sitemap-posts-hmipris_reports-1.xml"
ARCHIVE_DATE = "2026-12-26"


def _candidates(known):
    """The sitemap includes other jurisdictions and non-prison inspections."""
    root = etree.fromstring(fetch(SITEMAP), etree.XMLParser(resolve_entities=False, no_network=True))
    pages = {}
    for item in root.findall("{*}url"):
        url = item.findtext("{*}loc", "")
        stamp = item.findtext("{*}lastmod", "")
        if not url.startswith(HMIP + "hmipris_reports/"):
            continue
        slug = urlsplit(url).path.rstrip("/").split("/")[-1]
        if not re.fullmatch(r"[a-z0-9-]+", slug) or re.search(
            r"urgent-notification|scrutiny-visit|(?:^|-)irc(?:$|-)", slug
        ):
            continue
        if url not in known and not (
            re.match(r"(?:hmp|hmyoi|hmpyoi|yoi)-", slug)
            or "secure-training-centre" in slug
            or resolve(re.sub(r"-\d+$", "", slug).replace("-", " "))
        ):
            continue
        if stamp:
            datetime.fromisoformat(stamp.replace("Z", "+00:00"))
        pages[url] = stamp
    if not pages:
        raise ValueError("HMIP reports sitemap did not contain any establishment reports")
    if len(root) >= 2000:
        raise ValueError("HMIP sitemap may now be paginated. Check the sitemap index.")
    for url, stamp in sorted(pages.items()):
        if url in known:
            previous = known[url][1].get("modified")
            if not stamp or stamp == previous or (not previous and stamp[:10] < ARCHIVE_DATE):
                continue
        yield url, stamp


def _text(node):
    return re.sub(r"\s*\(\s*Back to top\s*\)\s*", " ", " ".join(node.text_content().split())).strip()


def _extract(doc):
    paras = doc.xpath("//main//h1/following::p[not(@class)][1]")
    intro = _text(paras[0]) if paras else ""
    if len(intro) > 600 or "http" in intro:
        intro = ""
    heading, sections = "Report", []
    for el in doc.xpath("//main//*[self::h2 or self::h3 or self::h4 or self::p or self::tr or self::li]"):
        css = el.get("class", "").split()
        if el.tag.startswith("h") and "wp-block-heading" in css:
            heading = _text(el)
            continue
        if el.tag == "tr" and not el.xpath("ancestor::thead"):
            body = " | ".join(filter(None, map(_text, el.xpath("./td | ./th"))))
        elif el.tag == "p" and "wp-block-paragraph" in css and not el.xpath("ancestor::td|ancestor::li"):
            body = _text(el)
        elif el.tag == "li" and "wp-block-list-item" in css and not el.xpath("ancestor::li"):
            body = _text(el)
        else:
            continue
        if body == intro or "inspection team" in heading.lower() or len(body) < 5:
            continue
        if not body.startswith(("These files may not be suitable for users of assistive technology",
                                "If you use assistive technology", "Find out more about priority and key concerns",
                                "Find out about notable positive practice")):
            sections.append([heading, body])
    return intro, sections


def _tidy(value):
    return " ".join(str(value).replace("*", "").replace("’", "'").split())


def _survey(link):
    """Read the summary column and its own response base, never respondent records."""
    book = load_workbook(BytesIO(fetch(link)), read_only=True, data_only=True)
    try:
        for sheet in book.worksheets[:4]:
            if re.search("contents", sheet.title, re.I):
                continue
            if len(book.worksheets) > 1 and not re.search(
                r"functional|comparison|summary|last time|comparator|type|previous|all prison|^1[. )]", sheet.title, re.I
            ):
                continue
            previous, header, total = None, None, None
            section, context, rows = "", "", []
            for ix, cells in enumerate(sheet.iter_rows(max_col=4, max_row=500), 1):
                a, b, c, d = [cell.value for cell in cells]
                if total is None:
                    if "completed questionnaire" in str(c).lower() and isinstance(d, (int, float)):
                        header, total = previous, d
                    previous = d
                    continue
                if isinstance(a, str) and len(a) > 5 and not b:
                    section, context = _tidy(a).capitalize(), ""
                    continue
                if not isinstance(b, str) or not b:
                    continue
                label = _tidy(b)
                if d is None and not c:
                    context = label
                    continue
                if a:
                    context = ""
                if not isinstance(d, (int, float)) or "%" not in cells[3].number_format:
                    continue
                count = re.fullmatch(r"(?:[Nn]=\s*)?(\d+)", str(c or "").strip())
                if not count:
                    continue
                base = int(count[1])
                if not 0 <= d <= 1 or not 0 <= base <= total:
                    raise ValueError(f"Invalid HMIP percentage or response count at {link}, row {ix}")
                rows.append([section, context, label, round(d * 100, 2), base, ix])
            if len(rows) > 20 and header and total and total > 0 and total == int(total):
                return dict(sheet=sheet.title, header=_tidy(header), questionnaires=int(total), rows=rows)
    finally:
        book.close()
    raise ValueError(f"HMIP survey format needs review: {link}")


def _survey_unit(site, header):
    name = re.sub(r"\s+(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+)?20\d\d.*$",
                  "", header, flags=re.I)
    name = re.sub(r"\((wo)?men'?s\)", r"(\1men)", name, flags=re.I)
    key = resolve(name)
    if site == "parcadult" and key == "parc":
        key = site
    # Only split a joint publication when the worksheet explicitly names the unit.
    if key == site or key in {"uskprescoed": ("usk", "prescoed"),
                              "wetherbykeppel": ("keppelunit", "wetherby")}.get(site, ()):
        return key
    raise ValueError(f"Check HMIP survey heading '{header}' for {site}")


def _attachments(doc, report, site):
    seen = set()
    for node in doc.xpath("//main//a[@href]"):
        link = urljoin(report["url"], node.get("href"))
        filename = unquote(urlsplit(link).path.split("/")[-1])
        ext = filename.rsplit(".", 1)[-1].lower()
        if ext not in ("xlsx", "pdf", "xls", "ods", "csv", "zip") or link in seen:
            continue
        title = re.sub(r"\s*\((?:PDF|XLSX|ODS|ZIP|XLS|CSV),.*", "", _text(node), flags=re.I) or filename
        cue = (title + " " + filename).lower()
        if not re.search(r"survey|comparato?r|questionnaire", cue) or re.search(r"cymraeg|welsh|\bcym\b", cue):
            continue
        if not link.startswith((HMIP, CDN)):
            continue
        seen.add(link)
        file = ["hmip_surveys/" + report["day"][:4] + "/" + filename, title, report["day"],
                "Health and inspections", report["label"], report["url"], ext, link]
        if ext == "xlsx" and "staff" not in cue:
            summary = _survey(link)
            unit = _survey_unit(site, summary["header"])
            yield file, unit, dict(summary, published=report["day"])
        else:
            yield file, site, None


def refresh(data, log):
    known = {r["url"]: (k, r) for k, reports in data["reports"].items() for r in reports}
    changes = []
    for url, stamp in _candidates(known):
        doc = html.fromstring(fetch(url).decode("utf-8-sig"))
        titles, dates = doc.xpath("//h1"), doc.xpath("//time/@datetime")
        if not titles or not dates or not doc.xpath("//main"):
            raise ValueError(f"Missing HMIP report title, publication date or content: {url}")
        title = _text(titles[0])
        site = "parcadult" if title == "HMP Parc" else resolve(title)
        if site not in data["sites"]:
            log(f"HMIP skipped unrecognised or out-of-scope unit: {url}")
            continue
        day = date.fromisoformat(dates[0][:10]).isoformat()
        intro, sections = _extract(doc)
        old_site, old = known.get(url, (site, {}))
        if old_site != site or (old.get("sections") and not sections):
            raise ValueError(f"HMIP unit changed or text disappeared: {url}")
        report = dict(label=title, intro=intro, day=day, url=url, path=old.get("path", ""),
                      sections=sections, modified=stamp)
        attachments = list(_attachments(doc, report, site))
        if any(k not in data["sites"] for _, k, _ in attachments):
            raise ValueError(f"Unrecognised survey reporting unit: {url}")
        if any(data["files"][s["source"]][5] == url for v in data["surveys"].values() for s in v):
            if not any(s for _, _, s in attachments):
                raise ValueError(f"Previous survey attachments disappeared: {url}")
        changes.append((site, report, attachments))

    # Only merge after all discovered publications pass validation. Preserve stable source indices.
    sources = {(f[5], f[7]): i for i, f in enumerate(data["files"]) if len(f) > 7}
    for site, report, attachments in changes:
        url = report["url"]
        reports = data["reports"].setdefault(site, [])
        reports[:] = [r for r in reports if r["url"] != url] + [report]
        reports.sort(key=lambda r: r["day"], reverse=True)
        for surveys in data["surveys"].values():
            surveys[:] = [s for s in surveys if data["files"][s["source"]][5] != url]
        for file, unit, summary in attachments:
            i = sources.setdefault((url, file[7]), len(data["files"]))
            if i == len(data["files"]):
                data["files"].append(file)
            hits = data["hits"].setdefault(unit, {})
            hits[str(i)] = [summary["sheet"] if summary else "Survey publication"]
            if summary:
                surveys = data["surveys"].setdefault(unit, [])
                surveys.append(dict(summary, source=i))
                surveys.sort(key=lambda s: s["published"], reverse=True)
        log(f"HMIP {site} {report['day']} — {len(report['sections'])} extracts, {len(attachments)} attachments")
    data["counts"]["surveys"] = sum(map(len, data["surveys"].values()))
    log(f"HMIP reports added or revised: {len(changes)}")

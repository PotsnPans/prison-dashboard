"""Extract safety, youth custody and digest measures from official spreadsheets."""
from __future__ import annotations

import calendar
import re
from collections import Counter, defaultdict
from datetime import date, datetime
from zipfile import ZipFile

from lxml import etree
from openpyxl import load_workbook

T = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
EXCLUSIONS = {"escort areas", "zzescort areas", "unknown establishment"}


def tables(file, sheet_keys):
    """Read displayed cells, respecting the ODS repeated-columns convention."""
    with ZipFile(file) as z:
        tree = etree.fromstring(z.read("content.xml"), parser=etree.XMLParser(
            no_network=True, resolve_entities=False))
    result = {}
    for sheet in tree.iter(T + "table"):
        name = sheet.get(T + "name")
        if name not in sheet_keys:
            continue
        lines = []
        for row in sheet.iter(T + "table-row"):
            fields = []
            for cell in row:
                if cell.tag not in (T + "table-cell", T + "covered-table-cell"):
                    continue
                count = min(512, int(cell.get(T + "number-columns-repeated", "1")))
                fields.extend(["".join(cell.itertext()).strip()] * count)
            while fields and not fields[-1]:
                fields.pop()
            lines.append(fields)
        result[name] = lines
    assert set(sheet_keys) == result.keys(), file
    return result


def parse(text):
    if text in ("", "-", "~"):
        return None
    if text.replace(" ", "") == "..":
        return text
    assert re.fullmatch(r"[0-9,]+(?:\.\d+)?", text), text
    value = float(text.replace(",", ""))
    return int(value) if value.is_integer() else value


def column(rows, j):
    results = {}
    for row in rows:
        if not row or row[0].casefold() in EXCLUSIONS:
            continue
        name = row[0]
        assert name and name not in results and not re.search(r"total|all prisons|escort area", name, re.I), name
        results[name] = parse(row[j]) if j < len(row) else None
    return results


def month(year, n):
    return f"{calendar.month_abbr[n]} {year}", date(year, n, calendar.monthrange(year, n)[1])


def fiscal(ending):
    return f"{ending-1}–{ending%100:02d}", date(ending, 3, 31)


def point(period, path, sheet, values):
    label, end_date = period
    return dict(period=label, date=end_date.isoformat(), source=path.name,
                sheet=sheet, values=values)


def metric(key, label, note, series, unit="count", group="Safety"):
    dates = [p["date"] for p in series]
    assert dates and dates == sorted(set(dates)), key
    return dict(id="saf_"+key, group=group, label=label, unit=unit, note=note, series=series)


def incidents(path):
    definitions = {
        "8a": ("assaults", "Assaults", "All recorded assault incidents, including fights."),
        "8b": ("serious", "Serious assaults", "Assault incidents classed as serious, including fights."),
        "8c": ("prisoner", "Prisoner-on-prisoner assaults", "Assaults involving prisoners as both assailants and victims."),
        "8d": ("prisoner_serious", "Serious prisoner-on-prisoner assaults", "Prisoner-on-prisoner assaults classed as serious."),
        "8e": ("staff", "Assaults on staff", "Incidents involving an assault on a member of staff."),
        "8f": ("staff_serious", "Serious assaults on staff", "Serious incidents involving an assault on staff. The serious injury may be to a prisoner or staff member."),
        "9a": ("harm", "Self-harm incidents", "Count of recorded incidents. A person may be involved in more than one incident."),
        "9b": ("hospital", "Self-harm requiring hospital treatment", "Recorded self-harm incidents requiring hospital treatment."),
    }
    names = ["Table_"+k for k in definitions] + ["Table_8g"]
    title_check = dict(zip(definitions, (
        "Assault incidents", "Serious assault incidents", "Prisoner-on-prisoner assaults",
        "Serious prisoner-on-prisoner assaults", "Assaults on staff", "Serious assaults on staff",
        "Self-harm incidents by month", "Self-harm incidents requiring hospital treatment")))
    data = tables(path, names)
    for suffix, (key, label, description) in definitions.items():
        sheet = "Table_" + suffix
        table = data[sheet]
        end = next(i for i, r in enumerate(table) if r and r[0] == "zzEscort Areas")
        assert table[6][0] == "Prison" and 120 < end < 220, sheet
        assert title_check[suffix].lower() in table[0][0].lower(), sheet
        monthly, annual = [], []
        # In Q4 the calendar total follows December in a column without
        # a month label. ODS readers trim trailing empty cells.
        for col in range(1, max(len(table[5]), len(table[6]))):
            heading = table[6][col] if col < len(table[6]) else ""
            h = table[5][col] if col < len(table[5]) else ""
            if heading == "January":
                year = int(h)
            values = column(table[7:end], col)
            if h.endswith(" Total"):
                assert int(h.split()[0]) == year and not heading
                annual.append(point((str(year), date(year, 12, 31)), path, sheet, values))
            else:
                n = list(calendar.month_name).index(heading)
                monthly.append(point(month(year, n), path, sheet, values))
        assert len(monthly) > 240 and len(annual) >= 20
        assert all(sum(isinstance(v, (int, float)) for v in p["values"].values()) > 5 for p in monthly[-3:])
        note = description
        if suffix.startswith("8"):
            note += " Staff and prisoner categories may overlap. Reporting changed before 2005. Youth wings are excluded from April 2018."
        else:
            note += " Youth wings are excluded from April 2019."
        note += " The symbol . . withholds counts of two or fewer. A dash or youth-estate exclusion is unavailable."
        yield metric(key, label, note+" Calendar totals are the published figures.", annual)
        yield metric(key+"_month", label+" by month", note, monthly)
    sheet = "Table_8g"
    table = data[sheet]
    assert table[5][0] == "Prison" and "Assault rate" in table[0][0]
    end = next(i for i, r in enumerate(table) if r and r[0] == "Wymott") + 1
    assert 120 <= end <= 180 and not table[end]
    series = []
    for col, heading in enumerate(table[5][1:], 1):
        dt = datetime.strptime(heading, "%b-%y")
        series.append(point(month(dt.year, dt.month), path, sheet, column(table[6:end], col)))
    yield metric("assault_rate", "Assault rate", "Assaults per 1,000 prisoners over the twelve months ending in each month. Rates use the published population at risk. They allow for differences in prison size.", series, "per 1,000")


def deaths(path, tool):
    definitions = {
        "Table_1_13": ("deaths", "Deaths in custody"),
        "Table_1_11": ("self_inflicted", "Self-inflicted deaths"),
        "Table_1_12": ("natural", "Deaths from natural causes"),
    }
    data = tables(path, definitions)
    for sheet, (key, label) in definitions.items():
        table = data[sheet]
        end = next(i for i,r in enumerate(table) if r and r[0] == "ESCORT AREAS")
        assert table[6][0] == "Prison" and table[end+2][0] == "Grand Total" and 135 < end < 240
        series = []
        for col, heading in enumerate(table[5][1:], 1):
            year = int(heading)
            values = column(table[7:end], col)
            reported = int(table[end+2][col])
            assert sum(v or 0 for v in values.values()) + (parse(table[end][col]) or 0) == reported, (sheet, year)
            series.append(point((heading, date(year, 12, 31)), path, sheet, values))
        yield metric(key, label, "Calendar year. The apparent cause can change after an inquest. Recent figures are provisional. Small counts can fluctuate sharply.", series)
    # Keep the later incomplete year separate from the calendar-year tables.
    sheet = "Deaths_Data"
    rows = tables(tool, [sheet])[sheet]
    assert rows[0][3:5] == ["Prison", "Type of Death"]
    last = max((int(r[1]), int(r[2])) for r in rows[1:] if r)
    year_end = date(last[0] - (last[1] < 9), 9, 30)
    events = defaultdict(Counter)
    for row in rows[1:]:
        if not row or row[3].casefold() in EXCLUSIONS:
            continue
        y, m = int(row[1]), int(row[2])
        dt = date(y,m,1)
        if dt > year_end:
            continue
        if m >= 10:
            y += 1
        if 2001 <= y <= year_end.year:
            # Two incident records in 2011–12 differ only in capitalisation.
            name="Forest Bank" if row[3]=="Forest bank" else row[3]
            events[y][name] += int(row[6])
    series = [point((f"Sep {y}", date(y,9,30)), tool, sheet, dict(sorted(events[y].items()))) for y in sorted(events)]
    yield metric("deaths_sep", "Deaths in the year to September", "Deaths of all causes in the 12 months ending in September. Figures are provisional. Only prisons with recorded deaths appear in the event file. A gap is not a confirmed zero.", series)


def accommodation(path, cas2):
    definitions = {
        "5_1": ("average_population","Average prison population", "count"),
        "5_2": ("crowding","Prisoners in crowded cells", "%"),
        "5_3": ("crowded","Average prisoners in crowded cells", "count"),
        "5_4": ("double_crowding","Two prisoners in a single cell", "%"),
        "5_5": ("double_crowded","Average prisoners sharing single cells", "count"),
    }
    table_set = tables(path,definitions)
    for sheet,(key,label,unit) in definitions.items():
        table = table_set[sheet]
        end = next(i for i,r in enumerate(table) if r and r[0] == "Wymott") + 1
        assert table[3][0] == "Prison" and table[7][0] == "Acklington" and 140 <= end <= 230
        assert ("Percentage" in table[0][0]) == (unit == "%")
        series = []
        for col, year in enumerate(table[3][3:],3):
            values = column(table[7:end],col)
            if unit == "%":
                assert all(0 <= v <= 100 for v in values.values() if isinstance(v,(int,float)))
            series.append(point(fiscal(int(year)),path,sheet,values))
        if sheet == "5_1":
            note = "Average population while the establishment was open during the year ending March."
        else:
            note = ("Two people sharing a cell intended for one." if "double" in key else "Cells housing more people than their uncrowded capacity.")
            note += " Based on monthly counts at unlock in the year ending March. The method changed in 2024–25. Avoid comparisons across the change."
        note += " Feltham and Parc are split from 2025–26. The symbol . . marks unavailable data."
        yield metric(key,label,note,series,unit,group="Population")
    path = cas2
    table = tables(path,["7_2"])["7_2"]
    end = next(i for i,r in enumerate(table) if r and r[0] == "Unknown establishment")
    assert table[3][0] == "Prison" and table[7][0] == "Acklington" and 140 <= end <= 230
    series = [point(fiscal(int(year)),path,"7_2",column(table[7:end],col)) for col,year in enumerate(table[3][4:],4)]
    yield metric("cas2","CAS-2 referrals","Referrals to Community Accommodation Service Tier 2, previously BASS, by prison in the year ending March. Referrals may not result in placements. A contract change in 2018 may have caused duplicate referrals. The symbol . . means unavailable.",series,group="Outcomes")


def items(path):
    for sheet, table in tables(path,["4_3","4_4"]).items():
        end = next(i for i,r in enumerate(table) if r and r[0] == "Escort Areas")
        assert table[5][0] == "Prison" and 140 <= end <= 230
        series = []
        for col,h in enumerate(table[5][3:],3):
            if col<len(table[4]) and table[4][col]:
                year = int(table[4][col])
            n = list(calendar.month_name).index(h.split()[0])
            values = column(table[9:end],col)
            assert sum(v or 0 for v in values.values()) + (parse(table[end][col]) or 0)==parse(table[6][col]), (sheet,year,n)
            series.append(point(month(year,n),path,sheet,values))
        key,label = ("phones","Mobile phones found") if sheet=="4_3" else ("sims","SIM cards found")
        yield metric(key,label+" by month","Number of individual items recovered. A single incident can involve several items.",series,group="Security")


# The event tools report different dimensions and can overlap. Keep each
# category separate apart from explicitly mutually exclusive subcategories.
ESCAPE = {
    "Absconds": ("absconds", "Absconds"),
    "Escape - Category A prisoner": ("escape_cat_a", "Category A escapes"),
    "Escape - from contractor escort": ("escape_contractor", "Escapes from contractor escorts"),
    "Escape - from establishment": ("escape_site", "Escapes from establishments"),
    "Escape - from HMPPS escort": ("escape_hmpps", "Escapes from HMPPS escorts"),
    "Temporary Release Failure": ("rotl", "Temporary release failures"),
    "Release in Error": ("release_error", "Releases in error"),
}
DISORDER = {
    "Barricades": ("barricades", "Barricade incidents"),
    "Concerted Indiscipline - Active": ("active", "Active concerted indiscipline"),
    "Concerted Indiscipline - Passive": ("passive", "Passive concerted indiscipline"),
    "Hostage": ("hostage", "Hostage incidents"),
    "Incidents at Height": ("at_height", "Incidents at height"),
}
FINDS = {
    "Drug Equipment":"drug_equipment", "Drugs":"drugs", "Alcohol":"alcohol",
    "Chargers":"chargers", "Distilling Equipment":"distilling", "Memory Cards":"memory_cards",
    "Mobile Phones":"phones", "Other Digital":"digital", "Other Finds":"other",
    "Other Mobile Phone Related":"phone_accessories", "SIM Cards":"sims", "Tobacco":"tobacco",
    "Weapons":"weapons",
}
DRUGS = {
    "Other":"other", "Cocaine":"cocaine", "Cannabis":"cannabis", "Diamorphine (Heroin)":"heroin",
    "Amphetamine":"amphetamine", "Tranquillisers":"tranquillisers", "Barbiturates":"barbiturates",
    "Psychoactive substances":"psychoactive", "Unknown":"unknown", "Steroids":"steroids",
    "Buprenorphine":"buprenorphine", "LSD":"lsd", "Methadone":"methadone",
    "Gabapentin":"gabapentin", "Tramadol":"tramadol", "Pregabalin":"pregabalin",
    "Benzodiazepines":"benzodiazepines", "Ketamine":"ketamine",
}
FAILURES = {
    "Failure To Return": ("rotl_return", "Failures to return after temporary release"),
    "Offence": ("rotl_offence", "Temporary release failures involving an offence"),
    "Late": ("rotl_late", "Late return from temporary release"),
    "Other": ("rotl_other", "Other temporary release failures"),
    "Unknown": ("rotl_unknown", "Unclassified temporary release failures"),
}


def security(files, year):
    tools = [
        ("escapes", ESCAPE, 3, "Escorts may be recorded separately from the prison. Temporary release failures cover breaches of licence conditions."),
        ("protesting-behaviour", DISORDER, 3, "Reporting changed in 2012 and 2015. A single incident may involve several people."),
        ("finds-in-prison-incidents", FINDS, 2, "Counts of incidents, not individual items. Categories can overlap and reporting changed in March 2022."),
        ("finds-in-prison-drug-type", DRUGS, 2, "One incident may involve multiple substances. The categories cannot be added together. Reporting changed in March 2022."),
    ]
    for pattern, categories, yr_idx, note in tools:
        path = files[pattern]
        workbook = load_workbook(path, read_only=True, data_only=True, keep_links=False)
        grouped = defaultdict(lambda: defaultdict(Counter))
        all_rows = Counter()
        for row in workbook["Data"].iter_rows(min_row=2, values_only=True):
            if row[0] is None:
                continue
            prison, kind, fy, value = row[0].strip(), row[4], row[-yr_idx], row[-1]
            assert kind in categories and isinstance(value, int) and value>=0, (pattern,row)
            y=int(fy[:4])+1
            assert fy==f"{y-1}-{y%100:02d}" and y<=year
            all_rows[kind,y] += value
            if prison.casefold() in EXCLUSIONS:
                continue
            if categories is FINDS:
                key, label = "find_"+FINDS[kind], "Finds involving "+kind.lower().replace("sim ", "SIM ")
            elif categories is DRUGS:
                key, label = "drug_"+DRUGS[kind], "Drug finds · "+kind
            else:
                key,label = categories[kind]
            grouped[key,label][y][prison] += value
            if kind == "Temporary Release Failure" and row[5] in FAILURES:
                grouped[FAILURES[row[5]]][y][prison] += value
            if kind.startswith("Concerted Indiscipline"):
                grouped["indiscipline","Concerted indiscipline"][y][prison] += value
        workbook.close()
        assert max(y for _,y in all_rows) == year
        assert sum(v for (_,y),v in all_rows.items() if y == year) > 0
        for (key,label),by_year in grouped.items():
            series = [point(fiscal(y),path,"Data",dict(sorted(by_year[y].items()))) for y in range(min(by_year),year+1)]
            description="Annual incidents to March. "+note+" The event log may omit sites without an incident. Missing entries are not confirmed zeros."
            yield metric(key,label,description,series,group="Security")


YOUTH_SITES = {"Cookham Wood":"Cookham Wood","Feltham":"Feltham A (YCS)","Parc":"Parc YPU (YCS)",
               "Wetherby":"Wetherby (YCS)","Werrington":"Werrington (YCS)","Oakhill":"Oakhill STC"}
# Each row number was checked across releases. The data tables changed in 2023.
YOUTH_FIELDS = {
    "1_3": {
        3: ("population","Average population"), 4: ("assaults","Assaults"),
        5: ("assault_rate","Assault rate","per 100"), 6: ("serious","Serious assaults"),
        7: ("serious_rate","Serious assault rate","per 100"), 8: ("peers","Assaults between young people"),
        9: ("peer_rate","Assaults between young people","per 100"),10: ("peers_serious","Serious assaults between young people"),
        11: ("peers_serious_rate","Serious assaults between young people","per 100"),
        12: ("staff","Assaults on staff"),13: ("staff_rate","Assaults on staff","per 100"),
        14: ("staff_serious","Serious assaults on staff"),15: ("staff_serious_rate","Serious assaults on staff","per 100"),
    },
    "2_3": {
        4: ("harm","Self-harm incidents"),5: ("harm_rate","Self-harm rate","per 100"),
        6: ("people_harm","Young people who self-harmed"),7: ("people_harm_rate","Young people who self-harmed","per 100"),
        8: ("harm_frequency","Incidents per young person who self-harmed","per person"),
        9: ("harm_injury","Self-harm injuries requiring treatment"),10: ("harm_injury_pct","Self-harm with injury","%"),
        11: ("harm_hospital","Self-harm requiring hospital attendance"),12: ("harm_hospital_pct","Self-harm requiring hospital attendance","%"),
    },
    "3_3_1": {
        4: ("force","Uses of force"),5: ("force_rate","Use of force rate","per 100"),
        6: ("people_force","Young people subjected to force"),7: ("people_force_rate","Young people subjected to force","per 100"),
        8: ("force_injury","Force resulting in minor injury requiring treatment"),9: ("force_injury_pct","Force resulting in minor injury","%"),
        10: ("force_serious","Force resulting in serious injury"),11: ("force_serious_pct","Force resulting in serious injury","%"),
        12: ("force_others","Force to prevent harm to others"),13: ("force_self","Force to prevent harm to self"),
        14: ("force_other","Force for another reason"),15: ("force_short","Force lasting up to two minutes"),
        16: ("force_medium","Force lasting two to five minutes"),17: ("force_long","Force lasting over five minutes"),
    },
    "3_3_2": {
        4: ("mmpr","Physical restraint or exceptional safety measures"),
        5: ("mmpr_rate","Physical restraint or exceptional safety measures","per 100"),
        7: ("low","Low-level physical restraint"),9: ("medium","Medium-level physical restraint"),
        11: ("high","High-level physical restraint"),
    },
    "5_3": {
        4: ("separations","YOI separations"),5: ("separations_rate","YOI separation rate","per 100"),
        6: ("separated","Young people separated in YOIs"),7: ("separated_rate","Young people separated in YOIs","per 100"),
        8: ("separation_others","YOI separations to prevent harm to others"),9: ("separation_self","YOI separations to prevent harm to self"),
        10: ("isolation","YOI self-isolation"),11: ("separation_other","YOI separations for another reason"),
        12: ("days","Total days separated in YOIs","days"),13: ("days_rate","Days separated in YOIs","per 100"),
        14: ("average_days","Average separation duration in YOIs","days"),
    },
    "4_3": {
        4: ("stc_separations","STC separations"),5: ("stc_separation_rate","STC separation rate","per 100"),
        6: ("stc_people","Young people separated in STCs"),7: ("stc_people_rate","Young people separated in STCs","per 100"),
        8: ("stc_others","STC separations to prevent harm to others"),9: ("stc_self","STC separations to prevent harm to self"),
        10: ("stc_other","STC separations for another reason"),
    },
}


def youth(assaults, force):
    periods = defaultdict(dict)
    for path, keys in ((assaults, list(YOUTH_FIELDS)[:2]), (force, list(YOUTH_FIELDS)[2:])):
        for k, table in tables(path, keys).items():
            heading = table[0][0]
            mo,yr = re.search(r" to ([A-Za-z]+) '?(\d{2,4})",heading).groups()
            year=2000+int(yr[-2:])
            period=month(year,list(calendar.month_abbr).index(mo[:3]))
            columns={}
            header=next(r for r in table if any(re.match("Feltham|Oakhill",s) for s in r))
            for j,raw in enumerate(header):
                name=re.sub(r"(?:YOI|STC).*|\(\d+\)","",raw).strip()
                # Historical Main and Keppel figures are not a single Wetherby series.
                if name not in YOUTH_SITES or (name=="Cookham Wood" and table[3][j] in ("0.0","0")):
                    continue
                columns[j]=YOUTH_SITES[name]
            assert len(columns)>=1 and len(columns)==len(set(columns.values())),(path,k)
            for index,desc in YOUTH_FIELDS[k].items():
                row=table[index]
                values={}
                for j,prison in columns.items():
                    raw=row[j]
                    if "±" in raw or raw in ("[u]","[x]","[z]","~","..","*","**","-","[c]"):
                        values[prison]=raw
                    else:
                        values[prison]=parse(raw.rstrip("%"))
                periods[k,desc][period[1]]=point(period,path,k,values)
    for (k,desc),points in periods.items():
        key,label=desc[:2]
        unit=desc[2] if len(desc)>2 else "count"
        note="Youth custody only. Each figure covers the 12 months to the stated month. "
        if k in ("1_3","2_3"):note+="Successive quarters overlap. "
        if unit=="per 100":note+="Per 100 children and young people per year. "
        if k=="3_3_2":note+="See the source for changes to MMPR restraint and exceptional safety measures. Levels refer to the highest technique used. "
        note+="The symbols [x] and ~ mark withheld counts, [u] a small base and [z] unavailable data. Earlier Wetherby returns report Main and Keppel separately."
        yield metric("youth_"+key,"Youth · "+label,note,[points[d] for d in sorted(points)],unit)

# Debriefed · Prisons in England and Wales

[Open a prison](https://potsnpans.github.io/prison-dashboard/) · [National figures](https://potsnpans.github.io/prison-dashboard/?page=national) · [Update history](https://github.com/PotsnPans/prison-dashboard/actions/workflows/refresh.yml) · [Measure audit](measure-audit.csv)

Press **/** to find an establishment. Select any figure for its reporting period, definition, publication and history. Stars save a selection in your browser under **Highlights**. CSV exports include the relevant source links. The separate England and Wales view covers national figures that cannot be assigned to one establishment.

## Strengths and areas for improvement

Select **Strengths** on [Overview](https://potsnpans.github.io/prison-dashboard/?page=overview#strengths). The default view shows up to three strengths and three areas for improvement, with mixed or incomplete results kept separate. Select a row to see the same period in **Compare sites**, or use **Show all** to expand the list.

- **Rank against** uses both benchmarks by default. A strength performs better than both the peer and national site averages. An area for improvement performs worse than both. You can also rank against one average at a time. **Similar prisons** switches between named MoJ comparators and the same registered function. Where no MoJ group exists the Overview uses the same function.
- The ranking divides each absolute gap by the standard deviation across all current reporting prisons and YOIs for that measure and period. When using both benchmarks, the smaller of the two scaled gaps determines the order within strengths or areas for improvement. The larger gap orders mixed results. These comparisons describe relative performance without adjusting for case mix or assessing statistical significance.
- **Change over** compares each establishment with its own result one or three years earlier for the same reporting month. Improved, worsened and unchanged refer to those two dates. A missing return or a break in the definition prevents a comparison. Filter by movement to find results that improved but still trail the benchmarks.
- The section uses selected adult or youth measures with an interpretable direction and a numerical result in the latest published period. That period must end within 18 months of the newest period in the relevant set. Ratings, composite scores, costs, unadjusted totals and older replacement series are excluded. The workforce sickness return takes precedence over the annual performance figure. At least two contributing sites are needed for an average.
- **Export results** downloads every matching measure, including those outside the highlights, with benchmarks, reporting counts, changes and source links. The main Overview export still covers the establishment’s full measure histories.

## Comparing establishments

Open [Compare sites](https://potsnpans.github.io/prison-dashboard/?page=compare) and use **Choose sites** to add prisons. Your browser remembers the selection. The first site is the reference. Select a site name to make it the reference. Select an average to see the contributing establishments and add them to the comparison.

- **Similar prisons** uses each site's named MoJ comparators or other prisons with the same combination of functions. The site itself is excluded. The displayed MoJ group year or October 2026 register is held fixed when you change period.
- **England & Wales** gives equal weight to each current prison or YOI reporting that measure for that period. Joint returns, historical units and secure training centres are excluded. Occupancy and crowding also show a separate estate figure where the dates match.
- **Compare measures** shows values or differences from similar prisons, the national site average or the reference. Each row uses one period. The default is the latest shared period for each measure. If none exists, the latest period with a figure among the selection appears with gaps. Choose **Every site reporting** to hide incomplete rows.
- At least two numeric returns are required for an average. Actual zeros count. Missing and withheld values are excluded. Incomplete event logs and ranks have no average. Grades show the share rated 3 or 4. Counts depend on prison size, so use rates when available. Higher values can have different meanings for different measures.
- **Green Better** and **red Worse** compare each site with its own peer group and with England and Wales. Read the label beside the measure first. A lower assault rate is favourable. A higher employment rate is favourable. **Level** means equal at the displayed precision. These are descriptive comparisons. Small gaps may be due to chance, the mix of prisoners or local circumstances.
- **Context only** leaves figures such as occupancy, expenditure, staffing gaps and incident counts uncoloured. There is no reliable direction for those figures alone. The rules apply to a reviewed list of measures. Newly added measures start neutral.
- For supported ratings on a 1–4 scale, the benchmark uses the middle grade. When the two middle grades differ, results within that range are marked **In band**. Fractional grades and groups with fewer than two returns have no grade judgement.
- In **Compare measures**, open **All measures** to find results where the reference site performs better than both benchmarks, worse than both or differently against each. **Performance comparisons** limits the table to rows with an interpretable comparison. CSV files include the direction and each judgement.
- **Compare this measure** opens the result from a measure’s details with its period selected. **Copy comparison link** saves a link to the public dashboard with the selected establishments, reporting period, measure, peer method and order. The link uses the latest available version of the data for that period. The group membership may change when a new comparator list is published.
- **Historical comparison** shows comparable periods on a shared scale. **Selected measure CSV** saves one measure for all selected sites. **Export CSV** includes every filtered measure, the periods, benchmarks and source links.

## Exploring the analysis sections

Hover over the left navigation rail or move keyboard focus into it to reveal labels. Select the top control to pin it open. On smaller touchscreens, open the menu in the header.

Select **Browse measures** to jump to the visual index for a topic. Switch to **Table** to scan exact values in columns. Both layouts use the same filters, stars and source links. In **Further breakdowns**, expand a subject for additional figures grouped by their reporting period. Missing entries and withheld counts remain distinct from zero.

- Population, safety and workforce show capacity gaps, incident calendars, categories of finds and staff changes. Compare shaded cells within a row only. Rolling youth returns overlap.
- Performance shows individual assessments, evidence dates and matched targets. Learning and release distinguishes course plans, programme outcomes and release cohorts.
- Costs lets you switch between total spending, cost per person and cost per place. Inspection scores separates actual visits from annual assessment years.
- Inspection reports can be filtered by publication or subject. Survey comparisons require matching wording, prompt and topic, with valid responses in both publications. **Health survey CSV** saves patient responses separately from the care registration export.

## Data checks

GitHub Actions checks supported sources daily at 07:23 and 16:23 UTC and on a manual run. GitHub can delay scheduled jobs. Standard public Linux runners and GitHub Pages are used. The workflow is restricted to this public repository. No paid API, database, ChatGPT account or local service is required. Only the current standalone HTML is deployed. An offline copy stays at the version you downloaded.

**About the data** shows the last successful checks. Check dates differ from reporting dates. Releases with unsupported layouts or failed validation can require manual review. Previously accepted data stays available. Check the workflow log if the site flags a problem. GitHub may disable schedules after 60 days of repository inactivity. Successful checks normally record the new check date in this repository daily.

| Publication | What updates |
| --- | --- |
| GOV.UK monthly population | Population, capacity, occupancy and differences. Published estate totals are checked against site rows, allowing for the operating margin. |
| Justice Data | National time series and breakdowns from six topic feeds and the overview. National figures use their own periods and populations. |
| MoJ and HMPPS | Supported safety, youth custody, workforce, performance, annual digest, cost, accredited programme, course attendance and proven reoffending tables. |
| HM Inspectorate of Prisons | Recognised report pages, questionnaire summaries, staff survey summaries and annual inspection judgements. Reports and judgements are released separately. |
| Care Quality Commission | English care directory registrations linked by establishment and address. Registration does not indicate quality. |

The October 2026 register, historical archive, workbook name matches, one-off education plans and discontinued series are fixed references. New establishments, substantial format changes, new datasets, changes of definition and historical revisions outside the periods covered by the importers require review. This process updates the website independently of the original local raw archive.

## Reading the figures

- Occupancy uses operational capacity. A site can have operational places left while exceeding uncrowded capacity. The excess does not count everyone sharing a crowded cell.
- Monthly incident shading compares cells within a row. Categories overlap. Youth figures cover overlapping years. Missing or withheld values do not mean zero.
- Target markers use the matching period. Changes between percentages are percentage points. The separate peer medians in individual measure details use other reporting sites with the same register function and source period. Counts are sensitive to establishment size.
- The measure audit lists the display rules for all 377 establishment measures and 38 national measures at launch. The actual display adapts to the number and spacing of observations for each prison. Short histories use labelled values, ordinal assessments retain their scale and national breakdowns use their own denominators.

## Maintenance

Run Python 3.12 with the dependencies in `refresh/requirements.txt`. Run `python refresh/build.py` to compile the editable `web/` interface while retaining the current embedded dataset. Run `python refresh/update.py` to check the sources and `python refresh/test_site.py` to validate the result. Exit code 2 indicates a source needs review. The workflow deploys validated changes before flagging that warning. Use **Run workflow** to retry after a publisher outage.

Independent project using public information from the [Ministry of Justice](https://data.justice.gov.uk/prisons), HM Prison and Probation Service, HM Inspectorate of Prisons and CQC. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) where applicable. See individual publications for other rights and attribution.

"""England and Wales monthly population and accommodation bulletins."""
from datetime import datetime
from io import BytesIO
import re
from zipfile import ZipFile
from urllib.parse import urljoin
from lxml import etree,html
from update import fetch,ingest,resolve

HOME = 'https://www.gov.uk/government/collections/prison-population-statistics'
KEYS = ['baseline_cna','in_use_cna','operational_capacity','population','occupancy','difference','above']

def parse(content):
    with ZipFile(BytesIO(content)) as package:
        if package.getinfo('content.xml').file_size > 8_000_000:
            raise ValueError('Unexpected bulletin size')
        root = etree.fromstring(package.read('content.xml'),etree.XMLParser(resolve_entities=False,no_network=True))
    units = {}
    totals = None
    ready = False
    day = None
    for row in root.xpath('//*[local-name()="table-row"]'):
        cells = [' '.join(''.join(c.itertext()).split()).strip('* ') for c in row]
        if not cells or not cells[0]:
            continue
        label = cells[0]
        if label.startswith('Report Date'):
            day = datetime.strptime(re.search(r'\d{1,2}/\d{1,2}/\d{4}',label)[0],'%d/%m/%Y').date()
        if label in ('Prison Name','Young Offender Institute Name'):
            assert cells[1:5]==['Baseline CNA','In Use CNA','Operational Capacity','Population']
            ready = True
            continue
        if not ready or label.endswith(' Total') or label in ('Female','YCS','Adult Male'):
            continue
        nums = [int(x.replace(',','')) for x in cells[1:5]]
        assert len(nums)==4 and min(nums)>=0
        if label=='Overall Estate':
            totals=nums
            break
        if not resolve(label) or label in units:
            raise ValueError(f'Check monthly establishment: {label}')
        b,u,c,p = nums
        units[label]=nums+[round(100*p/c,3) if c else None,c-p,p-u]
    assert day and totals and len(units)>100
    assert len({resolve(n) for n in units})==len(units)
    sums = [sum(v[i] for v in units.values()) for i in range(4)]
    # Operational capacity is adjusted by an estate-wide operating margin.
    assert sums[:2]==totals[:2] and sums[3]==totals[3] and 0<=sums[2]-totals[2]<5000
    return day, units, totals

def releases():
    tree = html.fromstring(fetch(HOME))
    pages = sorted(set(urljoin(HOME,href) for href in tree.xpath('//a/@href')
        if re.search(r'/prison-population-monthly-prison-figures-\d{4}$',href)))
    assert pages, 'No monthly publication pages'
    for page in pages[-2:]:
        doc=html.fromstring(fetch(page))
        for anchor in doc.xpath('//a[@href]'):
            title=' '.join(anchor.text_content().split())
            match=re.search(r'monthly\s+([a-z]+ \d{4})$',title,re.I)
            if match:
                month=datetime.strptime(match[1],'%B %Y').strftime('%Y-%m')
                yield month,title,page,urljoin(page,anchor.get('href'))

def refresh(data,log):
    slots=data['metrics']['population']['slots']
    latest=slots[-1][0][:7]
    dates={row[0][:7]:row[0] for row in slots}
    # The operating margin is applied to the estate as a whole. Retain each
    # bulletin's own totals, including corrected earlier releases.
    history={r['date'][:7]:r for r in data['estateHistory']}
    known={f[7] for f in data['files']}
    candidates=sorted(set(releases()))
    assert candidates and candidates[-1][0]>=latest, 'Check monthly bulletin publication layout'
    assert len({r[0] for r in candidates}) == len(candidates), 'Ambiguous monthly bulletin'
    for month,title,page,url in candidates:
        if month < latest and month in dates and url in known and history.get(month,{}).get('url')==url:
            continue
        assert url.lower().endswith('.ods'), 'Review new monthly file format'
        day,units,totals=parse(fetch(url))
        assert day.isoformat()[:7]==month
        if month in dates and day.isoformat() != dates[month]:
            raise ValueError(f'Monthly bulletin reference date changed for {month}')
        path='monthly/'+month+'.ods'
        source=[path,title,'','Population, capacity and projections','Monthly prison figures',page,'ods',url]
        specs=[]
        for i,key in enumerate(KEYS):
            m=data['metrics'][key]
            record=dict(period=day.strftime('%b %Y'),date=day.isoformat(),source=path,sheet='Monthly bulletin',
                        values={k:v[i] for k,v in units.items()})
            specs.append(dict(id=key,group=m['group'],unit=m['unit'],series=[record]))
        ingest(data,specs,{path:source})
        history[month]=dict(date=day.isoformat(),units=len(units),baseline=totals[0],uncrowded=totals[1],
                            capacity=totals[2],population=totals[3],url=url)
        log(f'Monthly bulletin {day}: {len(units)} units, {totals[3]} people reconciled')
    data['estateHistory']=[history[month] for month in sorted(history)]
    data['estate']=data['estateHistory'][-1]

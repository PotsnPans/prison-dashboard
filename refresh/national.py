"""Justice Data national series and category breakdowns. Never apportion to sites."""
import json
import re
from datetime import datetime
from lxml import html
from update import fetch

HOME='https://data.justice.gov.uk/prisons'
API='https://data.justice.gov.uk/api/'
TOPICS=['offender-management','safety-and-order','life-after-prison','additional','public-protection','prison-reform']

def refresh(data,log):
    panels={}
    home=html.fromstring(fetch(HOME).decode('utf8'))
    for node in home.xpath('//main//canvas'):
        key=node.get('id').removesuffix('-chart')
        text=node.getparent().getparent().xpath('./p[a]')[0].text_content()
        panels[key]=re.search(r'\bat (.*?)\s*\(source\)',' '.join(text.split()),re.I)[1]
    output={}
    for topic in TOPICS+['overview']:
        if topic=='overview':
            urls=[API+'justice-in-numbers/jin-public-protection/'+k+'/chartdata'
                  for k in panels if k.startswith('jin-prison-')]
            charts=[(json.loads(fetch(u)),u) for u in urls]
        else:
            url=API+'prisons/'+topic+'/chartdata'
            charts=[(c,url) for c in json.loads(fetch(url))]
            tree=html.fromstring(fetch(HOME+'/'+topic).decode('utf8'))
            assert [c['id']+'-chart' for c,u in charts]==tree.xpath('//main//canvas/@id')
        for chart,api in charts:
            key=chart['id']
            assert re.fullmatch('[a-z0-9-]+',key) and key not in output
            values=chart['data']
            assert values and all(v is None or type(v) in (int,float) for v in values)
            if chart['total'] is not None:
                assert sum(values)==chart['total']
            rows=list(map(list,zip(*(chart[k] for k in ['labels','descriptions','data','formattedValues','breaks','breakNotes']),strict=True)))
            is_series=chart['chartDefs']['xname']=='Period'
            desc=''
            published=''
            if topic!='overview':
                parts=[]
                for el in tree.get_element_by_id(key).itersiblings():
                    if el.tag=='hr' or el.get('id'):
                        break
                    parts.append(el)
                desc=' '.join(' '.join(p.text_content().split()) for p in parts[0].xpath('.//div[@role="definition"]//p')
                              if not p.text_content().strip().startswith(('Values:', 'For the source of this','Published:')))
                dates=parts[-1].xpath('.//p[contains(.,"Published:")]')
                if dates:
                    published=datetime.strptime(' '.join(dates[0].text_content().split()).split('.')[0],'Published: %d %B %Y').date().isoformat()
                if is_series:
                    table=tree.get_element_by_id(key+'-table')
                    reported=[[' '.join(c.text_content().split()) for c in tr] for tr in table.xpath('.//tbody/tr')]
                    assert reported==[[r[1],r[3] or ''] for r in rows], key
            else:
                desc='Excludes remand and non-criminal prisoners.' if key.endswith('offence') else ''
            prev=data.get('national',{}).get(key)
            if prev and prev.get('published') and published < prev['published']:
                raise ValueError('Check earlier publication for '+key)
            output[key]=dict(name=chart['name'],series=is_series,rows=rows,topic=topic,api=api,
                period=panels.get(key,''),published=published,note=desc)
    assert len(output)>=38 and set(data.get('national',{}))<=output.keys()
    data['national']=output
    log(f'Justice Data: {len(output)} national measures')

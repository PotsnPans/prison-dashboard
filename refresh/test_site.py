"""Offline release gates used by Pages. No portal credentials needed."""
from copy import deepcopy
from datetime import date
from update import SITE, decode, validate, ingest, resolve, encode

def check(data):
    validate(data)
    assert data['estate']['date']==data['metrics']['population']['slots'][-1][0]
    assert len(data['national'])>=38
    assert resolve('HMP Wandsworth')=='wandsworth'
    assert resolve('HMP Parc')=='parc' and resolve('HMYOI Parc')=='parcypu'
    for k,field in [('population','population'),('in_use_cna','uncrowded'),('baseline_cna','baseline')]:
        i=len(data['metrics'][k]['slots'])-1
        units=[a[k][-1][1] for a in data['series'].values() if a.get(k) and a[k][-1][0]==i]
        assert len(units)==data['estate']['units'] and sum(units)==data['estate'][field]
    for key,metric in data['metrics'].items():
        dates=[date.fromisoformat(t[0]) for t in metric['slots']]
        assert sorted(dates)==dates,key
        assert all(len(data['files'][row[2]])==8 for row in metric['slots'])
    # A fictional update to an isolated copy must be idempotent, preserve
    # a suppression marker and refuse to guess an unfamiliar establishment.
    test=dict(metrics={'test':dict(group='Safety',unit='count',slots=[])},
              series={},sites=data['sites'],files=[])
    sample=['example','Test','','','','https://www.gov.uk/','ods','https://www.gov.uk/']
    point=dict(date='2025-12-31',period='2025',source='example',sheet='test',values={'Wandsworth':'c'})
    measures=[dict(id='test',unit='count',group='Safety',series=[point])]
    ingest(test,measures,{'example':sample})
    ingest(test,measures,{'example':sample})
    assert test['series']['wandsworth']['test']==[[0,'c','Wandsworth']]
    point['values']={'Unrecognised prison 123':15}
    try:
        ingest(test,measures,{'example':sample})
    except ValueError:
        pass
    else:
        raise AssertionError('Accepted an unknown reporting unit')

if __name__=='__main__':
    doc=SITE.read_text('utf8')
    data=decode(doc)
    check(data)
    assert decode(encode(doc,data))==data
    print('Validated',len(data['sites']),'units and',data['counts']['values'],'numeric values')

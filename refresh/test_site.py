"""Offline release gates used by Pages. No portal credentials needed."""
from copy import deepcopy
from datetime import date
from unittest.mock import patch
import monthly
from update import SITE, decode, validate, ingest, resolve, encode, record_check


def check_revisions(sites):
    """Regression for the Q1 to Q2 Table 9a correction, without network access."""
    key = 'saf_harm_month'
    db = dict(metrics={key:dict(group='Safety',unit='count',slots=[])},
              series={},sites=sites,files=[],checks={})
    name = 'HMPPS statistics'
    files = {q:[q,q,day,'Safety',q,'https://www.gov.uk/','ods','https://www.gov.uk/'+q]
             for q,day in [('Q1','2026-07-30'), ('Q2','2026-10-29'), ('Q3','2026-11-01')]}

    def row(month, value, source):
        day = date(2026,month,28)
        return dict(date=day.isoformat(),period=day.strftime('%b %Y'),source=source,
                    sheet='Table_9a',values={'Millsike':value,'Wandsworth':0})

    def apply(*rows):
        return ingest(db,[dict(id=key,unit='count',group='Safety',series=rows)],files)

    assert apply(row(2,84,'Q1'),row(3,12,'Q1')) == 2
    earlier = deepcopy(db)
    revised = [row(2,83,'Q2'),row(3,12,'Q2'),row(4,8,'Q2')]
    assert apply(*revised) == 2
    assert db['series']['millsike'][key] == [[0,83,'Millsike'],[1,12,'Millsike'],[2,8,'Millsike']]
    assert [s[2] for s in db['metrics'][key]['slots']] == [1,0,1]
    change, = db['revisions']
    assert (change['site'],change['before'],change['after']) == ('millsike',84,83)
    assert (change['priorSource'],change['source'],change['sheet']) == (0,1,'Table_9a')
    record_check(earlier,db,name,[],'2026-10-29')
    assert db['checks'][name]['changes']['revised'] == 1
    saved = deepcopy(db)
    assert apply(*revised) == 0 and db == saved
    # A bad late row must not let an earlier staged correction through.
    for bad, reason in [(row(3,12,'Q2') | {'values':{'Millsike':12}}, 'withdrawal'),
                        (row(3,12,'Q2') | {'period':'Different window'}, 'definition'),
                        (row(3,12,'Q2') | {'values':{'New Prison XYZ':14}}, 'Unmapped'),
                        (row(2,84,'Q1'), 'Older release')]:
        try:
            apply(row(1,5,'Q2'),bad)
        except ValueError as exc:
            assert reason in str(exc), exc
        else:
            raise AssertionError('Failed to reject ' + reason)
        assert db == saved
    record_check(db,db,name,['Unmapped indicator'],'2026-10-30')
    assert db['checks'][name]['date'] == '2026-10-29'
    assert not db['checks'][name]['ok'] and db['checks'][name]['warnings'] == ['Unmapped indicator']
    record_check(saved,db,name,[],'2026-10-31')
    assert db['checks'][name]['changed'] == '2026-10-29' and db['checks'][name]['ok']
    assert apply(row(1,5,'Q3'),row(2,'. .','Q3')) == 2
    assert db['series']['millsike'][key][1] == [1,'. .','Millsike']
    assert db['series']['millsike'][key][-1][0] == 3
    assert db['revisions'][0]['redacted'] and db['revisions'][-1]['withdrawn']
    assert all(r['before'] is None for r in db['revisions'])
    assert db['revisions'][0]['after'] is None


def check_editions(sites):
    """A newer workbook must not overwrite an individual return held separately."""
    key = 'wf_sickness'
    slots = [['2026-03-31','Mar 2026',i,'Table_21'] for i in (0,1)]
    files = [[str(i),'Test','','','','https://www.gov.uk/','ods','https://www.gov.uk/'+str(i)] for i in range(3)]
    db = dict(metrics={key:dict(group='Workforce',unit='days',slots=slots)},sites=sites,
              series={'wandsworth':{key:[[0,12,'Wandsworth']]},
                      'hollesleythebay':{key:[[1,7,'Hollesley Bay']]}},files=files[:2])
    row = dict(date='2026-03-31',period='Mar 2026',source='2',sheet='Table_21',values={'Wandsworth':11.8})
    spec = dict(id=key,group='Workforce',unit='days',series=[row])
    ingest(db,[spec],{'2':files[2]})
    assert [s[2] for s in db['metrics'][key]['slots']] == [2,1]
    assert db['series']['hollesleythebay'][key] == [[1,7,'Hollesley Bay']]
    assert db['series']['wandsworth'][key] == [[0,11.8,'Wandsworth']]
    assert ingest(db,[spec],{'2':files[2]}) == 0

def check_estate_history(data):
    """Every monthly snapshot must reconcile with its own site returns."""
    history = data['estateHistory']
    assert history[-1] == data['estate'] and len(history) >= 191
    for key, field in zip(monthly.KEYS[:4], ('baseline', 'uncrowded', 'capacity', 'population')):
        slots = data['metrics'][key]['slots']
        assert [s[0] for s in slots] == [month['date'] for month in history]
        by_month = [[] for _ in slots]
        for site in data['series'].values():
            for t, value, _ in site.get(key, []):
                by_month[t].append(value)
        for month, cells in zip(history, by_month):
            assert len(cells) == month['units'], (key, month['date'])
            total = sum(v for v in cells if v is not None)
            if field == 'capacity':
                # The national operating margin varies between bulletins.
                assert 0 <= total - month[field] < 5000, month['date']
            else:
                assert total == month[field], (key, month['date'])

    # An invalid earlier month must be rejected even if the latest headline is valid.
    for bad in (history[1:], [history[1], *history[1:]],
                [history[0] | {'capacity': 0}, *history[1:]],
                [history[0] | {'url': 'https://example.org/file.ods'}, *history[1:]],
                [*history[:-1], history[-1] | {'population': history[-1]['population'] + 1}]):
        try:
            validate(data | {'estateHistory': bad})
        except (AssertionError, ValueError):
            continue
        raise AssertionError('Accepted an inconsistent estate history')


def check_monthly_refresh(data):
    """Exercise refresh with offline parser outputs and a changing operating margin."""
    home = 'https://www.gov.uk/'
    db = dict(sites=data['sites'], files=[], series={}, estateHistory=[],
              metrics={k: data['metrics'][k] | {'slots': []} for k in monthly.KEYS})

    def bulletin(month, edition, people, capacity, day=26):
        stamp = date(2024, month, day)
        url = home + edition + '.ods'
        link = (stamp.isoformat()[:7], edition, home, url)
        site = [100, 90, 120, people, round(100*people/120, 3), 120-people, people-90]
        return link, (stamp, {'Wandsworth': site}, [100, 90, capacity, people])

    def refresh(*issues):
        payloads = {link[3]: report for link, report in issues}
        with patch.object(monthly, 'releases', return_value=[x[0] for x in issues]), \
             patch.object(monthly, 'fetch', side_effect=payloads.__getitem__), \
             patch.object(monthly, 'parse', side_effect=lambda output: output):
            monthly.refresh(db, lambda message: None)

    # Initially seed the one required slot. All subsequent readings use real ingest.
    db['metrics']['population']['slots'] = [['2024-01-26', 'Jan 2024', 0, 'Monthly bulletin']]
    january = bulletin(1, 'jan', 94, 110)
    february = bulletin(2, 'feb', 96, 115)
    refresh(january, february)
    initial = deepcopy(db)
    refresh(bulletin(1, 'jan-corrected', 94, 108), february)
    assert db['series'] == initial['series']
    first, latest = db['estateHistory']
    assert first['capacity'] == 108 and first['url'] == home + 'jan-corrected.ods'
    assert latest == db['estate'] == initial['estate']
    record_check(initial, db, 'Monthly population', [], '2024-03-01')
    assert db['checks']['Monthly population']['changes']['bulletins'] == 1
    march = bulletin(3, 'mar', 93, 114)
    revised = bulletin(1, 'jan-revised', 95, 108)
    refresh(march, revised, february)
    assert [r['population'] for r in db['estateHistory']] == [95, 96, 93]
    assert db['estate'] == db['estateHistory'][-1] and db['estate']['capacity'] == 114
    assert db['series']['wandsworth']['population'][0][1] == 95
    saved = deepcopy(db)
    refresh(revised, february, march)
    assert db == saved
    try:
        refresh(bulletin(1, 'jan-wrong-day', 95, 108, day=27), march)
    except ValueError as exc:
        assert 'reference date changed' in str(exc)
    else:
        raise AssertionError('Accepted a changed reference date')
    assert db == saved


def check(data):
    validate(data)
    check_revisions(data['sites'])
    check_editions(data['sites'])
    check_estate_history(data)
    check_monthly_refresh(data)
    assert len(data['national'])>=38
    assert resolve('HMP Wandsworth')=='wandsworth'
    assert resolve('HMP Parc')=='parc' and resolve('HMYOI Parc')=='parcypu'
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

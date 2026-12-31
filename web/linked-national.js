// National choices never change the establishment or its comparison settings.
let enTopic='overview',enKey='',enEnd=0,enWindow='',enPane='related',enKind='',enPaired=true;
function enKeys(topic){return (enSections[topic]||[]).slice(1).filter(k=>enMeasures()[k])}
function enGroup(key){
 return Object.keys(enSections).find(k=>k!=='overview'&&enKeys(k).includes(key))||'overview'
}
function enReset(key,period='',window=''){
 const stats=enMeasures(),m=stats[key]||stats['estate-population']||stats.population;
 enKey=m.key;
 const index=m.rows.findIndex(r=>r[0]===period);
 enEnd=index>=0?index:m.series?m.rows.length-1:enProfileDefault(enKey,m);
 const range=m.monthly?'3Y':natPeriod(m.rows[0]?.[0])?.[0]==='quarter'?'5Y':'All';
 enWindow=window||range;
 enPaired=true
}
function enRestore(p){
 const legacy=p.get('section')||'';
 const key=p.get('focus')||(legacy.startsWith('nat-')?legacy.slice(4):'');
 const topic=p.get('topic');
 enTopic=Object.hasOwn(enSections,topic)?topic:key?enGroup(key):'overview';
 const id=Object.hasOwn(enMeasures(),key)?key:enKeys(enTopic)[0];
 if(id&&!enKeys(enTopic).includes(id))enTopic=enGroup(id);
 enReset(id,p.get('focusDate')||p.get('category'),p.get('windowFocus'));
 enPaired=p.get('paired')!=='0';
 enKind=['monthly','justice','series','profile'].includes(p.get('kind'))?p.get('kind'):'';
 enPane=['related','figures','about','measures'].includes(p.get('panel'))?p.get('panel'):
   legacy.startsWith('nat-')?'figures':p.has('filter')||p.has('q')?'measures':'related'
}
function enSave(p){
 const m=enMeasures()[enKey];
 if(!m)return;
 p.set('topic',enTopic);p.set('focus',enKey);
 if(m.series){
  p.set('windowFocus',enWindow);
  if(enEnd!==m.rows.length-1)p.set('focusDate',m.rows[enEnd][0]);
  if(!enPaired&&m.other)p.set('paired','0')
 }else if(m.rows[enEnd])p.set('category',m.rows[enEnd][0]);
 p.set('panel',enPane);
 if(enKind)p.set('kind',enKind)
}
function enTotal(m){return m.rows.length&&m.rows.every(r=>num(r[2])&&r[2]>=0)?m.rows.reduce((a,r)=>a+r[2],0):null}
function enStamp(m){
 if(m.series)return enDateLabel(m.rows.at(-1)?.[0]);
 return m.period||(m.published?'Published '+dateText(m.published):'Latest audits')
}
function enCaption(m){
 if(m.series)return enPublished(m.rows.at(-1));
 const n=enTotal(m);
 return num(n)?number(n)+(m.key==='prison-staff-overview'?' FTE':m.key.startsWith('jin-prison-population-')?' people':' prisons'):'—'
}
function enBrief(m){
 const total=enTotal(m),i=enProfileDefault(m.key,m),row=m.rows[i];
 if(!num(total)||!row||!total)return {value:'—',detail:'See categories'};
 if(m.key==='prison-staff-overview')return {value:number(total),detail:'FTE across both roles'};
 const grades=['performance-band','risk-management-audit','security-audit'].includes(m.key);
 const target=m.key==='accommodation-on-release'||m.key==='employment-on-release';
 const n=grades?m.rows.filter(r=>/^[34] /.test(r[0])).reduce((a,r)=>a+r[2],0):row[2];
 if(grades||target)return {value:number(n)+' <small>of</small> '+number(total),detail:target?'Prisons met target':'Good or outstanding'};
 return {value:enRate(n,total),detail:row[0]}
}
function enSpark(m,n,where){
 const end=m.rows.length,start=Math.max(0,end-n);
 const vs=m.rows.slice(start).map(r=>r[2]),breaks=new Set();
 for(let i=1;i<vs.length;i++)if(!enContinuous(m,i+start))breaks.add(i);
 const path=obPlot('en-'+where+'-'+m.key,vs,'var(--tone)',67,28,undefined,undefined,5,5,breaks);
 return path?'<svg class="trend" aria-hidden="true" viewBox="0 0 77 38" width="77" height="38">'+path+'</svg>':''
}
function enTile(m){
 const stamp=enStamp(m),tiny=stamp.replace('Published ','Pub. ').replace(/^30 (Sept?|Jun) /,'$1 ');
 const delta=m.changes?.at(-1);
 const suffix=['per 1,000','FTE'].includes(m.unit)?' <small>'+esc(m.unit.replace('per ','/ '))+'</small>':'';
 const {value,detail}=m.series?{value:esc(enCaption(m))+suffix,detail:delta?(delta.d?delta.label+' in a year':'No yearly change'):'No annual comparison'}:enBrief(m);
 const spark=m.series&&!enShortRate(m)?enSpark(m,13,'tile'):'';
 const historical=m.key==='crowding'||m.key.startsWith('random-mandatory');
 return `<button type="button" class="tile" data-act="enMetric" data-v="${esc(m.key)}" aria-pressed="${m.key===enKey}" aria-controls="enFocus" title="${esc(m.name+' · '+stamp)}">
  <span class="row top">${ico(m.icon)}${esc(m.label)}<span class="push">${esc(tiny)}</span></span>
  <strong>${value}</strong><span class="sm">${esc(historical?'Historic series':detail)}</span>${spark}</button>`
}
function enLinks(key){
 const m=enMeasures()[key],a=m.monthly?enMonths()[enEnd]:null;
 return `<div class="enLinks">${btn('enShow','All figures','Table2','lvLink','figures')}
 <a class="lvLink" href="${esc(a?.url||m.api)}" target="_blank" rel="noopener">${a?'Monthly bulletin':'Raw data'} ${ico('ExternalLink')}</a></div>`
}
function enSummary(m){
 const row=m.rows[enEnd],value=row[2],change=m.changes[enEnd],old=change&&m.rows[change.j];
 const optionsList=m.rows.map((r,i)=>[i,enDateLabel(r[0])+(num(r[2])?'':' · No return')]).reverse();
 const picker=`<div class="row">${enEnd<m.rows.length-1?btn('enLatest','Latest','','enLatest'):''}<label class="lvDate">${esc(enDateLabel(row[0]))}${ico('ChevronDown')}<select aria-label="Reporting period" id="enPeriod">${options(optionsList,enEnd)}</select></label></div>`;
 let title='Selected period',unit=m.unit==='%'?'':m.unit,bar='',facts=[],note=enExplain[m.key]||'';
 if(m.monthly){
  const a=enMonths()[enEnd],spare=a.capacity-a.population,excess=a.population-a.uncrowded;
  title='Population and places';
  const baseline=m.key==='estate-baseline'||m.key==='estate-uncrowded';
  if(baseline)facts=[['Baseline',a.baseline],['In use',a.uncrowded],['Out of use',a.baseline-a.uncrowded]];
  else facts=[['Uncrowded places',a.uncrowded],[excess<0?'Below this level':'Above this level',Math.abs(excess)],[spare>=0?'Places left':'Over capacity',Math.abs(spare)]];
  const parts=baseline?[a.uncrowded,0,a.baseline-a.uncrowded]:[a.uncrowded,excess,spare];
  if(parts.every(v=>v>=0))bar='<div class="lvBar" aria-hidden="true">'+parts.map((v,i)=>v?'<i style="flex:'+v+';background:var(--lvPart'+i+')"></i>':'').join('')+'</div>';
  if(m.key==='estate-population'||m.key==='estate-capacity'){
   note=enRate(a.population,a.capacity)+' of usable places were occupied on '+dateText(a.date)+' across '+a.units+' reporting units.';
   const gap=enMeasures()['estate-spare'].changes[enEnd];
   if(gap&&spare>=0&&spare-gap.d>=0)note+=gap.d?' There '+(Math.abs(gap.d)===1?'was ':'were ')+number(Math.abs(gap.d))+(gap.d>0?' more':' fewer')+' spare '+(Math.abs(gap.d)===1?'place':'places')+' than a year earlier.':' Spare capacity was unchanged from a year earlier.'
  }
  if(m.key==='estate-occupancy')note=number(a.population)+' people occupied '+number(a.capacity)+' usable places. Crowding is measured separately.'
 }else{
  const pair=enMeasures()[m.other],other=pair?.rows.find(r=>r[0]===row[0]);
  const prev=enChange(m,enEnd,1);
  if(old)facts.push(['Year earlier',enPublished(old)]);
  if(enCadence(m,enEnd)?.[2]===4&&prev)facts.push(['Prior quarter',enPublished(m.rows[prev.j])]);
  if(num(other?.[2]))facts.push([pair.label,enPublished(other)]);
  if(/^population-(ipp|life|remand)$/.test(m.key)){
   const pop=enMeasures().population.rows.find(r=>r[0]===row[0]);
   if(num(value)&&pop?.[2]>0)facts.push(['Population share',enRate(value,pop[2])])
  }
  const good=m.rows.slice(0,enEnd+1).filter(r=>num(r[2]));
  if(good.length>3&&facts.length<3){
   for(const [label,f] of [['High',Math.max],['Low',Math.min]]){
    if(facts.length>=3)break;
    const extreme=f(...good.map(r=>r[2])),point=good.findLast(r=>r[2]===extreme);
    facts.push([label+' · '+enDateLabel(point[0]),enPublished(point)])
   }
  }
  if(!note)note=m.note?.split(/(?<=\.)\s/)[0]||'';
  if(note.length>205)note='Open the definition below for coverage, counting rules and the original publication.'
 }
 if(!num(value))note='No figure was published for this period. No change has been calculated.';
 const keys=facts.map(([name,v],i)=>`<div><span>${bar&&!['estate-baseline','estate-uncrowded'].includes(m.key)?'<i style="background:var(--lvPart'+i+')"></i>':''}${esc(name)}</span><b>${num(v)?number(v):esc(v)}</b></div>`).join('');
 const delta=change?esc(change.label+' vs '+enDateLabel(old[0])):'No annual comparison';
 return `<div class="lvBreakdown enSummary"><div class="lvHead"><h2>${title}</h2>${picker}</div>
 <div class="lvBig"><strong>${esc(enPublished(row))}</strong>${num(value)&&unit&&!String(row[3]).includes(unit)?'<span>'+esc(unit)+'</span>':''}<b>${delta}</b></div>
 ${bar}${keys?'<div class="lvKeys" style="--facts:'+facts.length+'">'+keys+'</div>':''}<p>${esc(note)}</p>${enLinks(m.key)}</div>`
}
function enFocus(m){
 if(!m.series)return enProfile(m.key,m,enEnd);
 if(!enRanges(m,enEnd).includes(enWindow))enWindow='All';
 const other=enMeasures()[m.other];
 const toggle=other?`<button class="enPair" type="button" data-act="enPair" aria-pressed="${enPaired}"><i></i>${enPaired?'Hide':'Show'} ${esc(other.shortName.toLowerCase())}</button>`:'';
 return `<section class="lvFocus enSeries" aria-label="${esc(m.name)}" data-metric="${esc(m.key)}" data-period="${esc(m.rows[enEnd][0])}">
 <div class="enPlotWrap">${enChart(m.key,m,enEnd,enWindow,enPaired?other:null)}<div class="enChartFoot">${toggle}${enEnd&&!enShortRate(m)?'<small>Select a point to set the end date</small>':''}</div></div>${enSummary(m)}</section>`
}

// The list and the overview use latest figures. The chart and table share a selected return.
function enList(title,items,all=false){
 const entries=items.map(m=>{
  const change=m.changes?.at(-1);
  const caption=enCaption(m);
  const label=all||!m.series?m.name:m.shortName;
  const unit=['per 1,000','FTE'].includes(m.unit)?' '+m.unit:'';
  return `<button type="button" class="enIndicator" data-act="nationalItem" data-v="${esc(m.key)}" ${m.key===enKey?'aria-current="true"':''}>
  <span>${esc(label)}<small>${esc(enStamp(m)+unit.replace(/^ /,' · '))}</small></span>
  ${m.series&&!enShortRate(m)?enSpark(m,13,all?'library':'related'):'<span></span>'}
  <span><b>${esc(caption)}</b><small>${esc(!m.series?'By category':change?.label||'—')}</small></span>${ico('ChevronRight')}</button>`
 }).join('');
 return `<section class="enList"><div class="enListHead"><h2>${esc(title)}</h2><span>${items.some(m=>m.series)?'Latest · annual change':'Latest totals'}</span></div>${entries}</section>`
}
function enRelated(){
 const stats=enMeasures();
 const group=(title,keys)=>enList(title,keys.map(k=>stats[k]).filter(Boolean));
 if(enTopic==='overview')return `<div class="enColumns">${group('Safety and living conditions',['assaults-rate-prisoner','self-harm-rate','self-inflicted-deaths','crowding2'])}${group('Movement and staffing',['receptions','releases','prison-staff-in-post','prison-staff-overview'])}</div>`;
 const keys=enKeys(enTopic),categories=keys.filter(k=>!stats[k].series);
 const split=categories.length>=2?keys.length-categories.length:Math.ceil(keys.length/2);
 const sorted=[...keys.filter(k=>stats[k].series),...categories];
 return keys.length>4||categories.length>=2?`<div class="enColumns">${group('Key measures',sorted.slice(0,split))}${group(categories.length>=2?'Breakdowns':'Other measures',sorted.slice(split))}</div>`:group(enSections[enTopic][0],keys)
}
function enFigures(m){
 const total=!m.series&&enTotal(m);
 const notes=m.monthly||m.rows.some(r=>r[4]||r[5]||!num(r[2]));
 const rows=m.rows.map((r,i)=>{
  const change=m.changes?.[i],value=m.series?change?.label:num(r[2])&&total?enRate(r[2],total):null;
  const note=r[5]||(r[4]?'Break in series':!num(r[2])?'No published value':'');
  const source=m.monthly?`<a target="_blank" rel="noopener" href="${esc(enMonths()[i].url)}">${esc(r[1])} ${ico('ExternalLink')}</a>`:'';
  return `<tr ${i===enEnd?'aria-current="true"':''}><th scope="row">${btn('enRow',esc(enDateLabel(r[0])),'','',i)}</th>
    <td>${esc(enPublished(r))}</td><td>${esc(value||'—')}</td>${notes?'<td>'+source+esc(note)+'</td>':''}</tr>`
 });
 const largest=m.changes?.reduce((best,c)=>c&&(!best||Math.abs(c.d)>Math.abs(best.d))?c:best,null);
 const extra=largest?.d?' · Largest annual change '+largest.label+' in '+enDateLabel(m.rows[largest.i][0]):'';
 const values=m.rows.filter(r=>num(r[2])).sort((a,b)=>a[2]-b[2]);
 const span=values.length>1?' · Range '+enPublished(values[0])+' to '+enPublished(values.at(-1)):'';
 const caption=m.series?rows.length+' periods'+(m.unit?' · '+m.unit:'')+span+extra:enStamp(m)+' · '+rows.length+' categories';
 return `<section class="enDetail"><div class="enBar"><div><h2>${esc(m.name)}</h2><div class="meta">${esc(caption)}</div></div>
 <div class="row">${m.monthly?btn('enMonthlyExport','Monthly totals CSV','Download','btn'):''}${btn('enDownload','Measure CSV','Download','btn')}</div></div>
 <div class="enTable" tabindex="0" aria-label="All published figures"><table><thead><tr><th>${m.series?'Period':'Category'}</th><th>Value</th><th>${m.series?'Annual change':'Share'}</th>${notes?'<th>'+(m.monthly?'Bulletin':'Notes')+'</th>':''}</tr></thead>
 <tbody>${(m.series?rows.reverse():rows).join('')}</tbody></table></div></section>`
}
function enAbout(m){
 const item=m.rows[enEnd],month=m.monthly?enMonths()[enEnd]:null;
 const url=month?'https://www.gov.uk/government/collections/prison-population-statistics':'https://data.justice.gov.uk/prisons'+(m.topic==='overview'?'':'/'+m.topic+'#'+m.key);
 const source=month?'Prison population statistics':'Justice Data · '+nationalTopics[m.topic];
 const dates=m.series?enDateLabel(m.rows[0][0])+' to '+enStamp(m):enStamp(m);
 const note=m.series?'Annual changes compare the same period one year earlier, using displayed figures. A dash means the comparison is unavailable or crosses a break in reporting. Percentage changes are shown in percentage points (pp).':'Shares are calculated from the categories shown. Counts and reporting periods can vary across measures.';
 const details=[m.note,enExplain[m.key],item[5],note].filter(Boolean);
 return `<section class="enDetail enNotes"><div><h2>${esc(m.name)}</h2><div class="meta">${esc(dates)}</div>${[...new Set(details)].map(t=>'<p>'+esc(t)+'</p>').join('')}</div>
 <div><h2>Source</h2><p>${esc(source)}</p>
 <div class="meta">${month?'Bulletin dated '+dateText(month.date):m.published?'Published '+dateText(m.published):'Publication date unavailable'}</div>
 <a href="${esc(month?.url||m.api)}" target="_blank" rel="noopener">${month?'Open monthly bulletin':'Open raw data'} ${ico('ExternalLink')}</a>
 <a href="${esc(url)}" target="_blank" rel="noopener">${month?'Publication collection':'View on Justice Data'} ${ico('ExternalLink')}</a></div></section>`
}
function nationalRows(){
 const items=Object.values(enMeasures()).filter(m=>{
  if(enKind==='monthly'&&!m.monthly||enKind==='justice'&&m.monthly||enKind==='series'&&!m.series||enKind==='profile'&&m.series)return false;
  return (!filter||nationalTopics[m.topic]===filter)&&(!term||has([m.name,m.key,m.label,m.shortName,...m.rows.map(r=>r[0])].join(' '),term))
 });
 const csv=enExport(items);
 rowsExport=enPane==='measures'?csv:enExport(Object.values(enMeasures()));
 const groups=Object.entries(nationalTopics).map(([k,name])=>{
  const group=items.filter(m=>m.topic===k);
  return group.length?enList(name,group,true):''
 });
 $('results').innerHTML=items.length?`<div class="enBar"><strong>${items.length} measure${items.length===1?'':'s'} · ${number(csv.length-1)} records</strong>${btn('enFiltered','Filtered CSV','Download','btn')}</div><div class="enColumns">${groups.join('')}</div>`:noData()
}
function national(){
 const stats=enMeasures(),m=stats[enKey],tiles=enKeys(enTopic).slice(0,5);
 if(!tiles.includes(enKey))tiles[tiles.length-1]=enKey;
 const count=Object.keys(stats).length;
 const topics=Object.entries(enSections).map(([k,[name]])=>`<button type="button" data-act="enTopic" data-v="${k}" ${enTopic===k?'aria-current="true"':''}>${esc(name)}</button>`).join('');
 const tabs={related:enTopic==='overview'?'National indicators':'In this topic',figures:'All figures',about:'Definitions & sources',measures:'All '+count+' measures'};
 const kinds=[['','All data'],['series','Time series'],['profile','Category breakdowns'],['monthly','Monthly bulletins'],['justice','Justice Data']];
 const search=tableFilters(Object.values(nationalTopics),filter,'Search national measures or categories',`<select id="enKind" aria-label="National data type">${options(kinds,enKind)}</select>`)+ '<div id="results"></div>';
 const panels={related:enRelated(),figures:enFigures(m),about:enAbout(m),measures:search};
 return `<div class="titlebar enTitle"><div><h1>England &amp; Wales</h1><div class="meta">National prison statistics · Select a measure to explore its history or breakdown.</div></div>
 <div class="row">${btn('go',esc(full(selected)),'Building2','btn','overview')}${btn('enShow','Browse '+count+' measures','Table2','btn','measures')}</div></div>
 <div class="lvTopics enTopics" role="group" aria-label="National topics">${topics}</div>
 <div class="ob tpLinked enLinked"><div class="tiles" style="--tiles:${tiles.length}">${tiles.map(k=>enTile(stats[k])).join('')}</div>
 <div id="enFocus" aria-live="polite">${enFocus(m)}</div></div>
 <div class="tpSections enTabs" role="group" aria-label="National detail">${Object.entries(tabs).map(([k,t])=>`<button type="button" data-act="enPane" data-v="${k}" aria-pressed="${k===enPane}" aria-controls="en-${k}">${k==='measures'?ico('Table2'):''}${esc(t)}</button>`).join('')}</div>
 ${Object.entries(panels).map(([k,html])=>`<div class="tpPane enPane" id="en-${k}" ${k===enPane?'':'hidden'}>${html}</div>`).join('')}`
}
function enShow(panel,jump){
 const update=enPane==='measures'||panel==='measures';
 enPane=panel;
 if(update){nationalRows();syncButton()}
 for(const tab of document.querySelectorAll('.enTabs button')){
  const active=tab.dataset.v===panel;
  tab.setAttribute('aria-pressed',active);
  $(tab.getAttribute('aria-controls')).hidden=!active
 }
 if(jump){
  document.querySelector('.enTabs').scrollIntoView({block:'start'});
  (panel==='measures'?$('query'):document.querySelector('.enTabs [aria-pressed=true]')).focus({preventScroll:true})
 }
}
function enRefresh(selector){
 const m=enMeasures()[enKey],focus=$('enFocus');
 const list=focus.querySelector('.enProfileRows'),offset=list?.scrollTop;
 focus.innerHTML=enFocus(m);
 if(list)focus.querySelector('.enProfileRows').scrollTop=offset;
 $('en-figures').innerHTML=enFigures(m);
 $('en-about').innerHTML=enAbout(m);
 if(selector)(focus.querySelector(selector)||$('enPeriod'))?.focus({preventScroll:true})
}
function enChoosePoint(i){
 if(i===enEnd)return;
 enEnd=i;enRefresh('.enHistory');navRecord()
}
function enAction(act,v){
 const stats=enMeasures(),m=stats[enKey];
 if(act==='enDownload')return exportCSV(enExport([m]),'england-and-wales-'+enKey);
 if(act==='enMonthlyExport')return exportCSV(enBulletinCSV(),'england-and-wales-monthly-totals');
 if(act==='enFiltered')return exportCSV(rowsExport,'england-and-wales-filtered');
 if(act==='enPane'||act==='enShow')return enShow(v,act==='enShow');
 if(act==='enLatest'){enEnd=m.rows.length-1;return enRefresh('#enPeriod')}
 if(act==='enReturn'){enEnd=+v;return enRefresh('.enShort [aria-pressed=true]')}
 if(act==='enRange'){enWindow=v;return enRefresh('.lvRanges [aria-pressed=true]')}
 if(act==='enPair'){enPaired=!enPaired;return enRefresh('.enPair')}
 if(act==='enCategory'||act==='enRow'){
  enEnd=+v;enRefresh(m.series?'#enPeriod':'.enProfileRow[aria-pressed=true]');
  if(act==='enRow'){
   $('enFocus').scrollIntoView({block:'start'});
   document.querySelector('.enProfileRow[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  }
  return
 }
 if(act==='enTopic'||act==='enMetric'||act==='nationalItem'){
  const previous=m.rows[enEnd][0];
  if(act==='enTopic'){enTopic=v;v=enKeys(v)[0]}
  if(act==='nationalItem')enTopic=enGroup(v);
  const shared=act==='enMetric'&&m.series&&stats[v].series&&enCadence(m,enEnd)?.[0]===enCadence(stats[v],0)?.[0];
  if(act!=='enMetric'||enPane==='measures')enPane='related';
  enReset(v,shared&&enEnd!==m.rows.length-1?previous:'',shared?enWindow:'');
  render();
  const focus=document.querySelector(act==='enTopic'?'.enTopics [aria-current]':'.enLinked .tile[aria-pressed=true]');
  focus.focus({preventScroll:true});
  if(act==='nationalItem')window.scrollTo(0,0)
 }
}
document.addEventListener('change',e=>{
 if(view!=='national')return;
 if(e.target.id==='enPeriod'){enEnd=+e.target.value;enRefresh('#enPeriod')}
 if(e.target.id==='enKind'){enKind=e.target.value;nationalRows();syncButton()}
});

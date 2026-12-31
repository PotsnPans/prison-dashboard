// Topic pages keep a linked selection above one supporting section and the full measure browser.
const tpPages=['population','safety','workforce','performance','outcomes','cost','inspections'];
let tpKey='',tpWindow='',tpEnd='',tpPane='',tpChoices=[];
function tpReset(){
 tpKey=tpWindow=tpEnd=tpPane='';tpChoices=[]
}
function tpRestore(p){
 if(!tpPages.includes(view))return;
 tpKey=p.get('focus')||'';
 tpWindow=navRanges.includes(p.get('windowFocus'))?p.get('windowFocus'):'';
 tpEnd=p.get('focusDate')||(['op_nat_total','op_releases'].includes(tpKey)?p.get(tpKey):'')||'';
 tpPane=p.get('panel')||(['q','filter','sort'].some(k=>p.has(k))||p.get('section')==='measureBrowser'?'measures':'')
}
function tpSave(p){
 if(!tpPages.includes(view))return;
 if(tpKey)p.set('focus',tpKey);
 if(tpWindow)p.set('windowFocus',tpWindow);
 if(tpEnd)p.set('focusDate',tpEnd);
 if(tpPane)p.set('panel',tpPane)
}
function tpDefault(id){
 if(!id)return '';
 if(id.startsWith('wf_hmip_')||id.startsWith('wf_survey_'))return 'All';
 if(['population','occupancy','in_use_cna','operational_capacity','above','difference'].includes(id)||id.endsWith('_month'))return '1Y';
 if(id.startsWith('perf_')||id.startsWith('reoff_')||id==='saf_crowding'||id==='saf_deaths'||id.startsWith('saf_find_'))return '5Y';
 return '3Y'
}
function tpChoicesFor(ids){
 // Visit scores and survey dates are specific to a prison. Always show their own publication date.
 const list=tpSpecs(ids);
 const available=list.filter(({id},i)=>ids.includes(id)&&list.findIndex(x=>x.id===id)===i&&num(last(id)?.[1])&&!handover(id,last(id),selected)).slice(0,5);
 if(available.length||A[selected].kind==='Current')return available;
 // Some closed or combined units appear only in older editions. Keep those
 // series separate from measures introduced under a later definition.
 const archived={
  baseline_cna:'Baseline places',saf_deaths_sep:'Deaths',saf_absconds:'Absconds',
  saf_rotl:'Release failures',saf_escape_site:'Escapes',saf_release_error:'Release errors',
  perf_legacy_obp:'Programmes',perf_earlier_housing:'Settled housing',
  perf_earlier_jobs:'Jobs on release',perf_earlier_training:'Learning on release',
  perf_hours:'Planned hours',reoff_legacy_long_rate:'Reoffending'
 };
 return Object.keys(archived).filter(id=>ids.includes(id)&&num(last(id)?.[1])).slice(0,5)
  .map(id=>({id,title:archived[id],icon:pages[view][2],heading:'Historical return',note:M[id].note}))
}
function tpAmount(id,v){
 const unit=M[id].unit;
 if(unit==='£'&&Math.abs(v)>=1e6)return '£'+number(v/1e6,2)+'m';
 const suffix=unit.startsWith('per ')?'/ '+unit.slice(4):['FTE','days','places','hours'].includes(unit)?unit:'';
 return fmt(id,v,true)+(suffix?' <small>'+esc(suffix)+'</small>':'')
}
function tpTile({id,title,icon}){
 const r=last(id),v=r[1],m=M[id],grade=m.unit==='rating';
 const irregular=/^wf_(hmip|survey)_/.test(id),stamp=esc(labelPeriod(id,r));
 const earlier=stEarlier(id,r,1),old=earlier.old,shift=old?+(v-old[1]).toFixed(2):null;
 let label=old?shift===0?'No yearly change':(m.unit==='%'?number(Math.abs(shift),2)+' pp':m.unit==='£'?tpAmount(id,Math.abs(shift)):number(Math.abs(shift),2))+' in a year':'No yearly comparison';
 if(!old&&earlier.reason==='Method changed')label='Method changed';
 if(grade)label=esc(assessment(id,v)||'Published rating');
 else if(irregular)label='Survey response';
 else if(pastReturn(id)||A[selected].kind==='Historical')label='Last reported';
 else if(!old&&rows(id).length===1)label='One published period';
 const symbol=grade||irregular||pastReturn(id)||A[selected].kind==='Historical'||!shift?'':ico(shift>0?'ArrowUpRight':'ArrowDownRight')+'<span class="obSr">'+(shift>0?'Up':'Down')+'</span>';
 let graphic='';
 if(grade){
  graphic='<span class="tpGrade" aria-hidden="true">'+[1,2,3,4].map(i=>'<i'+(i<=v?' class="filled"':'')+'></i>').join('')+'</span>'
 }else if(!irregular){
  const series=obHistory(id,13),breaks=new Set();
  series.forEach((q,i)=>{
   if(i&&(!comparable(id,series[i-1],q)||stEarlier(id,q,1).reason==='Reporting unit changed'))breaks.add(i)
  });
  const values=series.map(q=>handover(id,q,selected)?null:q[1]);
  const plot=obPlot('tpSpark'+id,values,'var(--tone)',65,30,undefined,undefined,5,5,breaks);
  if(plot)graphic='<svg class="trend" aria-hidden="true" viewBox="0 0 76 40" width="76" height="40">'+plot+'</svg>'
 }
 if(!graphic&&m.unit==='%'&&v>=0&&v<=100)graphic='<span class="tpPortion" aria-hidden="true"><i style="width:'+v+'%"></i></span>';
 return `<button type="button" class="tile" data-act="tpMetric" data-v="${id}" aria-pressed="${tpKey===id}" aria-controls="tpDetail" title="${esc(m.label)} · ${stamp} · ${esc(readable(fmt(id,v)))}">
  <span class="row top">${ico(icon)} ${esc(title)}<span class="push">${stamp}</span></span>
  <strong>${tpAmount(id,v)}</strong><span class="sm">${symbol}${label}</span>${graphic}</button>`
}
function tpLinked(){
 const spec=tpChoices.find(s=>s.id===tpKey);
 if(!spec)return '';
 if(!rows(spec.id).some(r=>slot(spec.id,r)[0]===tpEnd))tpEnd='';
 return tpFocus(spec,tpWindow,tpEnd)
}
function tpGroupFor(id){
 switch(view){
  case 'population':return id.startsWith('op_nat')?'nationality':/crowd|cna/.test(id)?'places':'pressure';
  case 'safety':
   if(/deaths|self_inflicted|natural/.test(id))return 'deaths';
   if(/_find_|_drug_|phones|sims/.test(id))return 'finds';
   if(/force|separation|mmpr|youth_harm/.test(id))return 'youth';
   if(id.endsWith('_month'))return 'monthly';
   return 'incidents';
  case 'workforce':return id.startsWith('wf_survey_')?'survey':/sick|gap|adjusted|target/.test(id)?'staffing':/resignation/.test(id)?'pressure':'roles';
  case 'performance':return /rating|score|expectations/.test(id)?'changes':/security|keywork/.test(id)?'ratings':'targets';
  case 'outcomes':return /^op_/.test(id)?'releases':/activity|attendance|reoff|progress|vocational/.test(id)?'learning':'targets';
  case 'cost':return id==='perf_cost_prisoner'?'changes':/overall|place/.test(id)?'ledger':'spending';
  case 'inspections':return id.startsWith('perf_')?'annual':'visits';
 }
}
function tpSections(ids,browser){
 const groups=[];
 const add=(key,name,html)=>{if(html)groups.push({key,name,html})};
 const op=operationsAnalysis(view,ids);
 const base=topicInsight(view,ids);
 const comparison=progressPanel(view);
 const pressure=pressurePanel(view);
 const custody=operationalPanel(view);
 switch(view){
  case 'population':
   add('pressure','Capacity & crowding',pressure);
   add('places','Accommodation',op.spaces);
   add('gap','Monthly pressure',op.gap);
   add('nationality','Nationality',custody);
   break;
  case 'safety':
   add('incidents','Incidents',incidentsPanel()||base);
   if(base&&groups[0]?.html!==base)add('annual','Annual totals',base);
   add('monthly','Monthly figures',op.adult);
   add('youth','Youth safety',op.youth);
   add('finds','Security finds',op.finds);
   add('control','Order & control',op.control);
   add('deaths','Deaths in custody',op.deaths);
   break;
  case 'workforce':
   add('roles','Staff by role',op.grades);
   add('mix','Staffing mix',base);
   add('staffing','Staffing & absence',op.staffing);
   add('pressure','Targets',pressure);
   add('survey','Staff survey',op.experience);
   break;
  case 'performance':
   add('changes','Rating changes',comparison);
   add('ratings','Ratings & context',outcomesAnalysis(view,ids));
   add('targets','Selected targets',base);
   break;
  case 'outcomes':
   add('targets','Release targets',comparison);
   add('learning','Education & reoffending',outcomesAnalysis(view,ids));
   add('releases','Release volumes',custody);
   add('activity','Activity & outcomes',base);
   break;
  case 'cost':{
   const cost=costAnalysis();
   add('spending','Cost breakdown',cost.cards);
   add('changes','Change per prisoner',comparison);
   add('ledger','Spending history',cost.ledger);
   break
  }
  case 'inspections':{
   const scores=inspectionAnalysis(ids);
   add('visits','Inspection history',scores.visits);
   add('annual','Annual returns',scores.returns);
   add('summary','Latest judgements',base);
   break
  }
 }
 add('extra','Further breakdowns',supportingPanels(ids,groups.map(g=>g.html).join('')));
 add('measures','All '+ids.length+' '+(ids.length===1?'measure':'measures'),browser);
 return groups
}
function tpTopic(ids,browser){
 tpChoices=tpChoicesFor(ids);
 if(!tpChoices.some(s=>s.id===tpKey)){
  tpKey=tpChoices[0]?.id||'';tpWindow='';tpEnd=''
 }
 if(!tpWindow)tpWindow=tpDefault(tpKey);
 const groups=tpSections(ids,browser);
 const has=k=>groups.some(g=>g.key===k);
 if(!has(tpPane))tpPane=has(tpGroupFor(tpKey))?tpGroupFor(tpKey):groups[0].key;
 const title=chooseSite().replace('<div class="row siteTools">','<div class="row siteTools">'+(ids.length?btn('jumpMeasures','Browse '+ids.length+' measures','Table2','btn'):''));
 const caution=view==='cost'?returnHistory(['perf_cost_prisoner'])+costCaution('perf_cost_prisoner',last('perf_cost_prisoner')?.[0]):view==='workforce'?returnHistory(['wf_sickness']):'';
 const strip=tpKey?`<div class="ob tpLinked"><div class="tiles" style="--tiles:${tpChoices.length}" role="group" aria-label="Select a measure to update the analysis">${tpChoices.map(tpTile).join('')}</div>
  <div id="tpDetail" aria-live="polite">${tpLinked()}</div></div>`:'';
 const links=groups.map(g=>`<button type="button" data-act="tpPane" data-v="${g.key}" aria-pressed="${g.key===tpPane}" aria-controls="tp-${g.key}">${g.key==='measures'?ico('Table2'):''}${esc(g.name)}</button>`).join('');
 const bar=groups.length>1?`<div class="tpSections" role="group" aria-label="Supporting analysis">${links}</div>`:'';
 return title+jointNote()+caution+strip+bar+groups.map(g=>`<div class="tpPane" id="tp-${g.key}" role="region" aria-label="${esc(g.name)}"${tpPane===g.key?'':' hidden'}>${g.html}</div>`).join('')
}
function tpOpen(key){
 const area=$('tp-'+key);
 if(!area)return;
 tpPane=key;
 for(const pane of document.querySelectorAll('.tpPane'))pane.hidden=pane!==area;
 for(const b of document.querySelectorAll('.tpSections button'))b.setAttribute('aria-pressed',String(b.dataset.v===key));
 redraw()
}
function tpReveal(el){
 const area=el?.closest('.tpPane');
 if(area?.hidden)tpOpen(area.id.slice(3))
}
// Only these two supporting panels use the same reporting period as their chart.
// The separate monthly SDS40 series is grouped by calendar year.
function tpSyncCustody(){
 if(!['op_nat_total','op_releases'].includes(tpKey))return;
 const day=document.querySelector('.tpFocus')?.dataset.period;
 const picker=document.querySelector('select[data-custody="'+tpKey+'"]');
 if(!picker||!day||picker.value===day||![...picker.options].some(o=>o.value===day))return;
 picker.value=day;
 picker.closest('.custodyPanel').querySelector('.custodyBody').innerHTML=custodyBody(tpKey,day)
}
function tpChange(act,value){
 navSection='';
 if(act==='tpPane'){tpOpen(value);return}
 if(act==='tpMetric'){
  if(!tpChoices.some(s=>s.id===value))return;
  tpKey=value;tpWindow=tpDefault(value);tpEnd='';
  for(const b of document.querySelectorAll('.tpLinked .tile'))b.setAttribute('aria-pressed',String(b.dataset.v===tpKey));
  if(view==='cost'&&$('costHistory')){
   costBasis=value.includes('place')||value.endsWith('_cna')?'place':/prisoner|population/.test(value)?'prisoner':'overall';
   $('costHistory').innerHTML=costLedger()
  }
  const key=tpGroupFor(value);
  tpOpen($('tp-'+key)?key:document.querySelector('.tpPane').id.slice(3))
 }
 if(act==='tpRange')tpWindow=value;
 if(act==='tpDate')tpEnd=value;
 $('tpDetail').innerHTML=tpLinked();
 tpSyncCustody();
 if(act==='tpRange')document.querySelector('#tpDetail [data-act=tpRange][aria-pressed=true]')?.focus({preventScroll:true});
 if(act==='tpDate')document.querySelector('#tpDetail [data-tp-period]')?.focus({preventScroll:true})
}
// Carry the exact return into the estate view, including the worksheet when
// separate releases have a reporting date in common.
function tpAcross(){
 const day=document.querySelector('.tpFocus')?.dataset.period;
 const row=rows(tpKey).find(r=>slot(tpKey,r)[0]===day);
 if(!row)return;
 const s=M[tpKey].slots[row[0]];
 go('explore',null,new URLSearchParams({metric:tpKey,day:s[0],period:s[1],edition:F[s[2]][7],sheet:s[3]||''}))
}
document.addEventListener('change',e=>{
 if(e.target.matches('[data-tp-period]'))tpChange('tpDate',e.target.value);
 if(e.target.matches('select[data-custody]')&&e.target.dataset.custody===tpKey&&tpKey!=='op_sds40'){
  tpEnd=e.target.value;
  $('tpDetail').innerHTML=tpLinked()
 }
});

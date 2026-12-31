// A small set of separate outcomes. Ratings, targets, costs and raw event totals do not enter the ranking.
const stAdult=[
 'saf_crowding','saf_assault_rate','perf_staff_assaults','perf_prisoner_assaults','perf_harm',
 'perf_absconds','perf_family','perf_keywork','perf_keywork_invalid','perf_activity','perf_attendance',
 'perf_housed','perf_employment_6w','perf_employment_6m','perf_rotl_work','perf_resignation',
 'wf_sickness','perf_sickness'
];
const stYouth=[
 'saf_youth_assault_rate','saf_youth_serious_rate','saf_youth_staff_rate','saf_youth_peer_rate',
 'saf_youth_harm_rate','saf_youth_people_harm_rate','saf_youth_harm_injury_pct','perf_youth_expectations'
];
const stNames={
 saf_crowding:'Prisoners in crowded cells',perf_harm:'Self-harm rate',perf_staff_assaults:'Assaults on staff',
 perf_prisoner_assaults:'Assaults between prisoners',perf_absconds:'Abscond rate',perf_rotl_work:'Paid work on temporary release',
 perf_activity:'At least half-time purposeful activity',perf_attendance:'Classroom attendance',
 perf_family:'Family support score',perf_keywork:'Key work quality score',perf_sickness:'Sickness days per staff member',
 wf_sickness:'Sickness days per staff member',perf_youth_expectations:'Indicators meeting expectations'
};
const stTrendText={better:'Improved',worse:'Worsened',equal:'Unchanged',missing:'No comparison'};
const stLabels={strength:'Strengths',improve:'Areas for improvement',mixed:'Mixed or level results',partial:'Limited coverage'};
const stScopes={both:'Both benchmarks',peer:'Similar prisons',national:'National average'};
let stScope='both',stYears=1,stFilter='all',stExpanded=false,stSite='';
function stReset(){
 stScope='both';stYears=1;stFilter='all';stExpanded=false;stSite=selected
}
function stJump(){
 const panel=$('strengths');
 lvReveal(panel);
 if(panel){panel.tabIndex=-1;panel.focus({preventScroll:true});panel.scrollIntoView({block:'start'})}
}
function stLabel(id){return stNames[id]||M[id].label.replace(/^Youth · /,'')}
function stMonth(day){return +day.slice(0,4)*12+Number(day.slice(5,7))}
function stEarlier(id,row,years,k=selected){
 const stamp=slot(id,row)[0],month=stMonth(stamp)-12*years;
 const old=rows(id,k).findLast(q=>stMonth(slot(id,q)[0])===month);
 if(!old)return {reason:'No matching year'};
 if(!comparable(id,row,old,k))return {reason:id==='perf_attendance'?'Reporting window changed':'Method changed'};
 // Do not join returns across different establishment boundaries.
 if(id==='saf_crowding'&&['felthama','felthamb','parcadult','parcypu'].includes(k)&&stamp>='2026-03-31'&&slot(id,old)[0]<'2026-03-31')return {reason:'Reporting unit changed'};
 if(!num(old[1])||handover(id,old,k))return {reason:'No comparable value'};
 return {old}
}
function stClassify(against){
 if(against.includes('missing'))return 'partial';
 if(against.every(s=>s==='better'))return 'strength';
 if(against.every(s=>s==='worse'))return 'improve';
 return 'mixed'
}
function stResults(k=selected,scope=stScope,years=stYears,periods=null){
 if(A[k].kind!=='Current')return [];
 if(!periods)cmSetup();
 const ids=A[k].cohort==='Children'?stYouth:stAdult;
 const latest=Math.max(...ids.map(id=>stMonth(M[id].slots.at(-1)[0])));
 const results=[];
 for(const id of ids){
  const row=last(id,k),m=M[id],t=m.slots.length-1;
  if(!cmDirection(id)||!row||row[0]!==t||!num(row[1])||latest-stMonth(m.slots[t][0])>18)continue;
  if(id==='perf_sickness'&&results.some(x=>x.id==='wf_sickness'))continue;
  const item=periods?.get(id)||cmPeriod(id,t,[k]),national=item.national;
  const record=item.bySite?item.bySite.get(k):item.records[0];
  if(record?.k!==k)continue;
  const {value,peer}=record;
  if(!num(value)||!num(national.value))continue;
  const p=cmStatus(id,value,peer),n=cmStatus(id,value,national);
  const statuses=scope==='both'?[p,n]:[scope==='peer'?p:n];
  const side=stClassify(statuses);
  const {old,reason}=stEarlier(id,row,years,k);
  const trend=cmStatus(id,value,cmAgainst(id,old?.[1]));
  // Express each gap in units of the spread across all reporting prisons for that measure.
  // When both averages count, the smaller gap determines the rank.
  const map=cmDataFor(id)[t];
  const variance=national.contributors.reduce((sum,k)=>sum+(map.get(k)[1]-national.value)**2,0)/national.n;
  const spread=Math.sqrt(variance);
  const gaps=(scope==='both'?[peer,national]:[scope==='peer'?peer:national]).filter(s=>num(s.value)).map(s=>Math.abs(value-s.value));
  const score=spread>1e-9&&gaps.length?(side==='mixed'?Math.max(...gaps):Math.min(...gaps))/spread:0;
  results.push({id,t,row,value,peer,national,p,n,side,score,spread,trend,old,reason})
 }
 const ranks={};
 return results.sort((a,b)=>b.score-a.score||stLabel(a.id).localeCompare(stLabel(b.id))).map(x=>{
  ranks[x.side]=(ranks[x.side]||0)+1;
  return {...x,rank:ranks[x.side]}
 })
}
function stVisibility(items){
 const filter=x=>stFilter==='all'||x.trend===stFilter||stQuadrant(x)===stFilter;
 return Object.keys(stLabels).map(key=>{
  const rows=items.filter(x=>x.side===key&&filter(x));
  const limit=['strength','improve'].includes(key)?3:2;
  const shown=stExpanded||stFilter!=='all'?rows:rows.slice(0,limit);
  return {key,rows,shown}
 })
}
function stDescription(side){
 const basis=stScope==='both'?'both averages':stScope==='peer'?'the peer average':'the national average';
 if(side==='strength')return 'Better than '+basis;
 if(side==='improve')return 'Worse than '+basis;
 if(side==='partial')return 'No peer average available';
 return stScope==='both'?'The benchmarks differ or one is level':'Level with '+basis
}
function stCompare(x,key,title){
 const stats=x[key],state=key==='peer'?x.p:x.n;
 const name=`<span class="stMini">${title}</span>`,label=key==='peer'?'Peers':'National';
 if(!num(stats.value))return `<span class="stBench">${name}<small>No peer average</small></span>`;
 return `<span class="stBench">${name}<span class="stGap" data-verdict="${state}">${cmWords[state]}${state!=='equal'?' · '+cmGap(x.id,x.value,stats.value):''}</span><small><span class="stBenchLabel">${label}</span> ${fmt(x.id,stats.value,true)} · ${stats.n} sites</small><small>Median ${fmt(x.id,stats.median,true)}</small></span>`
}
function stMovement(x){
 const {id,trend,old,value,reason}=x;
 const label=stYears===1?'Year-on-year':'Over 3 years';
 const prior=old?`<small>From ${fmt(id,old[1],true)} · ${cmLabel(id,old[0])}</small>`:`<small>${esc(reason)}</small>`;
 const text=stTrendText[trend]+(['better','worse'].includes(trend)?' · '+cmGap(id,value,old[1]):'');
 return `<span class="stMovement"><span class="stMini">${label}</span>${cmTag(trend,text)}${prior}</span>`
}
function stLine(x){
 const {id,t,value,side,trend}=x;
 const period=cmLabel(id,t);
 return `<div class="stFinding"><button class="stCard" type="button" data-act="compareResult" data-v="${id}" data-t="${t}" data-side="${side}" data-trend="${trend}">
 <span class="stWhat"><b>${esc(stLabel(id))}</b><small>${period} · ${cmRuleText(id)}</small><small>${esc(cmBenchmarkLabel(id,t))}</small></span>
 <span class="stNow"><span class="stMini">Site result</span><b>${fmt(id,value)}</b></span>
 ${stCompare(x,'peer','vs peers')}${stCompare(x,'national','vs national')}${stMovement(x)}${ico('ChevronRight')}</button>
 <div class="stEvidence"><span>${cmContextCount(id,value,x.national)} nationally${x.n==='better'&&cmPosition(id,value,x.national)?.better>x.national.n/2?' · Most sites did better despite the favourable average':''}</span>
 ${btn('stCopy','Copy finding','ClipboardList','textlink',id,'Copy finding for '+stLabel(id))}</div></div>`
}
function stGroup(group){
 const {key,rows,shown}=group;
 if(!rows.length)return '';
 const label=key==='mixed'&&stScope!=='both'?'Level results':stLabels[key];
 const count=rows.length===shown.length?rows.length:shown.length+' of '+rows.length;
 return `<section class="stGroup" data-group="${key}"><div class="stBar">
 <h3>${label} <span>${count}</span></h3><span>${stDescription(key)}</span></div>
 ${shown.map(stLine).join('')}</section>`
}
function stMethods(young){
 return `<details class="stMethods"><summary>How the results are selected</summary>
 <p>Each row compares the same measure in the same reporting period. The peer average excludes this site. The national average counts every reporting prison or young offender institution on the current England and Wales register once, including this site. At least two numerical results are required for an average. Missing or withheld results never count as zero.</p>
 <p>${cmPeerMode==='historical'?'Each measure uses the MoJ group for the financial year when its reporting period ended. A missing year has no peer comparison.':cmPeerMode==='official'?'Peers are the fixed Ministry of Justice comparators for '+esc(cmFixedYear||cmYear)+'.':'Peers are other sites with the same combination of functions in the October 2026 register.'} ${young?'Youth results use youth custody measures. Small groups can make averages sensitive to a single site.':''}</p>
 <p>Averages describe a reporting prison. A pooled population rate would require compatible denominators. A few extreme values can shift a mean. Check the median and count of more favourable results before interpreting a strength. The trajectory groups use the current benchmark position and the change in the site’s own result. They do not imply a continuous trend or a previous benchmark position.</p>
 <p>With both benchmarks selected, a strength beats both averages and an area for improvement trails both. The smaller of the two gaps determines the order. With one benchmark selected, only that gap counts. Each gap is divided by the national standard deviation for that measure so different units can be compared. Mixed results are ordered by their larger gap.</p>
 <p>Only selected measures with a clear direction are included. The latest period must have a numerical result and end within 18 months of the most recent measure in this set. Sickness uses the workforce return where available, otherwise the annual performance return. Grades, costs, raw incident counts and overall scores are excluded. These comparisons are descriptive. They do not establish statistical significance or explain why results differ.</p>
 <p>Change compares this site's own result with the same reporting month one or three years earlier, where the definition is comparable. A change between two dates can include reversals in between. Percentage differences use percentage points (pp). Select a row for the full comparison and publication.</p></details>`
}
function stUnavailable(){
 const kind=A[selected].kind;
 const why=kind==='Historical'?'This is a historical reporting unit. Current peer groups do not describe it.':
  kind==='Combined'?'The data combines establishments. Choose an individual prison to see its strengths and areas for improvement.':
  kind==='STC'?'This secure training centre has no comparable group of secure training centres in the register.':
  'No current, comparable figures are available for these measures. Older returns are still available in the analysis sections.';
 return `<section class="panel stPanel" id="strengths"><h2>Strengths and areas for improvement</h2><p class="stNotice">${why}</p></section>`
}
function strengthPanel(){
 if(stSite!==selected)stReset();
 const items=stResults();
 if(!items.length)return stUnavailable();
 const groups=stVisibility(items),shown=groups.flatMap(g=>g.shown),matched=groups.flatMap(g=>g.rows);
 const young=A[selected].cohort==='Children';
 const prefs=`<select id="stPeers" aria-label="Similar prisons for overview">${options(cmPeerOptions(),cmPeerMode)}</select>`;
 const filters=[['all','All'],...Object.entries(stTrendText)].map(([key,word])=>{
  const count=items.filter(x=>key==='all'||x.trend===key).length;
  return `<button type="button" data-act="stFilter" data-v="${key}" aria-pressed="${stFilter===key}" ${count?'':'disabled'}><span>${word}</span> <b>${count}</b></button>`
 }).join('');
 const note=young?'Only a small number of young offender institutions report these measures. One site can materially affect the average.':
  cmPeerMode==='historical'?'Peer lists follow the financial year each period ends in. Missing lists leave gaps.':
  !cmOfficial.has(selected)&&cmPeerMode==='function'?'There is no current named MoJ group for this site. The peer average uses prisons with the same registered function.':'';
 const gaps=stFilter!=='all'?'':!items.some(x=>x.side==='strength'||x.side==='improve')?'No measures meet the criteria for a strength or an area for improvement with the selected benchmarks.':
  !items.some(x=>x.side==='strength')?'No measures meet the strength criteria for the selected benchmarks.':
  !items.some(x=>x.side==='improve')?'No measures meet the criteria for an area for improvement with the selected benchmarks.':'';
 const toggle=stFilter==='all'&&(stExpanded||matched.length>shown.length)?btn('stMore',stExpanded?'Show highlights':'Show all '+matched.length+' measures',stExpanded?'ChevronUp':'ChevronDown','btn'):'';
 return `<section class="panel stPanel" id="strengths" aria-labelledby="stTitle">
 <div class="stHead"><div><h2 id="stTitle">Strengths and areas for improvement</h2>
 <p>Largest relative gaps for ${esc(full(selected))}</p></div>
 <div class="stControls"><label>Rank against<select id="stScope">${options(Object.entries(stScopes),stScope)}</select></label><label>Similar prisons${prefs}</label></div></div>
 <div class="stFilters"><label>Change over<select id="stYears">${options([[1,'1 year'],[3,'3 years']],stYears)}</select></label><div role="group" aria-label="Filter by change">${filters}</div></div>
 ${note?`<p class="stNotice">${note}</p>`:''}
 ${stTrajectory(items)}<span id="stCopied" role="status"></span>
 ${gaps?`<p class="stNotice">${gaps}</p>`:''}
 <div class="stColumns" aria-hidden="true"><span>Measure and period</span><span>Site result</span><span>vs similar prisons</span><span>vs national average</span><span>${stYears===1?'Year-on-year':'Over 3 years'}</span><span></span></div>
 ${groups.map(stGroup).join('')||'<p class="stNotice">No measures match this filter. Select All to see the other results.</p>'}
 <div class="stFoot"><span role="status">${shown.length} of ${matched.length} measures · Select a row to compare sites</span><div class="row">${toggle}${btn('stExport','Export results','Download','btn')}</div></div>
 ${stMethods(young)}</section>`
}
// A shared evidence export keeps the dashboard and cross-site rankings identical.
function stCSV(groups,scope,years){
 const data=[['Establishment','Measure ID','Measure','Period','Unit','Site value','Direction','Ranked against','Group','Peer method','Peer mean','Peers reporting','Site minus peers','vs peers','National site mean','National sites reporting','Site minus national','vs national','Years back','Earlier period','Earlier value','Site change','Gap unit','Movement','Publication','Earlier publication','Peer source','Rank in group','National standard deviation','Scaled gap','Peer group year','Peer group size','Peer contributors','Peer median','National median','Peers more favourable','National more favourable','Peer percentile','National percentile','Reason for missing trend','Workbook','Worksheet','Earlier workbook','Earlier worksheet','Trajectory','Peer or role change','Benchmark workbooks']];
 const diff=(x,b)=>num(b)?+(x.value-b).toFixed(5):'';
 for(const {k,items} of groups)for(const x of items){
  const {id,t,old,peer,national}=x;
  const source=readingSource(id,x.row),prior=old?readingSource(id,old):null;
  const pp=cmPosition(id,x.value,peer),np=cmPosition(id,x.value,national);
  data.push([full(k),id,stLabel(id),readable(cmLabel(id,t)),M[id].unit,x.value,cmRuleText(id),stScopes[scope],stLabels[x.side],cmBenchmarkLabel(id,t),
   peer.value,peer.n,diff(x,peer.value),cmWords[x.p],national.value,national.n,diff(x,national.value),cmWords[x.n],years,
   old?readable(labelPeriod(id,old)):'',old?.[1],diff(x,old?.[1]),M[id].unit==='%'?'pp':M[id].unit,stTrendText[x.trend],source.publication,prior?.publication,cmPeerSource(id,t),
   x.rank,x.spread,x.score,cmGroupYear(id,t),peer.possible,peer.contributors.map(full).join(' | '),peer.median,national.median,pp?.better,np?.better,pp?.percentile,np?.percentile,x.reason,
   source.url,source.sheet,prior?.url,prior?.sheet,stQuadrants[stQuadrant(x)]?.[0],cmChanges(k,id,t),readingEditions(id,t).map(s=>s.url+' · '+s.sheet).join(' | ')])
 }
 return data
}
function stExport(){
 const items=stVisibility(stResults()).flatMap(group=>group.rows);
 exportCSV(stCSV([{k:selected,items}],stScope,stYears),selected+'-strengths-and-improvements')
}
function stRefresh(selector){
 const section=$('strengths');
 section.outerHTML=strengthPanel();
 document.querySelector(selector)?.focus({preventScroll:true})
}
function stAction(action,v){
 if(action==='stCopy'){stCopy(v);return}
 if(action==='stExport'){stExport();return}
 if(action==='stMore'){
  const current=new Set(Array.from(document.querySelectorAll('#strengths .stCard'),b=>b.dataset.v));
  stExpanded=!stExpanded;stRefresh('#strengths [data-act=stMore]');
  if(stExpanded){
   const first=Array.from(document.querySelectorAll('#strengths .stCard')).find(b=>!current.has(b.dataset.v));
   first?.focus({preventScroll:true});first?.scrollIntoView({block:'center'})
  }else stJump();
  return
 }
 if(action==='stFilter'){stFilter=stFilter===v?'all':v;stExpanded=false;stRefresh('#strengths [data-act=stFilter][aria-pressed=true]')}
}
document.addEventListener('change',e=>{
 const {id,value}=e.target;
 if(view!=='overview'||!['stPeers','stYears','stScope'].includes(id))return;
 if(id==='stPeers'){
  cmFixedYear='';cmUserMode=cmPeerMode=value;set('cmPeers',value);
  const facts=document.querySelector('.overviewFacts');
  if(facts)facts.outerHTML=overviewFacts(A[selected].cohort==='Children')
 }
 if(id==='stYears'){stYears=Number(value);stFilter='all'}
 if(id==='stScope')stScope=value;
 stExpanded=false;
 stRefresh('#'+id);if(id!=='stScope')obRefresh()
});

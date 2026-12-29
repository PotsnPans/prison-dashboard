// One common benchmark method, with each establishment's own peers and comparable history.
let ctInspected='',ctView='trajectory',ctRank='both',ctYears=1,ctAll=false,ctHidden=false,ctData=[];
const ctViews={trajectory:'Trajectory',gaps:'Biggest gaps',measures:'By measure'};
const ctBands={
 sustained:['Sustained strengths','Ahead and improving'],
 risk:['Emerging risks','Ahead but worsening'],
 priority:['Priority concerns','Behind and worsening'],
 recovery:['Positive recovery','Behind but improving'],
 strength:['Biggest strengths','Ahead of the benchmark'],
 improve:['Areas for improvement','Behind the benchmark']
};
function ctResults(keys){
 // Build each latest period once. Historical selections in the measure explorer are independent.
 const periods=new Map();
 for(const id of [...stAdult,...stYouth]){
  const t=M[id].slots.length-1;
  const item=cmPeriod(id,t,keys);
  item.bySite=new Map(item.records.map(r=>[r.k,r]));
  periods.set(id,item)
 }
 return keys.map(k=>{
  const items=stResults(k,ctRank,ctYears,periods);
  const groups={};
  for(const key of Object.keys(ctBands))groups[key]=items.filter(x=>x.side===key||stQuadrant(x)===key);
  const classified=items.filter(x=>x.side!=='partial');
  const empty=A[k].kind!=='Current'?A[k].kind==='Combined'?'Joint return':'Outside the current register':
    !items.length?'No comparable recent results':!classified.length?'No peer comparison':'';
  return {k,items,groups,empty,classified:classified.length}
 })
}
function ctHeading(site){
 const {k,groups,classified,empty}=site;
 const counts=empty?esc(empty):`<span class="ctPositive">${groups.strength.length} ${groups.strength.length===1?'strength':'strengths'}</span><span class="ctNegative">${groups.improve.length} to improve</span><span>${classified} assessed</span>`;
 return `<th scope="col" data-site="${esc(k)}"><b>${esc(full(k))}</b><small>${counts}</small></th>`
}
function ctFinding(site,x,byMeasure=false){
 const {id,t,value,trend,old,reason}=x;
 const key=stQuadrant(x)||x.side;
 const status=ctBands[key]?.[0]||stLabels[x.side];
 const short=({sustained:'Sustained strength',priority:'Priority concern',risk:'Emerging risk',recovery:'Positive recovery',strength:'Strength',improve:'To improve',mixed:'Mixed or level',partial:'Limited coverage'})[key];
 const movement=old?(trend==='equal'?'Unchanged':cmGap(id,value,old[1])):'No trend';
 const change=ctView==='gaps'&&old&&trend!=='equal'?stTrendText[trend]+' '+movement:movement;
 const prior=old?stTrendText[trend]+' from '+readable(fmt(id,old[1]))+' in '+readable(labelPeriod(id,old)):reason;
 const comparison=(label,stat)=>label+' '+(num(stat.value)?readable(fmt(id,stat.value))+' ('+stat.n+' reporting)':'unavailable');
 const title=[full(site.k),stLabel(id),readable(cmLabel(id,t)),readable(fmt(id,value)),status,cmRuleText(id),prior,comparison('Peers',x.peer),comparison('National',x.national),'Compare this period across all sites'].join(' · ');
 return `<button type="button" data-act="ctInspect" data-v="${esc(site.k+'|'+id)}" data-site="${esc(site.k)}" data-measure="${id}" data-band="${key}" data-trend="${trend}" aria-label="${esc(title)}" title="${esc(title)}">
 <span class="ctName">${byMeasure?short:esc(stLabel(id))}</span>
 <span class="ctNumbers"><b>${fmt(id,value)}</b><span data-verdict="${trend}">${change}</span></span>
 ${byMeasure?'':`<small>${cmLabel(id,t)}${!old?' · '+esc(reason):''}</small>`}
 </button>`
}
function ctCell(site,key){
 const matches=site.groups[key],limit=ctAll?matches.length:ctView==='gaps'?2:1;
 if(!matches.length)return `<td><span class="ctNone">${site.empty?'—':'None'}</span></td>`;
 const more=matches.length-limit;
 return `<td>${matches.slice(0,limit).map(x=>ctFinding(site,x)).join('')}
 ${more>0?btn('ctExpand','+'+more,'','ctMore','','Show all results including '+more+' more for '+full(site.k)+' · '+ctBands[key][0]):''}</td>`
}
function ctBody(){
 if(ctView==='measures'){
  const ids=[...new Set(ctData.flatMap(site=>site.items.map(x=>x.id)))];
  const countPriority=id=>ctData.filter(site=>site.groups.priority.some(x=>x.id===id)).length;
  const counts=new Map(ids.map(id=>[id,countPriority(id)]));
  ids.sort((a,b)=>counts.get(b)-counts.get(a)||stLabel(a).localeCompare(stLabel(b)));
  return ids.map(id=>{
   const label=stLabel(id)+(id==='wf_sickness'?' · workforce':id==='perf_sickness'?' · annual rating return':'');
   const t=M[id].slots.length-1;
   return `<tr><th scope="row"><b>${esc(label)}</b><small>${cmLabel(id,t)} · ${cmRuleText(id)}</small></th>${ctData.map(site=>{
    const x=site.items.find(x=>x.id===id);
    return `<td>${x?ctFinding(site,x,true):'<span class="ctNone" aria-label="No eligible reading">—</span>'}</td>`
   }).join('')}</tr>`
  }).join('')
 }
 const keys=ctView==='trajectory'?['sustained','risk','priority','recovery']:['strength','improve'];
 return keys.map(key=>`<tr data-group="${key}"><th scope="row"><b>${ctBands[key][0]}</b><small>${ctBands[key][1]}</small></th>${ctData.map(site=>ctCell(site,key)).join('')}</tr>`).join('')
}
function ctCommon(){
 // Show the most frequent shared priority, preserving the distinction between missing data and zero.
 const counts=new Map(),scores=new Map();
 for(const site of ctData)for(const x of site.groups.priority){
  counts.set(x.id,(counts.get(x.id)||0)+1);scores.set(x.id,(scores.get(x.id)||0)+x.score)
 }
 const choices=[...counts].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]||scores.get(b[0])-scores.get(a[0])).slice(0,3);
 if(!choices.length)return '';
 return `<div class="ctCommon"><strong>Top shared priorities</strong>${choices.map(([id,n])=>{
  const first=ctData.find(s=>s.groups.priority.some(x=>x.id===id));
  const possible=ctData.filter(s=>s.items.some(x=>x.id===id&&x.old&&x.side!=='partial')).length;
  return btn('ctInspect',esc(stLabel(id))+' <b>'+n+' of '+possible+' sites</b>','ChevronRight','',first.k+'|'+id)
 }).join('')}</div>`
}
function ctPanel(keys){
 const heading=`<h2 id="ctTitle">Performance trajectory</h2>`;
 const fold=`<button type="button" class="btn ctFold" data-act="ctFold" aria-expanded="${!ctHidden}">${ico(ctHidden?'ChevronDown':'ChevronUp')}${ctHidden?'Show':'Hide'}</button>`;
 const open=`<section class="panel ctPanel" id="cmTrajectory" aria-labelledby="ctTitle" tabindex="-1">`;
 if(ctHidden){ctData=ctInspected?ctResults(keys):[];return open+`<div class="ctHead">${heading}${fold}</div></section>`}
 ctData=ctResults(keys);
 const any=ctData.some(s=>s.items.length);
 const views=Object.entries(ctViews).map(([key,label])=>`<button type="button" data-act="ctView" data-v="${key}" aria-pressed="${ctView===key}" class="${ctView===key?'on':''}">${label}</button>`).join('');
 const controls=`<div class="ctSettings">
 <label>Rank against<select id="ctRank">${options(Object.entries(stScopes),ctRank)}</select></label>
 <label>Change over<select id="ctYears">${options([[1,'1 year'],[3,'3 years']],ctYears)}</select></label>
 <label>Similar prisons<select id="ctPeerMode">${options(cmPeerOptions(),cmPeerMode)}</select></label>
 <div class="ctArrows">${iconbtn('ctScroll','ChevronRight','Previous establishments','-1')}${iconbtn('ctScroll','ChevronRight','Next establishments','1')}</div></div>`;
 const canExpand=ctView!=='measures'&&ctData.some(site=>Object.keys(ctBands).some(key=>
  ctView==='trajectory'?Object.hasOwn(stQuadrants,key)&&site.groups[key].length>1:['strength','improve'].includes(key)&&site.groups[key].length>2));
 const note=ctView==='trajectory'?'Top result per group. Headline counts also include unchanged results and those without a trend.':
  ctView==='gaps'?'Largest benchmark gaps, including unchanged results and those without comparable history.':
  'Shared priority concerns appear first. A dash means there is no eligible result for this measure.';
 const missing=ctRank!=='national'&&ctData.some(site=>site.items.some(x=>x.side==='partial'));
 const help=missing?'Some measures have no comparable peer average. Choose the national average to assess those with national coverage.':'';
 const body=any?`<div id="ctScroll" role="region" tabindex="0" aria-label="Performance by establishment">
 <table class="ctGrid" style="--sites:${keys.length}"><thead><tr><th scope="col">${ctView==='measures'?'Measure':'Performance'}</th>${ctData.map(ctHeading).join('')}</tr></thead>
 <tbody>${ctBody()}</tbody></table></div>${ctCommon()}`:noData('No eligible results','Choose a current prison with recent comparable measures. Joint and historical units are excluded.');
 return open+`<div class="ctHead">${heading}<div class="segment" role="group" aria-label="Trajectory view">${views}</div>${fold}</div>
 ${controls}<p class="ctIntro">Latest published period per measure. ${note} Select a result to compare the same period across sites.</p>
 ${body}${help?'<p class="ctWarn">'+help+'</p>':''}
 <div class="ctFoot"><div class="row">${canExpand?btn('ctExpand',ctAll?'Show highlights':'Show all results',ctAll?'ChevronUp':'ChevronDown','btn'):''}
 ${any?btn('ctExport','Trajectory CSV','Download','btn'):''}${btn('ctCopy','Copy link','ClipboardList','btn')}<small id="ctCopied" role="status"></small></div>
 ${btn('ctFocus','Compare one measure','ArrowDown','textlink')}</div>
 <details class="ctNotes"><summary>How to read this comparison</summary>
 <p>Each establishment uses the same rules as its Overview. The latest result for each measure is compared with the selected averages. With both selected, it must beat both to count as a strength or trail both to count as an area for improvement. The smaller absolute gap sets the rank after division by the national standard deviation. These are descriptive comparisons.</p>
 <p>Changes are signed differences from the same site's result ${ctYears===1?'one year':'three years'} earlier. Green means improvement and red means deterioration. A fall can be favourable. Percentages change in percentage points (pp). The four trajectory groups require a comparable change and a clear benchmark position. Use Biggest gaps for strengths and improvement areas with no movement or missing history. By measure also shows mixed and limited results.</p>
 <p>Each site has its own peers. ${cmPeerMode==='historical'?'The named MoJ group comes from the financial year when each measure ends.':cmPeerMode==='official'?'The fixed list uses the '+esc(cmFixedYear||cmYear)+' MoJ groups.':'Peers share the same registered function.'} The national mean counts each reporting prison once. Youth and adult measures are assessed separately. Shared priorities count sites behind and worsening among those with a comparable position and change for that measure. The single measure period and table filters below do not affect this panel. The CSV includes every eligible result.</p></details></section>`
}
// Keep the establishment order and reference stable when following another column.
function ctInspection(item){
 const r=item.records.find(r=>r.k===ctInspected);
 if(!r||!num(r.value)||ctInspected===selected)return '';
 const x=ctData.find(s=>s.k===r.k)?.items.find(x=>x.id===item.id&&x.t===item.t);
 if(!x)return '';
 const stat=(label,stats,status)=>`<span>${label} <b>${num(stats.value)?fmt(item.id,stats.value):'—'}</b> ${cmTag(status)}</span>`;
 return `<div class="ctInspection"><strong>${esc(full(r.k))} · ${fmt(item.id,r.value)}</strong>
  ${stat('Peers',r.peer,x.p)}${stat('National',item.national,x.n)}
  <span>${x.old?cmTag(x.trend,stTrendText[x.trend]+' · '+cmGap(item.id,r.value,x.old[1]))+' from '+fmt(item.id,x.old[1])+' in '+labelPeriod(item.id,x.old):esc(x.reason)}</span>
  ${btn('cmFirst','Make reference','','textlink',r.k,'Make '+full(r.k)+' the reference')}</div>`
}
function ctArrowState(){
 const scroller=$('ctScroll'),arrows=document.querySelector('.ctArrows');
 if(!arrows)return;
 const end=scroller?scroller.scrollWidth-scroller.clientWidth:0;
 arrows.hidden=end<2;
 arrows.firstElementChild.disabled=!scroller||scroller.scrollLeft<1;
 arrows.lastElementChild.disabled=!scroller||scroller.scrollLeft>end-1
}
const ctResize=new ResizeObserver(ctArrowState);
function ctWatch(){
 ctResize.disconnect();
 const scroller=$('ctScroll');
 if(scroller){
  ctResize.observe(scroller);
  scroller.addEventListener('scroll',ctArrowState,{passive:true})
 }
 ctArrowState()
}
function ctRender(target){
 const prev=$('ctScroll'),left=prev?.scrollLeft||0;
 $('cmTrajectory').outerHTML=ctPanel(cmSites());
 if($('ctScroll'))$('ctScroll').scrollLeft=left;
 ctWatch();
 const el=document.querySelector(target)||$('cmTrajectory');
 el.focus({preventScroll:true})
}
function ctAction(act,v){
 const scroller=$('ctScroll');
 if(act==='ctScroll'){
  const cell=scroller?.querySelector('thead th[data-site]');
  if(cell)scroller.scrollBy({left:Number(v)*cell.getBoundingClientRect().width,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  return
 }
 if(act==='ctView'){ctView=v;ctAll=false;ctRender('#cmTrajectory [data-act=ctView][aria-pressed=true]')}
 if(act==='ctFold'){ctHidden=!ctHidden;ctRender('.ctFold')}
 if(act==='ctExpand'){ctAll=!ctAll;ctRender('#cmTrajectory .ctFoot [data-act=ctExpand]');$('cmTrajectory').scrollIntoView({block:'start'})}
 if(act==='ctExport')exportCSV(stCSV(ctData,ctRank,ctYears),'prison-trajectories-'+ctData.length+'-sites-'+ctYears+'y');
 if(act==='ctCopy')cmCopyLink('ctCopied');
 if(act==='ctBack'){
  if(ctHidden){ctHidden=false;ctRender('#cmTrajectory')}
  $('cmTrajectory').focus({preventScroll:true});$('cmTrajectory').scrollIntoView({block:'start'})
 }
 if(act==='ctInspect'||act==='ctFocus'){
  if(act==='ctFocus'&&ctInspected){ctInspected='';render()}
  if(act==='ctInspect'){
   const [site,id]=v.split('|'),x=ctData.find(s=>s.k===site)?.items.find(x=>x.id===id);
   if(!x)return;
   const left=scroller.scrollLeft,top=scroller.scrollTop;
   ctInspected=site;cmActive=id;cmPeriodIndex=x.t;render();
   $('ctScroll').scrollLeft=left;$('ctScroll').scrollTop=top;
  }
  $('cmFocus').scrollIntoView({block:'start'});$('cmMetric').focus({preventScroll:true})
 }
}
document.addEventListener('change',e=>{
 if(view!=='compare')return;
 const {id,value}=e.target;
 if(id==='ctYears')ctYears=Number(value);
 else if(id==='ctRank')ctRank=value;
 else if(id==='ctPeerMode'){cmFixedYear='';cmPeerMode=cmUserMode=value;set('cmPeers',value)}
 else return;
 if(id==='ctPeerMode'||ctInspected){
  const left=$('ctScroll')?.scrollLeft||0;
  render();if($('ctScroll'))$('ctScroll').scrollLeft=left;
  $(id).focus({preventScroll:true});return
 }
 ctRender('#'+id)
});

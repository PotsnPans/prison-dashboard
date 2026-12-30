// Explore a common source window across the register. Joint and historical returns
// remain available as a separate list and never enter the current-register statistics.
let dxFrom='',dxStart=0,dxChosen=new Set();
function dxUsable(id,v){
 return num(v)||typeof v==='string'&&!!v.trim()&&!symbolLabel(id,v)&&v!=='Not available'
}
function dxSerialize(p){
 if(dxKind)p.set('type',dxKind);
 if(!dxMetric)return;
 p.set('metric',dxMetric);
 const s=M[dxMetric].slots[dxPeriod];
 p.set('day',s[0]);p.set('period',s[1]);
 if(M[dxMetric].slots.some(x=>x!==s&&x[0]===s[0]&&x[1]===s[1])){
  p.set('edition',F[s[2]][7]);p.set('sheet',s[3]||'')
 }
 if(dxFrom)p.set('from',dxFrom);
 if(dxStart)p.set('start',dxStart);
 if(dxChosen.size)p.set('pick',[...dxChosen].join(','))
}
let dxWarning='';
function dxRestore(p){
 dxKind=Object.hasOwn(dxTypes,p.get('type'))?p.get('type'):'';
 dxMetric=Object.hasOwn(M,p.get('metric'))?p.get('metric'):'';
 dxFrom=p.get('from')||'';dxStart=Math.max(0,parseInt(p.get('start'))||0);
 dxChosen=new Set();dxWarning='';
 if(!dxMetric)return;
 const slots=M[dxMetric].slots;
 const choices=slots.map((s,t)=>({s,t})).filter(({s})=>s[0]===p.get('day')&&s[1]===p.get('period')&&
   (!p.has('edition')||(F[s[2]][7]===p.get('edition')&&(s[3]||'')===p.get('sheet'))));
 if(p.has('day')&&choices.length!==1)dxWarning='That reporting window is unavailable. The latest period is shown.';
 const localVisit=!p.has('day')&&vmVisits(dxMetric)?rows(dxMetric).findLast(q=>q[1]!=null):null;
 dxPeriod=choices.length===1?choices[0].t:localVisit?.[0]??slots.length-1;
 const available=cmDataFor(dxMetric)[dxPeriod];
 dxChosen=new Set(cmUnique((p.get('pick')||'').split(',')).filter(k=>num(available.get(k)?.[1])))
}
function dxSpread(id,stats,siteValue){
 if(stats.grades){
  return `<div class="dxGrades">${stats.bins.map((count,i)=>`<div><b>${number(count)}</b> ${esc(assessment(id,i+1)||'Grade '+(i+1))}${proportionBar(100*count/stats.n)}</div>`).join('')}</div>`
 }
 if(!num(stats.median)||stats.n<3)return '';
 const low=stats.values[0],high=stats.values.at(-1);
 if(low===high)return `<p class="dxGuide">All reporting sites recorded ${fmt(id,low)}.</p>`;
 const bins=Array.from({length:Math.min(44,Math.max(7,Math.round(Math.sqrt(stats.n)*3)))},()=>[]);
 const pos=v=>100*(v-low)/(high-low);
 for(const v of stats.values)bins[Math.min(bins.length-1,Math.floor(bins.length*pos(v)/100))].push(v);
 const peak=Math.max(...bins.map(b=>b.length));
 const marked=num(siteValue)&&siteValue>=low&&siteValue<=high;
 const pin=(x,name)=>`<i class="${name}" style="left:${pos(x)}%"></i>`;
 return `<div class="dxSpread"><div class="between"><strong>Distribution of reported values</strong>
 <span><i class="dxMid"></i>Median ${marked?'<i class="dxPin"></i>'+esc(full(selected)):''}</span></div>
 <div class="dxBins" role="img" aria-label="Number of establishments by value, from ${fmt(id,low)} to ${fmt(id,high)}. Median ${fmt(id,stats.median)}.">
 ${bins.map(b=>`<b style="height:${100*b.length/peak}%" title="${b.length} sites${b.length?' · '+fmt(id,b[0])+(b.length>1?' to '+fmt(id,b.at(-1)):''):''}"></b>`).join('')}
 ${pin(stats.median,'dxMid')}${marked?pin(siteValue,'dxPin'):''}</div>
 <div class="between"><small>${fmt(id,low)}</small><small>${fmt(id,high)}</small></div></div>`
}
function dxCanCompare(id){
 return !id.startsWith('reoff_')&&!['date','text'].includes(M[id].unit)
}
function dxBreakdown(id,map,group){
 // The exceptional assessment years published categories in place of grades.
 if(M[id].unit!=='rating'||group.n)return '';
 const counts=new Map();
 for(const k of cmCurrent){
  const v=map.get(k)?.[1];
  if(dxUsable(id,v))counts.set(v,(counts.get(v)||0)+1)
 }
 if(!counts.size||counts.size>6)return '';
 const n=[...counts.values()].reduce((a,b)=>a+b,0);
 return `<div class="dxGrades">${[...counts].map(([v,c])=>`<div><b>${number(c)} of ${number(n)}</b>${esc(v)}${proportionBar(100*c/n)}</div>`).join('')}</div>`
}
function dxEstate(id,t){
 const official=cmOfficialFigure(id,t);
 if(!num(official?.value))return '';
 const basis=id==='occupancy'?'Uses total population and operational capacity after the operating margin.':'Uses the share of people in crowded accommodation across the estate.';
 return `<p class="dxOfficial">${ico('Scale')}<strong>England and Wales · ${fmt(id,official.value)}</strong><span>${basis} The site mean gives each prison equal weight.</span>${evSourceLink(official.source,'National source')}</p>`
}
function dxSide(id,v,reference){
 if(!num(v)||!num(reference))return '';
 const display=n=>Math.round((n+Number.EPSILON)*(M[id].unit==='£'?1:100));
 const d=display(v)-display(reference);
 return d<0?'lower':d>0?'higher':'equal'
}
function dxLandscape(){
 cmSetup();
 const id=dxMetric,m=M[id],s=m.slots[dxPeriod],map=cmDataFor(id)[dxPeriod];
 const group=cmGroupStats(id,map,cmCurrent),isText=['text','date'].includes(m.unit),cohort=cmCohort(selected);
 const neutral=id.startsWith('reoff_')||isText||group.incomplete||m.unit==='rank';
 const r=map.get(selected),v=r?.[1],value=num(v)&&A[selected].kind==='Current'?v:null;
 const shown=cmCurrent.filter(k=>dxUsable(id,map.get(k)?.[1])).length;
 const otherCount=[...map.keys()].filter(k=>A[k].kind!=='Current'&&map.get(k)?.[1]!=null).length;
 const dates=new Set(),duplicates=new Set();
 for(const [day,name] of m.slots){const key=day+'|'+name;if(dates.has(key))duplicates.add(key);dates.add(key)}
 const entries=m.slots.map((slot,t)=>{
  const records=cmDataFor(id)[t],dup=duplicates.has(slot[0]+'|'+slot[1]);
  const suffix=dup||vmVisits(id)?' · '+[...records.keys()].slice(0,2).map(full).join(' / '):cmEventLog(id)?' · '+[...records.values()].filter(r=>r[1]!=null).length+' entries':'';
  return [t,readable(cmLabel(id,t))+suffix]
 }).reverse();
 const tile=(label,val,desc)=>`<div><small>${label}</small><strong>${val}</strong><small>${desc}</small></div>`;
 const split=!r&&id.startsWith('perf_cost')&&rows(id).some(q=>q[0]===dxPeriod&&handover(id,q,selected));
 const limited=vmVisits(id)||cmEventLog(id)||id.includes('_youth_');
 const summary=tile(esc(full(selected)),r?readValue(id,r):'—',split?'Split operator year · See History':r?.[1]!=null?(dxUsable(id,v)?esc(A[selected].kind)+' · '+cmLabel(id,dxPeriod):'Source code · '+esc(v)):'No return in this period')+
  tile('Current sites reporting',limited?shown:shown+' of '+cmCurrent.length,limited?(vmVisits(id)?'Separate visits on different dates':cmEventLog(id)?'Only entries in the event log':'Youth custody only'):isText?'Includes published text and dates':group.n!==shown?number(group.n)+' numeric · '+number(shown-group.n)+' descriptive':shown===cmCurrent.length?'All current sites reported':number(cmCurrent.length-shown)+' without usable data')+
  (!neutral&&num(group.value)?tile('Site mean',fmt(id,group.value),'Each reporting site counts once')+tile('Median',fmt(id,group.median),'Middle of the distribution'):
   group.grades?tile('Median grade',cmBandText(group),'Middle grade or pair of grades'):
   tile('Other reporting units',otherCount,'Outside the current register'));
 const sorts=[['','Selected site first'],['alpha','Name A–Z']];
 if(!neutral&&!cmCategory(id)&&group.n>1)sorts.push(['high','Highest values first'],['low','Lowest values first']);
 const views=[['published','Published entries'],['current','All current sites'],...(cohort?[['similar','Same function']]:[]),['missing','No numeric or usable entry'],['other','Joint and other units']];
 const pub=readingSource(id,[dxPeriod]),categories=dxBreakdown(id,map,group);
 let position='';
 if(!neutral&&num(value)&&group.n>=3&&(num(group.value)||group.grades)){
  const others=cmCurrent.filter(k=>k!==selected).map(k=>dxSide(id,map.get(k)?.[1],value));
  const parts=[['lower','lower'],['equal','the same'],['higher','higher']].map(([key,label])=>{
   const n=others.filter(x=>x===key).length;
   if(n)views.push([key,label.charAt(0).toUpperCase()+label.slice(1)+' · '+n+' other sites']);
   return number(n)+' '+label
  });
  position=`<p class="dxGuide">Other current sites compared with ${esc(full(selected))} at the precision shown · ${parts.join(' · ')}</p>`
 }
 const foot=categories?'These are published categories. There is no numerical grade for this period.':vmVisits(id)?'Each visit has its own date. Choose another visit to see a different return.':cmEventLog(id)&&group.incomplete?'An event log can omit sites. A blank entry does not confirm zero incidents.':isText||m.unit==='rank'?'Source records are listed without an average.':id.startsWith('reoff_')?'Cohorts and follow-up differ. These records are for inspection only.':
  group.incomplete?'Group averages are unavailable for '+group.reason.toLowerCase()+'.':
  !group.grades&&!num(group.value)?'There are too few comparable numeric entries for an average.':'Benchmarks use reporting sites on the current register. Filters below only change the list and CSV.';
 return `<div class="titlebar"><div><h1>Across sites</h1><p class="meta">${esc(m.group)} · England and Wales</p></div>
  <div class="row">${btn('dxClose','Find data','ArrowLeft','btn')}${btn('find',esc(full(selected)),'MapPin','btn')}</div></div>
 <section class="panel dxSnapshot"><div class="dxHead"><div><h2>${esc(m.label)}</h2><span>${cmLabel(id,dxPeriod)}</span></div>
 <label>Reporting period<select id="dxWhen">${options(entries,dxPeriod)}</select></label></div>
 ${dxWarning?'<p role="alert">'+esc(dxWarning)+'</p>':''}
 <div class="dxTiles">${summary}</div>${categories||(neutral?'':dxSpread(id,group,value))}${position}${dxEstate(id,dxPeriod)}
 <p class="dxGuide">${esc(foot)} ${evSourceLink(sourceUrl(s[2]),pub.sheet||'Source file')} · ${evSourceLink(pub.publication,'Publication')}</p>
 ${editionNote(id,dxPeriod)}${costCaution(id,dxPeriod,[selected],group)}
 <details><summary>Definition and coverage</summary><p class="dxGuide">${esc(m.note)} Only individual numerical returns enter the mean and median. Joint and historical units, incomplete event logs, separate visits and split operator years do not enter these figures. A missing record does not imply zero.</p></details></section>
 <section class="panel dxList">${miniHead('Establishment returns','All rows use the period selected above. Open History to see the complete series.',dxCanCompare(id)?'<div id="dxBasket" class="row"></div>':'')}
 <div class="filters">${field('query','Filter by prison, place or operator',term)}
 <select id="filter" aria-label="Coverage">${options(views,'published')}</select>
 <select id="sort" aria-label="Order results">${options(sorts,'')}</select></div><div id="results"></div></section>`
}
function dxBasket(){
 if(!$('dxBasket'))return;
 $('dxBasket').innerHTML=(dxChosen.size?btn('dxClear','Clear','','textlink'):'')+
  `<button type="button" data-act="dxCompare" class="btn primary" ${dxChosen.size<2?'disabled':''}>${ico('GitCompareArrows')}${dxChosen.size?'Compare '+dxChosen.size+' selected':'Select sites to compare'}</button>`
}
function dxCompare(){
 const keys=[...dxChosen];if(keys.length<2)return;
 cmSetup();cmSelection=keys;cmAutomatic=false;selected=keys[0];compare=keys[1];cmActive=dxMetric;cmSort='chosen';
 go('compare',dxPeriod);navSection='cmFocus';$('cmFocus').scrollIntoView({block:'start'});$('cmMetric').focus({preventScroll:true});navRecord(true)
}
function dxLandscapeRows(){
 const id=dxMetric,t=dxPeriod,m=M[id],map=cmDataFor(id)[t],record=['text','date'].includes(m.unit),compare=dxCanCompare(id);
 const f=filter||'published',data=[];
 for(const k of Object.keys(A)){
  const current=A[k].kind==='Current',r=map.get(k),val=r?.[1],n=num(val);
  const split=!r&&id.startsWith('perf_cost')&&rows(id,k).some(q=>q[0]===t&&handover(id,q,k));
  const published=val!=null||split;
  if(f==='published'?!published:f==='other'?(current||!published):!current)continue;
  if(f==='missing'&&dxUsable(id,val))continue;
  if(f==='similar'&&cmCohort(k)!==cmCohort(selected))continue;
  if(['lower','equal','higher'].includes(f)&&(k===selected||dxSide(id,val,map.get(selected)?.[1])!==f))continue;
  if(!has(searchName(k),term))continue;
  const before=n&&!id.startsWith('reoff_')&&!/^wf_(survey|hmip)_/.test(id)?previous(id,r,k):null;
  const source=readingSource(id,r||[t]);
  const status=val!=null?code(id,val):split?'Split operator year':'No return';
  data.push({k,r,val,n,before,source,status,split})
 }
 data.sort((a,b)=>{
  if(!order&&(a.k===selected||b.k===selected))return Number(b.k===selected)-Number(a.k===selected);
  if(order==='high'||order==='low'){
   if(a.n!==b.n)return Number(b.n)-Number(a.n);
   if(a.n&&a.val!==b.val)return (a.val-b.val)*(order==='low'?1:-1)
  }
  return byName(a.k,b.k)
 });
 rowsExport=[['Establishment','Unit type','Measure','Period','Period end','Result as supplied','Unit','Reading','Earlier period','Earlier value','Change','Change unit','File URL','Worksheet','Publication','Definition']];
 for(const {k,r,val,before,source,status} of data){
  const change=num(before?.[1])?+(val-before[1]).toFixed(5):'';
  rowsExport.push([full(k),A[k].kind,m.label,readable(cmLabel(id,t)),m.slots[t][0],val,m.unit,readable(status),before?readable(labelPeriod(id,before)):'',before?.[1],change,m.unit==='%'?'pp':m.unit,r?source.url:'',r?source.sheet:'',source.publication,m.note])
 }
 const max=Math.max(0,...data.filter(x=>x.n).map(x=>Math.abs(x.val)));
 const showBar=max>0&&!record&&!cmCategory(id)&&!id.startsWith('reoff_')&&!/^wf_(survey|hmip)_/.test(id)&&!data.some(x=>x.n&&x.val<0);
 $('results').innerHTML=`<p class="dxGuide" role="status">${data.length} units · ${esc(readable(cmLabel(id,t)))}${showBar?' · Bar lengths use the largest visible value':''}</p>`+paginate(data,subset=>{
  if(!subset.length)return noData('No matching returns',cmEventLog(id)?'Check the number of entries beside each period. An empty log does not confirm zero incidents.':'Change the period, clear your search or include other reporting units.');
  return subset.map(({k,r,val,n,before,source,status,split})=>{
   const mark=compare&&n?`<input type="checkbox" data-dx-pick="${esc(k)}" aria-label="Compare ${esc(full(k))}" ${dxChosen.has(k)?'checked':''}>`:'';
   const history=r||split?btn('dxSite','History','History','textlink',k+'|'+id,'View full history for '+full(k)):'';
   const amount=n?readValue(id,r):status;
   return `<div class="dxReturn${k===selected?' dxSelected':''}"><div>${mark}<div><b>${esc(full(k))}</b><small>${esc(A[k].kind==='Current'?A[k].cohort||'Current':A[k].kind)}</small></div></div>
   <div><strong>${amount}</strong>${n&&showBar?proportionBar(100*val/max):''}</div>
   <div>${num(before?.[1])?changeLabel(id,val,before[1])+'<small>vs '+labelPeriod(id,before)+'</small>':''}</div>
   <div class="row">${history}${r?evSourceLink(sourceUrl(slot(id,r)[2]),'File'):''}</div></div>`
  }).join('')
 });
 dxBasket()
}
document.addEventListener('change',e=>{
 if(view!=='explore'||!dxMetric)return;
 if(e.target.id==='dxWhen'){
  dxPeriod=+e.target.value;dxChosen.clear();dxWarning='';page=0;render(new URLSearchParams({filter,sort:order,q:term}));$('dxWhen').focus({preventScroll:true});
 }else if(e.target.dataset.dxPick){
  const k=e.target.dataset.dxPick;
  if(e.target.checked)dxChosen.add(k);else dxChosen.delete(k);
  dxBasket();navRecord()
 }
});

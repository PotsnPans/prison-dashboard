
// Present cost components only where the underlying accounts cover the same period.
let costBasis='overall';
const costIds={overall:['Overall spending','perf_cost_overall','perf_cost_direct'],prisoner:['Per prisoner','perf_cost_prisoner','perf_cost_prisoner_direct','perf_cost_population'],place:['Per place','perf_cost_place','perf_cost_place_direct','perf_cost_cna']};
function costFigure(id,r,body,cls=''){
 return `<button type="button" data-act="detail" data-v="${id}" class="${cls}" title="${esc(M[id].label)} · ${period(id,r)} · View history and source">${body}</button>`;
}
function costSeries(basis){
 const [,total,direct,denom]=costIds[basis];
 return rows(total).filter(r=>num(r[1])&&!handover(total,r,selected)).map(r=>{
  const [day,p,source]=slot(total,r);
  const align=id=>id&&rows(id).findLast(q=>{
    const d=slot(id,q);
    return d[0]===day&&d[1]===p&&d[2]===source&&num(q[1])&&!handover(id,q,selected)
  });
  const sub=align(direct),count=align(denom);
  return {day,p,total,r,sub,count,direct,denom,amount:r[1],part:sub?.[1],old:previous(total,r)};
 }).reverse();
}
function costBreakdown(v){
 return num(v.part)&&v.amount>0&&v.part>=0&&v.part<=v.amount&&(!v.denom||v.count?.[1]>0)
}
function spendSplit(v,peak){
 if(!costBreakdown(v)||!peak)return '';
 return `<span class="acTrack" aria-hidden="true"><i style="width:${v.part*100/peak}%"></i><i style="width:${(v.amount-v.part)*100/peak}%"></i></span>`;
}
function costAnalysis(){
 const v=costSeries('overall')[0];
 if(!v)return {};
 const {amount,part,p,total,r,direct,sub}=v;
 const change=num(v.old?.[1])?`<small>${changeLabel(total,amount,v.old[1])} since ${period(total,v.old)}</small>`:'';
 const split=costBreakdown(v)?`${spendSplit(v,amount)}
  ${costFigure(direct,sub,`<span><i class="acChip"></i>Direct costs · ${number(100*part/amount,1)}%</span><b>${fmt(direct,part)}</b>`,'acLine')}
  <div class="acLine"><span><i class="acChip other"></i>Allocated costs · ${number(100*(amount-part)/amount,1)}%</span><b>${fmt(total,amount-part)}</b></div>`:'';
 const unitCards=['prisoner','place'].map(b=>{
  const q=costSeries(b).find(item=>item.day===v.day&&item.p===p);
  if(!q)return '';
  const desc=b==='prisoner'?'Annual average population':'Certified normal accommodation';
  const base=q.count?costFigure(q.denom,q.count,`<span>${desc}</span><b>${fmt(q.denom,q.count[1])}</b>`,'acLine acDenom'):'';
  const annual=num(q.old?.[1])&&q.old[1]>0&&q.amount>0?`<small>${changeLabel(q.total,q.amount,q.old[1])} since ${period(q.total,q.old)}</small>`:'';
  return `<div class="acUnit">${costFigure(q.total,q.r,`<span>${costIds[b][0]}</span><b>${q.count?.[1]===0?'No population base':fmt(q.total,q.amount)}</b>${annual}`,'acUnitValue')}${base}${q.sub?costFigure(q.direct,q.sub,'<span>Direct costs only</span><b>'+fmt(q.direct,q.part)+'</b>','acLine acDenom'):''}</div>`;
 }).join('');
 const cards=`<div class="acPair"><section class="panel">${miniHead(pastReturn(total)?'Historical expenditure':'Annual expenditure',p)}
 ${costFigure(total,r,`<strong>${fmt(total,amount)}</strong>${change}`,'acTotal')}${split}
 <p class="note">Allocated costs are the difference between overall and direct spending. All amounts are in cash terms.</p></section>
 ${unitCards?`<section class="panel">${miniHead('How unit costs are calculated',p)}${unitCards}<p class="note">The same spending is divided by people or by places. These figures use annual cost returns.</p></section>`:''}</div>`;
 return {cards,ledger:`<section id="costHistory" class="panel">${costLedger()}</section>`};
}
function costLedger(){
 const basis=costBasis,options=Object.keys(costIds).filter(k=>costSeries(k).length);
 const key=options.includes(basis)?basis:options[0];
 const entries=costSeries(key);
 const pick=`<div class="segment" role="group" aria-label="Cost basis">${options.map(k=>`<button data-act="costBasis" aria-pressed="${key===k}" data-v="${k}" class="${key===k?'on':''}">${k==='overall'?'Total':costIds[k][0]}</button>`).join('')}</div>`;
 const peak=Math.max(...entries.filter(costBreakdown).map(v=>v.amount),0);
 const line=v=>{
  const good=costBreakdown(v),split=good?spendSplit(v,peak):'<span></span>';
  const sub=v.sub?costFigure(v.direct,v.sub,fmt(v.direct,v.part)):'<span>—</span>';
  const base=v.denom?(v.count?costFigure(v.denom,v.count,fmt(v.denom,v.count[1])):'<span>—</span>'):'';
  return `<div class="acRow"><span>${esc(v.p)}</span>${split}${sub}<span>${good?fmt(v.total,v.amount-v.part):'—'}</span>${costFigure(v.total,v.r,`<b>${fmt(v.total,v.amount)}</b>`)}${base}</div>`;
 };
 const header=`<div class="acRow acHeader"><span>Year</span><span></span><span><i class="acChip"></i>Direct</span><span><i class="acChip other"></i>Allocated</span><span>Overall</span>${key==='overall'?'':`<span>${key==='place'?'Places':'People'}</span>`}</div>`;
 const more=entries.length>5?`<details><summary>Earlier years (${entries.length-5})</summary>${entries.slice(5).map(line).join('')}</details>`:'';
 const excluded=rows(costIds[key][1]).some(r=>handover(costIds[key][1],r,selected));
 return `${miniHead('Spending history','Select a basis to compare direct and allocated spending.',pick)}
 <div class="acLedger ${key==='overall'?'':'withBase'}">${header}${entries.slice(0,5).map(line).join('')}${more}</div>
 <p class="note">Bars use the largest complete amount in this history. Changes in contracts, population and inflation can affect costs.${excluded?' Split operator years are shown only in the underlying records.':''}</p>`;
}

// Scores are ordinal. Keep visit dates separate from the performance assessment year.
function inspectionAnalysis(ids){
 const scores=(prefix)=>ids.filter(k=>k.startsWith(prefix)).sort((a,b)=>{
  const index=k=>['safety','respect','care','activity','release','resettlement'].indexOf(k.slice(prefix.length));
  return index(a)-index(b);
 });
 function matrix(keys,annual){
  const dates=new Map();
  for(const id of keys)for(const q of rows(id)){
   const [day,p]=slot(id,q);
   if(!dates.has(day))dates.set(day,{day,p});
   dates.get(day)[id]=q
  }
  const list=[...dates.values()].sort((a,b)=>b.day.localeCompare(a.day));
  if(!list.length)return '';
  const title=annual?'Scores used in annual performance returns':'Inspection history';
  const name=k=>esc(M[k].label.replace(/^Inspection\s*[·–-]\s*/,''));
  const cell=(id,q)=>{
   const grade=q?.[1],valid=num(grade)&&grade>=1&&grade<=4;
   const desc=valid?assessment(id,grade):'';
   const label=valid?grade:!q?'—':code(id,grade);
   return `<td>${q?`<button class="acGrade ${valid?'grade'+grade:''}" data-act="detail" data-v="${id}" aria-label="${name(id)}, ${period(id,q)}, ${desc?esc(desc)+', ':''}${label}" title="${desc?esc(desc):name(id)} · ${period(id,q)}">${label}</button>`:'—'}</td>`;
  };
  const grid=records=>`<div class="acMatrix"><table><thead><tr><th scope="col">${annual?'Return':'Visit'}</th>${keys.map(k=>`<th scope="col">${name(k)}</th>`).join('')}</tr></thead><tbody>${records.map(o=>`<tr><th scope="row">${esc(o.p)}</th>${keys.map(k=>cell(k,o[k])).join('')}</tr>`).join('')}</tbody></table></div>`;
  const link=annual?'':btn('go','Inspection reports','FileText','btn','reports');
  const note=annual?'A single visit may inform several annual returns. The year shown is the assessment year.':'Each row is one visit. The inspectorate uses different domains for adults and children.';
  const legend=['Poor','Not sufficiently good','Reasonably good','Good'].map((label,i)=>`<span><b class="grade${i+1}">${i+1}</b>${label}</span>`).join('');
  return `<section class="panel acScore">${miniHead(title,note,link)}<div class="acLegend">${legend}</div>${grid(list.slice(0,5))}
  ${list.length>5?`<details><summary>Earlier ${annual?'returns':'visits'} (${list.length-5})</summary>${grid(list.slice(5))}</details>`:''}</section>`;
 }
 return {visits:matrix(scores('wf_hmip_'),false),returns:matrix(scores('perf_hmip_'),true)};
}


// Add topic-specific drilldowns for secondary indicators without repeating the main panels.
function supportingPanels(ids,existing){
 const covered=new Set(Array.from(existing.matchAll(/data-act="detail" data-v="([^"]+)"/g),m=>m[1]));
 const definition=view==='safety'?[
  ['Assaults and self-harm',/^saf_(?:assault|staff|prisoner|serious|harm|hospital)/,'Annual and monthly returns have different time spans. Assault categories overlap.'],
  ['Escapes, absconds and releases in error',/^saf_(?:escape|absconds|release_error)/,'An event log can omit sites without a recorded incident. Missing entries do not confirm zero.'],
  ['Temporary release failures',/^saf_rotl/,'The total includes breaches of licence conditions. An offence can coincide with another type of failure.'],
  ['Order and control',/^saf_(?:active|passive|indiscipline|barricade|hostage|at_height)/,'Several people may be involved in one incident.'],
  ['Youth assaults and population',/^saf_youth_(?:population|assault|serious|peer|staff)/,'Rates are per 100 children and young people over a year. The same incident can appear in multiple categories.'],
  ['Youth self-harm and medical care',/^saf_youth_(?:people_harm|harm)/,'Read the percentage of incidents alongside the number of people affected. Each covers the stated year.'],
  ['Use of force and injuries',/^saf_youth_(?:force|people_force|mmpr|low|medium|high)/,'Reports cover overlapping years. The reason for an intervention and its outcome describe the same event.'],
  ['Separation and isolation',/^saf_youth_/,'A young person may experience several episodes. Days, people and episodes are separate measures.'],
  ['Other incident records',/^saf_/,'These figures use the event definitions and periods shown in each source.']
 ]:view==='performance'?[
  ['Testing and incident reporting',/^perf_(?:drug|mdt|legacy_drug|irs)/,'Recent drug testing results can be withheld for data quality reasons. These are assessment measures.'],
  ['Public protection',/^perf_(?:error|abscond|escap|escort|rotl)/,'The scope of the annual assessment may differ from the incident register.'],
  ['Youth custody returns',/^perf_youth/,'Earlier and current indicators can have different criteria. Each judgement belongs to the year shown.'],
  ['Programme and education measures',/^perf_(?:programme|full|half|vocational|participation|progress|attendance|activity|legacy_)/,'Annual performance targets can use earlier returns than the programme statistics.'],
  ['Further assessment records',/^perf_/,'Check the assessment year and source definitions before comparing results.']
 ]:view==='outcomes'?[
  ['Activity and qualifications',/^perf_(?:full|half|vocational|participation|attendance|activity|progress)/,'Earlier activity measures have different definitions from the current at least half-time measure.'],
  ['Earlier release outcomes',/^perf_(?:earlier|rotl|dependence|family)/,'These returns refer to the specified years. Employment on release differs from employment measured several weeks later.'],
  ['Cohort records',/^reoff_/,'Figures describe people leaving the establishment. Cohorts can differ in the length of sentence and follow-up.'],
  ['Other education and release measures',/.*/,'Each figure retains its own period and denominator.']
 ]:null;
 if(!definition)return '';
 const available=ids.filter(i=>!covered.has(i));
 function row(i){
  const m=M[i],r=last(i),v=r[1],grade=m.unit==='rating',old=previous(i,r);
  const hint=num(v)&&num(old?.[1])?changeLabel(i,v,old[1])+' since '+period(i,old):'';
  const context=m.unit==='%'&&num(v)&&v>=0&&v<=100?proportionBar(v):
    grade&&Number.isInteger(v)&&v>0&&v<=4?`<span class="vmScale" aria-hidden="true">${[1,2,3,4].map(n=>`<i class="${n<=v?'vmSet':''}"></i>`).join('')}</span>`:'';
  return `<button class="acSecondary" data-act="detail" data-v="${i}"><span>${esc(m.label.replace(/^Youth\s*·\s*/,''))}</span><div><b>${readValue(i,r)}</b>${context}</div><small>${hint}</small>${ico('ChevronRight')}</button>`;
 }
 const folds=definition.map(([title,re,note])=>{
  const items=available.filter(i=>!covered.has(i)&&re.test(i));
  if(!items.length)return '';
  const sets=new Map();
  for(const i of items){
   covered.add(i);
   const period=labelPeriod(i,last(i));
   if(!sets.has(period))sets.set(period,[]);
   sets.get(period).push(i)
  }
  const lines=[...sets.entries()].sort((a,b)=>slot(b[1][0],last(b[1][0]))[0].localeCompare(slot(a[1][0],last(a[1][0]))[0])).map(([stamp,keys])=>`<h3>${stamp}</h3>${keys.map(row).join('')}`).join('');
  return `<details class="acExtra"><summary>${ico('ChevronRight')}${esc(title)}<b>${items.length}</b></summary><p class="note">${esc(note)}</p>${lines}</details>`;
 }).join('');
 return folds?`<section class="panel acExtras">${miniHead('Further breakdowns','Open a subject for the latest entry for each measure, grouped by reporting period.')}${folds}</section>`:'';
}


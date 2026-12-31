// Keep the overview on the same period, direction and peer rules as the full analysis.
function lvResults(items){
 return `<div class="lvResults">${lvTrajectory(items)}${lvRelease()}</div>`
}
function lvPicker(id,caption,choices,value,label){
 return choices.length>1?`<label class="lvPicker">${esc(caption)} ${ico('ChevronDown')}<select id="${id}" aria-label="${esc(label)}">${options(choices,value)}</select></label>`:`<span class="lvPicker">${esc(caption)}</span>`
}
function lvTrajectory(items){
 const title='<h2>Performance trajectory</h2>';
 if(!items.length)return `<section class="lvWatch">${title}<p class="lvNoResults">No recent results are suitable for comparison with other establishments. Explore the published measures for this site.</p>${btn('go','All measures '+ico('ArrowRight'),'','lvEndLink','all')}</section>`;
 // Show one example of each available trajectory first. Fill spare places with the
 // next largest priorities, then other classified results, before mixed findings.
 const order=['priority','risk','recovery','sustained'];
 const groups=order.map(key=>items.filter(x=>stQuadrant(x)===key));
 const shown=[...new Set([...groups.map(group=>group[0]),...groups.flat(),...items].filter(Boolean))].slice(0,4);
 const rank=x=>{const i=order.indexOf(stQuadrant(x));return i<0?order.length:i};
 shown.sort((a,b)=>rank(a)-rank(b));
 const names={saf_crowding:'Crowded cells',perf_housed:'First-night housing',wf_sickness:'Sickness days',perf_sickness:'Sickness days',
  perf_harm:'Self-harm per 1,000',perf_employment_6w:'Work at 6 weeks',perf_employment_6m:'Work at 6 months',saf_assault_rate:'Assaults per 1,000'};
 const states={priority:['Priority','CircleAlert','worse'],risk:['Emerging risk','TriangleAlert','watch'],
  recovery:['Recovering','TrendingUp','recovery'],sustained:['Strength','CircleCheck','better'],
  strength:['Ahead','CircleCheck','better'],improve:['Behind','CircleAlert','worse'],
  mixed:['Mixed or level','Minus','watch'],partial:['No peer mean','Minus','']};
 const dates=xs=>[...new Set(xs.map(x=>labelPeriod(x.id,x.row)))];
 const periods=dates(shown),annual=dates(shown.filter(x=>x.id!=='wf_sickness'));
 const sickness=shown.find(x=>x.id==='wf_sickness');
 const note=periods.length===1?periods[0]:sickness&&annual.length===1?
  annual[0]+' &nbsp; · &nbsp; Sickness per staff member covers the year to '+period(sickness.id,sickness.row)+'.':'';
 const changeLabel=stYears===1?'Year change':stYears+'Y change';
 const lines=shown.map(x=>{
  const {id,row,value,old,peer,national,trend}=x;
  const [position,icon,tone]=states[stQuadrant(x)||x.side];
  const change=old?cmGap(id,value,old[1]):'—';
  const description=[stLabel(id),readable(labelPeriod(id,row)),readable(fmt(id,value)),cmRuleText(id),
   stTrendText[trend],old?change:x.reason,'Peers '+readable(fmt(id,peer.value)),'National mean '+readable(fmt(id,national.value)),position].join(' · ');
  const measure=esc(names[id]||stLabel(id))+(!note?'<small>'+labelPeriod(id,row)+'</small>':'');
  return `<tr data-act="dxMetric" data-v="${id}" title="${esc(description)}">
   <td>${btn('dxMetric',measure,'','lvMeasure',id,description)}</td><td><b>${fmt(id,value,true)}</b></td>
   <td data-tone="${trend}" data-label="${changeLabel}">${change}</td><td>${fmt(id,peer.value,true)}</td><td>${fmt(id,national.value,true)}</td>
   <td><span class="lvPosition" data-tone="${tone}">${ico(icon)} ${position}</span></td></tr>`
 }).join('');
 const method=cmPeerMode==='official'?'Peer group':cmPeerMode==='historical'?'Peers at the time':'Same function';
 const picker=lvPicker('lvPeerMode',method+' and national mean',cmPeerOptions(),cmPeerMode,'Similar prisons for performance trajectory');
 return `<section class="lvWatch"><div class="lvResultsHead">${title}${picker}</div>
  <table aria-label="Selected trajectory measures"><thead><tr><th>Measure</th><th>Site</th><th>${changeLabel}</th><th>Peers</th><th>National</th><th>Position</th></tr></thead><tbody>${lines}</tbody></table>
  <div class="lvResultsFoot"><span>${note||'Results use matching reporting periods.'}</span>${btn('obGroup','All '+items.length+(items.length===1?' measure ':' measures ')+ico('ArrowRight'),'','lvEndLink','all')}</div></section>`
}

let lvReleaseSite='',lvReleaseDate='';
function lvRelease(){
 if(selected!==lvReleaseSite){lvReleaseSite=selected;lvReleaseDate=''}
 const measures=[['perf_housed','First-night housing'],['perf_employment_6w','Work at 6 weeks'],['perf_employment_6m','Work at 6 months']];
 const valid=v=>num(v)&&v>=0&&v<=100;
 const windows=new Map();
 for(const [id] of measures)for(const r of rows(id)){
  const [day,label]=slot(id,r);
  if(valid(r[1]))windows.set(day,label)
 }
 const years=[...windows].sort(([a],[b])=>b.localeCompare(a));
 const day=windows.has(lvReleaseDate)?lvReleaseDate:years[0]?.[0];
 const link=btn('go','Learning &amp; release '+ico('ArrowRight'),'','lvEndLink','outcomes');
 if(!day)return `<section class="lvTargets"><h2>Release outcomes</h2><p class="lvNoResults">No annual housing or employment percentages are available for this establishment.</p>${link}</section>`;
 const period=windows.get(day);
 const picker=lvPicker('lvReleaseYear',period,years,day,'Release outcomes year');
 const results=measures.map(([id,name])=>{
  const r=rows(id).findLast(q=>slot(id,q)[0]===day&&slot(id,q)[1]===period);
  const value=r?.[1],targetId=id+'_target';
  // A target must belong to the same publication, year and reporting unit.
  const target=r&&rows(targetId).findLast(q=>{
   const [date,label,file]=slot(targetId,q);
   return date===day&&label===period&&file===slot(id,r)[2]&&norm(q[2])===norm(r[2])&&valid(q[1])
  })?.[1];
  return {id,name,value,target}
 });
 const hasTarget=results.some(x=>valid(x.target)&&valid(x.value));
 const bars=results.map(({id,name,value,target})=>{
  const present=valid(value),paired=present&&valid(target);
  const gap=paired?cmGap(id,value,target):'—';
  const tone=paired?(value<target?'watch':'better'):'';
  const reason=present?'No matching target':symbolLabel(id,value)||'No return';
  const title=name+' · '+period+' · '+(present?fmt(id,value)+' · ':'')+(paired?'Target '+fmt(id,target)+' · '+gap:reason);
  const mark=paired?`<em style="left:clamp(0px,${target}%,100% - 2px)"></em>`:'';
  const track=present?`<i style="width:${value}%"></i>${mark}`:'';
  const body=`<span>${name}</span><span class="lvMeter" aria-hidden="true">${track}</span><b>${present?fmt(id,value):'—'}</b><span data-tone="${tone}">${gap}</span>`;
  return rows(id).length?btn('detail',body,'','lvReleaseRow',id,title):`<div class="lvReleaseRow" title="${esc(title)}">${body}</div>`
 }).join('');
 const missing=results.some(x=>!valid(x.value)||!valid(x.target));
 return `<section class="lvTargets"><div class="lvResultsHead"><h2>Release outcomes${hasTarget?' against target':''}</h2>${picker}</div>
  <div class="lvTargetKey"><span><i></i>${esc(A[selected].name)}</span>${hasTarget?'<span><i></i>Target</span><span>Gap to target</span>':'<span>No matched targets</span>'}</div>
  ${bars}<div class="lvResultsFoot"><span>${hasTarget?'pp = percentage points':''}${missing?(hasTarget?' · ':'')+'— unavailable':''}</span>${link}</div></section>`
}
document.addEventListener('change',e=>{
 if(view!=='overview')return;
 const {id,value}=e.target;
 if(id==='lvReleaseYear'){
  lvReleaseDate=value;
  e.target.closest('.lvTargets').outerHTML=lvRelease();
  $(id)?.focus({preventScroll:true})
 }
 if(id==='lvPeerMode'){
  cmFixedYear='';cmPeerMode=cmUserMode=value;set('cmPeers',value);
  const facts=document.querySelector('.overviewFacts');
  if(facts)facts.outerHTML=overviewFacts(A[selected].cohort==='Children');
  if($('strengths'))$('strengths').outerHTML=strengthPanel();
  obRefresh();$(id)?.focus({preventScroll:true})
 }
});

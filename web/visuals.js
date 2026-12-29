
// The same filters, source links and CSV records apply to either representation.
let measureMode=get('measureMode')==='table'?'table':'visual';
function measureSwitch(size){
 const toggle=size?`<div class="segment" aria-label="Measure layout" role="group">${[['visual','Visuals'],['table','Table']].map(([key,title])=>`<button data-act="visualMode" data-v="${key}" class="${key===measureMode?'on':''}" aria-pressed="${key===measureMode}">${title}</button>`).join('')}</div>`:'';
 return `<div class="row">${toggle}${btn('go','Site sources','Database','btn','sources')}</div>`;
}
function updateMeasureSwitch(){
 document.querySelectorAll('[data-act=visualMode]').forEach(b=>{
  const active=b.dataset.v===measureMode;
  b.setAttribute('aria-pressed',String(active));
  b.classList.toggle('on',active)
 });
}
function visualMark(id,r,prev){
 const m=M[id],v=r[1],u=m.unit;
 const foot=t=>`<small class="vmCaption">${t}</small>`;
 if(!num(v)){
  const code=v==null||!!emptySymbols[v];
  return foot(code?'No comparable figure for this period':u==='date'?'Recorded date':'Published entry');
 }
 if(handover(id,r,selected))return foot('Part-year return · '+esc(r[2]));
 if(u==='rating'&&Number.isInteger(v)&&v>0&&v<=4){
  const grade=`<span class="vmScale" aria-hidden="true">${[1,2,3,4].map(n=>`<i class="${n<=v?'vmSet':''}"></i>`).join('')}</span>`;
  return grade+foot(assessment(id,v)?`${v} of 4`:'Published four-point scale');
 }
 if(isRecord(id))return foot(u==='rank'?'Published rank':'Published record');
 const delta=num(prev?.[1])?`${changeLabel(id,v,prev[1])} since ${period(id,prev)}`:'';
 const target=id.endsWith('_target')?id.slice(0,-7):id+'_target';
 const ref=M[target]?.unit===u?rows(target).findLast(q=>slot(target,q)[0]===slot(id,r)[0]&&slot(target,q)[1]===slot(id,r)[1]):null;
 const linked=num(ref?.[1]);
 const note=linked?(id.endsWith('_target')?'Actual ':'Target ')+fmt(target,ref[1]):delta;
 const showNote=(fallback='')=>foot(note||fallback);
 if(u==='%'&&v>=0&&v<=100&&id!=='occupancy'&&!/budget|resignation/.test(id)){
  const mark=linked?ref[1]:prev?.[1];
  const tick=num(mark)&&mark>=0&&mark<=100;
  return `<span class="vmShare" aria-hidden="true"><i style="width:${v}%"></i>${tick?`<b style="left:${mark}%"></b>`:''}</span>`+showNote('0–100%');
 }
 // Compare magnitudes only within one measure, over consecutive comparable returns.
 const values=rows(id).slice(-8).filter(q=>comparable(id,q,r)&&!handover(id,q,selected));
 const valid=values.filter(q=>num(q[1]));
 if(valid.length>=2&&!id.startsWith('reoff_')&&new Set(valid.map(q=>q[1])).size>1){
  const peak=Math.max(...valid.map(q=>Math.abs(q[1]))),signed=valid.some(q=>q[1]<0);
  const columns=values.map(q=>{
   const n=q[1],height=num(n)?Math.abs(n)/peak*(signed?48:100):0;
   const title=labelPeriod(id,q)+' · '+(num(n)?fmt(id,n):'Missing or withheld');
   return `<i title="${title}">${num(n)?`<b style="height:${height}%;${signed?(n<0?'top:50%;background:var(--amber)':'bottom:50%'):''}"></b>`:'·'}</i>`;
  }).join('');
  return `<span class="vmHistory${signed?' signed':''}" aria-hidden="true">${columns}</span>`+showNote(period(id,values[0])+' – '+period(id,r));
 }
 return showNote(valid.length>1?'See reported periods':'Single observation');
}
function visualMeasures(ids){
 if(!ids.length)return noData();
 return `<div class="vmGuide">Bars compare recent periods within each measure, oldest first. Markers on percentage bars show the linked target, actual result or year-earlier reading. A dot means no numeric value.</div><div class="vmGrid">${ids.map(id=>{
  const m=M[id],r=last(id),old=previous(id,r);
  const label=m.label.replace(/^Inspection\s*[·–-]\s*/,'');
  return `<article class="vmItem"><div class="vmMeta"><small>${esc(m.group)} · ${labelPeriod(id,r)}</small>${starButton(id)}</div>
  <button type="button" class="vmReading" data-act="detail" data-v="${id}"><span>${esc(label)}</span>
  <strong>${readValue(id,r)}</strong>${visualMark(id,r,old)}</button></article>`;
 }).join('')}</div>`;
}


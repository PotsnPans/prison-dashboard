
// Filters, source links and CSV records apply to all three views.
const measureModes={visual:'Visuals',trends:'Trends',table:'Table'};
let measureMode=Object.hasOwn(measureModes,get('measureMode'))?get('measureMode'):'visual';
function measureSwitch(size){
 const toggle=size?`<div class="segment" aria-label="Measure layout" role="group">${Object.entries(measureModes).map(([key,title])=>`<button data-act="visualMode" data-v="${key}" class="${key===measureMode?'on':''}" aria-pressed="${key===measureMode}">${title}</button>`).join('')}</div>`:'';
 return `<div class="row">${toggle}${btn('go','Site sources','Database','btn','sources')}</div>`;
}
function updateMeasureSwitch(){
 document.querySelectorAll('[data-act=visualMode]').forEach(b=>{
  const active=b.dataset.v===measureMode;
  b.setAttribute('aria-pressed',String(active));
  b.classList.toggle('on',active)
 });
}
const vmVisits=id=>/^wf_(survey|hmip)_/.test(id);
function vmPast(id){
 if(id.includes('_legacy_'))return 'Historical · ';
 return A[selected].kind==='Historical'||(!vmVisits(id)&&pastReturn(id))?'Earlier return · ':'';
}
function vmMissing(id,v){
 return v==null||v===''?'No return':symbolLabel(id,v)?code(id,v):'';
}
function vmComparable(id,q,r){
 if(!comparable(id,q,r))return false;
 if(!/^(perf_attendance_pef|reoff_legacy_)/.test(id))return true;
 const annual=row=>/^\d{4}[–-]\d{2}$/.test(slot(id,row)[1]);
 return annual(q)===annual(r);
}
// Preserve empty site returns between publications. Inspections and surveys
// have independent dates at each prison, so only use that prison’s visits.
function vmWindows(id,r,n){
 const data=rows(id);
 if(vmVisits(id))return data.slice(-n);
 const start=Math.max(0,r[0]-n+1);
 const byPeriod=new Map(data.slice(-n-2).map(q=>[q[0],q]));
 return Array.from({length:r[0]-start+1},(_,i)=>byPeriod.get(start+i)||[start+i,null]);
}
function vmTrendRow(id){
 const m=M[id],r=last(id),u=m.unit,visit=vmVisits(id),record=isRecord(id);
 const cells=vmWindows(id,r,4).map(q=>{
  const split=handover(id,q,selected);
  const issue=split?'Split return':vmMissing(id,q[1])||(!vmComparable(id,q,r)?'Different basis':'');
  return {q,issue};
 });
 const values=cells.filter(({q,issue})=>!issue&&num(q[1])).map(({q})=>q[1]);
 const min=Math.min(0,...values),max=u==='%'&&min===0?Math.max(100,...values):Math.max(0,...values);
 const bar=v=>{
  if(!num(v))return '';
  if(u==='rating'&&cmIsGrade(v))return `<span class="vmScale" aria-hidden="true">${[1,2,3,4].map(i=>`<i class="${i<=v?'vmSet':''}"></i>`).join('')}</span>`;
  if(record||!values.length)return '';
  const span=max-min||1;
  return `<span class="vmtBar" aria-hidden="true"><i style="left:${100*(Math.min(0,v)-min)/span}%;width:${100*Math.abs(v)/span}%"></i>${min<0?`<b style="left:${-100*min/span}%"></b>`:''}</span>`;
 };
 const entries=cells.map(({q,issue})=>{
  const v=q[1],value=issue||(!num(v)&&u!=='date'?readValue(id,q):fmt(id,v,true));
  return `<div class="vmtCell${issue?' vmtGap':''}"><small>${labelPeriod(id,q)}</small><strong>${value}</strong>${issue?'':bar(v)}</div>`;
 }).join('');
 const old=!visit&&!record?previous(id,r):null;
 let change=visit?'Visit dates':record?'Published record':!num(r[1])?'Latest value unavailable':handover(id,r,selected)?'Part-year returns':values.length===1&&rows(id).length===1?'One observation':'No matching year';
 if(num(r[1])&&num(old?.[1])&&vmComparable(id,old,r)){
  const state=cmStatus(id,r[1],cmAgainst(id,old[1]));
  const verdict={better:'Improved',worse:'Worsened'}[state];
  change=`<strong data-result="${state}">${verdict?verdict+' · ':''}${changeLabel(id,r[1],old[1])}</strong><small>from ${fmt(id,old[1],true)} · ${labelPeriod(id,old)}</small>`;
 }
 const unit=['text','date','%','£','count'].includes(u)?'':' · '+esc(u);
 return `<article class="vmtRow"><div class="vmtName">${starButton(id)}<button type="button" data-act="detail" data-v="${id}"><small>${vmPast(id)}${esc(m.group)}${unit}</small>${esc(m.label)}</button></div>
 <div class="vmtSeries">${'<div class="vmtEmpty" aria-hidden="true"></div>'.repeat(4-cells.length)}${entries}</div><div class="vmtChange">${change}</div></article>`;
}
function trendsMeasures(ids){
 if(!ids.length)return noData();
 return `<div class="vmGuide">Up to four published periods per measure, oldest first. Dates can differ across rows. Bars use each row’s own scale. Change uses unrounded data from the same period a year earlier. “pp” means percentage points. Select a measure for its full history.</div>
 <div class="vmt"><div class="vmtHead"><span>Measure</span><span>Earlier periods</span><span>Latest</span><span>Yearly change</span></div>${ids.map(vmTrendRow).join('')}</div>`;
}
function visualMark(id,r,prev){
 const m=M[id],v=r[1],u=m.unit;
 const foot=t=>`<small class="vmCaption">${t}</small>`;
 if(!num(v)){
  const code=vmMissing(id,v);
  return foot(code?'No comparable figure for this period':u==='date'?'Recorded date':'Published entry');
 }
 if(handover(id,r,selected))return foot('Part-year return · '+esc(r[2]));
 if(u==='rating'&&Number.isInteger(v)&&v>0&&v<=4){
  const grade=`<span class="vmScale" aria-hidden="true">${[1,2,3,4].map(n=>`<i class="${n<=v?'vmSet':''}"></i>`).join('')}</span>`;
  return grade+foot(assessment(id,v)?`${v} of 4`:'Published four-point scale');
 }
 if(isRecord(id))return foot(u==='rank'?'Published rank':'Published record');
 const delta=num(prev?.[1])?`${changeLabel(id,v,prev[1])} from ${fmt(id,prev[1],true)} · ${labelPeriod(id,prev)}`:'';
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
 const values=vmWindows(id,r,8).map(q=>vmComparable(id,q,r)&&!handover(id,q,selected)?q:[q[0],null]);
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
  const m=M[id],r=last(id),prior=previous(id,r),old=prior&&vmComparable(id,prior,r)?prior:null;
  const label=m.label.replace(/^Inspection\s*[·–-]\s*/,'');
  return `<article class="vmItem"><div class="vmMeta"><small>${vmPast(id)}${esc(m.group)} · ${labelPeriod(id,r)}</small>${starButton(id)}</div>
  <button type="button" class="vmReading" data-act="detail" data-v="${id}"><span>${esc(label)}</span>
  <strong>${vmMissing(id,r[1])||readValue(id,r)}</strong>${visualMark(id,r,old)}</button></article>`;
 }).join('')}</div>`;
}


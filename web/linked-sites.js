// Show the same return, time span and vertical scale in every establishment card.
function lcSparks({id,t,records}){
 const sparks=new Map();
 if(cmCategory(id)||cmEventLog(id)||/^wf_(survey|hmip)_/.test(id)||!t)return sparks;
 // Stop at a publication gap or change of cadence, e.g. annual to quarterly.
 const data=cmDataFor(id),month=i=>stMonth(M[id].slots[i][0]),step=month(t)-month(t-1);
 if(![1,3,6,12].includes(step))return sparks;
 let start=t-1;
 while(start>0&&t-start<12&&month(start)-month(start-1)===step)start--;
 const slots=M[id].slots.slice(start,t+1);
 const series=records.map(r=>{
  if(!num(r.value))return [];
  return slots.map((s,i)=>{
   const row=data[start+i].get(r.k);
   if(!num(row?.[1])||!comparable(id,row,r.row,r.k))return null;
   return row[1]
  })
 });
 const values=series.flat().filter(num);
 if(values.length<2)return sparks;
 const first=slots.findIndex((s,i)=>series.some(points=>num(points[i])));
 const lo=Math.min(...values),hi=Math.max(...values);
 series.forEach((points,i)=>{
  if(points.filter(num).length<2)return;
  const plot=obPlot('lcSiteSpark'+i,points.slice(first),'var(--tone)',80,30,lo,hi,5,5,new Set());
  sparks.set(records[i].k,`<svg class="lcsSpark" aria-hidden="true" viewBox="0 0 90 40" width="90" height="40"><title>${cmLabel(id,start+first)} – ${cmLabel(id,t)} · Shared scale</title>${plot}</svg>`)
 });
 return sparks
}
function lcYear(id,r){
 if(!num(r.value))return r.row?code(id,r.row[1]):'No return';
 if(M[id].unit==='rank')return 'Published rank';
 if(/^wf_(survey|hmip)_/.test(id))return 'Separate visits';
 if(cmEventLog(id))return 'Event log';
 const {old,reason}=stEarlier(id,r.row,1,r.k);
 if(!old)return esc(reason==='No matching year'?'No yearly comparison':reason);
 const grade=M[id].unit==='rating';
 if(grade&&(!cmIsGrade(r.value)||!cmIsGrade(old[1])))return 'No yearly comparison';
 const change=r.value===old[1]?'Unchanged':grade?'From grade '+old[1]:cmGap(id,r.value,old[1]);
 const state=cmStatus(id,r.value,cmAgainst(id,old[1]));
 const meaning=['better','worse'].includes(state)?'<span class="obSr">'+stTrendText[state]+' </span>':'';
 return `<span data-verdict="${state}">${meaning}${change}</span> ${grade&&old[1]!==r.value?'in':'vs'} ${period(id,old)}`
}
function lcBenchmark(id,r,label,stats){
 const grade=M[id].unit==='rating';
 const available=grade?stats.band:num(stats.value);
 const figure=grade?'':available?fmt(id,stats.value,true):'—';
 const verdict=cmStatus(id,r.value,stats)==='missing'
  ?'<span class="lcsNone">'+(available?'No comparison':cmStatsCaption(stats))+'</span>'
  :cmResult(id,r.value,stats);
 return `<span class="lcsBench"><span>${label}${grade&&available?' median':''}</span><b>${figure}</b><span class="lcsResult">${verdict}</span></span>`
}
function lcSites(item,active){
 const {id,national}=item,unit=M[id].unit;
 const sparks=lcSparks(item);
 const cards=cmSortRecords(item).map(r=>{
  const label=esc(full(r.k)),grade=unit==='rating'&&num(r.value);
  const suffix=!num(r.value)||['%','£','count','rank','score','number','rating'].includes(unit)?'':unit.replace(/^per /,'/ ');
  const value=fmt(id,r.value,true);
  const rank=unit==='rank'&&num(r.value)?'<small>Rank </small>':'';
  const reference=r.k===selected?`<small>${ico('MapPin')}Reference</small>`:'';
  const scale=grade&&cmIsGrade(r.value)?`<span class="lcsScale" aria-hidden="true">${[1,2,3,4].map(i=>'<i'+(i<=r.value?' class="filled"':'')+'></i>').join('')}</span>`:'';
  return `<button type="button" class="lcsCard" data-act="lcSite" data-v="${esc(r.k)}" aria-pressed="${r.k===active}" aria-controls="lc-benchmarks">
   <span class="lcsName"><b>${label}</b>${reference}</span>
   <span class="lcsReading"><strong${value.length>8?' class="lcsWide"':''}>${rank}${value}${suffix?' <small>'+esc(suffix)+'</small>':''}</strong>${scale||sparks.get(r.k)||''}</span>
   <span class="lcsChange">${grade&&assessment(id,r.value)?esc(assessment(id,r.value))+' · ':''}${lcYear(id,r)}</span>
   ${lcBenchmark(id,r,'Peers',r.peer)}${lcBenchmark(id,r,'National',national)}
  </button>`
 }).join('');
 const arrow=(direction,label)=>`<button type="button" class="icon" data-lcs-step="${direction}" aria-label="${label} establishments" aria-controls="lcSitesStrip">${ico('ChevronRight')}</button>`;
 return `<div class="lcsGroup"><div id="lcSitesStrip" role="group" aria-label="Select an establishment to inspect" style="--sites:${item.records.length}">${cards}</div>
  <div class="lcsNav" hidden>${arrow(-1,'Previous')}<span></span>${arrow(1,'Next')}</div></div>`
}
const lcSitesResize=new ResizeObserver(entries=>{
 for(const {target} of entries)if(target.isConnected)lcSitePosition(target,true)
});
function lcSitePosition(strip,reveal=false){
 const nav=strip.nextElementSibling,end=strip.scrollWidth-strip.clientWidth;
 nav.hidden=end<2;
 if(nav.hidden)return;
 const width=strip.firstElementChild.getBoundingClientRect().width;
 const active=strip.querySelector('[aria-pressed=true]');
 if(reveal&&active){
  const offset=active.offsetLeft;
  if(offset<strip.scrollLeft-1)strip.scrollLeft=offset;
  else if(offset+width>strip.scrollLeft+strip.clientWidth+1)strip.scrollLeft=offset+width-strip.clientWidth
 }
 const first=Math.round(strip.scrollLeft/width)+1,count=Math.round(strip.clientWidth/width);
 nav.querySelector('span').textContent=first+(count>1?'–'+(first+count-1):'')+' of '+strip.childElementCount;
 nav.firstElementChild.disabled=strip.scrollLeft<1;
 nav.lastElementChild.disabled=strip.scrollLeft>end-1
}
function lcSitesWatch(){
 lcSitesResize.disconnect();
 const strip=$('lcSitesStrip');
 if(!strip)return;
 lcSitesResize.observe(strip);
 strip.onscroll=()=>lcSitePosition(strip);
 strip.onkeydown=e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
  const card=e.target.closest('.lcsCard');
  if(!card||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  const next={ArrowLeft:card.previousElementSibling,ArrowRight:card.nextElementSibling,Home:strip.firstElementChild,End:strip.lastElementChild}[e.key];
  next?.focus({preventScroll:true});
  next?.scrollIntoView({block:'nearest',inline:'nearest'})
 };
 strip.nextElementSibling.onclick=e=>{
  const step=e.target.closest('[data-lcs-step]')?.dataset.lcsStep;
  if(step)strip.scrollBy({left:Number(step)*strip.firstElementChild.getBoundingClientRect().width,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
 };
 lcSitePosition(strip,true)
}

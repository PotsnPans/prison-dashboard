// Synchronized small multiples. No benchmark work until the panel opens.
function cmHistory(id,t,keys){
 const m=M[id];
 if(!m?.slots?.[t]||!keys.length||t<1||id.startsWith('reoff_')||id.startsWith('wf_survey_')||cmEventLog(id)||
    ['rating','rank','text','date','score'].includes(m.unit)||['perf_hours','perf_attendance_pef'].includes(id))return '';
 const hasHistory=keys.some(k=>rows(id,k).some(r=>r[0]<t&&num(r[1])&&comparable(id,r,[t],k)&&!handover(id,r,k)));
 if(!hasHistory)return '';
 const config=esc(JSON.stringify([id,t,keys]));
 return `<details class="cmhPanel" data-cmh="${config}"><summary>${ico('ChevronRight')}<span>Historical comparison</span><small>Through ${esc(m.slots[t][1])}</small></summary><div class="cmhBody"></div></details>`;
}
function cmhMount(panel){
 const [id,t,keys]=JSON.parse(panel.dataset.cmh),m=M[id],body=panel.querySelector('.cmhBody');
 const slots=[];
 for(let j=0;j<=t;j++){
  if(!comparable(id,[j],[t],null))continue;
  const [stamp,periodName]=m.slots[j],point=cmPeriod(id,j,keys);
  const annual=id==='saf_assault_rate'||id==='wf_sickness'||id.startsWith('saf_youth_');
  const label=(annual?'Year to ':'')+periodName;
  slots.push({stamp,label,day:Date.parse(stamp)/86400000,n:point.national.n,
   values:[point.national.value,...point.records.map(r=>comparable(id,[j],[t],r.k)?r.value:null)]});
 }
 // Start the history when at least one selected site first has a reading.
 const first=slots.findIndex(s=>s.values.slice(1).some(num));
 if(first>0)slots.splice(0,first);
 if(slots.length<2){
  body.innerHTML='<p>Only one comparable period is available for these sites.</p>';
  return;
 }
 const end=slots.at(-1),months=d=>+d.slice(0,4)*12+Number(d.slice(5,7));
 const windows=[];
 for(const span of [1,3,5]){
  const slice=slots.filter(s=>months(end.stamp)-months(s.stamp)<=span*12);
  if(slice.length>1&&slice.length<slots.length&&windows.at(-1)?.slice.length!==slice.length)windows.push({name:span+'Y',slice});
 }
 windows.push({name:'All',slice:slots});
 const initial=windows.find(w=>w.name==='3Y')||windows.at(-1);
 const bands=windows.length>1?`<div class="cmhBands" role="group" aria-label="History range">${windows.map(w=>`<button type="button" aria-pressed="false" data-window="${w.name}" aria-label="${w.name==='All'?'All comparable periods':w.name[0]+(w.name==='1Y'?' year':' years')}">${w.name}</button>`).join('')}</div>`:'';
 body.innerHTML=`<div class="cmhControls"><label><span>Inspect period</span><select aria-label="Inspect historical period"></select></label>${bands}</div>
 <div class="cmhKey"><span>Selected site</span><span>England &amp; Wales mean</span></div>
 <div class="cmhTracks"></div><div class="cmhScale"></div>
 <p class="cmhNote">All lines use the same scale. The dashed line is the unweighted mean of current register sites with a figure in each period. Coverage can change. Gaps indicate missing readings.</p>
 <span class="cmhReader" aria-live="polite"></span>`;
 const pick=body.querySelector('select'),tracks=body.querySelector('.cmhTracks'),scale=body.querySelector('.cmhScale');
 const names=['England & Wales mean',...keys.map(k=>full(k))];
 let periods,positions,active;
 const format=n=>!num(n)?'—':m.unit==='£'?'£'+number(n,2):number(n,2)+(m.unit==='%'?'%':m.unit==='count'?'':' '+esc(m.unit));
 function inspect(index,announce=false){
  if(index===active||!periods[index])return;
  active=index;
  const p=periods[index];
  pick.value=String(index);
  tracks.querySelectorAll('.cmhRow').forEach((el,i)=>{
   const v=p.values[i],gap=num(v)&&num(p.values[0])?+(v-p.values[0]).toFixed(2):null;
   el.querySelector('.cmhAmount').innerHTML=format(v);
   const diff=el.querySelector('.cmhDiff'),state=cmStatus(id,v,{value:p.values[0]});
   if(i&&cmDirection(id)&&state!=='missing')diff.dataset.verdict=state;else delete diff.dataset.verdict;
   diff.textContent=i===0?(p.n===1?'1 reporting site':number(p.n||0)+' reporting sites'):
     !num(v)?'No reading':gap==null?'Mean unavailable':state==='equal'?'Level with mean':gap===0&&!cmDirection(id)?'At mean (rounded)':
     (diff.dataset.verdict?cmWords[state]+' · ':'')+(gap>0?'+':'−')+number(Math.abs(gap),2)+(m.unit==='%'?' pp':'')+' vs mean';
   const rule=el.querySelector('.cmhCursor');
   rule.setAttribute('x1',positions[index]);rule.setAttribute('x2',positions[index]);
   const dot=el.querySelector('.cmhDot');
   dot.style.display=num(v)?'':'none';
   if(num(v)){
    dot.setAttribute('cx',positions[index]);
    dot.setAttribute('cy',el.dataset.top-(v-el.dataset.low)*el.dataset.factor);
   }
  });
  if(announce)body.querySelector('.cmhReader').textContent=p.label+'. '+
    names.map((name,i)=>name+' '+(num(p.values[i])?format(p.values[i]):'no reading')).join('. ');
 }
 function draw(w){
  active=-1;periods=w.slice;
  for(const b of body.querySelectorAll('[data-window]'))b.setAttribute('aria-pressed',String(b.dataset.window===w.name));
  pick.innerHTML=periods.map((s,j)=>`<option value="${j}">${esc(s.label)}</option>`).join('');
  const values=periods.flatMap(d=>d.values.filter(num));
  if(!values.length){tracks.innerHTML='<p>No numerical results in this range.</p>';scale.textContent='';return}
  const min=Math.min(...values),max=Math.max(...values),flat=min===max;
  const top=flat?34:60,scaleY=flat?0:52/(max-min),y=v=>+(top-(v-min)*scaleY).toFixed(2);
  const start=periods[0],duration=end.day-start.day;
  positions=periods.map((s,j)=>+(4+592*(duration?(s.day-start.day)/duration:j/(periods.length-1))).toFixed(2));
  const spans=periods.slice(1).map((p,i)=>p.day-periods[i].day).sort((a,b)=>a-b);
  const maxSpan=spans[Math.floor((spans.length-1)/2)]*1.6;
  const trace=(i,css)=>{
   let d='',single='';
   for(let j=0;j<periods.length;j++){
    const v=periods[j].values[i];if(!num(v))continue;
    const prev=num(periods[j-1]?.values[i])&&periods[j].day-periods[j-1].day<=maxSpan;
    const next=num(periods[j+1]?.values[i])&&periods[j+1].day-periods[j].day<=maxSpan;
    d+=(prev?'L':'M')+positions[j]+' '+y(v);
    if(!prev&&!next||periods.length<=10)single+=`<circle cx="${positions[j]}" cy="${y(v)}" r="2.6"/>`;
   }
   return `<g class="${css}"><path d="${d}"/>${single}</g>`;
  };
  const mean=trace(0,'cmhMean');
  tracks.innerHTML=names.map((name,i)=>`<div class="cmhRow" data-top="${top}" data-low="${min}" data-factor="${scaleY}">
    <span class="cmhName">${esc(name)}</span>
    <div class="cmhGraph"><svg viewBox="0 0 600 68" preserveAspectRatio="none" aria-hidden="true">
      <path class="cmhGrid" d="M4 8H596M4 34H596M4 60H596"/>
      ${mean}${i?trace(i,'cmhSite'):''}
      <line class="cmhCursor" y1="2" y2="66"/><circle class="cmhDot" r="4"/>
    </svg></div>
    <div class="cmhValues"><b class="cmhAmount"></b><small class="cmhDiff"></small></div>
   </div>`).join('');
  scale.innerHTML=`<span>${esc(start.label)} – ${esc(end.label)} · ${periods.length} periods</span><span>Shared scale · ${format(min)}${flat?'':' to '+format(max)}</span>`;
  inspect(periods.length-1,true);
 }
 body.querySelectorAll('[data-window]').forEach(b=>b.addEventListener('click',()=>draw(windows.find(w=>w.name===b.dataset.window))));
 pick.addEventListener('change',()=>inspect(+pick.value,true));
 const pointer=e=>{
  const graph=e.target.closest('.cmhGraph');
  if(!graph)return;
  const rect=graph.getBoundingClientRect(),x=600*(e.clientX-rect.left)/rect.width;
  let nearest=0;
  for(let i=1;i<positions.length;i++)if(Math.abs(positions[i]-x)<Math.abs(positions[nearest]-x))nearest=i;
  inspect(nearest);
 };
 tracks.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')pointer(e)});
 tracks.addEventListener('click',pointer);
 draw(initial);
}
document.addEventListener('toggle',e=>{
 const panel=e.target;
 if(panel.matches?.('details.cmhPanel')&&panel.isConnected&&panel.open&&!panel.querySelector('.cmhBody').childElementCount)cmhMount(panel);
},true);

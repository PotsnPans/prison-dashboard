// The active headline sets the series. The end date changes only this panel.
// Companion figures must come from the same period and source as the headline.
const lvFocusSpecs={
 population:['Population and operational capacity','Population','Capacity breakdown','population',1,'operational_capacity','Operational capacity'],
 operational_capacity:['Operational capacity','Operational capacity','Capacity breakdown','population',1,'population','Population'],
 occupancy:['Occupancy','Occupancy','Capacity breakdown','population',1],
 saf_assault_rate:['Assaults per 1,000 prisoners','Rolling year','Assault rate','safety',1],
 saf_youth_assault_rate:['Assaults per 100 young people','Rolling year','Youth assault rate','safety',3],
 wf_adjusted:['Officer staffing and target','Adjusted FTE','Staffing against plan','workforce',3,'wf_target','Target FTE'],
 wf_gap:['Officers above or below plan','FTE gap','Staffing against plan','workforce',3],
 saf_crowding:['Prisoners in crowded cells','Share of prisoners','Annual cell sharing','population',12],
 wf_sickness:['Sickness days per staff member','Rolling year','Working days lost','workforce',3]
};
function lvLinkedValue(id,stamp){
 const r=rows(id).findLast(q=>{
  const s=slot(id,q);
  return s[0]===stamp[0]&&s[1]===stamp[1]&&s[2]===stamp[2]
 });
 return num(r?.[1])?r[1]:null
}
function lvFocusSeries(id,end,rangeKey){
 const [,,,,step,other]=lvFocusSpecs[id];
 const to=stMonth(slot(id,end)[0]),data=rows(id).filter(r=>r[0]<=end[0]);
 const start=stMonth(slot(id,data[0])[0]);
 const from=rangeKey==='All'?start:Math.max(start,to-parseInt(rangeKey)*12+(step===12?0:step));
 const byMonth=new Map(data.map(r=>[stMonth(slot(id,r)[0]),r]));
 const result=[];
 for(let m=to;m>=from;m-=step){
  const r=byMonth.get(m),s=r?slot(id,r):null;
  const label=s?s[1]:new Date(Date.UTC(Math.floor(m/12),m%12-1,1)).toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
  const old=step===12&&r&&stEarlier(id,r,1);
  result.unshift({label,v:num(r?.[1])?r[1]:null,other:other&&s?lvLinkedValue(other,s):null,
   split:!!old&&!old.old&&['Method changed','Reporting unit changed'].includes(old.reason)})
 }
 return result
}
function lvFocusChart(id,end,rangeKey,refs,rangeAction='lvRange'){
 const [title,name,,,step,,otherName]=lvFocusSpecs[id];
 const data=lvFocusSeries(id,end,rangeKey),n=data.length;
 const second=otherName&&data.some(p=>num(p.other));
 const vals=[...data.flatMap(p=>[p.v,p.other]),...refs.map(r=>r.value)].filter(num);
 const low=Math.min(...vals),high=Math.max(...vals);
 const raw=high===low?Math.max(1,Math.abs(high)/10):(high-low)/4,base=10**Math.floor(Math.log10(raw));
 const interval=[1,1.5,2,2.5,3,5,10].map(t=>t*base).find(t=>t>=raw)||raw;
 const floor=Math.floor(low/interval)*interval,ceil=Math.max(floor+interval,Math.ceil(high/interval)*interval);
 const x=i=>n===1?50:100*i/(n-1),y=v=>100*(ceil-v)/(ceil-floor);
 const unit=M[id].unit==='%'?'%':'',show=v=>num(v)?number(v,2)+unit:'No return';
 const ticks=Array.from({length:Math.round((ceil-floor)/interval)+1},(_,i)=>ceil-i*interval);
 const indexes=n<7?data.map((_,i)=>i):Array.from({length:7},(_,i)=>Math.min(n-1,Math.round(n*i/6)));
 if(indexes.length>3&&indexes.at(-2)>(n-1)*.86)indexes.splice(-2,1);
 const dates=indexes.map((idx,i)=>{
  const short=data[idx].label.replace(/(19|20)(\d{2})$/,'$2');
  const edge=n===1?'':!i?'lvFirst':i===indexes.length-1?'lvLast':'lvInner';
  return `<span class="lvX ${edge}" style="left:${x(idx)}%">${esc(short)}</span>`
 }).join('');
 // Break paths at missing observations and changes in definitions. Isolated
 // figures still have a marker, even when no line can be drawn.
 function paths(key){
  let run=[],out='';
  data.forEach((p,i)=>{
   if(!num(p[key]))return;
   run.push([x(i),y(p[key])]);
   if(num(data[i+1]?.[key])&&!data[i+1].split)return;
   const d='M'+run.join(' L');
   if(key==='v')out+=`<path d="${d} V100 H${run[0][0]} Z" fill="url(#lvArea)"/>`;
   out+=`<path class="${key==='v'?'lvCurve':'lvGuide'}" d="${d}"/>`;
   run=[]
  });
  return out
 }
 const rolling=name==='Rolling year',frequency=step===12?'Annual':step===3?'Quarterly':'Monthly';
 const text=data.map(p=>(rolling?'Year to ':'')+p.label+' · '+name+' '+show(p.v)+(second?' · '+otherName+' '+show(p.other):''));
 const lastY=y(end[1]),below=lastY>65&&lastY<90||lastY<12;
 const buttons=['1Y','3Y','5Y','All'].map(key=>`<button type="button" data-act="${rangeAction}" data-v="${key}" aria-pressed="${rangeKey===key}">${key}</button>`).join('');
 const broken=data.some((v,i)=>i&&v.split);
 const key=broken?'Method or reporting unit changed':frequency+' figures';
 const datesText=esc((n>1?data[0].label+' – ':'')+data.at(-1).label);
 return `<div class="lvTrend">
 <div class="lvHead"><h2>${btn('detail',title,'','',id,'View history and source for '+M[id].label)}</h2><div class="lvRanges" role="group" aria-label="Chart range">${buttons}</div></div>
 <div class="lvLegend"><span><i></i>${name}</span>${second?'<span><i class="lvRef0"></i>'+otherName+'</span>':''}
 ${refs.map(({name,value},i)=>`<span><i class="lvRef${i}"></i>${name} ${show(value)}</span>`).join('')}
 <span class="lvStamp">${refs.length?'Benchmarks at '+period(id,end):key+' &nbsp; · &nbsp; '+datesText}</span></div>
 <div class="lvHistory" role="slider" tabindex="0" aria-label="${title} · use arrow keys to explore dates" aria-valuemin="0" aria-valuemax="${n-1}" aria-valuenow="${n-1}" aria-valuetext="${esc(text.at(-1))}" data-tips="${esc(JSON.stringify(text))}">
 <div class="lvPlot" aria-hidden="true">
 ${ticks.map(v=>`<div class="lvTick" style="top:${y(v)}%"><span>${number(+v.toFixed(4),3)}${unit}</span></div>`).join('')}
 <svg viewBox="0 0 100 100" preserveAspectRatio="none">
 <defs><linearGradient id="lvArea" x2="0" y2="1"><stop stop-color="var(--lvTeal)" stop-opacity=".24"/><stop offset="1" stop-color="var(--lvTeal)" stop-opacity=".02"/></linearGradient></defs>
 ${refs.map(({value},i)=>`<path class="lvGuide lvRef${i}" d="M0 ${y(value)}H100"/>`).join('')}
 ${second?paths('other'):''}${paths('v')}</svg>
 ${data.map((p,i)=>num(p.v)&&(n<=16||i===n-1||(!num(data[i-1]?.v)||p.split)&&(!num(data[i+1]?.v)||data[i+1]?.split))?`<i class="lvPin" style="left:${x(i)}%;top:${y(p.v)}%"></i>`:'').join('')}
 <b class="lvEnd" style="left:${x(n-1)}%;top:${lastY}%;margin-top:${below?13:-24}px">${show(end[1])}</b>${dates}<output hidden></output></div></div></div>`
}
function lvBreakdown(id,end,refs){
 const [,,heading,topic]=lvFocusSpecs[id],stamp=slot(id,end),now=k=>lvLinkedValue(k,stamp);
 const old=stEarlier(id,end,1).old,then=k=>old?lvLinkedValue(k,slot(id,old)):null;
 const v=end[1],show=n=>num(n)?number(n,2):'—';
 const drop=old?+(v-old[1]).toFixed(2):null;
 const yearly=!old?'No comparable figure a year earlier.':!drop?'Unchanged from a year ago.':
  `${number(Math.abs(drop),2)}${M[id].unit==='%'?' percentage points':id.startsWith('wf_')?' '+M[id].unit:''} ${drop>0?'higher':'lower'} than a year ago.`;
 let big=fmt(id,v,true),unit='',suffix='',note=yearly,parts=[],keys=[];
 if(['population','operational_capacity','occupancy'].includes(id)){
  const p=now('population'),cap=now('operational_capacity'),free=now('in_use_cna');
  if(num(p)&&cap>0){
   big=(100*p/cap).toFixed(1)+'%';unit='occupied';suffix=show(p)+' <small>of</small> '+show(cap)+' places';
   const headroom=cap-p;
   if(num(free)&&free>=0&&free<=cap&&free<=p){
    keys=[['Uncrowded places',free,'in_use_cna'],['Above that level',p-free,'above'],[headroom>=0?'Places left':'Over capacity',Math.abs(headroom),'operational_capacity']];
    if(headroom>=0)parts=[free,p-free,headroom]
   }else{
    keys=[['Population',p,'population'],['Uncrowded places',free,'in_use_cna'],[headroom>=0?'Places left':'Over capacity',Math.abs(headroom),'operational_capacity']];
    if(headroom>=0)parts=[p,0,headroom]
   }
   const prev=then('population'),before=then('in_use_cna');
   if(num(prev)){
    const change=p-prev;
    note=change?`The prison held <b>${number(Math.abs(change))} ${change>0?'more':'fewer'} ${Math.abs(change)===1?'person':'people'}</b> than a year ago.`:'The population was unchanged from a year ago.';
    if(num(free)&&num(before)&&p>free&&prev>before){
     const shift=change-(free-before),places=Math.abs(free-before);
     if(shift)note+=` The gap above uncrowded capacity ${shift>0?'widened':'narrowed'} by <b>${number(Math.abs(shift))}</b>${places?' as '+number(places)+(places===1?' place':' places')+(free>before?' came into use':' went out of use'):''}.`
    }else if(num(free))note+=' Uncrowded capacity is the number of places available without sharing beyond the designed cell occupancy.'
   }else note='The population and operational capacity refer to the same monthly snapshot.'
  }else keys=[['Population',p,'population'],['Capacity',cap,'operational_capacity'],['Uncrowded places',free,'in_use_cna']]
 }else if(id==='wf_adjusted'||id==='wf_gap'){
  const staff=now('wf_adjusted'),target=now('wf_target'),gap=now('wf_gap');
  unit='FTE';
  if(num(staff)&&target>0){
   big=(100*staff/target).toFixed(1)+'%';unit='of plan';
   suffix=show(staff)+' <small>of</small> '+show(target)+' FTE';
   parts=[staff,Math.max(target-staff,0)]
  }
  keys=[['Adjusted FTE',staff,'wf_adjusted'],['Planned FTE',target,'wf_target'],['Published gap',gap,'wf_gap']];
  note='The published gap uses unrounded figures. The plan describes the target regime and does not set a minimum safe staffing level.'
 }else if(id==='saf_crowding'){
  const avg=now('saf_average_population'),crowded=now('saf_crowded');
  unit='in crowded cells';parts=[v,100-v];
  keys=[['Average population',avg,'saf_average_population'],['In crowded cells',crowded,'saf_crowded'],['Sharing single cells',now('saf_double_crowded'),'saf_double_crowded']];
  note=yearly+' The counts are annual averages. People sharing single cells are included in the wider crowding figure.'
 }else if(id==='wf_sickness'){
  unit='days per staff member';
  keys=[['Total days lost',now('wf_lost'),'wf_lost'],['Average staff FTE',now('wf_average_staff'),'wf_average_staff'],['Days a year ago',old?.[1],id]];
  note=yearly+' Figures cover working days lost over 12 months, divided by average staff in post.'
 }else{
  unit=id==='saf_youth_assault_rate'?'per 100 young people':'per 1,000 prisoners';
  keys=[['A year ago',old?.[1],id],['Peer mean',refs.find(x=>x.name==='Peers')?.value],['National mean',refs.find(x=>x.name==='National')?.value]];
  note=yearly+' Each rate covers 12 months. Lower rates mean fewer recorded assaults relative to population.'
 }
 const bar=parts.length&&parts.every(p=>p>=0)?`<div class="lvBar" aria-hidden="true">${parts.map((p,i)=>p?`<i style="flex:${p};background:var(--lvPart${i})"></i>`:'').join('')}</div>`:'';
 const metrics=keys.map(([name,value,key],i)=>{
  const line=`<span>${bar&&parts.length===3?`<i style="background:var(--lvPart${i})"></i>`:''}${name}</span><b>${show(value)}</b>`;
  return key&&num(value)?btn('detail',line,'','',key,M[key].label+' · View full history'):'<div>'+line+'</div>'
 }).join('');
 const periods=rows(id).filter(r=>num(r[1])).reverse().map(r=>[String(r[0]),readable(labelPeriod(id,r))]);
 const selector=periods.length>1?`<label class="lvDate">${labelPeriod(id,end)} ${ico('ChevronDown')}<select aria-label="End period for ${esc(heading)}" data-lv-period>${options(periods,String(end[0]))}</select></label>`:labelPeriod(id,end);
 return `<div class="lvBreakdown"><div class="lvHead"><h2>${heading}</h2>${selector}</div>
 <div class="lvBig"><strong>${big}</strong><span>${unit}</span><b>${suffix}</b></div>${bar}
 <div class="lvKeys">${metrics}</div><p>${note}</p>
 ${btn('go','View all '+pages[topic][1].toLowerCase().replace(' & ',' and ')+' measures '+ico('ArrowRight'),'','lvLink',topic)}</div>`
}
function lvFocus(id,windowKey,items=[],periodIndex){
 if(!Object.hasOwn(lvFocusSpecs,id)||!num(last(id)?.[1]))return '';
 if(periodIndex==null&&lvFocusDate)periodIndex=M[id].slots.findIndex(s=>s[0]===lvFocusDate);
 const end=rows(id).find(r=>r[0]===periodIndex&&num(r[1]))||last(id);
 lvFocusDate=end[0]===last(id)[0]?'':slot(id,end)[0];
 let refs=[];
 if((id.endsWith('assault_rate')||id==='wf_sickness')&&A[selected].kind==='Current'){
  const found=items.find(x=>x.id===id&&x.t===end[0]);
  if(!found)cmSetup();
  const stats=found||cmPeriod(id,end[0],[selected]);
  refs=[{name:'Peers',value:(found||stats.records[0]).peer.value},{name:'National',value:stats.national.value}].filter(r=>num(r.value))
 }
 return `<section class="lvFocus" data-site="${esc(selected)}" data-metric="${id}" data-window="${windowKey}" data-period="${end[0]}" aria-label="Selected measure">
 ${lvFocusChart(id,end,windowKey,refs)}${lvBreakdown(id,end,refs)}</section>`
}
document.addEventListener('change',e=>{
 if(!e.target.matches('[data-lv-period]'))return;
 const panel=e.target.closest('.lvFocus');
 panel.outerHTML=lvFocus(panel.dataset.metric,panel.dataset.window,[],+e.target.value);
 document.querySelector('[data-lv-period]')?.focus({preventScroll:true})
});
function lvChartCursor(chart,index){
 const count=+chart.getAttribute('aria-valuemax'),i=Math.max(0,Math.min(count,Math.round(index)));
 const label=JSON.parse(chart.dataset.tips)[i],pos=count?100*i/count:50;
 const out=chart.querySelector('output');
 chart.setAttribute('aria-valuenow',i);chart.setAttribute('aria-valuetext',label);
 out.textContent=label;out.hidden=false;out.style.left=pos+'%';out.style.transform='translateX(-'+pos+'%)'
}
document.addEventListener('pointermove',e=>{
 const chart=e.target.closest('.lvHistory');if(!chart)return;
 const box=chart.querySelector('.lvPlot').getBoundingClientRect();
 lvChartCursor(chart,(e.clientX-box.left)/box.width*+chart.getAttribute('aria-valuemax'))
});
for(const event of ['pointerout','focusout'])document.addEventListener(event,e=>{
 const chart=e.target.closest('.lvHistory');
 if(chart&&!chart.contains(e.relatedTarget))chart.querySelector('output').hidden=true
});
document.addEventListener('keydown',e=>{
 const chart=e.target.closest('.lvHistory');if(!chart)return;
 const n=+chart.getAttribute('aria-valuenow');
 const next=({ArrowLeft:n-1,ArrowDown:n-1,ArrowRight:n+1,ArrowUp:n+1,Home:0,End:+chart.getAttribute('aria-valuemax')})[e.key];
 if(num(next)){e.preventDefault();lvChartCursor(chart,next)}
 if(e.key==='Escape')chart.querySelector('output').hidden=true
});

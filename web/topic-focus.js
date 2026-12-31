// Topic panels share the overview's cursor, keyboard navigation and range controls.
// A publication date can refer to several sites or two management periods. Only
// compare a single return for the selected site, and never merge handover rows.
function tpDated(id){
 const dates=new Map();
 for(const row of rows(id)){
  const [date,label]=slot(id,row);
  const one={date,label,row,value:row[1]};
  if(dates.has(date))dates.set(date,{date,label,multiple:true});
  else dates.set(date,one)
 }
 return [...dates.values()].sort((a,b)=>a.date.localeCompare(b.date))
}
function tpReading(id,point,compact=false){
 if(!point)return 'No return';
 if(point.multiple)return 'Separate returns';
 if(!point.row)return 'No return';
 const value=point.value;
 if(!num(value))return value==null||value===''?'No return':fmt(id,value);
 const grade=assessment(id,value);
 return grade&&!compact?esc(grade)+' ('+value+'/4)':fmt(id,value,compact)
}
function tpDateLabel(id,p){
 return p.row?labelPeriod(id,p.row):esc(p.label)
}
function tpFocusWindow(id,points,end,key){
 const irregular=/^wf_(hmip|survey)_/.test(id);
 // Use the publication calendar, not the intervals between this site's returns.
 const dates=[...new Set(M[id].slots.map(s=>stMonth(s[0])))].sort((a,b)=>a-b);
 const gaps=dates.slice(1).map((m,i)=>m-dates[i]);
 const step=irregular?0:[1,3,12].find(n=>gaps.length&&gaps.filter(d=>d===n).length>=gaps.length*.6)||0;
 const upper=stMonth(end.date);
 const lower=key==='All'?-Infinity:upper-12*parseInt(key)+(step&&step<12?step:0);
 const visible=points.filter(p=>p.date<=end.date&&stMonth(p.date)>=lower);
 const result=[];
 for(const p of visible){
  const prev=result.at(-1);
  if(step&&prev){
   for(let m=stMonth(prev.date)+step;m<stMonth(p.date);m+=step){
    const dt=new Date(Date.UTC(Math.floor((m-1)/12),(m-1)%12,1));
    const label=dt.toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
    result.push({date:dt.toISOString().slice(0,10),label})
   }
  }
  result.push(p)
 }
 return {series:result,step}
}
function tpFocusHistory(spec,end,points,key){
 const {id}=spec;
 // These measures need the same scales, accompanying series and aligned peer
 // means as the overview, without changing the overview's selected period.
 if(Object.hasOwn(lvFocusSpecs,id)&&num(end.value)&&points.length>1){
  let refs=[];
  if((id.endsWith('assault_rate')||id==='wf_sickness')&&A[selected].kind==='Current'){
   cmSetup();
   const stats=cmPeriod(id,end.row[0],[selected]);
   refs=[{name:'Peers',value:stats.records[0].peer.value},{name:'National',value:stats.national.value}].filter(r=>num(r.value))
  }
  return lvFocusChart(id,end.row,key,refs,'tpRange')
 }
 const {series,step}=tpFocusWindow(id,points,end,key);
 const title=spec.title||M[id].label;
 const ranges=['1Y','3Y','5Y','All'].map(k=>`<button type="button" data-act="tpRange" data-v="${k}" aria-pressed="${k===key}">${k}</button>`).join('');
 const head=`<div class="lvHead"><h2>${btn('detail',esc(title),'','',id,'View history and source for '+M[id].label)}</h2>
 ${points.length>1?'<div class="lvRanges" role="group" aria-label="Chart range">'+ranges+'</div>':''}</div>`;
 const ordinal=M[id].unit==='rating',unit=M[id].unit,n=series.length;
 const tips=series.map(p=>readable(tpDateLabel(id,p)+' · '+tpReading(id,p)));
 const changed=end.row&&series.some(p=>p.row&&!comparable(id,p.row,end.row));
 const frequency=/^wf_hmip_/.test(id)?'Inspection dates':/^wf_survey_/.test(id)?'Survey publications':({1:'Monthly',3:'Quarterly',12:'Annual'})[step]||'Dated returns';
 const missing=series.some(p=>!num(p.value));
 const label=ordinal?'Rating out of 4':unit==='£'?'Cash prices':unit==='%'?'Percentage':unit==='count'?'Count':unit;
 const annotation=changed?'Reporting basis changed':!step&&n>1?'Dates shown at equal intervals':n===1?'One return in this window':frequency+' figures';
 const legend=`<div class="lvLegend"><span><i></i>${esc(label)}</span>${missing?'<span>— No numeric result</span>':''}<span class="lvStamp">${annotation}</span></div>`;
 const values=series.map(p=>p.value).filter(num);
 const namedScale=ordinal&&!!assessment(id,4)&&n>1;
 const slider=`class="lvHistory tpHistory${ordinal&&n>1?' tpOrdinal':''}${namedScale?' tpNamedScale':''}" role="slider" tabindex="0" aria-label="${esc(title)} · use arrow keys to explore dates" aria-valuemin="0" aria-valuemax="${n-1}" aria-valuenow="${n-1}" aria-valuetext="${esc(tips.at(-1))}" data-tips="${esc(JSON.stringify(tips))}"`;
 let content='';
 if(n===1||!values.length||['rank','text','date'].includes(unit)){
  // Avoid inventing a trajectory for a single observation or a suppressed series.
  const rating=ordinal&&num(end.value)?`<div class="tpGrades">${[1,2,3,4].map(i=>`<span class="${end.value===i?'tpChosen':''}">${i}</span>`).join('')}</div>`:'';
  content=`<div class="tpOne"><span>${tpDateLabel(id,end)}</span><strong>${tpReading(id,end)}</strong>${rating}${n>1?'<small>Use the arrow keys to inspect earlier returns.</small>':''}</div>`
 }else{
  // Discrete columns keep individual years separate, including when methods
  // change. Ordinal grades use labelled points on a fixed four-level scale.
  const high=Math.max(0,...values),low=Math.min(0,...values);
  const raw=(high-low||1)/4,base=10**Math.floor(Math.log10(raw));
  let inc=[1,1.5,2,2.5,3,5,10].map(x=>x*base).find(x=>x>=raw)||raw;
  if(['count','people','places'].includes(unit))inc=Math.max(1,Math.ceil(inc));
  const min=ordinal?1:Math.floor(low/inc)*inc;
  const max=ordinal?4:unit==='%'&&low>=0&&high<=100&&high>=60?100:Math.max(min+inc,Math.ceil(high/inc)*inc);
  const tickStep=ordinal?1:max===100&&unit==='%'&&min===0?25:inc;
  const at=v=>100*(max-v)/(max-min);
  const x=i=>100*i/(n-1);
  const tickLabel=v=>{
   const f=Math.abs(v)>=1e6?1e6:Math.abs(v)>=1e3?1e3:1;
   return (unit==='£'?'£':'')+number(+(v/f).toFixed(4),3)+(f===1e6?'m':f===1e3?'k':'')+(unit==='%'?'%':'')
  };
  const ticks=Array.from({length:Math.round((max-min)/tickStep)+1},(_,i)=>min+i*tickStep);
  const grid=ticks.map(v=>`<div class="lvTick" style="top:${at(v)}%"><span>${namedScale?'<em>'+esc(assessment(id,v))+'</em>':''}${tickLabel(v)}</span></div>`).join('');
  const marks=series.map((p,i)=>{
   const left='left:'+x(i)+'%;';
   if(!num(p.value))return `<span class="tpBlank" style="${left}">—</span>`;
   const top=at(p.value);
   if(ordinal)return `<span class="tpDot" style="${left}top:${top}%">${p.value}</span>`;
   return `<i class="tpColumn" style="${left}top:${Math.min(top,at(0))}%;height:${Math.abs(top-at(0))}%"></i>`
  }).join('');
  const count=Math.min(step===12?6:5,n);
  const labels=Array.from({length:count},(_,j)=>{
   const i=Math.round((n-1)*j/(count-1));
   const label=series[i].label.replace(/ (19|20)(\d\d)$/,' $2');
   return `<span class="lvX ${!i?'lvFirst':i===n-1?'lvLast':'lvInner'}" style="left:${x(i)}%">${esc(label)}</span>`
  }).join('');
  content=grid+marks+labels
 }
 return `<div class="lvTrend">${head}${legend}<div ${slider}><div class="lvPlot" aria-hidden="true" style="--tpColumnWidth:${60/Math.max(1,n-1)}%">${content}<output hidden></output></div></div></div>`
}
function tpFocusSummary(spec,end,points){
 const {id}=spec,title=spec.heading||'Period breakdown',unit=M[id].unit;
 const optionsList=points.slice().reverse().map(p=>[p.date,readable(tpDateLabel(id,p))]);
 const picker=points.length>1?`<label class="lvDate">${tpDateLabel(id,end)} ${ico('ChevronDown')}<select data-tp-period aria-label="End period for ${esc(spec.title||M[id].label)}">${options(optionsList,end.date)}</select></label>`:tpDateLabel(id,end);
 const atEnd=p=>p.date===end.date&&p.label===end.label;
 const details=[];
 if(end.row){
  for(const [other,label] of spec.related||[]){
   if(!M[other]||other===id)continue;
   const match=tpDated(other).find(atEnd);
   if(!match?.row)continue;
   if(/^wf_(hmip|survey)_/.test(id)&&slot(id,end.row)[2]!==slot(other,match.row)[2])continue;
   details.push([other,label||M[other].label,match])
  }
 }
 const past=points.filter(p=>p.date<end.date);
 const prior=past.findLast(p=>stMonth(p.date)===stMonth(end.date)-12);
 const eligible=num(end.value)&&num(prior?.value)&&!isRecord(id)&&!/^wf_(survey|hmip)_/.test(id)&&
  stEarlier(id,end.row,1).old===prior.row&&previous(id,end.row)===prior.row;
 let change='',caption='';
 if(eligible){
  const diff=+(end.value-prior.value).toFixed(2);
  const signed=diff?(diff>0?'+':'−')+(unit==='£'?'£':'')+number(Math.abs(diff),2)+(unit==='%'?' pp':''):'Unchanged';
  change=`${signed} vs ${period(id,prior.row)}`;
  if(!details.length)details.push([id,'A year earlier',prior])
 }
 if(!details.length&&!end.multiple&&past.length){
  const p=past.at(-1);
  if(p.row&&end.row&&comparable(id,end.row,p.row)&&(!prior||prior!==p||isRecord(id))){
   details.push([id,'Earlier return · '+readable(tpDateLabel(id,p)),p])
  }
 }
 if(num(end.value)){
  caption=assessment(id,end.value)||(!['%','£','rating','count','number','rank','score'].includes(unit)?unit:'')
 }
 const detail=(key,body,name)=>btn('detail',body,'','',key,name+' · History and source');
 const values=details.map(([key,label,p])=>{
  const value=tpReading(key,p,true);
  const grade=assessment(key,p.value);
  const item=`<span>${esc(label)}</span><b>${value}</b>${grade?'<small>'+esc(grade)+'</small>':''}`;
  return detail(key,item,M[key].label)
 }).join('');
 const keys=values?`<div class="lvKeys" style="--tpKeys:${Math.min(details.length,3)}">${values}</div>`:'';
 const bar=unit==='%'&&num(end.value)&&end.value>=0&&end.value<=100?`<div class="lvBar" aria-hidden="true"><i style="width:${end.value}%;background:var(--lvPart0)"></i></div>`:'';
 let note=spec.note||M[id].note||'';
 if(end.multiple)note='This period contains separate returns. Open the source and history to inspect each record.';
 else if(id.startsWith('perf_cost')&&end.date==='2025-03-31'&&Object.hasOwn(transitionCosts,selected))note=transitionCosts[selected]+' Unit costs may not be comparable with earlier years.';
 else if(!num(end.value)&&(!end.value||symbolLabel(id,end.value)))note='No numeric figure was published for this period. '+note;
 const value=tpReading(id,end,true);
 return `<div class="lvBreakdown"><div class="lvHead"><h2>${esc(title)}</h2>${picker}</div>
 <div class="lvBig"><strong class="${num(end.value)?'':'tpTextValue'}">${value}</strong><span>${esc(caption)}</span><b>${change}</b></div>
 ${bar}${keys}<p>${esc(note)}</p>
 <div class="tpLinks">${btn('detail','Source and history','FileText','lvLink',id)}${end.row?btn('tpAcross','Across sites '+ico('ArrowRight'),'','lvLink',id,'Explore this period across establishments'):''}</div></div>`
}
function tpFocus(spec,windowKey='3Y',endDate=''){
 if(!spec||!M[spec.id])return '';
 const {id}=spec,points=tpDated(id);
 if(!points.length)return '';
 const end=points.find(p=>p.date===endDate)||points.at(-1);
 const key=['1Y','3Y','5Y','All'].includes(windowKey)?windowKey:'3Y';
 return `<section class="lvFocus tpFocus" data-metric="${esc(id)}" data-period="${esc(end.date)}" data-window="${key}" aria-label="${esc(spec.title||M[id].label)}">
 ${tpFocusHistory(spec,end,points,key)}${tpFocusSummary(spec,end,points)}</section>`
}

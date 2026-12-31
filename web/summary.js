// Cross-topic overview and the measure browser.
let overviewSet='core';
const savedSelections=new Map();
const readingSets={
 core:['saf_assault_rate','saf_youth_assault_rate','saf_harm','saf_youth_harm','saf_crowding','wf_officers','perf_housed','perf_employment_6m','perf_cost_prisoner','saf_assaults','wf_staff'],
 safety:['saf_assaults','saf_youth_assaults','saf_staff','saf_youth_staff','saf_serious','saf_youth_serious','saf_harm','saf_youth_harm','saf_hospital','saf_deaths','saf_youth_force','saf_youth_separations'],
 security:['saf_find_drugs','saf_find_weapons','saf_find_phones','saf_find_sims','saf_find_alcohol','saf_barricades','saf_at_height'],
 people:['wf_staff','wf_officers','wf_support','wf_sickness','wf_gap','wf_survey_morale','perf_resignation','perf_sickness'],
 release:['perf_attendance','perf_activity','perf_housed','perf_employment_6w','perf_employment_6m','reoff_rate','reoff_cohort','reoff_youth_rate','reoff_youth_cohort']
};
const measureIcons={Population:'Users',Safety:'ShieldCheck',Workforce:'BriefcaseBusiness',Performance:'ChartNoAxesCombined',Security:'ShieldAlert',Costs:'PoundSterling',Inspections:'ClipboardCheck',Outcomes:'GraduationCap',Education:'BookOpen',Programmes:'BookOpen'};
function assessment(id,v){
 if(id==='perf_rating')return status(v);
 if((id.startsWith('wf_hmip_')||id.startsWith('perf_hmip_'))&&M[id].unit==='rating')return ['','Poor','Not sufficiently good','Reasonably good','Good'][v]||'';
 return '';
}
function saved(){
 if(!savedSelections.has(selected)){
 let data=[];
 try{const prev=JSON.parse(get('brief.'+selected));data=JSON.parse(get('stars.'+selected))||prev?.marked||[]}catch{}
 savedSelections.set(selected,new Set(Array.isArray(data)?data.filter(id=>rows(id).length):[]));
 }
 return savedSelections.get(selected);
}
function starButton(id){
 const on=saved().has(id),title=(on?'Remove from highlights':'Save to highlights')+' · '+M[id].label;
 return `<button data-act="star" data-v="${id}" class="icon starMeasure" aria-pressed="${on}" aria-label="${esc(title)}" title="${esc(title)}">${ico('Star')}</button>`;
}
function toggleStar(id){
 const list=saved();list.has(id)?list.delete(id):list.add(id);set('stars.'+selected,JSON.stringify([...list]));
 if(view==='highlights'&&!$('dialog').open){render();return}
 document.querySelectorAll('.starMeasure').forEach(b=>{if(b.dataset.v===id){const active=document.activeElement===b,holder=b.parentElement;b.outerHTML=starButton(id);if(active)holder.querySelector('.starMeasure')?.focus({preventScroll:true})}});
 updateStars();
}
function updateStars(){
 const n=saved().size,nav=document.querySelector('#nav [data-v="highlights"] span');
 if(nav)nav.innerHTML='Highlights'+(n?' <b class="saveCount">'+n+'</b>':'');
}
function labelPeriod(id,r){
 if(!r)return '—';
 const p=period(id,r);
 if(id==='saf_assault_rate'||id==='wf_sickness'||/^saf_youth_/.test(id)||id.endsWith('_sep'))return 'Year to '+p;
 return p;
}
function readValue(id,r){
 if(!r)return '—';const v=r[1];
 if(num(v)&&assessment(id,v))return '<span class="grade grade'+v+'">'+esc(assessment(id,v))+'</span>';
 if(!num(v))return '<span class="muted">'+fmt(id,v)+'</span>';
 return fmt(id,v);
}
const readable=v=>{let t=document.createElement('span');t.innerHTML=v;return t.textContent};
function changeLabel(id,now,then){
 if(!num(now)||!num(then)||['rating','rank','text','date'].includes(M[id].unit))return '<span class="muted">—</span>';
 const v=+(now-then).toFixed(2),u=M[id].unit;
 if(!v)return '<span class="muted">No change</span>';
 return '<span class="changeLabel">'+(v>0?'+':'−')+(u==='£'?'£':'')+number(Math.abs(v),2)+(u==='%'?' pp':['days','hours','months','FTE'].includes(u)?' '+u:'')+'</span>';
}
async function copyHighlights(){
 const text=[full(selected)+' · England and Wales · '+checkLabel(),...[...saved()].map(id=>{
  const r=last(id),s=slot(id,r),o=previous(id,r);
  return M[id].label+' · '+readable(labelPeriod(id,r))+' · '+readable(readValue(id,r))+(num(o?.[1])&&num(r[1])?' (previous year '+readable(readValue(id,o))+')':'')+'\n'+F[s[2]][5];
 })].join('\n\n');
 try{await navigator.clipboard.writeText(text);const el=$('copied');if(el)el.textContent='Copied with sources'}
 catch{showModal('Copy highlights','<textarea id="copyText" readonly>'+esc(text)+'</textarea>',true);$('copyText').select()}
}
function highlights(){
 const ids=[...saved()];
 rowsExport=[['Establishment','Topic','Measure','Latest period','Result','Source value','Unit','Previous period','Previous value','Change','Change unit','Source URL','Previous source URL','Definition'],...ids.map(id=>{
 const r=last(id),o=previous(id,r),m=M[id],c=num(r[1])&&num(o?.[1]);
 return [full(selected),m.group,m.label,readable(labelPeriod(id,r)),readable(readValue(id,r)),r[1],m.unit,c?readable(labelPeriod(id,o)):'',c?o[1]:'',c?+(r[1]-o[1]).toFixed(5):'',c?(m.unit==='%'?'percentage points':m.unit):'',F[slot(id,r)[2]][5],c?F[slot(id,o)[2]][5]:'',m.note];
 })];
 return chooseSite()+jointNote()+'<section class="panel">'+miniHead('Highlights',ids.length+' saved for this site in this browser.',ids.length?'<div class="row"><small id="copied" role="status"></small>'+btn('copy','Copy with sources','ClipboardList','btn primary')+'</div>':'')+(ids.length?measureTable(ids):'<div class="blankStar">'+ico('Star')+'<h2>Keep the figures you use</h2><p>Select the star beside a measure to save it here, then copy the figures with their publication links.</p>'+btn('go','Browse measures','Table2','btn primary','all')+'</div>')+'</section>';
}
function isRecord(id){return ['text','date','rating','rank'].includes(M[id].unit)}
function recordRows(ids){
 const record=ids.map(id=>{
 const m=M[id],r=last(id);
 let type=id.startsWith('perf_hmip_')?'Annual performance return':id.startsWith('wf_hmip_')?'On-site inspection':m.group;
 return `<div class="recordItem">${starButton(id)}<button data-act="detail" data-v="${id}"><span>${esc(m.label)}<small>${esc(type)}</small></span><span>${labelPeriod(id,r)}</span><strong>${readValue(id,r)}</strong></button></div>`
 }).join('');
 return '<div class="records"><h3>'+(view==='inspections'?'Assessment records':'Ratings and reference information')+'</h3><div class="recordCols"><span>Measure</span><span>Period</span><span>Reported result</span></div>'+record+'</div>';
}
function measureTable(ids,includeGroup=true){
 if(!ids.length)return noData();
 const records=ids.filter(isRecord),values=ids.filter(id=>!isRecord(id));
 return (values.length?numberTable(values,includeGroup):'')+(records.length?recordRows(records):'');
}
function numberTable(ids,includeGroup=true){
 if(!ids.length)return noData();
 const lines=ids.map(id=>{
 const m=M[id],r=last(id),old=previous(id,r);
 return `<tr class="numberReading" data-act="detail" data-v="${id}"><td class="favCell">${starButton(id)}</td><td class="measureTitle"><button data-act="detail" data-v="${id}">${esc(m.label)}</button>${includeGroup?'<small>'+esc(m.group)+'</small>':''}</td><td class="asOf">${labelPeriod(id,r)}</td><td class="readNum latest">${readValue(id,r)}</td><td class="readNum earlier">${readValue(id,old)}</td><td class="readNum dif">${changeLabel(id,r?.[1],old?.[1])}</td></tr>`;
 }).join('');
 return `<div class="scroll readings"><table><thead><tr><th aria-label="Highlight"></th><th>Measure</th><th>Period</th><th class="end">Latest</th><th class="end">Year earlier</th><th class="end">Change</th></tr></thead><tbody>${lines}</tbody></table></div><p class="tableKey">Changes in percentages use percentage points (pp). FTE means full-time equivalent. A dash means no comparable value.</p>`;
}
function summaryHead(icon,title,date,id){
 return `<div class="sumHead"><h2>${ico(icon)}${esc(title)}</h2><span>${esc(date)}</span>${id?iconbtn('detail','Info','View definition and source',id):''}</div>`;
}
function capacityPanel(){
 const p=last('population'),c=last('operational_capacity'),u=last('in_use_cna');
 if(!p||!num(p[1]))return '';
 const day=slot('population',p)[0],n=p[1],cap=c&&slot('operational_capacity',c)[0]===day?c[1]:null,normal=u&&slot('in_use_cna',u)[0]===day?u[1]:null;
 const ratio=cap>0?100*n/cap:null,split=num(normal)&&normal>0&&normal<n&&normal<cap,scale=Math.max(cap||0,n,1);
 const ruler=cap>0?`<div class="capacityTrack" role="img" aria-label="${number(n)} people, ${number(cap)} operational places"><i style="width:${100*(split?normal:Math.min(cap,n))/scale}%"></i>${split?'<i class="capExtra" style="width:'+100*(Math.min(n,cap)-normal)/scale+'%"></i>':''}${n>cap?'<i class="capOver" style="width:'+100*(n-cap)/scale+'%"></i>':''}</div>`:'';
 const diff=cap-n;
 const stats=[['operational_capacity','Operational capacity',cap,''],['in_use_cna','Uncrowded capacity',normal,'normal'],['difference',diff<0?'Over capacity':'Places remaining',num(cap)?Math.abs(diff):null,'space']].map(([id,label,v,x])=>num(v)?`<button data-act="detail" data-v="${id}" class="capStat ${x}"><span>${label}</span><b>${number(v)}</b></button>`:'').join('');
 const prior=previous('population',p);
 const diffYear=num(prior?.[1])?n-prior[1]:null;
 const desc=cap===0?'No operational places were recorded at this date.':normal>0?'The population was '+(n===normal?'at':('<strong>'+number(Math.abs(n-normal))+'</strong> '+(n>normal?'above':'below')))+' uncrowded capacity.':'Occupancy uses the number of operational places available at this date.';
 return `<section class="panel capBox">${summaryHead('Users','Population and places',dateText(day),'population')}<div class="headline"><button data-act="detail" data-v="population">${number(n)} <small>people</small></button>${ratio!==null?'<button class="occupy" data-act="detail" data-v="occupancy">'+number(ratio,1)+'% occupied</button>':''}</div>${ruler}<div class="capValues">${stats}</div><div class="sumNote"><span class="${split?'amberKey':''}">${desc}</span>${diffYear!==null&&cap>0?'<span class="yearPop">Population '+(diffYear===0?'unchanged':(diffYear>0?'up ':'down ')+number(Math.abs(diffYear)))+' since '+period('population',prior)+'.</span>':''}</div></section>`;
}
function performancePanel(){
 const r=last('perf_rating'),v=r?.[1],s=last('perf_score');
 if(!num(v)||!status(v))return '';
 const date=slot('perf_rating',r),o=rows('perf_rating').findLast(q=>+slot('perf_rating',q)[0].slice(0,4)===+date[0].slice(0,4)-1&&num(q[1]));
 const tags=[1,2,3,4].map(i=>`<span class="${v===i?'picked':''}"><i></i>${status(i)}</span>`).join('');
 const priorScore=previous('perf_score',s);
 const score=num(s?.[1])&&slot('perf_score',s)[0]===date[0]?'<button data-act="detail" data-v="perf_score">Score <b>'+fmt('perf_score',s[1])+'</b></button>':'';
 const scoreText=score&&num(priorScore?.[1])?'<p class="scoreReading">The score '+(s[1]===priorScore[1]?'stayed at '+fmt('perf_score',s[1]):(s[1]>priorScore[1]?'rose':'fell')+' from <b>'+fmt('perf_score',priorScore[1])+'</b> to <b>'+fmt('perf_score',s[1])+'</b>')+'.'+(o&&o[1]===v?' The rating stayed the same.':'')+'</p>':'';
 return `<section class="panel ratingBox grade${v}">${summaryHead('ClipboardCheck','Performance rating',date[1],'perf_rating')}<button class="ratingTitle" data-act="detail" data-v="perf_rating">${esc(status(v))}<small>${v} of 4</small></button><div class="ratingScale">${tags}</div>${scoreText}<div class="sumNote paired">${score}${o?'<span>'+period('perf_rating',o)+' · <b>'+status(o[1])+'</b></span>':'<span>Annual assessment</span>'}</div></section>`;
}
function crowdPanel(){
 const id='saf_crowding',r=last(id),v=r?.[1],o=previous(id,r);
 if(!num(v))return '';
 return `<section class="panel crowdBox">${summaryHead('BedDouble','Crowded cells',slot(id,r)[1],id)}<button class="ratingTitle" data-act="detail" data-v="${id}">${fmt(id,v)}<small>of prisoners</small></button><p>This share comes from monthly counts of people living in cells above their uncrowded capacity.</p><div class="sumNote paired">${num(o?.[1])?'<span>'+period(id,o)+' · '+fmt(id,o[1])+'</span>'+changeLabel(id,v,o[1]):'<span>Annual crowding measure</span>'}</div></section>`;
}
function inspectionPanel(){
 const ids=available(Object.keys(M).filter(i=>i.startsWith('wf_hmip_')&&M[i].unit==='rating'));
 if(!ids.length)return '';
 const latest=ids.map(i=>slot(i,last(i))[0]).sort().at(-1);
 const lines=ids.filter(id=>slot(id,last(id))[0]===latest).map(id=>`<button class="inspectionRow" data-act="detail" data-v="${id}"><span>${esc(M[id].label.replace(/^Inspection\s*[–-]\s*/,''))}</span>${readValue(id,last(id))}</button>`).join('');
 return `<section class="panel inspectBox">${summaryHead('ClipboardList','Inspection judgements','')}<p class="note">HM Inspectorate of Prisons · ${dateText(latest)}</p><div class="inspectRows">${lines}</div>${btn('go','Inspection reports','FileText','btn','reports')}</section>`;
}
function pair(a,b,cls=''){
 return a&&b?'<div class="sumGrid '+cls+'">'+a+b+'</div>':a||b||'';
}
// Keep every headline attached to its own reporting period. Only pair figures
// from the same return, and never substitute a zero for a suppressed count.
function summaryAligned(a,b){
 const x=slot(a,last(a)),y=slot(b,last(b));
 return num(last(a)?.[1])&&num(last(b)?.[1])&&x[0]===y[0]&&x[1]===y[1]&&x[2]===y[2];
}
function overviewFacts(young){
 const cards=[],value=id=>last(id)?.[1],usable=id=>!pastReturn(id)&&num(value(id))&&!handover(id,last(id),selected);
 function add(id,icon,label,context,unit=''){
  if(!usable(id))return;
  const r=last(id),v=value(id);
  const display=id==='wf_gap'?number(Math.abs(v),1):fmt(id,v,true);
  cards.push(`<button data-act="detail" data-v="${id}" title="${esc(M[id].label)} · Definition and history">
   <span class="factLabel">${ico(icon)}${esc(label)}</span>
   <strong>${display}${unit?` <small>${esc(unit)}</small>`:''}</strong>
   <span class="factContext">${context}</span><small>${labelPeriod(id,r)}</small>${cmSnapshot(id,r)}</button>`);
 }
 function annual(id,fallback){
  const v=value(id),was=previous(id,last(id))?.[1];
  if(!num(was)||!num(v))return fallback;
  const d=+(v-was).toFixed(2);
  const word=id==='saf_youth_force'?(d>0?'more':'fewer'):(d>0?'higher':'lower');
  return !d?'Unchanged on last year':(M[id].unit==='£'?'£':'')+number(Math.abs(d),2)+' '+word+' than a year earlier';
 }
 if(!young){
  const avg=summaryAligned('saf_crowding','saf_crowded')?number(value('saf_crowded'))+' prisoners on average':'Share of prisoners';
  add('saf_crowding','BedDouble','In crowded cells',avg);
 }
 const rate=young?'saf_youth_assault_rate':'saf_assault_rate';
 add(rate,'ShieldAlert','Assault rate',annual(rate,young?'Based on the youth population':'Based on the prison population'),M[rate].unit);
 if(young){
  add('saf_youth_harm','HeartPulse','Self-harm incidents',summaryAligned('saf_youth_harm','saf_youth_people_harm')?number(value('saf_youth_people_harm'))+' people involved':'Recorded incidents');
  add('saf_youth_force','Shield','Use of force',annual('saf_youth_force','Recorded incidents'),'incidents');
 }
 if(summaryAligned('wf_gap','wf_target')&&summaryAligned('wf_gap','wf_adjusted')){
  const gap=value('wf_gap');
  add('wf_gap','UserRoundCheck','Officer staffing',number(value('wf_adjusted'))+' adjusted FTE · '+number(value('wf_target'))+' planned',gap===0?'FTE gap':gap<0?'FTE below target':'FTE above target');
 }else if(usable('wf_officers'))add('wf_officers','UserRoundCheck','Prison officers','Bands 3–5 in post','FTE');
 else add('perf_sickness','BriefcaseBusiness','Staff sickness','Lost per staff member','days');
 add('perf_cost_prisoner','PoundSterling','Cost per prisoner',annual('perf_cost_prisoner','Overall annual cost'));
 if(cards.length<2)return '';
 return `<section class="panel overviewFacts" aria-label="Key figures" data-count="${Math.min(4,cards.length)}">${cards.slice(0,4).join('')}</section>`;
}
function incidentCalendar(young){
 const labels=young?
  [['saf_youth_assaults','All assaults'],['saf_youth_staff','On staff'],['saf_youth_serious','Serious'],['saf_youth_harm','Self-harm']]:
  [['saf_assaults_month','All assaults'],['saf_staff_month','On staff'],['saf_serious_month','Serious'],['saf_harm_month','Self-harm']];
 const start=labels[0][0],end=slot(start,last(start))[0];
 if(!end)return '';
 // Six calendar months, or five rolling year-ends for quarterly youth returns.
 const n=young?5:6;
 const dates=Array.from({length:n},(_,i)=>{
  const d=new Date(Date.UTC(+end.slice(0,4),+end.slice(5,7)-1-(n-1-i)*(young?3:1),1));
  return [d.toISOString().slice(0,7),d.toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'}),d.getUTCFullYear()];
 });
 const series=labels.map(([id,label])=>{
  const lookup=new Map(rows(id).map(r=>[slot(id,r)[0].slice(0,7),r[1]]));
  return [id,label,dates.map(([d])=>lookup.get(d))];
 });
 if(!series.some(([,_,values])=>values.filter(num).length>=2))return '';
 const from=dates[0],to=dates.at(-1),sameYear=from[2]===to[2];
 const title=young?'Youth incidents':'Monthly incidents';
 const stamp=from[1]+(sameYear?'':' '+from[2])+' – '+to[1]+' '+to[2];
 const headers=dates.map(([,mon,year])=>`<th scope="col">${mon}${sameYear?'':'<small>'+year+'</small>'}</th>`).join('');
 let missing=false;
 const lines=series.map(([id,label,values])=>{
  const peak=Math.max(1,...values.filter(num));
  const cells=values.map((v,i)=>{
   if(!num(v))missing=true;
   const count=num(v)?number(v):'—';
   const tag=(young?'Year to ':'')+dates[i][1]+' '+dates[i][2]+' · '+(num(v)?count:'Missing or withheld');
   return `<td title="${tag}"><span${num(v)?' style="--shade:'+Math.round(4+34*v/peak)+'%"':''}>${count}</span></td>`;
  }).join('');
  return `<tr data-act="detail" data-v="${id}"><th scope="row"><button data-act="detail" data-v="${id}" aria-label="${esc(M[id].label)}">${label}</button></th>${cells}</tr>`;
 }).join('');
 let note='';
 const totals=series[0][2];
 if(!young&&totals.every(num)&&!(from[0]<'2018-04'&&to[0]>='2018-04')){
  const early=totals[0]+totals[1]+totals[2],later=totals[3]+totals[4]+totals[5],d=later-early;
  note=`<p class="incidentSummary"><b>${number(later)}</b> ${later===1?'assault':'assaults'} in ${dates[3][1]}–${to[1]}, ${d?number(Math.abs(d))+(d<0?' fewer':' more')+' than':'the same as'} in ${from[1]}–${dates[2][1]}.</p>`;
 }
 const key=(young?'Each column covers the year to that month. Periods overlap. ':'')+'Deeper shading means more incidents within a row. Assault categories overlap.'+(missing?' A dash means missing or withheld.':'');
 return `<section class="panel incidentPanel">${summaryHead('CalendarDays',title,stamp)}
 ${note}<table class="incidentTable" aria-label="${title} · ${stamp}"><thead><tr><th scope="col">${young?'Year to':'Month'}</th>${headers}</tr></thead><tbody>${lines}</tbody></table>
 <p class="note">${key}</p>${btn('go','Safety &amp; security','ArrowRight','textlink','safety')}</section>`;
}
function outcomesPanel(young){
 if(young){
  const id='perf_youth_expectations',r=last(id);
  if(!num(r?.[1]))return '';
  const items=[['delivery','Education delivery'],['inspection','Education inspection'],['housing','Housing arranged in time'],['training','Education, training or work arranged']];
  const list=items.map(([key,label])=>{
   const i='perf_youth_'+key,q=last(i);
   if(slot(i,q)[0]!==slot(id,r)[0]||!q?.[1]||emptySymbols[q[1]])return '';
   return `<button class="inspectionRow" data-act="detail" data-v="${i}"><span>${label}</span><b>${fmt(i,q[1])}</b></button>`;
  }).join('');
  return `<section class="panel outcomeBox">${summaryHead('GraduationCap','Youth performance',slot(id,r)[1],id)}
  <p class="incidentSummary"><b>${fmt(id,r[1])}</b> of applicable indicators met expectations.</p>${list}
  ${btn('go','Youth performance','ArrowRight','textlink','performance')}</section>`;
 }
 const options=[['perf_activity','At least half-time activity'],['perf_housed','Housed on the first night'],['perf_employment_6w','Employed after 6 weeks'],['perf_employment_6m','Employed after 6 months']];
 const latest=options.map(([id])=>slot(id,last(id))[0]).filter(Boolean).sort().at(-1);
 if(!latest)return '';
 let stamp='',hasTarget=false;
 const lines=options.map(([id,label])=>{
  const r=last(id),v=r?.[1],t=id+'_target';
  if(!num(v)||v<0||v>100||slot(id,r)[0]!==latest)return '';
  stamp=slot(id,r)[1];
  const target=summaryAligned(id,t)?last(t)[1]:null;
  const valid=num(target)&&target>=0&&target<=100;
  hasTarget=hasTarget||valid;
  const diff=valid?+(v-target).toFixed(2):null;
  const gap=valid?(diff===0?'At target':number(Math.abs(diff),2)+' pp '+(diff<0?'below':'above')):'';
  return `<div class="outcomeLine">
  <button data-act="detail" data-v="${id}"><span>${label}</span><strong>${fmt(id,v)}</strong></button>
  <span class="outcomeTrack" aria-hidden="true"><i style="width:${v}%"></i>${valid?'<b style="left:'+target+'%"></b>':''}</span>
  ${valid?`<button class="outcomeGoal" data-act="detail" data-v="${t}"><span>Target ${fmt(t,target)}</span><span>${cmTarget(id,v,target,gap)}</span></button>`:''}</div>`;
 }).join('');
 if(!lines)return '';
 return `<section class="panel outcomeBox">${summaryHead('GraduationCap','Activity and release',stamp)}
 ${lines}<p class="note">Housing and employment cover eligible releases.${hasTarget?' Markers show targets. Gaps are in percentage points (pp).':''}</p>
 ${btn('go','Learning &amp; release','ArrowRight','textlink','outcomes')}</section>`;
}
function overview(){
 const young=A[selected].cohort==='Children';
 const ids=metricList(),cap=capacityPanel(),rating=young?'':performancePanel(),inspect=inspectionPanel(),facts=overviewFacts(young);
 const crowd=!young&&!facts&&!rating?crowdPanel():'';
 const incidents=incidentCalendar(young),heat=young?'':obHeat(),outcomes=outcomesPanel(young);
 rowsExport=exportMeasures(ids);
 const groups=Object.entries(readingSets).map(([key,list])=>[key,available(list).filter(i=>!i.startsWith('saf_')||!A[selected].cohort||i.startsWith('saf_youth_')===young)]).filter(([key,a])=>a.length>0);
 const active=groups.find(([k])=>k===overviewSet)||groups[0];
 const keys=active?(active[0]==='core'?active[1].filter(id=>!pastReturn(id)).slice(0,7):active[1]):ids.slice(0,7);
 const tabs=groups.length>1?'<div class="segment">'+groups.map(([k])=>btn('showSet',({core:'Key figures',safety:'Safety',security:'Security',people:'Staff',release:'Release &amp; learning'})[k],'',active[0]===k?'on':'',k)).join('')+'</div>':'';
 const summary=keys.length?`<section class="panel quickRead">${miniHead(keys.some(i=>num(previous(i,last(i))?.[1]))?'Year-on-year changes':'Reported measures','Select a measure for its definition, history and source.',tabs)}${measureTable(keys)}<div class="row seam">${btn('go','All '+ids.length+' measures','Table2','btn','all')}${btn('go','Site sources','Database','btn','sources')}</div></section>`:`<section class="panel">${miniHead('Available publications','This unit has no separate numerical series.')}<div class="row">${btn('go','Inspection reports','FileText','btn','reports')}${btn('go','Prisoner surveys','MessageSquareText','btn','survey')}</div></section>`;
 const timeline=points('population').filter(p=>num(p[1])).length>=4?trend('population'):'';
 const showInspect=cap&&!rating&&!crowd;
 const strengths=strengthPanel();
 return obOverview()+lvMore([
  ['strengths','Strengths & risks',strengths],
  ['figures','Key figures',summary+facts+costCaution('perf_cost_prisoner',last('perf_cost_prisoner')?.[0])+returnHistory(['perf_cost_prisoner','wf_sickness'])],
  ['incidents',young?'Safety trends':'Monthly incidents',(heat?'<div class="ob">'+heat+'</div>':'')+incidents],
  ['profile','Site performance',pair(cap,rating||crowd||(showInspect?inspect:''))+pair(timeline,showInspect?'':inspect,'historyGrid')+outcomes],
  ['evidence','Evidence & sources',dxOverviewLinks(ids)]
 ])
}
function topic(){
 const ids=getIds(),groups=[...new Set(ids.map(id=>M[id].group))].sort();
 let insight=view==='population'?pair(capacityPanel(),crowdPanel())+(points('population').filter(p=>num(p[1])).length>=4?trend('population'):''):view==='all'?'':topicInsight(view,ids);
 if(view==='inspections')insight+=inspectionAnalysis(ids);
 if(view==='safety')insight=incidentsPanel()+insight;
 insight=pressurePanel(view)+progressPanel(view)+insight;
 insight+=operationalPanel(view);
 if(view==='cost')insight=returnHistory(['perf_cost_prisoner'])+costCaution('perf_cost_prisoner',last('perf_cost_prisoner')?.[0])+insight;
 if(view==='workforce')insight=returnHistory(['wf_sickness'])+insight;
 if(['population','safety','workforce'].includes(view))insight+=operationsAnalysis(view,ids);
 if(['performance','outcomes'].includes(view))insight+=outcomesAnalysis(view,ids);
 insight+=supportingPanels(ids,insight);
 const jump=insight&&ids.length?btn('jumpMeasures','Browse '+ids.length+' measures','Table2','btn'):'';
 const title=chooseSite().replace('<div class="row siteTools">','<div class="row siteTools">'+jump);
 return title+jointNote()+insight+`<section class="panel" id="measureBrowser">${miniHead(view==='all'?'All measures':view==='cost'?'Cost measures':view==='inspections'?'Inspection records':pages[view][1]+' measures',number(ids.length)+' measures · Select a result for history, definitions and sources.',measureSwitch(ids.length))}${ids.length?tableFilters(groups,filter,'Search measures and definitions','<select aria-label="Values to include" id="sort">'+options([['','All entries'],['numeric','Numeric latest value'],['record','Ratings and references'],['change','Year comparison available'],['missing','Missing or withheld']],order)+'</select>'):''}<div id="results"></div></section>`;
}
function listMeasures(box){
 const all=getIds(),ids=all.filter(id=>{
 const m=M[id],r=last(id),n=num(r[1]);
 return (!filter||m.group===filter)&&(!order||(order==='record'&&isRecord(id))||(order==='numeric'&&n)||(order==='change'&&n&&num(previous(id,r)?.[1]))||(order==='missing'&&(r[1]==null||emptySymbols[r[1]])))&&has([m.label,m.group,m.note,id].join(' '),term);
 });
 rowsExport=exportMeasures(ids);
 box.innerHTML=all.length?((order||term||filter)?'<div class="filterCount">'+ids.length+' matching measures</div>':'')+paginate(ids,b=>measureMode==='visual'?visualMeasures(b):measureMode==='trends'?trendsMeasures(b):measureTable(b)):noData('No site-level series in this topic','Check any joint reporting units for the site, or browse the source files.');
}

function detail(id){
 graphDefs=graphDefs.filter(g=>!g.modal);detailKey=id;
 const m=M[id],r=last(id),data=rows(id).slice().reverse(),old=previous(id,r);
 if(!r){showModal(full(selected),noData('No linked records','Open another unit or source.'),true);return}
 modalExport=exportMeasures([id]);
 const interval=data.some(q=>handover(id,q,selected));
 const title=full(selected)+' · '+m.group;
 
 const mode=displayMode(id),graph=mode==='trend';
 const current=slot(id,r);
 const item=(label,v)=>'<div><small>'+label+'</small><strong>'+v+'</strong></div>';
 const now=readValue(id,r);
 const prior=old&&num(old[1])&&num(r[1])?item('Year earlier · '+labelPeriod(id,old),readValue(id,old))+item('Change'+(m.unit.startsWith('per ')?' · '+esc(m.unit):''),changeLabel(id,r[1],old[1])):'';
 const history=data.map(q=>{
 const s=slot(id,q),v=q[1],grade=assessment(id,v);
 return `<tr><td class="nowrap">${labelPeriod(id,q)}${s[1]===dateText(s[0])?'':'<small>'+dateText(s[0])+'</small>'}</td><td>${esc(q[2])}</td><td class="end wrap">${grade?readValue(id,q)+'<small>'+fmt(id,v)+'</small>':code(id,v)}</td><td class="wrap"><a href="${esc(sourceUrl(s[2]))}" target="_blank" rel="noopener">${esc(s[3]||'Original file')}</a></td></tr>`;
 }).join('');
 const target=M[id+'_target']?.unit===m.unit?rows(id+'_target').findLast(q=>slot(id+'_target',q)[0]===current[0]&&slot(id+'_target',q)[1]===current[1]):null;
 const targetInfo=num(target?.[1])&&num(r[1])?'<button class="targetReading" data-act="detail" data-v="'+id+'_target">Published target for '+labelPeriod(id,r)+' <b>'+fmt(id,target[1])+'</b> · Actual minus target '+changeLabel(id,r[1],target[1])+'</button>':'';
 let body=`<div class="detailHero"><h2>${esc(m.label)}</h2>${starButton(id)}</div><p class="note">${esc(m.note)}${interval?' Separate part-year returns appear below and are excluded from comparisons.':''}</p>
 ${costCaution(id,r[0])}<div class="detailMetrics">${item((pastReturn(id)?'Historical · ':'Latest · ')+labelPeriod(id,r),now)}${prior}</div>${targetInfo}${cmSnapshot(id,r,true)}${peerContext(id,r)}
 ${graph?'<div class="between"><small>'+esc(m.unit)+'</small>'+segment(modalRange,'detailRange')+'</div>'+chart(id,[[id,m.label]],modalRange,true):periodDisplay(id,mode)}
 <div class="sourceHead">${fileLink(current[2],current[3])}</div>
 <div class="row dxRelated">${btn('dxMetric','Explore across sites','Columns2','btn',id)}${btn('dxRelated','Find related data','FileSearch','btn',id)}</div>
 <div class="between row seriesHead"><h3>${number(data.length)} ${data.length===1?'record':'records'}</h3>${btn('exportDetail','Export series','Download','btn')}</div>
 <div class="scroll seriesTable"><table><thead><tr><th>Period</th><th>Reported as</th><th class="end">Value</th><th>Source table</th></tr></thead><tbody>${history}</tbody></table></div><p class="note seam">Missing figures are left blank. Exports preserve the original publication codes.</p>`;
 showModal(title,body);
}

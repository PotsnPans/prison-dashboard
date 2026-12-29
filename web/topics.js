// Topic summaries only compare aligned records. Each figure retains the original detail action.
function topicInsight(view,ids){
 if(!ids.length)return '';
 const site=A[selected],young=site.cohort==='Children';
 const val=i=>last(i)?.[1],hasNum=i=>num(val(i))&&!handover(i,last(i),selected);
 const date=i=>slot(i,last(i))[0],when=i=>period(i,last(i));
 const same=(a,b)=>date(a)&&date(a)===date(b)&&when(a)===when(b);
 const align=(a,b)=>hasNum(a)&&hasNum(b)&&same(a,b);
 const show=i=>fmt(i,val(i));
 const drill=(i,body,style='tiLine')=>`<button type="button" data-act="detail" data-v="${i}" class="${style}" title="${esc(M[i].label)} · Open source and history">${body}</button>`;
 const entry=(i,title,tag='')=>hasNum(i)?drill(i,`<span>${esc(title||M[i].label)}${tag?`<small>${esc(tag)}</small>`:''}</span><b>${show(i)}</b>`):'';
 const feature=(i,label,amount=show(i))=>drill(i,`<strong>${amount}</strong><span>${esc(label)}</span>`,'tiFeature');
 const block=(title,periodText,content,note='',icon='')=>content?`<section class="panel tiBlock"><div class="tiHeading"><h2>${ico(icon)}${esc(title)}</h2>${periodText?`<span>${periodText}</span>`:''}</div><div class="tiContent">${content}</div>${note?`<p class="tiNote">${note}</p>`:''}</section>`:'';
 const pair=(...panels)=>panels.some(Boolean)?'<div class="tiPair">'+panels.join('')+'</div>':'';
 const latest=a=>a.filter(hasNum).sort((a,b)=>date(b).localeCompare(date(a)))[0];
 const portion=(i,label,periodText)=>hasNum(i)?drill(i,`<span>${esc(label||M[i].label)}${periodText?`<small>${periodText}</small>`:''}</span><b>${show(i)}</b>${val(i)>=0&&val(i)<=100?`<span aria-hidden="true" class="tiMeter"><i style="width:${val(i)}%"></i></span>`:''}`,'tiLine tiPortion'):'';
 const prevNote=i=>{
  const old=previous(i,last(i));
  if(!num(old?.[1]))return '';
  const diff=+(val(i)-old[1]).toFixed(2);
  return `${diff===0?'Unchanged':number(Math.abs(diff),2)+(M[i].unit==='%'?' percentage points':'')+(diff>0?' higher':' lower')} than ${period(i,old)} (${fmt(i,old[1])}).`;
 };
 const survey=()=>{
  const surveyIds=['wf_survey_morale','wf_survey_wellbeing','wf_survey_manager','wf_survey_priorities'];
  const t=latest(surveyIds);
  return t?block('Staff survey','Published '+when(t),surveyIds.filter(i=>align(i,t)).map(i=>portion(i)).join(''),'Percentages use responses to each question. The staff who answered may differ across questions.','MessageSquareText'):'';
 };
 switch(view){
 case 'workforce':{
  const total='wf_staff',off='wf_officers',support='wf_support',target='wf_target',adjusted='wf_adjusted',gap='wf_gap';
  let payroll='',plan='';
  if(hasNum(total)){
   const mix=align(total,off)&&align(total,support)&&val(total)>0&&val(off)+val(support)<=val(total);
   const staff=feature(total,'total staff in post');
   const strip=mix?`<div class="tiMix" aria-hidden="true"><i style="width:${100*val(off)/val(total)}%"></i><i style="width:${100*val(support)/val(total)}%"></i></div>`:'';
   const split=[off,support].filter(i=>align(i,total)).map((i,n)=>drill(i,`<span>${mix?`<i class="tiKey tiKey${n}"></i>`:''}${esc(M[i].label)}</span><b>${show(i)}</b>`)).join('');
   const other=mix?`<div class="tiLine"><span><i class="tiKey tiKey2"></i>All other grades</span><b>${number(val(total)-val(off)-val(support),1)} FTE</b></div>`:'';
   payroll=block('Staffing mix',when(total),staff+strip+split+other,'FTE means full-time equivalent. Payroll figures include part-time work in proportion to contracted hours.','Users');
  }
  if(align(gap,adjusted)&&align(gap,target)){
   let diff=val(gap),message=diff===0?'At target':number(Math.abs(diff),1)+' FTE '+(diff<0?'below':'above');
   plan=block('Officer staffing',when(gap),feature(gap,'the published target',message)+entry(adjusted,'Officers in post','Adjusted to a 39-hour week')+entry(target,'Staffing target','Officers in bands 3–5'),'The target reflects the planned regime. It does not define minimum safe staffing. Overtime and detached duty are excluded.','UserRoundCheck');
  }
  if(!plan&&hasNum('wf_sickness'))plan=block('Sickness absence','Year to '+when('wf_sickness'),feature('wf_sickness','lost per staff member')+(align('wf_lost','wf_sickness')?entry('wf_lost'):'')+(align('wf_average_staff','wf_sickness')?entry('wf_average_staff'):'') ,prevNote('wf_sickness'),'Activity');
  const dates=latest(['perf_resignation','perf_sickness']);
  if(!payroll&&dates)payroll=block('Workforce in the annual assessment',when(dates),['perf_resignation','perf_sickness'].filter(i=>align(dates,i)).map(i=>entry(i)).join(''),'These figures come from the annual performance return. Staff in post may be reported for a combined unit.','Users');
  return pair(payroll||survey(),plan||(payroll?survey():''));
 }
 case 'safety':{
  const rate=young?'saf_youth_assault_rate':'saf_assault_rate';
  const incidents=young?['saf_youth_assaults','saf_youth_staff','saf_youth_serious','saf_youth_harm']:['saf_assaults','saf_staff','saf_serious','saf_harm','saf_deaths'];
  const base=latest(incidents);
  const events=base?block('Recorded incidents',(young?'Year to ':'')+when(base),incidents.filter(i=>align(i,base)).map(i=>entry(i,M[i].label.replace(/^Youth\s*·\s*/,''))).join(''),'Assault categories overlap. One person may be involved in several incidents. Do not add these rows together.','ShieldAlert'):'';
  let context='';
  if(hasNum(rate)){
   const current=last(rate),old=previous(rate,current),amount=number(val(rate),2);
   let body=feature(rate,young?'assaults per 100 children and young people':'assaults per 1,000 prisoners',amount);
   if(num(old?.[1])){
    const d=+(val(rate)-old[1]).toFixed(2);
    body+=drill(rate,`<span>Year to ${period(rate,old)}</span><b>${number(old[1],2)}</b>`)+`<div class="tiLine"><span>Change in rate</span><b>${d?number(Math.abs(d),2)+(d>0?' higher':' lower'):'No change'}</b></div>`;
   }
   context=block('Assault rate','Year to '+when(rate),body,'This rate accounts for population size. It covers 12 months and counts incidents, including fights.','Scale');
  }
  const finds=['saf_find_drugs','saf_find_phones','saf_find_weapons','saf_find_alcohol'],dt=latest(finds);
  if(!context&&dt)context=block('Security finds',when(dt),finds.filter(i=>align(dt,i)).map(i=>entry(i)).join(''),'A find can involve several items or categories. These figures count incidents.','ShieldCheck');
  return pair(context,events);
 }
 case 'performance':{
  const y='perf_youth_expectations',r='perf_rating',s='perf_score';
  if(young&&hasNum(y)){
   const assessed=ids.filter(i=>M[i].group==='Youth custody'&&M[i].unit==='text'&&same(i,y)&&val(i)&&!emptySymbols[val(i)]);
   const flags=assessed.filter(i=>/concern/i.test(val(i)));
   const list=(flags.length?flags:assessed).slice(0,5).map(i=>drill(i,`<span>${esc(M[i].label)}</span><b>${esc(val(i))}</b>`)).join('');
   return pair(block('Youth custody',when(y),feature(y,'of applicable indicators met expectations'),'The youth framework has its own assessment criteria. '+prevNote(y),'ClipboardCheck'),block(flags.length?'Areas of concern':'Selected indicators',when(y),list,'See all assessed indicators below.','ClipboardList'));
  }
  let score='',targets='';
  if(hasNum(r)){
   const history=rows(r).filter(q=>num(q[1])&&q!==last(r)).slice(-2).reverse().map(q=>drill(r,`<span>${period(r,q)}</span><b>${status(q[1])} · ${q[1]} / 4</b>`)).join('');
   score=block('Annual performance',when(r),feature(r,'overall rating · '+val(r)+' of 4',status(val(r)))+(align(s,r)?entry(s,'Weighted score'):'')+history,'The final rating includes moderation. The measures and weights can change each year.','ClipboardCheck');
  }
  const options=['perf_housed','perf_employment_6m','perf_activity','perf_resignation','perf_sickness','perf_staff_assaults','perf_harm'].filter(i=>align(i,i+'_target'));
  const t=latest(options);
  if(t){
   const list=options.filter(i=>align(i,t)).slice(0,5).map(i=>{
    const a=i+'_target';
    return `<div class="tiCompare"><span>${esc(({perf_staff_assaults:'Assaults on staff',perf_harm:'Self-harm incidents'})[i]||M[i].label)}</span>${drill(i,show(i),'tiCell')}${drill(a,show(a),'tiCell')}</div>`;
   }).join('');
   targets=block('Selected targets',when(t),'<div class="tiCompare tiSub"><span>Measure</span><span>Actual</span><span>Target</span></div>'+list,'Higher values are desirable for housing, activity and employment. Lower values are desirable for resignations, sickness and incidents.','Scale');
  }
  return pair(score,targets);
 }
 case 'cost':{
  const all='perf_cost_overall',direct='perf_cost_direct',person='perf_cost_prisoner',place='perf_cost_place';
  if(!hasNum(all))return '';
  let spend=feature(all,'overall resource expenditure');
  if(align(all,direct))spend+=entry(direct,'Direct prison costs')+`<div class="tiLine"><span>Allocated wider costs<small>Overall less direct costs</small></span><b>${fmt(all,val(all)-val(direct))}</b></div>`;
  const unit=[[person,'Per prisoner','perf_cost_population','average population'],[place,'Per place','perf_cost_cna','certified places']].filter(([i])=>align(i,all)).map(([i,label,count,unit])=>{
   const subtitle=align(i,count)?'Based on '+(count==='perf_cost_population'?'an average population of '+show(count):show(count)+' '+unit):'';
   return entry(i,label,subtitle)+(align(i,i+'_direct')?drill(i+'_direct',`<span>Direct costs only</span><b>${show(i+'_direct')}</b>`,'tiLine tiDirect'):'');
  }).join('');
  return pair(block('Annual spending',when(all),spend,'Cash figures include an allocation of wider costs. Funding and contract models vary across prisons.','PoundSterling'),block('Unit costs',when(all),unit,'Cost per prisoner uses average population. Cost per place uses certified normal accommodation.','Scale'));
 }
 case 'inspections':{
  const latestTest=latest(ids.filter(i=>i.startsWith('wf_hmip_')));
  if(!latestTest){
   const annual=ids.filter(i=>i.startsWith('perf_hmip_'));
   const t=latest(annual);
   return t?pair(block('Inspection scores in the annual assessment',when(t),annual.filter(i=>align(i,t)).map(i=>entry(i)).join(''),'The year identifies the performance assessment. The original inspection may have taken place earlier.','ClipboardCheck')):'';
  }
  const descriptors=['','Poor','Not sufficiently good','Reasonably good','Good'];
  const current=ids.filter(i=>i.startsWith('wf_hmip_')&&align(i,latestTest));
  const domains=current.map(i=>{
   const v=val(i),before=rows(i).slice(0,-1).findLast(q=>num(q[1]));
   const name=M[i].label.replace(/^Inspection\s*[·–-]\s*/,'');
   return drill(i,`<b>${esc(name)}</b><span class="tiGrade">${v} / 4</span><strong>${descriptors[v]||'Unclassified'}</strong><small>${before?'Previous · '+before[1]+' / 4 on '+period(i,before):'No previous score linked'}</small>`,'tiDomain tiGrade'+v);
  }).join('');
  return pair(block('Inspectorate judgements',when(latestTest),'<div class="tiDomains">'+domains+'</div>','The inspection date applies to all judgements here. Annual performance returns can use earlier inspection results.','ClipboardCheck'));
 }
 case 'outcomes':{
  const pathway=['perf_housed','perf_employment_6w','perf_employment_6m'];
  const eligible=latest(pathway);
  const release=eligible?block('After release',when(eligible),pathway.filter(i=>align(i,eligible)).map(i=>portion(i)).join(''),'Each percentage uses eligible releases for that measure. The groups can differ across follow-up points.','BriefcaseBusiness'):'';
  const learn=['perf_activity','perf_attendance','perf_attendance_pef','perf_progress'].filter(hasNum);
  const schooling=learn.length?block('Activity and learning','',learn.map(i=>portion(i,'',when(i))).join(''),'Attendance is the share of expected sessions attended. Education providers and reporting periods vary.','GraduationCap'):'';
  const prefix=young?'reoff_youth_':'reoff_',rate=prefix+'rate',total=prefix+'cohort',people=prefix+'people';
  const follow=hasNum(rate)?block('Proven reoffending','Released in '+when(rate),feature(rate,'of this release cohort')+(align(total,rate)?entry(total,'Release cohort'):'')+(align(people,rate)?entry(people,'People who reoffended'):''),'Follow-up covers one year after release. Circumstances and sentences vary. This figure cannot measure prison effectiveness.','Users'):'';
  const programmes=ids.filter(i=>M[i].group==='Programmes'&&!i.endsWith('_milestones'));
  const t=latest(programmes);
  const course=t?block('Programme completions',when(t),programmes.filter(i=>align(t,i)).map(i=>entry(i)).join(''),'Completions count programme outcomes. One person may complete several programmes.','GraduationCap'):'';
  const withheld=val(rate)==='*'?block('Proven reoffending','Released in '+when(rate),feature(rate,'small release cohort','Rate withheld'),'The published table suppresses the rate for this cohort. No estimate has been calculated.','Users'):'';
  return pair(...[release,schooling,follow,course,withheld].filter(Boolean).slice(0,2));
 }
 default:return '';
 }
}

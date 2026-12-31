// Additional topic displays. Values retain their own unit, period and source.
// Do not infer a count from an empty cell, a withheld entry or a missing month.
function operationsAnalysis(view,ids){
 if(!ids.length||!['population','safety','workforce'].includes(view))return {};
 const value=id=>last(id)?.[1],date=id=>slot(id,last(id))[0],when=id=>labelPeriod(id,last(id));
 const numeric=id=>num(value(id)),shown=id=>fmt(id,value(id));
 const same=(a,b)=>numeric(a)&&numeric(b)&&date(a)===date(b)&&period(a,last(a))===period(b,last(b));
 const latest=list=>list.filter(numeric).sort((a,b)=>date(b).localeCompare(date(a)))[0];
 const drill=(id,body,style='opLine')=>`<button type="button" class="${style}" data-act="detail" data-v="${id}" title="${esc(M[id].label)} · View history and source">${body}</button>`;
 const panel=(title,icon,stamp,body,note)=>body?`<section class="panel opPanel"><div class="opHead"><h2>${ico(icon)}${esc(title)}</h2><span>${stamp}</span></div><div class="opBody">${body}</div><p class="opNote">${esc(note)}</p></section>`:'';
 const group=(...parts)=>parts.some(Boolean)?'<div class="opGroup">'+parts.join('')+'</div>':'';
 const line=(id,label)=>numeric(id)?drill(id,`<span>${esc(label)}</span><b>${shown(id)}</b>`):'';
 const feature=(id,caption)=>drill(id,`<strong>${shown(id)}</strong><span>${esc(caption)}</span>`,'opHero');
 const extra=(items,count)=>items.slice(0,count).join('')+(items.length>count?`<details class="opDetails"><summary>Show ${items.length-count} more</summary>${items.slice(count).join('')}</details>`:'');
 const signed=v=>(v>0?'+':v<0?'−':'')+number(Math.abs(v),2);
 // For gaps, the date sequence is explicit. Gaps remain empty even when
 // the data resumes on either side of a missing month or quarter.
 function gapStrip(id,step,count){
  if(!last(id))return '';
  const end=date(id),byMonth=new Map(rows(id).map(r=>[slot(id,r)[0].slice(0,7),r]));
  const cells=Array.from({length:count},(_,idx)=>{
   const d=new Date(Date.UTC(+end.slice(0,4),+end.slice(5,7)-1-step*(count-1-idx),1));
   const row=byMonth.get(d.toISOString().slice(0,7));
   return {d:d.toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'}),v:row?.[1]};
  });
  const valid=cells.filter(c=>num(c.v));
  if(valid.length<2)return '';
  const staffing=id==='wf_gap';
  const watch=v=>staffing?v<0:v>0;
  const label=staffing?'quarterly returns below target':'monthly returns above uncrowded capacity';
  const title=staffing?'Officer staffing against target':'Population against uncrowded capacity';
  const body=`<p class="opLead"><b>${valid.filter(c=>watch(c.v)).length} of ${valid.length}</b> ${label}</p>`+
   drill(id,cells.map(({d,v})=>`<span title="${d}" class="${!num(v)?'opEmpty':watch(v)?'opAmber':''}"><small>${staffing?d.replace(/ 20/,' ’'):d.split(' ')[0]}</small><b>${num(v)?signed(v):'—'}</b></span>`).join(''),'opStrip');
  const note=staffing?'Adjusted officer FTE minus the staffing target. Negative figures show a shortfall.':'Population minus uncrowded places. The difference does not show how many people shared cells.';
  return panel(title,'CalendarDays',cells[0].d+' – '+cells.at(-1).d,body,note+(valid.length<count?' A dash means no figure was available.':''));
 }
 // Rank by the count in a single return. Smaller categories stay accessible.
 function ranked(list,title,icon,caption,limit=5){
  const anchor=latest(list);
  if(!anchor)return '';
  const entries=list.filter(id=>same(id,anchor)&&value(id)>=0).sort((a,b)=>value(b)-value(a));
  const high=Math.max(1,...entries.map(value));
  const lines=entries.map(id=>{
   const label=M[id].label.replace(/^Finds involving |^Drug finds · /,'');
   const name=label[0].toUpperCase()+label.slice(1);
   const head=`<span>${esc(name)}</span><b>${shown(id)}</b>`;
   const bar=entries.length>1?`<span class="opBar" aria-hidden="true"><i style="width:${100*value(id)/high}%"></i></span>`:'';
   return drill(id,head+bar,'opRank');
  });
  const historical=date(anchor)<M[anchor].slots.at(-1)[0];
  return panel(title,icon,(historical?'Last reported · ':'')+when(anchor),extra(lines,limit),caption);
 }
 // Adjacent columns are individual source periods. The reference series supplies
 // the dates, with other series matched by date rather than row position.
 function matrix(spec,cols,title,icon,note,eventLog=false){
  const base=spec[0][0];
  // Sparse event logs omit empty cells. Use the release calendar so that
  // adjacent columns are consecutive years, even for sites with gaps.
  if(eventLog&&!spec.some(([id])=>rows(id).length))return '';
  const ref=rows(base);
  let end=ref.length-1;
  while(end>=0&&ref[end][1]==null)end--;
  const range=eventLog?(M[base]?.slots||[]).map((s,i)=>[i]).slice(-cols):ref.slice(Math.max(0,end+1-cols),end+1);
  if(!range.length)return '';
  const dates=range.map(r=>slot(base,r)[0]);
  const entries=spec.map(([id,label])=>{
   const data=new Map(rows(id).map(r=>[slot(id,r)[0],r[1]]));
   return [id,label,dates.map(day=>data.get(day))];
  }).filter(([id,label,vs])=>vs.some(v=>v!=null)||(eventLog&&rows(id).length));
  if(!entries.some(([,label,vs])=>vs.some(num)))return '';
  const headings=range.map(r=>`<th scope="col">${period(base,r)}</th>`).join('');
  const lines=entries.map(([id,label,vs])=>{
   const peak=Math.max(1,...vs.filter(num));
   const empty=eventLog?'No published count':'Unavailable or withheld';
   const cells=vs.map(v=>`<td${num(v)&&v>=0?' style="--opIntensity:'+Math.round(3+33*v/peak)+'%"':''}>${num(v)?fmt(id,v):'<span title="'+empty+'">—</span>'}</td>`).join('');
   return `<tr data-act="detail" data-v="${id}"><th scope="row">${drill(id,esc(label),'opName')}</th>${cells}</tr>`;
  }).join('');
  const table=`<div class="opScroll" tabindex="0" role="region" aria-label="${esc(title)}"><table class="opMatrix"><thead><tr><th scope="col">Measure</th>${headings}</tr></thead><tbody>${lines}</tbody></table></div>`;
  const missing=eventLog?' A dash means no count was published. Zero cannot be assumed.':' Dashes mean unavailable or withheld.';
  return panel(title,icon,period(base,range[0])+(range.length>1?' – '+period(base,range.at(-1)):''),table,note+' Shading compares values within each row.'+(entries.some(([,label,vs])=>vs.some(v=>!num(v)))?missing:''));
 }
 if(view==='population'){
  const base='baseline_cna',use='in_use_cna';
  let places='',shared='';
  if(same(base,use)&&value(base)>0&&value(use)>=0&&value(use)<=value(base)){
   const diff=value(base)-value(use),pct=100*value(use)/value(base);
   const summary=`<p class="opLead"><b>${number(diff)}</b> ${diff===1?'place':'places'} out of use against baseline</p>
    <div class="opSplit" aria-hidden="true"><i style="width:${pct}%"></i></div>`;
   places=panel('Normal accommodation','BedDouble',when(base),summary+line(base,'Baseline places')+line(use,'In use · '+number(pct,1)+'%'),'The baseline is the certified number of places before temporary closures. The bar shows the share in use.');
  }
  const avg='saf_average_population',crowd='saf_crowded',pair='saf_double_crowded',pct='saf_double_crowding';
  const ref=latest([crowd,pair,pct]);
  if(ref){
   const items=[[avg,'Average population'],[crowd,'In crowded cells'],[pair,'Sharing cells meant for one'],[pct,'Share of prisoners sharing single cells']];
   const content=items.filter(([id])=>same(id,ref)).map(([id,label])=>line(id,label)).join('');
   shared=panel('Annual cell sharing','Users',when(ref),content,'Average counts of people, based on monthly returns. People sharing single cells are included in the wider crowding figure.');
  }
  const gap=gapStrip('above',1,12),spaces=group(places,shared);
  return {gap,spaces:spaces||(!gap?matrix([[avg,'Average population'],['saf_crowding','In crowded cells'],[pct,'Sharing single cells']],4,'Annual population records','Users','Average population and shares of prisoners. Figures refer to the years shown.'):'')};
 }
 if(view==='workforce'){
  const payroll='wf_staff',absence='wf_sickness',plan=same('wf_gap','wf_target')&&same('wf_gap','wf_adjusted');
  const roles=['wf_prison_officer','wf_supervisors','wf_custodial','wf_managers','wf_senior','wf_instructors','wf_psychology','wf_chaplaincy','wf_facilities','wf_admin','wf_exec','wf_other_managers'];
  const ref=numeric(payroll)?payroll:latest(roles);
  let grades='',experience='',sickness='';
  if(ref){
   const aligned=roles.filter(id=>same(id,ref));
   const lines=aligned.map(id=>{
    const now=value(id),old=previous(id,last(id))?.[1],diff=num(old)?+(now-old).toFixed(2):null;
    const shift=diff?ico(diff>0?'ArrowUpRight':'ArrowDownRight'):'';
    return drill(id,`<span>${esc(M[id].label)}</span><b>${number(now,2)}</b><span>${shift}${num(diff)?signed(diff):'—'}</span>`,'opRole');
   });
   if(lines.length)grades=panel('Staff by role','BriefcaseBusiness',when(ref),'<div class="opRole opCols"><span>Selected grades</span><span>FTE</span><span>Year change</span></div>'+extra(lines,6),'Full-time equivalents on payroll. Change is against the same quarter one year earlier. A dash means no comparison.');
  }
  const surveys=ids.filter(id=>id.startsWith('wf_survey_')&&M[id].unit==='%');
  const survey=latest(surveys);
  if(survey){
   // Inspections are irregular. Match a single previous publication, never
   // substitute an older survey for a missing question in that publication.
   const current=slot(survey,last(survey));
   const prior=rows(survey).findLast(r=>slot(survey,r)[0]<current[0]);
   const before=slot(survey,prior);
   const match=(id,s)=>s.length&&rows(id).find(r=>slot(id,r)[0]===s[0]&&slot(id,r)[2]===s[2]);
   const repeats=!(numeric(payroll)||numeric('perf_resignation')||numeric('perf_sickness'))||(!plan&&!numeric(absence));
   const responses=surveys.filter(id=>match(id,current)&&numeric(id)).map(id=>{
    const then=match(id,before),old=then?.[1];
    const paired=num(old)&&slot(id,then)[3]===slot(id,last(id))[3]&&comparable(id,then,last(id));
    return {id,old,diff:paired?+(value(id)-old).toFixed(1):null};
   });
   const paired=responses.some(r=>num(r.diff));
   const lines=responses.filter(({id})=>paired||!repeats||!['wf_survey_morale','wf_survey_wellbeing','wf_survey_manager','wf_survey_priorities'].includes(id))
    .sort((a,b)=>(num(b.diff)?Math.abs(b.diff):-1)-(num(a.diff)?Math.abs(a.diff):-1))
    .map(({id,old,diff})=>{
     const marker=num(diff)?`<i class="opTick" style="left:clamp(0px,${old}%,100% - 2px)"></i>`:'';
     const comparison=num(diff)?`Earlier ${fmt(id,old)} · ${diff?signed(diff)+' pp':'Unchanged'}`:'No matching earlier answer';
     return drill(id,`<span>${esc(M[id].label)}</span><b>${shown(id)}</b><span class="opBar" aria-hidden="true"><i style="width:${value(id)}%"></i>${marker}</span>${paired?'<small>'+comparison+'</small>':''}`,'opRank opSurvey');
    });
   const n='wf_survey_morale_n',oldCount=match(n,before)?.[1];
   const count=match(n,current)&&numeric(n)?line(n,'Responses to the morale question'+(paired&&num(oldCount)?' (earlier '+number(oldCount)+')':'')):'';
   const key=paired?`<p class="opKey">Bar · ${when(survey)} &nbsp; Tick · ${period(survey,prior)}</p>`:'';
   const note=paired?'Largest changes first, in percentage points (pp). HM Inspectorate of Prisons publication dates are shown. Respondents can differ by question and survey.':'HM Inspectorate of Prisons survey. Each bar uses the responses to that question.';
   experience=panel('Staff experience','MessageSquareText',paired?'Survey changes':'Published '+when(survey),key+extra(lines,5)+count,note);
  }
  if(plan&&numeric(absence)){
   const other=[['wf_lost','Total working days lost'],['wf_average_staff','Average staff in post']].filter(([id])=>same(absence,id)).map(([id,label])=>line(id,label)).join('');
   const old=previous(absence,last(absence));
   const prior=num(old?.[1])?drill(absence,`<span>Year to ${period(absence,old)} · per staff member</span><b>${fmt(absence,old[1])}</b>`):'';
   sickness=panel('Sickness absence','Activity',when(absence),feature(absence,'lost per staff member')+prior+other,'Working days lost in the 12 months shown, divided by average staff in post.');
  }
  const staffing=group(gapStrip('wf_gap',3,8),sickness);
  if(staffing||grades||experience)return {staffing,grades,experience};
  const history=[['perf_sickness','Working days lost to sickness'],['perf_resignation','Officer resignation rate']].filter(([i])=>rows(i).length>1);
  return {staffing:history.length?matrix(history,4,'Annual workforce history','BriefcaseBusiness','Annual assessment measures may cover a different workforce from quarterly payroll returns.'):''};
 }
 // Keep annual incident counts, monthly item recoveries and rolling youth
 // returns in separate panels. A sparse event log never implies zero.
 const young=A[selected].cohort==='Children'||(!A[selected].cohort&&numeric('saf_youth_force'));
 const finds=ids.filter(id=>id.startsWith('saf_find_'));
 const drugs=ids.filter(id=>id.startsWith('saf_drug_'));
 const fallbackFinds=!numeric(A[selected].cohort==='Children'?'saf_youth_assault_rate':'saf_assault_rate');
 const security=ranked(fallbackFinds?finds.filter(i=>!['saf_find_drugs','saf_find_phones','saf_find_weapons','saf_find_alcohol'].includes(i)):finds,
  fallbackFinds?'Other security finds':'Security finds','ShieldCheck','Incidents by category, ranked within the year. Several items may be found in one incident. Categories can overlap.');
 const substances=ranked(drugs,'Substances found','ShieldAlert','Incidents by substance, ranked within the year. A find may involve more than one substance.');
 const items=matrix([['saf_phones','Mobile phones'],['saf_sims','SIM cards']],4,'Items recovered','Rows3','Each month counts individual items. A single find can include several items.');
 const disorder=ranked(['saf_barricades','saf_indiscipline','saf_hostage','saf_at_height'],'Order and control','Shield','Recorded incidents in the year to March. An absent category does not establish a zero count.');
 const releases=matrix([['saf_rotl','All failures'],['saf_rotl_late','Late return'],['saf_rotl_return','Failure to return'],['saf_rotl_other','Other'],['saf_rotl_unknown','Unclassified'],['saf_rotl_offence','Involving an offence']],3,'Temporary release failures','CalendarDays','Counts include breaches of licence conditions. Offences can overlap other failures. Release volumes are unknown here, so counts alone cannot show the likelihood of failure.',true);
 const sep='saf_deaths_sep';
 const mortality=matrix([['saf_deaths','All causes'],['saf_self_inflicted','Self-inflicted'],['saf_natural','Natural causes']],4,'Deaths in custody','CalendarDays','Calendar years and selected causes. Figures may change after inquests. Small counts can vary sharply.');
 // Show this separately, and only for the latest published September period.
 const latestSep=numeric(sep)&&date(sep)===M[sep].slots.at(-1)[0];
 const recent=latestSep?panel('Deaths in the year to September','Clock3',when(sep),feature(sep,'deaths from all causes'),'This provisional 12-month count overlaps the calendar year. The two counts must not be added together.'):'';
 const adult=young?'':matrix([['saf_assaults_month','All assaults'],['saf_serious_month','Of which serious'],['saf_prisoner_month','Prisoner on prisoner'],['saf_prisoner_serious_month','Of which serious'],['saf_staff_month','On staff'],['saf_staff_serious_month','Of which serious'],['saf_harm_month','Self-harm'],['saf_hospital_month','Requiring hospital care']],6,'Monthly safety incidents','CalendarDays','Assault categories overlap. Serious assaults and hospital treatment are subsets of the preceding rows.');
 let youth='';
 if(young){
  const block=(id,title,icon,caption,sub,description)=>{
   if(!numeric(id))return '';
   const lines=sub.filter(([i])=>same(i,id)).map(([i,label])=>line(i,label)).join('');
   return panel(title,icon,when(id),feature(id,caption)+lines,description);
  };
  const force='saf_youth_force',lengths=['saf_youth_force_short','saf_youth_force_medium','saf_youth_force_long'];
  const times=lengths.every(id=>same(force,id))?lengths.map((id,j)=>[id,['Up to two minutes','Two to five minutes','Over five minutes'][j]]):[];
  const use=block(force,'Use of force','Shield','uses of force',[
   ['saf_youth_people_force','Young people involved'],['saf_youth_force_rate','Use of force rate'],...times],
   'Counts cover a full year. One young person can be involved in several incidents.');
  const harm=block('saf_youth_people_harm','Self-harm','HeartPulse','young people who self-harmed',[
   ['saf_youth_harm_frequency','Incidents per person affected'],['saf_youth_harm_injury','Injuries requiring treatment'],['saf_youth_harm_hospital','Requiring hospital attendance']],
   'The frequency uses only young people who self-harmed. Missing or withheld figures are omitted.');
  const separation=A[selected].kind==='STC'?'saf_youth_stc_separations':'saf_youth_separations';
  const time=block(separation,'Separation','Clock3','separation episodes',[
   ['saf_youth_separated','Young people separated'],['saf_youth_stc_people','Young people separated'],['saf_youth_days','Total time separated'],['saf_youth_average_days','Average duration']],
   'The same young person can experience more than one separation.');
  const restraint=block('saf_youth_mmpr','Restraint and safety measures','ShieldAlert','restraints or exceptional safety measures',[
   ['saf_youth_low','Low-level restraint'],['saf_youth_medium','Medium-level restraint'],['saf_youth_high','High-level restraint']],
   'Levels describe the highest restraint technique used. The total also includes exceptional measures.');
  youth=group(use,harm)+group(time,restraint);
 }
 const panels={adult,youth,finds:group(security,substances),control:group(disorder,items,releases),deaths:group(mortality,recent)};
 if(!Object.values(panels).some(Boolean))panels.control=ranked(['saf_absconds','saf_rotl','saf_release_error','saf_escape_site'],'Custody and release incidents','Shield','Counts in the latest year with an entry. A gap does not establish a zero count.');
 return panels;
}


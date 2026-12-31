// Headline order and companion measures. The renderer aligns companions to the
// selected return, including targets that belong to a different catalogue group.
function tpSpecs(ids){
 const site=A[selected],child=site.cohort==='Children';
 const has=id=>ids.includes(id)&&num(last(id)?.[1]);
 const youth=child||(!site.cohort&&(has('saf_youth_assault_rate')||has('perf_youth_expectations')));
 const specs=[];
 function add(id,title,icon,related,note,heading){
  if(ids.includes(id))specs.push({id,title,icon,related,note,heading});
 }
 switch(view){
 case 'population':
  add('population','Population','Users',[
   ['operational_capacity','Capacity'],['in_use_cna','Uncrowded places'],['difference','Spare places']
  ],'Spare places equal operational capacity less population. A negative balance means the population exceeded capacity.','Population and places');
  add('occupancy','Occupancy','Gauge',[
   ['population','Population'],['operational_capacity','Capacity'],['difference','Spare places']
  ],'Occupancy compares the population with operational capacity. It can be below 100% while people share cells designed for one.','Use of operational capacity');
  add('saf_crowding','Crowding','BedDouble',[
   ['saf_average_population','Average population'],['saf_crowded','In crowded cells'],['saf_double_crowded','Sharing single cells']
  ],'These are annual averages. The count in crowded cells includes people sharing cells designed for one.','Annual cell sharing');
  add('in_use_cna','Uncrowded places','Building2',[
   ['baseline_cna','Baseline places'],['population','Population'],['above','Above capacity']
  ],'The baseline includes places temporarily out of use. The gap compares the population with uncrowded places in use.','Uncrowded accommodation');
  add('op_nat_total','Nationality','ContactRound',[
   ['op_nat_british','British'],['op_nat_foreign','Foreign nationals'],['op_nat_unknown','Unrecorded']
  ],'This quarter-end headcount includes people whose nationality was unrecorded. A withheld figure cannot be treated as zero.','Population by nationality');
  add('operational_capacity','Capacity','BedDouble',[
   ['population','Population'],['occupancy','Occupancy'],['difference','Spare places']
  ],'Operational capacity reflects the current arrangements at the prison. The estate also holds back a separate operating margin.','Operational capacity');
  break;
 case 'safety':{
  if(youth){
   add('saf_youth_assault_rate','Assault rate','ShieldCheck',[
    ['saf_youth_assaults','All assaults'],['saf_youth_staff','On staff'],['saf_youth_peers','Between children']
   ],'The annual rate is per 100 young people. An incident can involve both staff and young people.','Assaults in youth custody');
   add('saf_youth_staff_rate','Staff assaults','UserRound',[
    ['saf_youth_staff','On staff'],['saf_youth_staff_serious','Serious incidents'],['saf_youth_population','Average population']
   ],'This rate counts assaults on staff per 100 young people. Serious assaults are a subset of the total.','Assaults on staff');
   add('saf_youth_harm_rate','Self-harm rate','HeartPulse',[
    ['saf_youth_harm','Incidents'],['saf_youth_people_harm','Young people'],['saf_youth_harm_injury','Injuries treated']
   ],'The rate counts incidents per 100 young people. One person can experience more than one incident.','Self-harm in youth custody');
   add('saf_youth_force_rate','Use of force','Shield',[
    ['saf_youth_force','Incidents'],['saf_youth_people_force','Young people'],['saf_youth_force_long','Over 5 minutes']
   ],'The annual rate counts uses of force per 100 young people. Adjacent rolling years overlap.','Use of force');
   add('saf_youth_separations_rate','Separations','Columns2',[
    ['saf_youth_separations','Separations'],['saf_youth_separated','Young people'],['saf_youth_average_days','Mean duration']
   ],'A young person can spend several periods in separation during the same year.','Separation in youth custody');
   add('saf_youth_stc_separation_rate','Separations','Columns2',[
    ['saf_youth_stc_separations','Separations'],['saf_youth_stc_people','Young people']
   ],'This rate covers separations at secure training centres per 100 young people over a year.');
  }else{
   add('saf_assault_rate','Assault rate','ShieldCheck',[
    ['saf_assaults_month','All in last month'],['saf_staff_month','On staff'],['saf_prisoner_month','On prisoners']
   ],'The rate covers 12 months per 1,000 prisoners. Counts cover only the final month and the categories can overlap.','Assault rate and monthly counts');
   add('saf_staff_month','Staff assaults','UserRound',[
    ['saf_staff_serious_month','Serious assaults on staff'],['saf_assaults_month','All assaults'],['saf_prisoner_month','Between prisoners']
   ],'These monthly counts include incidents involving both staff and prisoners. Adding the categories can double count incidents.','Assaults on staff');
   add('saf_harm_month','Self-harm','HeartPulse',[
    ['saf_hospital_month','Hospital treatment']
   ],'These monthly figures count incidents. One person can experience several incidents and small counts may be withheld.','Self-harm incidents');
   add('saf_deaths','Deaths in custody','Activity',[
    ['saf_natural','Natural causes'],['saf_self_inflicted','Self-inflicted']
   ],'These figures cover the calendar year. The selected causes may account for only part of the total.','Deaths by selected cause');
  }
  add('saf_find_drugs','Drug finds','FileSearch',[
   ['saf_find_drug_equipment','Equipment'],['saf_find_phones','Mobile phones'],['saf_find_weapons','Weapons']
  ],'The figures count incidents involving each type of find. A single search can produce several kinds of finds.','Security finds');
  add('saf_phones','Phones found','Search',[
   ['saf_sims','SIM cards']
  ],'Monthly returns count individual items. One incident can involve several phones or SIM cards.','Items recovered');
  add('saf_find_weapons','Weapon finds','ShieldAlert',[
   ['saf_find_drugs','Drugs'],['saf_find_alcohol','Alcohol'],['saf_find_phones','Mobile phones']
  ],'Each count covers incidents involving that category. The same incident can involve several categories.','Security finds');
  break;
 }
 case 'workforce':{
  add('wf_staff','Total staff','Users',[
   ['wf_officers','Officers'],['wf_support','Support staff'],['wf_admin','Admin officers']
  ],'Payroll counts use full-time equivalents. The selected grades account for part of the total workforce.','Staff in post');
  add('wf_adjusted','Officer staffing','BriefcaseBusiness',[
   ['wf_target','Planned FTE'],['wf_gap','Gap to plan']
  ],'The staffing plan uses a 39-hour week for officers in bands 3–5. Overtime and detached duty are excluded.','Staffing against plan');
  add('wf_sickness','Sickness','Activity',[
   ['wf_lost','Working days lost'],['wf_average_staff','Average staff']
  ],'Working days lost to sickness are divided by average staffing over the same 12 months.','Sickness per staff member');
  add('perf_resignation','Resignations','UserRound',[
   ['perf_resignation_target','Target'],['perf_resignation_rating','Grade']
  ],'This annual measure covers resignations by officers in bands 3–5. Other departures are excluded.','Officer resignation rate');
  const surveyNote='The date is the staff survey publication date. Each percentage uses the responses to that question.';
  add('wf_survey_morale','High morale','MessageSquareText',[
   ['wf_survey_morale_n','Responses'],['wf_survey_wellbeing','Wellbeing support'],['wf_survey_manager','Manager support']
  ],surveyNote,'Staff survey');
  if(!has('wf_sickness'))add('perf_sickness','Sickness','Activity',[
   ['perf_sickness_target','Target'],['perf_sickness_rating','Grade']
  ],'The annual assessment records average working days lost to sickness. Its period can differ from the quarterly staffing return.','Sickness in the annual assessment');
  add('wf_survey_wellbeing','Wellbeing','HeartPulse',[
   ['wf_survey_manager','Manager support'],['wf_survey_morale','High morale'],['wf_survey_priorities','Clear priorities']
  ],surveyNote,'Support for staff wellbeing');
  add('wf_survey_skills','Staff skills','GraduationCap',[
   ['wf_survey_priorities','Clear priorities'],['wf_survey_manager','Manager support']
  ],surveyNote,'Confidence in skills');
  add('wf_survey_manager','Manager support','UserRoundCheck',[
   ['wf_survey_priorities','Clear priorities'],['wf_survey_morale','High morale']
  ],surveyNote,'Line manager support');
  add('wf_officers','Officers','BriefcaseBusiness',[
   ['wf_prison_officer','Prison officers'],['wf_supervisors','Supervisors'],['wf_custodial','Custodial managers']
  ],'These payroll figures cover bands 3–5. The staffing plan uses a separate calculation adjusted for hours.','Officers on payroll');
  add('wf_gap','Staffing gap','Scale',[
   ['wf_adjusted','Adjusted officers'],['wf_target','Planned officers']
  ],'A negative figure shows a shortfall against the staffing plan.','Officer staffing against plan');
  break;
 }
 case 'performance':
  add('perf_youth_expectations','Indicators met','ClipboardCheck',[
   ['perf_youth_assaults','Assaults'],['perf_youth_harm','Self-harm'],['perf_youth_delivery','Education']
  ],'The percentage covers applicable indicators meeting expectations under the youth custody framework.','Youth custody assessment');
  if(youth)break;
  add('perf_rating','Overall rating','ClipboardCheck',[
   ['perf_score','Weighted score'],['perf_safety_audit','Safety audit'],['perf_security','Security audit']
  ],'Ratings run from 1 to 4, with 4 the strongest. Moderation can change the final rating.','Annual assessment');
  add('perf_score','Weighted score','ChartColumn',[
   ['perf_rating','Final rating'],['perf_irs_quality','Data quality'],['perf_omic','Case management']
  ],'The score combines several measures. The measures and their weights can change between assessment years.','Performance score');
  add('perf_harm','Self-harm rate','HeartPulse',[
   ['perf_harm_target','Target'],['perf_harm_rating','Grade'],['perf_irs_harm','Reporting checks']
  ],'The annual assessment counts incidents per 1,000 prisoners. A lower rate is preferable.','Self-harm in the annual assessment');
  add('perf_keywork','Key work quality','ClipboardList',[
   ['perf_keywork_target','Target'],['perf_keywork_rating','Grade'],['perf_keywork_invalid','Invalid notes']
  ],'Key work quality and the share of invalid notes are assessed separately. The quality scoring method changed in 2025–26.','Key work assessment');
  add('perf_security','Security audit','ShieldCheck',[
   ['perf_safety_audit','Safety audit'],['perf_irs_quality','Data quality'],['perf_omic','Case management']
  ],'Each grade reflects an audit used in this assessment. The underlying visits may have taken place in different years.','Audit grades');
  add('perf_staff_assaults','Staff assaults','ShieldAlert',[
   ['perf_staff_assaults_target','Target'],['perf_staff_assaults_rating','Grade'],['perf_irs_assaults','Reporting checks']
  ],'The annual assessment counts assaults on staff per 1,000 prisoners. A lower rate is preferable.','Assaults on staff');
  add('perf_mqpl_safety','Survey safety','MessageSquareText',[
   ['perf_mqpl_respect','Respect'],['perf_mqpl_activity','Activity']
  ],'These grades come from the prison life survey used in the annual performance assessment.','Prison life survey');
  break;
 case 'outcomes':{
  const children=child||(!site.cohort&&has('reoff_youth_cohort')&&!has('reoff_cohort'));
  if(!children){
   add('perf_housed','Night 1 housing','BedDouble',[
    ['perf_housed_target','Target'],['perf_housed_rating','Grade'],['perf_employment_6w','Work at 6 weeks']
   ],'This share covers eligible releases with housing on the first night. Employment measures use their own eligible groups.','Housing on the first night');
   add('perf_employment_6m','Work at 6 months','BriefcaseBusiness',[
    ['perf_employment_6m_target','Target'],['perf_employment_6m_rating','Grade'],['perf_employment_6w','Work at 6 weeks']
   ],'The six-week and six-month measures can cover different release groups. Their difference does not measure job retention.','Employment after release');
   add('perf_activity','Half-time or more','Clock3',[
    ['perf_activity_target','Target'],['perf_activity_rating','Grade']
   ],'This is the share of prisoners in at least half-time purposeful activity. The measure began in 2025–26.','Purposeful activity');
  }
  const prefix=children?'reoff_youth_':'reoff_';
  const context='The date refers to release. Reoffending is tracked for one year, with another six months for proof. The figures are unadjusted for case mix.';
  add(prefix+'rate','Reoffending','Repeat2',[
   [prefix+'cohort','Release cohort'],[prefix+'people','Reoffenders'],[prefix+'offences','Reoffences']
  ],context,children?'Proven reoffending among children':'Proven reoffending among adults');
  add('op_releases','Releases','CalendarDays',[],
   'Quarterly totals include determinate and indeterminate sentences. They may already include releases under the SDS40 scheme.','Quarterly releases');
  if(!children){
   add('perf_attendance','Attendance','GraduationCap',[],
    'Classroom attendance covers the stated education service and reporting period. Contracts and reporting windows can change.','Education attendance');
   add('perf_employment_6w','Work at 6 weeks','BriefcaseBusiness',[
    ['perf_employment_6w_target','Target'],['perf_employment_6w_rating','Grade'],['perf_employment_6m','Work at 6 months']
   ],'Each measure covers eligible releases at its own follow-up point.','Employment after release');
   add('perf_family','Family support','Users',[
    ['perf_family_target','Target'],['perf_family_rating','Grade']
   ],'The assessment uses a score for family support. Read it alongside the target for that year.','Family support');
  }
  if(!has(prefix+'rate'))add(prefix+'cohort','Release cohort','Users',[
   [prefix+'people','Reoffenders'],[prefix+'offences','Reoffences']
  ],context,'Reoffending study');
  add('op_sds40','SDS40 releases','CalendarDays',[],
   'These monthly releases can also appear in the quarterly total. September 2024 covers only the period from 10 September.','SDS40 releases');
  break;
 }
 case 'cost':{
  const a=['perf_cost_overall','Total spending'],b=['perf_cost_direct','Direct spending'];
  const p=['perf_cost_population','Average population'],c=['perf_cost_cna','Normal places'];
  const person=['perf_cost_prisoner','Per prisoner'],place=['perf_cost_place','Per place'];
  add(a[0],a[1],'PoundSterling',[b,person,place],
   'Overall spending includes direct and allocated costs. These cash figures reflect the funding and contract arrangements in each year.','Annual spending');
  add(person[0],person[1],'UserRound',[a,p,['perf_cost_prisoner_direct','Direct per person']],
   'The annual average prison population is the denominator. A smaller population can raise the cost per prisoner even if spending falls.','Cost per prisoner');
  add(place[0],place[1],'BedDouble',[a,c,['perf_cost_place_direct','Direct per place']],
   'The cost per place uses certified normal accommodation for the year. Operational capacity can differ from this figure.','Cost per place');
  add(b[0],b[1],'Landmark',[a,['perf_cost_prisoner_direct','Direct per person'],['perf_cost_place_direct','Direct per place']],
   'Direct spending excludes allocated costs. The overall figure includes both components.','Direct costs');
  add(p[0],'Avg. population','Users',[c,person,place],
   'This annual average is used to calculate the cost per prisoner. The cost per place uses normal accommodation instead.','Population used for costing');
  const first=costIds[costBasis]?.[1];
  specs.sort((x,y)=>Number(y.id===first)-Number(x.id===first));
  break;
 }
 case 'inspections':{
  // Never mix a visit score with the separate annual assessment series.
  const annual=!ids.some(id=>id.startsWith('wf_hmip_')&&has(id));
  const prefix=annual?'perf_hmip_':'wf_hmip_';
  const domains=[['safety','Safety','ShieldCheck'],['respect','Respect','Users'],['care','Care','HeartPulse'],
   ['activity','Activity','GraduationCap'],['release','Release planning','ClipboardCheck'],['resettlement','Resettlement','Building2']]
   .filter(([k])=>has(prefix+k));
  const note=annual?'This is the assessment year. An earlier inspection can inform more than one annual return.':
   'The inspectorate scores each area from 1 (poor) to 4 (good). The date is the inspection date.';
  for(const [k,title,icon] of domains){
   const related=domains.filter(([key])=>key!==k).slice(0,3).map(([key,name])=>[prefix+key,name]);
   add(prefix+k,title,icon,related,note,annual?'Scores in the annual return':'Judgements at this inspection');
  }
  break;
 }
 }
 return specs;
}

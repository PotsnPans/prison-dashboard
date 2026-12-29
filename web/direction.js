// Explicit, editorial interpretation of measures. New measures stay neutral until reviewed.
// Do not infer a direction from a unit, keyword, topic, target or the sign of the gap.
const cmHigher=new Set([
 'perf_score','perf_housed','perf_employment_6w','perf_employment_6m','perf_family','perf_keywork',
 'perf_rotl_work','perf_activity','perf_attendance_pef','perf_progress','perf_full','perf_half',
 'perf_vocational','perf_participation','perf_dependence','perf_rotl_success','perf_irs_assault_pct',
 'perf_irs_harm_pct','perf_oasys','perf_screening','perf_earlier_housing','perf_earlier_jobs',
 'perf_earlier_training','perf_attendance','perf_youth_expectations',
 'wf_survey_wellbeing','wf_survey_morale','wf_survey_priorities','wf_survey_skills',
 'wf_survey_manager','wf_survey_know_procedure'
]);
const cmLower=new Set([
 'saf_assault_rate','saf_crowding','saf_double_crowding','saf_youth_assault_rate',
 'saf_youth_serious_rate','saf_youth_peer_rate','saf_youth_peers_serious_rate',
 'saf_youth_staff_rate','saf_youth_staff_serious_rate','saf_youth_harm_rate',
 'saf_youth_people_harm_rate','saf_youth_harm_frequency','saf_youth_harm_injury_pct',
 'saf_youth_force_injury_pct','saf_youth_force_serious_pct','perf_resignation','perf_sickness',
 'perf_keywork_invalid','perf_staff_assaults','perf_prisoner_assaults','perf_harm','perf_absconds',
 'perf_mdt_shortfall','wf_sickness'
]);
// Higher is favourable on a published 1–4 scale even when a lower underlying rate is better.
const cmOrdinal=new Set([
 'perf_rating','perf_resignation_rating','perf_sickness_rating','perf_housed_rating',
 'perf_employment_6m_rating','perf_employment_6w_rating','perf_family_rating','perf_keywork_rating',
 'perf_rotl_work_rating','perf_activity_rating','perf_staff_assaults_rating','perf_prisoner_assaults_rating',
 'perf_harm_rating','perf_absconds_rating','perf_escapes_rating','perf_attendance_pef_rating',
 'perf_progress_rating','perf_full_rating','perf_half_rating','perf_vocational_rating','perf_participation_rating',
 'perf_hmip_release','perf_hmip_activity','perf_hmip_respect','perf_hmip_safety',
 'wf_hmip_safety','wf_hmip_respect','wf_hmip_activity','wf_hmip_release','wf_hmip_care','wf_hmip_resettlement'
]);
function cmDirection(id){
 if(cmOrdinal.has(id))return M[id]?.unit==='rating'?1:0;
 return cmHigher.has(id)?1:cmLower.has(id)?-1:0
}
function cmRuleText(id){
 return cmDirection(id)>0?'Higher is better':cmDirection(id)<0?'Lower is better':'Context only'
}
function cmContextReason(id){
 const m=M[id];
 if(id==='occupancy')return 'Occupancy measures how full a prison is. Use the share in crowded cells to compare crowding.';
 if(id==='wf_gap')return 'A negative value means fewer officers than planned. A surplus does not necessarily improve performance.';
 if(m.group==='Costs'||id==='perf_budget')return 'Spending varies with prison size, role and population. Lower spending alone does not indicate better outcomes.';
 if(m.group==='Targets'||id.endsWith('_target'))return 'Targets vary with the prison’s role. Compare the actual results to judge performance.';
 if(/^saf_(find_|drug_|phones|sims)/.test(id))return 'Finds reflect both the items present and how intensively staff search.';
 if(m.unit==='count'||id==='wf_lost')return 'Totals depend on the number of people at each site. Use a rate where available.';
 if(m.unit==='rank')return 'Ranks are positions in an ordered list. They have no average here.';
 if(m.group==='Workforce')return 'Staffing needs and survey responses vary with the establishment and its workforce.';
 return 'A higher or lower figure alone does not establish better performance.'
}
const cmWords={better:'Better',worse:'Worse',equal:'Level',typical:'In band',neutral:'Context only',missing:'No comparison'};
const cmIsGrade=v=>Number.isInteger(v)&&v>=1&&v<=4;
function cmMiddle(bins,n){
 // Use the middle observation(s), never invent a fractional grade.
 function at(index){
  for(let i=0;i<4;i++){index-=bins[i];if(index<0)return i+1}
 }
 return [at(Math.floor((n-1)/2)),at(Math.floor(n/2))]
}
function cmBandText(stats){
 if(!stats.band)return '';
 const [lo,hi]=stats.band;
 return lo===hi?String(lo):lo+'–'+hi
}
function cmStatus(id,value,stats){
 if(!num(value)||!stats)return 'missing';
 const dir=cmDirection(id);
 if(M[id]?.unit==='rating'){
  if(!stats.band||!cmIsGrade(value))return 'missing';
  if(!dir)return 'neutral';
  const [lo,hi]=stats.band;
  return value>hi?'better':value<lo?'worse':lo===hi?'equal':'typical'
 }
 if(!num(stats.value))return 'missing';
 if(!dir)return 'neutral';
 // Published figures and displayed means use up to two decimal places.
 const round=x=>Math.sign(x)*Math.round(Math.abs(x)*100+1e-9);
 const diff=(round(value)-round(stats.value))*dir;
 return diff>0?'better':diff<0?'worse':'equal'
}
function cmAgainst(id,v){
 return {value:v,band:M[id].unit==='rating'&&cmIsGrade(v)?[v,v]:null}
}
function cmTag(state,label=cmWords[state]){
 return `<span class="cmTag" data-verdict="${state}">${esc(label)}</span>`
}
function cmDual(id,r,national){
 if(!cmDirection(id)||!num(r.value))return '';
 const peer=cmStatus(id,r.value,r.peer),country=cmStatus(id,r.value,national);
 const mark=(where,s)=>`<span><span>${where}</span>${cmTag(s,s==='missing'?'N/A':cmWords[s])}</span>`;
 return `<span class="cmDual">${mark('Peers',peer)}${mark('National',country)}</span>`
}
function cmResult(id,value,stats){
 const state=cmStatus(id,value,stats);
 if(state==='missing')return '<span class="cmUnavailable">—</span>';
 const grade=M[id].unit==='rating';
 const gap=grade?(stats.band?value+' vs '+cmBandText(stats):''):cmGap(id,value,stats.value);
 if(state==='neutral')return gap;
 return `<span class="cmVerdict" data-verdict="${state}"><b>${cmWords[state]}</b><span>${state==='equal'&&!grade?(value===stats.value?'No gap':'At 2 d.p.'):gap}</span></span>`
}
function cmNote(id){
 const dir=cmDirection(id);
 return `<span class="cmDirection" data-rule="${dir}">${dir?'<span aria-hidden="true">'+(dir===1?'↑':'↓')+'</span> ':''}${cmRuleText(id)}</span>`
}
function cmKey(){
 return `<span class="cmKey">${cmTag('better')}${cmTag('worse')}${cmTag('equal')}<span>Each site is compared separately with its peers and with England &amp; Wales.</span></span>`
}

// The overview and detail dialog always refer to the exact period on the card.
function cmSnapshot(id,row,detail=false){
 if(!num(row?.[1])||id.startsWith('reoff_')||handover(id,row,selected)||M[id].unit==='rank')return '';
 cmSetup();
 const item=cmPeriod(id,row[0],[selected]),r=item.records[0];
 if(!num(r.value))return '';
 const line=(label,stats)=>{
  const state=cmStatus(id,r.value,stats),grade=M[id].unit==='rating';
  const staffing=id==='wf_gap'&&num(stats.value)&&!detail;
  const shown=grade&&stats.band?'Median '+cmBandText(stats):staffing?(stats.value===0?'On target':number(Math.abs(stats.value),2)+(stats.value<0?' below':' above')):num(stats.value)?fmt(id,stats.value,!detail):'—';
  return `<span class="cmQuickLine"><span>vs ${esc(label)}${detail?' · '+cmStatsCaption(stats):''}</span><b>${shown}</b>${state!=='neutral'&&state!=='missing'?cmTag(state):''}</span>`
 };
 const available=[r.peer,item.national].some(s=>s.grades||num(s.value));
 const facts=available?`<span class="cmQuick">${line(detail?cmBenchmarkLabel(id,row[0]):cmPeerMode==='function'?'Same function':'MoJ '+cmGroupYear(id,row[0]),r.peer)}${line(detail?'England & Wales':'national',item.national)}</span>`:'';
 if(!detail)return facts;
 return `<section class="cmQuickDetail"><div class="cmSpotActions">${btn('compareResult','Compare this measure','GitCompareArrows','btn',id)}${cmNote(id)}</div>${facts}
 <small>${available?(M[id].unit==='rating'?'Middle grades':'Unweighted averages')+' · '+labelPeriod(id,row):'Choose sites to see their published results for this period.'}</small></section>`
}
function cmTarget(id,v,target,content){
 const s=cmStatus(id,v,cmAgainst(id,target));
 if(!['better','worse','equal'].includes(s))return content;
 const label=s==='worse'?'Missed':s==='better'?'Met':'On target';
 return `<span class="cmTarget" data-verdict="${s}">${s==='equal'?label:label+' · '+content}</span>`
}

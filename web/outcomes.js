// Supplement the topic cards with aligned assessments and publication-specific context.
function outcomesAnalysis(view,ids){
 if(!ids.length||!['performance','outcomes'].includes(view))return '';
 const value=i=>last(i)?.[1],numeric=i=>num(value(i)),date=i=>slot(i,last(i))[0],
   when=i=>period(i,last(i)),same=(i,j)=>!!date(i)&&date(i)===date(j)&&when(i)===when(j),
   latest=list=>list.filter(i=>date(i)).sort((a,b)=>date(b).localeCompare(date(a)))[0],
   named=i=>value(i)!=null&&value(i)!==''&&!Object.hasOwn(emptySymbols,value(i)),
   show=i=>fmt(i,value(i)),label=i=>esc(M[i].label.replace(/ · (rating|target|date)$/,'')),
   detail=(i,html,css='oaLine',stamp=when(i))=>`<button type="button" class="${css}" data-act="detail" data-v="${i}" title="${esc(M[i].label)} · ${stamp}">${html}</button>`,
   line=(i,title=label(i),result=show(i),sub='')=>detail(i,`<span>${title}${sub?`<small>${sub}</small>`:''}</span><b>${result}</b>`),
   panel=(title,stamp,body,note,icon='ClipboardList')=>body?`<section class="oaPanel panel"><div class="oaTitle"><h2>${ico(icon)}${title}</h2><span>${stamp}</span></div>${body}${note?`<p class="oaNote">${note}</p>`:''}</section>`:'',
   pair=(...items)=>items.some(Boolean)?`<div class="oaPair">${items.join('')}</div>`:'',
   fold=(title,body,open=false)=>body?`<details class="oaFold"${open?' open':''}><summary>${ico('ChevronRight')}<span>${title}</span></summary><div class="oaList">${body}</div></details>`:'',
   strip=(counts,classes)=>`<div class="oaStrip" aria-hidden="true">${counts.map((n,i)=>n?`<i class="oaTone${classes[i]}" style="flex:${n}"></i>`:'').join('')}</div>`;
 const youth='perf_youth_expectations',young=numeric(youth)&&A[selected].cohort==='Children';
 function youthList(subset){
  if(!young)return '';
  const list=Object.keys(B[selected]).filter(i=>i.startsWith('perf_youth_')&&M[i].group==='Youth custody'&&M[i].unit==='text'&&same(i,youth)&&named(i)&&(!subset||subset.includes(i.slice(11))));
  if(!list.length)return '';
  const groups=new Map();
  for(const i of list){
   const verdict=String(value(i));
   if(!groups.has(verdict))groups.set(verdict,[]);
   groups.get(verdict).push(i);
  }
  const entries=[...groups].sort(([a],[b])=>Number(/concern/i.test(b))-Number(/concern/i.test(a)));
  const tones=entries.map(([v])=>/concern/i.test(v)?1:/me[et].*expectations/i.test(v)?4:3);
  const content=strip(entries.map(([,items])=>items.length),tones)+entries.map(([v,items],j)=>{
   const text=`<i class="oaKey oaTone${tones[j]}"></i><strong>${items.length}</strong> ${esc(v)}`;
   return fold(text,items.map(i=>detail(i,`<span>${label(i)}</span>${ico('ChevronRight')}`)).join(''),!!subset);
  }).join('');
  const amended=same(youth,'perf_youth_amended')&&named('perf_youth_amended')&&!subset?line('perf_youth_amended','Changed at moderation',({Y:'Yes',N:'No'})[value('perf_youth_amended')]||show('perf_youth_amended')):'';
  return panel(subset?'Education and resettlement':'Youth indicators by judgement',when(youth),content+amended,
   'Youth Custody Service judgements for indicators with a reported result. Select a group to see the measures.');
 }
 function ratings(base){
  const rated=ids.filter(i=>M[i].unit==='rating'&&i!=='perf_rating'&&same(i,base)&&[1,2,3,4].includes(value(i)));
  if(!rated.length)return '';
  const groups=[1,2,3,4].map(n=>rated.filter(i=>value(i)===n).sort((a,b)=>M[a].label.localeCompare(M[b].label)));
  const lanes=groups.map((g,j)=>{
   const badge=`<span class="oaGrade oaTone${j+1}">${j+1}</span>`;
   const items=g.map(i=>{
    const id=i.endsWith('_rating')?i.slice(0,-7):'';
    const amount=id&&same(i,id)&&numeric(id)?show(id):'';
    return line(i,label(i),amount||`${j+1} / 4`,amount?'Reported result':'');
   }).join('');
   const key=`Rating ${badge} <b>${g.length}</b> ${g.length===1?'measure':'measures'}`;
   return g.length?fold(key,items):`<div class="oaAbsent">${key}</div>`;
  }).join('');
  return panel('Individual ratings',when(base),`<div class="oaLead"><b>${groups[0].length+groups[1].length} of ${rated.length}</b> rated 1 or 2</div>`+
   strip(groups.map(g=>g.length),[1,2,3,4])+lanes,
   'Expand a score to see its measures. Each counts once here. The overall rating uses weights and moderation.','ChartNoAxesCombined');
 }
 function context(base){
  const current=i=>same(i,base)&&named(i);
  const facts=[['perf_function','Function'],['perf_area','Region'],['perf_moderation','Rating changed at moderation']]
    .filter(([i])=>current(i)).map(([i,t])=>line(i,t)).join('');
  const peers='perf_peers';
  const places=current(peers)?detail(peers,`<b>Comparator prisons</b><span>${show(peers)}</span>`,'oaPeers'):'';
  const dates=ids.filter(i=>M[i].unit==='date'&&current(i)&&/^\d{4}-\d\d-\d\d$/.test(value(i))).sort((a,b)=>value(a).localeCompare(value(b)));
  const audit=fold(`Dates used for ${dates.length} measures`,dates.map(i=>line(i)).join(''));
  return panel('Assessment context',when(base),facts+places+audit,
   dates.length?'The annual assessment draws on earlier evidence. The oldest date shown is '+show(dates[0])+'.':'The assessment uses the prison’s role and management arrangements in this year.','Building2');
 }
 function targets(base){
  const options=ids.filter(i=>i.endsWith('_target')&&same(i,base)&&numeric(i))
   .map(i=>i.slice(0,-7)).filter(i=>same(i,base)&&numeric(i)&&M[i].unit===M[i+'_target'].unit);
  if(!options.length)return '';
  const output=options.sort((a,b)=>M[a].label.localeCompare(M[b].label)).map(i=>{
   const t=i+'_target',r=i+'_rating',gap=+(value(i)-value(t)).toFixed(4);
   const dist=gap===0?'On target':`${gap>0?'+':'−'}${number(Math.abs(gap),4)}${M[i].unit==='%'?' pp':''}`;
   const unit=M[i].unit,sub=['%','count','score'].includes(unit)?'':esc(unit);
   const cell=(id,title)=>detail(id,`<small>${title}</small><b>${fmt(id,value(id),true)}</b>`,'oaCell');
   const grade=same(i,r)&&numeric(r)?detail(r,`<small>Rating</small><b class="oaGrade oaTone${value(r)}">${value(r)}</b>`,'oaCell'):'<span class="oaCell"><small>Rating</small>—</span>';
   return `<div class="oaTarget"><span>${label(i)}${sub?`<small>${sub}</small>`:''}</span>${cell(i,'Actual')}${cell(t,'Target')}<span class="oaCell"><small>Difference</small>${cmTarget(i,value(i),value(t),dist)}</span>${grade}</div>`;
  }).join('');
  return `<section class="oaPanel oaTargets panel">${fold(`All matched targets · ${when(base)} <b>${options.length}</b>`,
    '<p>Difference is actual minus target. Percentage gaps use percentage points (pp). The direction that is favourable varies by measure. Ratings are published separately.</p><div class="oaTarget oaHeader"><span>Measure</span><span>Actual</span><span>Target</span><span>Difference</span><span>Rating</span></div>'+output)}</section>`;
 }
 if(view==='performance'){
  if(young)return pair(youthList());
  const base=latest(ids.filter(i=>i.startsWith('perf_')&&named(i)&&!i.startsWith('perf_youth_')));
  return base?pair(ratings(base),context(base))+targets(base):'';
 }

 function cohort(prefix,title){
  const [base,rate,people,offences,frequency]=['cohort','rate','people','offences','frequency'].map(k=>prefix+k);
  if(!last(base)||!last(rate)||!same(base,rate))return '';
  const valid=numeric(base)&&value(base)>0;
  const published=valid&&numeric(rate)&&value(rate)>=0&&value(rate)<=100;
  const count=i=>valid&&same(base,i)&&numeric(i);
  const hero=published?detail(rate,`<strong>${show(rate)}</strong><span>with a proven reoffence</span>`,'oaHeadline')+
   strip([value(rate),100-value(rate)],[3,0]):line(rate,'Proven reoffending rate',value(rate)==='*'?'Withheld':'Unavailable');
  const group=valid?line(base,'Release cohort',show(base),'Entries in the study'):'';
  const peopleLine=count(people)?line(people,'With at least one proven reoffence'):'';
  const counts=(count(offences)?line(offences,'Proven reoffences'):'')+
   (count(frequency)&&count(people)&&value(people)>0?line(frequency,'Reoffences per reoffender',number(value(frequency),2)):'');
  const warning=published?'':value(rate)==='*'?'The source withholds this rate for a small group. ':'The source has no usable rate for this group. ';
  return panel(title,'Released in '+when(base),hero+group+peopleLine+counts,
   warning+'Follow-up covers one year plus six months for proof. People can appear in multiple quarters. The figures do not adjust for differences between release groups.','Users');
 }
 function programmes(){
  const keys=ids.filter(i=>i.startsWith('perf_programme_')),anchor=latest(keys);
  if(!anchor)return '';
  const groups=[['behaviour','Offender behaviour'],['treatment','Sexual offending treatment'],['substance','Substance misuse'],['next','Next Generation']];
  // Keep the same annual windows for every row, including years without a figure.
  const periods=M[anchor].slots.slice(0,last(anchor)[0]+1).slice(-2);
  const grid=(title,suffix='')=>{
   const lines=groups.map(([key,caption])=>{
    const id='perf_programme_'+key+suffix;
    if(!keys.includes(id))return '';
    const pair=periods.map(([date,label])=>rows(id).find(r=>slot(id,r)[0]===date&&slot(id,r)[1]===label));
    if(pair.every(r=>!r||r[1]==='-'))return '';
    const cells=pair.map((r,j)=>{
     const text=r?.[1]==null?'No return':fmt(id,r[1]);
     return `<span${num(r?.[1])?'':' class="oaMissing"'}><span class="oaYear">${esc(periods[j][1])} </span>${text}</span>`;
    }).join('');
    return detail(id,`<span>${caption}</span>${cells}`,'oaCompletion',periods.map(s=>esc(s[1])).join(' and '));
   }).join('');
   return lines?`<div class="oaMatrix" style="--oaYears:${periods.length}"><div class="oaCompletion oaHeader"><span>${title}</span>${periods.map(s=>'<span>'+esc(s[1])+'</span>').join('')}</div>${lines}</div>`:'';
  };
  const counts=grid('Programme'),milestones=grid('Programme','_milestones');
  if(!keys.some(i=>rows(i).some(r=>num(r[1])))&&A[selected].kind==='Historical')return '';
  if(!counts&&!milestones){
   if(A[selected].kind!=='Current'||!keys.every(i=>same(anchor,i)&&value(i)==='-'))return '';
   const earlier=keys.filter(i=>!i.endsWith('_milestones')).map(i=>{
    const r=rows(i).findLast(q=>num(q[1]));
    return r?detail(i,`<span>${label(i)}<small>Last figure · ${period(i,r)}</small></span><b>${fmt(i,r[1])}</b>`,'oaLine',period(i,r)):'';
   }).join('');
   return fold('Accredited programmes · '+when(anchor),'<p>The latest return marks all listed programme types as not applicable.</p>'+(earlier||detail(anchor,'View history and source')));
  }
  const note='One person can complete several programmes. Building Choices has replaced many earlier courses. Read changes by programme type.';
  return `<div class="oaSub"><h3>Programme completions</h3>${counts||'<p>No completion figures published for these periods.</p>'}
   ${fold('Milestones reached',milestones?'<p>Milestones record progress separately from completions.</p>'+milestones:'')}
   <p>${note}</p></div>`;
 }
 function plans(){
  const id='perf_hours';
  if(!numeric(id))return '';
  const history=rows(id).slice(-3),[a,b,c]=history;
  const breakdown=list=>list.map(r=>detail(id,`<span>${period(id,r)}</span><b>${fmt(id,r[1])}</b>`,'oaLine',period(id,r))).join('');
  const note='<p class="oaCaption">Plans show teaching hours. Attendance measures the share of expected sessions attended. Delivered hours are unavailable here.</p>';
  // Only combine the two contiguous half-year plans for the same unit and publication.
  const year=Number(date(id).slice(0,4))-2,short=y=>String(y).slice(-2);
  const matches=(r,end,stamp)=>slot(id,r)[0]===end&&slot(id,r)[1].replaceAll('-','–')===stamp;
  if(!c||!history.every(r=>num(r[1])&&r[1]>=0&&slot(id,r)[2]===slot(id,c)[2]&&r[2]===c[2])||
     !matches(a,year+'-09-30','Apr–Sep '+year)||!matches(b,(year+1)+'-03-31','Oct '+year+'–Mar '+(year+1))||
     !matches(c,(year+2)+'-03-31',(year+1)+'–'+short(year+2)))return breakdown(history.reverse())+note;
  const total=+(a[1]+b[1]).toFixed(2),peak=Math.max(1,total,c[1]);
  const older=year+'–'+short(year+1);
  const bar=(stamp,hours)=>`<span class="oaPlanRow"><span>${stamp}</span><span aria-hidden="true"><i style="width:${100*hours/peak}%"></i></span><b>${fmt(id,hours)}</b></span>`;
  return detail(id,bar(older,total)+bar(when(id),c[1]),'oaPlans','View history and source')+
   `<div class="oaPlanGap">${changeLabel(id,c[1],total)} in the annual plan</div>`+
   fold('How the '+older+' plan adds up',breakdown([a,b]))+note;
 }
 function learning(){
  const school=plans();
  const programmesBlock=programmes();
  const links=[['saf_cas2','CAS-2 referrals','Referrals to Community Accommodation Service Tier 2. A referral does not guarantee a placement.'],['perf_rotl_work','Paid work on temporary release','For eligible open prisons.'],['perf_family','Family support score','Self-assessment of services for family relationships.']]
   .filter(([i])=>numeric(i)).map(([i,t,s])=>line(i,t,show(i),when(i)+' · '+s)).join('');
  const content=school+programmesBlock+(links?fold('Release preparation and support',links,!school&&!programmesBlock):'');
  if(!school&&!programmesBlock)return panel('Support for release','',links,'','BriefcaseBusiness');
  return panel(school?'Education plans':'Programme outcomes','',content,'','GraduationCap');
 }
 function legacy(){
  const rows=['short','long'].map((kind,j)=>{
   const pre='reoff_legacy_'+kind+'_',base=pre+'cohort',rate=pre+'rate';
   if(!last(base)||!same(base,rate))return '';
   const valid=numeric(base)&&value(base)>0;
   if(!valid)return '';
   const items=['cohort','people','offences','frequency'].map(k=>pre+k).filter(i=>valid&&same(base,i)&&numeric(i)).map(i=>line(i,label(i).split(' · ')[0],fmt(i,value(i),true))).join('');
   return `<div class="oaLegacy"><h3>${j?'12 months or more':'Under 12 months'} <span>${when(base)}</span></h3>${line(rate,'Proven reoffending rate',valid?show(rate):'Unavailable')}${items}</div>`;
  }).join('');
  return rows?`<section class="oaPanel oaTargets panel">${fold('Historical adult cohorts by sentence length',`<p>These earlier figures use a different method. Dates refer to release. The series ended in 2015 after data quality concerns. Keep the two sentence groups separate.</p><div class="oaLegacyGrid">${rows}</div>`)}</section>`:'';
 }
 const youthLearning=youthList(['inspection','delivery','suitable','housing','training','rotl','released']);
 const cards=[cohort('reoff_','Adult release cohort'),cohort('reoff_youth_','Youth release cohort'),youthLearning,learning()].filter(Boolean);
 return pair(...cards.slice(0,2))+pair(...cards.slice(2))+legacy();
}


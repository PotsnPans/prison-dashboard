// A focus changes only the linked evidence. Search, publication and CSV scope
// continue to come from the survey browser or the CQC directory.
let teKey='',teOwner='';
function teRestore(p){
 teOwner=view+'|'+selected;
 teKey=p.get('evidence')||''
}
function teSave(p){
 if(!['survey','health'].includes(view))return;
 const active=document.querySelector('.tePage [data-act=teSelect][aria-pressed=true]');
 if(active)p.set('evidence',active.dataset.v)
}
function teLinked(cards,render){
 const owner=view+'|'+selected;
 if(teOwner!==owner){teKey='';teOwner=owner}
 if(!cards.length)return '';
 const choice=cards.find(c=>c.key===teKey)||cards[0];
 const strip=cards.map(c=>`<button type="button" class="tile" data-act="teSelect" data-v="${c.key}" aria-controls="teDetail" aria-pressed="${c===choice}" title="${esc(c.hint||c.label)}">
  <span class="row top">${ico(c.icon)} ${esc(c.label)}<span class="push">${esc(c.date)}</span></span>
  <strong>${c.value}</strong><span class="sm">${esc(c.caption)}</span>
  ${c.row?'<span class="teMini" aria-hidden="true">'+proportionBar(c.row[3])+'</span>':''}
 </button>`).join('');
 return `<div class="tiles" role="group" aria-label="Select evidence" style="--tiles:${cards.length}">${strip}</div>
 <div class="tePanel" id="teDetail" aria-live="polite">${render(choice)}</div>`
}
function teCard(key,label,icon,row,s,pairs){
 const before=pairs.get(row);
 return {key,label,icon,row,value:evPercent(row),date:dateText(s.published),hint:[row[1],row[2]].filter(Boolean).join(' '),
  caption:before?evChange(row,before)+' since earlier survey':evCount(row[4],'valid response')}
}
function teEvidence(row,s,prior,pairs){
 const earlier=pairs.get(row);
 const line=(r,survey)=>`<div class="teBar"><div class="between"><span>${dateText(survey.published)}</span><b>${evPercent(r)}</b></div>
  ${proportionBar(r[3])}<small>${evCount(r[4],'valid response')} · Worksheet row ${r[5]}</small></div>`;
 const note=earlier?`<span class="teDiff">${evChange(row,earlier)}</span> Change in percentage points. Different people may have responded.`:
  prior?'No earlier answer with matching wording, topic and prompt.':'Based on valid responses to this question.';
 return `<div class="teReading"><h2>${esc([row[1],row[2]].filter(Boolean).join(' '))}</h2>
  ${line(row,s)}${earlier?line(earlier,prior):''}<p class="teNote">${note}</p></div>`
}
function teRows(title,rows){
 return (title?'<h2>'+esc(title)+'</h2>':'')+rows.map(r=>`<div class="teItem"><div>${esc(r[2])}<small>${evCount(r[4],'valid response')} · Row ${r[5]}</small></div>
 <span>${r[4]?proportionBar(r[3]):''}</span><b>${evPercent(r)}</b></div>`).join('')
}
function teSurveyView(s,prior,pairs){
 const choices=[['unsafe','Feel unsafe now','ShieldAlert'],['respect','Staff respect','Users'],
  ['first-night','Safe on first night','BedDouble'],['quality','Good healthcare','HeartPulse']];
 const cards=evSurveyQuestions.flatMap((q,i)=>{
  const row=s.rows.find(r=>!r[1]&&r[2]===q&&r[4]>0);
  return row?[teCard(...choices[i],row,s,pairs)]:[]
 });
 return teLinked(cards,({row})=>{
  const matching=s.rows.filter(r=>r[0]===row[0]);
  const other=matching.filter(r=>r!==row&&!r[1]&&r[4]>0).slice(0,3);
  const open=`<button type="button" class="teLink" data-act="teTopic" data-v="${esc(row[0])}">Browse ${evCount(matching.length,'answer')} in this topic ${ico('ArrowRight')}</button>`;
  return `<div class="teSplit">${teEvidence(row,s,prior,pairs)}<div>${teRows(row[0],other)}${open}</div></div>`
 })
}
function teHealthView(s,comparison){
 const records=db.health[selected]||[],cards=[];
 if(s&&comparison.questions.length){
  const {questions,pairs,prior}=comparison;
  const usable=questions.filter(r=>r[4]>0);
  const quality=usable.filter(r=>/^Do you think the quality of the health service/i.test(r[1]));
  const access=usable.filter(r=>/^Is it .*easy to see/i.test(r[1]));
  const delays=usable.filter(r=>/^Since arriving .*delays/i.test(r[1]));
  const overall=usable.find(r=>!r[1]&&/^Do you think the overall quality of the health services/i.test(r[2]));
  const add=(key,label,icon,focus,related)=>{
   if(focus)cards.push({...teCard(key,label,icon,focus,s,pairs),related})
  };
  const doctor=group=>group.find(r=>/^Doctor\??$/i.test(r[2]));
  const medicine=delays.find(r=>/medication/i.test(r[2]));
  add('quality',overall?'Good healthcare':'Service quality','HeartPulse',overall||doctor(quality)||quality[0],quality);
  add('access',doctor(access)?'Easy to see a doctor':'Access to care','UserRound',doctor(access)||access[0],access);
  add('delays',medicine?'Medication delays':'Delays in care','Clock3',medicine||delays[0],delays);
  cards.push({key:'questions',label:'Health questions',icon:'MessageSquareText',value:number(questions.length),
   date:dateText(s.published),caption:prior?evCount(questions.filter(r=>pairs.has(r)).length,'matching item'):'No matched earlier survey'});
 }
 const date=dateText(db.healthDate||'2026-12-23');
 cards.push({key:'services',icon:'Building2',label:'CQC registrations',date,
  value:records.length?number(records.length):'—',caption:records.length?evCount(new Set(records.map(r=>r.provider)).size,'provider'):A[selected].country==='Wales'?'England only':'No registration linked'});
 return teLinked(cards,({key,row,related})=>{
  if(key==='services')return evDirectory();
  if(key==='questions'){
   const groups=new Map();
   for(const item of comparison.questions){
    if(comparison.pairs.has(item))continue;
    const title=item[1]||'Individual questions';
    if(!groups.has(title))groups.set(title,[]);
    groups.get(title).push(item)
   }
   const sections=[...groups].map(([prompt,answers])=>`<details class="evExcerpt"><summary><span>${esc(prompt)}</span><small>${evCount(answers.length,'item')}</small>${ico('ChevronDown')}</summary><div class="teResponses">${teRows('',answers)}</div></details>`).join('');
   return evCareChanges(s,comparison)+(sections?'<h2>Questions without an earlier match</h2>'+sections:'')
  }
  const evidence=teEvidence(row,s,comparison.prior,comparison.pairs);
  const context=related.length?teRows(related[0][1],related):teRows('Other health questions',comparison.questions.filter(r=>r!==row&&!r[1]).slice(0,3));
  return `<div class="teSplit">${evidence}<div>${context}</div></div>`
 })
}
document.addEventListener('click',e=>{
 const control=e.target.closest('.tePage [data-act]');
 if(!control)return;
 const {act,v}=control.dataset;
 if(act==='teSelect'){
  teKey=v;
  if(view==='survey')evidenceSurveyRows();
  if(view==='health')$('evExperience').innerHTML=evPatientView(+($('evPatient')?.value||0));
  document.querySelector('.tePage .tile[aria-pressed=true]')?.focus({preventScroll:true})
 }
 if(act==='teTopic'&&view==='survey'){
  $('filter').value=filter=v;$('query').value=term='';page=0;
  if($('evShared'))$('evShared').checked=false;
  evidenceSurveyRows();syncButton();$('teAnswers').open=true;
  $('filter').focus({preventScroll:true});$('filter').scrollIntoView({block:'center'})
 }
});

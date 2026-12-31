// Inspection evidence is rendered from the published words and response bases.
// No incident totals, inferred response counts or overall provider ratings.
const evSourceLink=(url,title)=>'<a class="evSource" target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(title)+' '+ico('ExternalLink')+'</a>';
const evCount=(n,one,many=one+'s')=>number(n)+' '+(n===1?one:many);
const evSurveyQuestions=[
 'Do you feel unsafe now?',
 'Do most staff here treat you with respect?',
 'Did you feel safe on your first night here?',
 'Do you think the overall quality of the health services here is very/quite good?'
];
const evPercent=r=>r[4]>0?number(r[3],2)+'%':'—';
const evSurveyUnit=s=>norm(s.header.replace(/^(?:HMP\s*(?:&|\/)\s*YOI|HMYOI|HMPYOI|HMP)\s+/i,'').replace(/\s+(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+)?20\d\d$/i,''));
const evSamePublication=(r,s)=>!!r.url&&r.url===F[s.source][5]&&r.day===s.published;
const evRoute=(page,params,label)=>`<a class="btn" href="#${esc(new URLSearchParams({page,site:selected,...params}).toString())}">${esc(label)} ${ico('ChevronRight')}</a>`;
const evSurveyLink=(s,label)=>evRoute('survey',{report:navSurveyKey(s)},label);
function evReportLink(s,care=false){
 const reports=(db.reports[selected]||[]).filter(r=>evSamePublication(r,s));
 if(reports.length!==1)return '';
 const [r]=reports;
 if(!r.sections.length)return evSourceLink(r.url,'Original report');
 const focus=care&&r.sections.some(([h])=>evClinical.test(h));
 return evRoute('reports',focus?{filter:r.url,extract:'evCare'}:{filter:r.url},focus?'Healthcare findings':'Matching report');
}
// Only pair unambiguous rows with the same wording, context, topic and reporting unit.
function evPairs(current,prior){
 const pairs=new Map();
 if(!prior)return pairs;
 const index=s=>{
  const map=new Map();
  for(const row of s.rows){
   const key=JSON.stringify(row.slice(0,3));
   map.set(key,map.has(key)?null:row);
  }
  return map;
 };
 const earlier=index(prior);
 for(const [k,r] of index(current)){
  const prev=earlier.get(k);
  if(r?.[4]>0&&prev?.[4]>0)pairs.set(r,prev);
 }
 return pairs;
}
function evComparePicker(list,s){
 const choices=list.flatMap((item,i)=>item.published<s.published&&evSurveyUnit(s)===evSurveyUnit(item)&&evPairs(s,item).size?
  [[i,dateText(item.published)+' · '+item.header]]:[]);
 if(!choices.length)return '';
 return `<div class="evCompare"><label class="evChooser"><span>Compare with</span><select id="evBase">${options([...choices,['','No comparison']],choices[0][0])}</select></label>
 <label class="evToggle"><input type="checkbox" id="evShared"> Matching items only</label></div>`;
}
function evChange(r,p){
 const diff=+(r[3]-p[3]).toFixed(2);
 return (diff<0?'−':diff>0?'+':'')+number(Math.abs(diff),2)+' pp';
}
function evidenceSurvey(){
 const list=db.surveys[selected]||[],s=list[report];
 if(!s)return chooseSite()+jointNote()+'<section class="panel ev">'+miniHead('Prisoner surveys','HM Inspectorate of Prisons',btn('go','Site sources','Database','btn','sources'))+noData('No survey summary linked','Other survey formats may be available under Site sources.')+'</section>';
 const choices=list.map((v,i)=>{
  const tied=list.filter(a=>a.published===v.published&&a.header===v.header);
  return [i,dateText(v.published)+' · '+v.header+(tied.length>1?' · File '+(tied.indexOf(v)+1):'')];
 });
 const picker='<label class="evChooser"><span>Published</span><select id="report" aria-label="Survey publication">'+options(choices,report)+'</select></label>';
 const topics=[...new Set(s.rows.map(r=>r[0]).filter(Boolean))];
 return chooseSite()+jointNote()+`<section class="ev ob tePage">
 <div class="teHeading"><div><h2>Prisoner survey</h2><small>${evCount(s.questionnaires,'completed questionnaire')} · ${evCount(topics.length,'topic')}</small></div>
 ${picker}${evComparePicker(list,s)}</div>
 <div id="teSurvey"></div>
 <div class="tePanel teQuestions"><div class="teHeading"><h2>Questions and responses</h2>${tableFilters(topics,filter,'Search questions and answers')}</div>
 <p id="evCompareNote" class="evExplain"></p>
 <details id="teAnswers" class="evExcerpt"><summary><span id="teAnswerCount"></span>${ico('ChevronDown')}</summary><div id="results"></div></details>
 <p class="teNote">Each percentage uses the people who answered that item. The sample can differ from the prison population, and people may select more than one option. For partial labels check the worksheet row shown.</p>
 <div class="evWorkbook row between">${fileLink(s.source,s.sheet)}${evReportLink(s)}</div></div></section>`;
}
function evidenceSurveyRows(){
 const s=db.surveys[selected]?.[report];if(!s)return;
 const value=$('evBase')?.value,prior=value?db.surveys[selected][+value]:null;
 const pairs=evPairs(s,prior),shared=$('evShared');
 if(shared){
  shared.disabled=!prior;
  if(!prior)shared.checked=false;
  $('evCompareNote').innerHTML=prior?evCount(pairs.size,'matching item')+' with the same topic, prompt and wording. Change is in percentage points (pp). Respondents can differ between surveys. A dash means no comparable answer.<br>'+evSourceLink(sourceUrl(prior.source),'Earlier workbook')+' · '+evCount(prior.questionnaires,'completed questionnaire'):'Choose an earlier publication to compare responses.';
 }
 $('teSurvey').innerHTML=teSurveyView(s,prior,pairs);
 const results=s.rows.filter(r=>(!shared?.checked||pairs.has(r))&&(!filter||r[0]===filter)&&has(r.slice(0,3).join(' '),term));
 $('teAnswerCount').textContent=evCount(results.length,'answer')+(filter?' · '+filter:' · All topics');
 if(filter||term||shared?.checked||page)$('teAnswers').open=true;
 const cols=prior?['Earlier publication','Earlier survey','Earlier percent','Earlier valid responses','Earlier row','Change (pp)','Earlier source URL']:[];
 rowsExport=[['Site','Published','Survey','Questionnaires','Topic','Prompt','Question or option','Percent','Valid responses','Worksheet row','Sheet','File','Source URL',...cols],...results.map(r=>{
  const p=pairs.get(r);
  const extra=p?[prior.published,prior.header,p[3],p[4],p[5],+(r[3]-p[3]).toFixed(2),F[prior.source][7]]:cols.map(()=>'');
  return [full(selected),s.published,s.header,s.questionnaires,...r,s.sheet,F[s.source][0],F[s.source][7],...extra];
 })];
 $('results').innerHTML=paginate(results,list=>{
  if(!list.length)return noData('No matching answers','Try another topic or a shorter search.');
  let html='<div class="evMeta" role="status">'+evCount(results.length,'result')+' · '+dateText(s.published)+'</div>',topic=null,prompt=null;
  for(const r of list){
   if(topic!==r[0]){
    html+='<h3 class="evTopic">'+esc(r[0]||'Additional questions')+'</h3>';topic=r[0];prompt=null;
    if(prior)html+=`<div class="evPair evPairHead"><span>Question or option</span><span>${dateText(s.published)}</span><span>${dateText(prior.published)}</span><span>Change</span></div>`;
   }
   if(r[1]&&r[1]!==prompt)html+='<p class="evPrompt">'+esc(r[1])+'</p>';
   prompt=r[1];
   if(prior){
    const p=pairs.get(r);
    const value=(row,survey)=>`<div class="evValue"><small class="evColumn">${dateText(survey.published)}</small><b>${row?evPercent(row):'—'}</b>${row?.[4]?proportionBar(row[3]):''}<small>${row?number(row[4])+' valid · row '+row[5]:'No match'}</small></div>`;
    html+=`<div class="evPair"><span>${evHighlight(r[2])}</span>${value(r,s)}${value(p,prior)}<strong><small class="evColumn">Change</small>${p?evChange(r,p):'—'}</strong></div>`;
   }else html+=`<div class="evAnswer"><span>${evHighlight(r[2])}</span><small>Row ${r[5]}</small><strong>${evPercent(r)}${r[4]?proportionBar(r[3]):''}</strong><small>${r[4]?evCount(r[4],'valid response'):'No valid responses'}</small></div>`;
  }
  return html;
 });
}

function evReportType(r){
 const text=r.intro+' '+r.label;
 if(/review of progress/i.test(text))return 'Progress review';
 if(/scrutiny visit/i.test(text))return 'Scrutiny visit';
 if(/inspection of/i.test(text))return 'Inspection';
 if(/survey/i.test(text))return 'Survey';
 return 'Publication';
}
const evClinical=/health|medicines|dental|care quality commission|pharmacy|primary care|inpatient|clinical governance|social care/i;
function evJudgement(h,t){
 if(!/^(HMI Prisons|Priority|Key) concerns?$/.test(h))return '';
 return t.match(/(Not addressed|Partially addressed|Addressed|Reasonable progress|No meaningful progress|Insufficient progress|Good progress|No longer relevant|Not achieved|Achieved)$/)?.[1]||'';
}
const evThemes=[
 ['evConcerns','What needs to improve',h=>h==='What needs to improve'],
 ['evProgress','Previous concerns',(h,t)=>!!evJudgement(h,t)],
 ['evGood','Notable practice',h=>h==='Notable positive practice'],
 ['evCare','Health and care',h=>evClinical.test(h)],
 ['evFindings','Findings',h=>/^What we found/.test(h)]
];
function evReportSummary(items,publications=items){
 const recent=[...items].sort((a,b)=>b.day.localeCompare(a.day));
 const card=(r,key,title,body)=>`<div><small>${dateText(r.day)} · ${evReportType(r)}</small><h3>${title}</h3><div class="evOutcomes">${body}</div><button type="button" class="btn" data-ev-focus="${key}" data-ev-index="${publications.indexOf(r)}">Read extracts ${ico('ChevronRight')}</button></div>`;
 let priorities='',progress='';
 for(const r of recent){
  if(!priorities){
   let group='',priority=0,other=0;
   for(const [h,t] of r.sections){
    if(h!=='What needs to improve')continue;
    if(t==='Priority concerns'||t==='Key concerns')group=t;
    if(group&&/^\d+\.*\s*\|/.test(t)){
     if(group==='Priority concerns')priority++;else other++;
    }
   }
   if(priority)priorities=card(r,'evConcerns','What needs to improve · Numbered items',`<span><b>${priority}</b> Priority</span>`+(other?`<span><b>${other}</b> Other key concerns</span>`:''));
  }
  if(!progress){
   const labels=r.sections.map(p=>evJudgement(...p)).filter(Boolean);
   if(labels.length)progress=card(r,'evProgress','Review of earlier concerns',evJudgements(labels));
  }
  if(priorities&&progress)break;
 }
 return priorities||progress?`<div class="evDigest">${priorities}${progress}</div><small>Latest saved extracts for each heading. Counts use numbered items in the saved text. A report’s introduction may give different totals. Reviews cover concerns raised in earlier inspections.</small>`:'';
}
const evJudgements=labels=>[...new Set(labels)].map(v=>`<span><b>${labels.filter(l=>l===v).length}</b> ${esc(v)}</span>`).join('');
function tpReportTiles(items){
 const recent=items.map((r,i)=>({r,i:String(i)})).sort((a,b)=>b.r.day.localeCompare(a.r.day));
 const shown=recent.slice(0,4);
 const chosen=recent.find(x=>x.i===filter);
 if(chosen&&!shown.includes(chosen))shown[shown.length-1]=chosen;
 const tile=(i,label,value,caption,icon)=>`<button type="button" class="tile" data-ev-date="${i}" aria-pressed="${i===filter}" aria-controls="results"><span class="row top">${ico(icon)}${label}</span><strong>${value}</strong><span class="sm">${caption}</span></button>`;
 return `<div class="tiles" style="--tiles:${shown.length+1}" role="group" aria-label="Select a publication">
 ${tile('','All publications',evCount(items.length,'report'),evCount(items.reduce((n,r)=>n+r.sections.length,0),'saved extract'),'LibraryBig')}
 ${shown.map(({r,i})=>tile(i,evReportType(r),dateText(r.day),r.sections.length?evCount(r.sections.length,'saved extract'):'Original report only','FileText')).join('')}</div>`
}
function evidenceReports(){
 const items=db.reports[selected]||[];
 const opts=[['','All publications'],...items.map((r,i)=>[String(i),dateText(r.day)+' · '+r.label])];
 const head=miniHead('Inspection reports','HM Inspectorate of Prisons',btn('go','Inspection scores','ClipboardCheck','btn','inspections'));
 if(!items.length)return chooseSite()+jointNote()+'<section class="panel ev">'+head+noData('No publications linked','Look in Site sources or check a joint reporting unit.')+'</section>';
 const sections=[...new Set(items.flatMap(r=>r.sections.map(s=>s[0])).filter(Boolean))];
 const themes=evThemes.filter(([,label,match])=>items.some(r=>r.sections.some(p=>match(...p))));
 const sectionPicker=sections.length?'<select id="evSection" aria-label="Report section">'+options([['','All sections']],'')+'<optgroup label="Focus">'+options(themes,'')+'</optgroup><optgroup label="Report sections">'+options(sections.sort((a,b)=>a.localeCompare(b)).map(h=>[h,h]),'')+'</optgroup></select>':'';
 return chooseSite()+jointNote()+`<div class="ob tpReports" id="tpReportPicker">${tpReportTiles(items)}</div><section class="panel ev tpReadingRoom">
 <div class="between"><h2>Inspection reports</h2><span class="note">HM Inspectorate of Prisons · Dates show publication</span></div>
 <p class="evExplain">Select a report or search all saved extracts. Open the original report for attachments, figures and footnotes.</p>
 <div class="filters">${field('query','Search findings or topics',term)}<select id="filter" aria-label="Publication">${options(opts,filter)}</select>${sectionPicker}<button type="button" class="btn" data-ev-reset>Reset</button></div><div id="results"></div></section>`;
}
function evHighlight(text){
 if(!term.trim())return esc(text);
 const words=[...new Set(term.match(/[A-Za-z0-9]+/g)||[])].filter(w=>w.length>1).slice(0,12);
 if(!words.length)return esc(text);
 return text.split(new RegExp('('+words.join('|')+')','ig')).map((s,i)=>i%2?'<mark>'+esc(s)+'</mark>':esc(s)).join('');
}
function evPassage(t,h){
 const status=evJudgement(h,t);
 if(status)return `<div class="evReview"><span>${evHighlight(t.slice(0,-status.length).trim())}</span><b>${evHighlight(status)}</b></div>`;
 const concern=t.match(/^(\d+\.*)\s*\|\s*(.+)$/);
 if(concern)return '<p class="evItem"><b>'+esc(concern[1])+'</b><span>'+evHighlight(concern[2])+'</span></p>';
 if(t==='Key concerns'||t==='Priority concerns')return '<h4>'+esc(t)+'</h4>';
 if(t.includes(' | '))return '<div class="evCells">'+t.split(' | ').map(cell=>'<span>'+evHighlight(cell)+'</span>').join('')+'</div>';
 return '<p>'+evHighlight(t)+'</p>';
}
function evidenceReportRows(){
 const items=db.reports[selected]||[],matches=[],section=$('evSection')?.value||'';
 const match=evThemes.find(([key])=>key===section)?.[2];
 const picker=$('tpReportPicker');
 if(picker){
  const buttons=Array.from(picker.querySelectorAll('[data-ev-date]'));
  if(buttons.some(el=>el.dataset.evDate===filter))buttons.forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.evDate===filter)));
  else picker.innerHTML=tpReportTiles(items)
 }
 rowsExport=[['Site','Release','Published','Introduction','Section','Extract','Page URL','Saved web page']];
 items.forEach((r,i)=>{
  if(filter!==''&&i!==+filter)return;
  const matchAll=!term||has(r.intro+' '+r.label+' '+r.day+' '+dateText(r.day),term);
  const parts=r.sections.filter(([h,t])=>(match?match(h,t):!section||h===section)&&(matchAll||has(h+' '+t,term)));
  if((section||!matchAll)&&!parts.length)return;
  matches.push([r,parts]);
  for(const [h,t] of parts.length?parts:[['','']])rowsExport.push([full(selected),r.label,r.day,r.intro,h,t,r.url,r.path]);
 });
 const count=matches.reduce((n,[,p])=>n+p.length,0);
 const meta='<div class="evMeta" role="status">'+evCount(matches.length,'publication')+' · '+evCount(count,'saved extract')+'</div>';
 const digest=section||term?'':evReportSummary(filter===''?items:[items[+filter]],items);
 $('results').innerHTML=!matches.length?noData('No matching publication','Try a different section or clear the search. Some publications have no saved text.'):digest+meta+matches.map(([r,parts],i)=>{
  const groups=[];
  for(const [h,t] of parts){
   if(groups.at(-1)?.heading!==h)groups.push({heading:h,text:[]});
   groups.at(-1).text.push(t);
  }
  const preferred=groups.find(g=>['What we found','What needs to improve'].includes(g.heading))||groups[0];
  let body=groups.map(g=>{
   const opened=section||!!term.trim()||(filter!==''&&preferred===g);
   return `<details class="evExcerpt" ${opened?'open':''}><summary><span>${evHighlight(g.heading||'Report')}</span><small>${evCount(g.text.length,'extract')}</small>${ico('ChevronDown')}</summary><div class="evReading">${g.text.map(t=>evPassage(t,g.heading)).join('')}</div></details>`;
  }).join('');
  if(!parts.length)body='<small class="evOnly">Only the publication details are saved. Use the original report to read the findings.</small>';
  const labels=parts.map(p=>evJudgement(...p)).filter(Boolean);
  const outcomes=labels.length?`<div class="evOutcomes"><small>Review judgements in these extracts</small>${evJudgements(labels)}</div>`:'';
  const surveys=(db.surveys[selected]||[]).filter(s=>evSamePublication(r,s));
  const links=surveys.map((s,j)=>evSurveyLink(s,surveys.length>1?'Survey '+(j+1)+' · '+s.header:'Matching survey')).join('');
  const focus=!section&&!term?evThemes.filter(([key,label,match])=>key!=='evFindings'&&parts.some(p=>match(...p))).map(([key,label])=>`<button type="button" class="btn" data-ev-focus="${key}" data-ev-index="${items.indexOf(r)}">${label} ${ico('ChevronRight')}</button>`).join(''):'';
  return `<article class="evPublication"><div class="row between"><h3>${dateText(r.day)} <span>${evHighlight(r.label)}</span></h3><div class="row">${links}${evSourceLink(r.url,'Original report')}</div></div>${r.intro?(filter===''&&!term?'<details class="tpIntro"><summary>Introduction</summary><p class="evIntro">'+evHighlight(r.intro)+'</p></details>':'<p class="evIntro">'+evHighlight(r.intro)+'</p>'):''}${outcomes}${focus?'<div class="row evFocus">'+focus+'</div>':''}${body}</article>`;
 }).join('');
}
document.addEventListener('change',e=>{
 if(e.target.id==='evSection'&&view==='reports'){evidenceReportRows();syncButton()}
 if(['evBase','evShared'].includes(e.target.id)&&view==='survey'){page=0;evidenceSurveyRows();syncButton()}
});
document.addEventListener('click',e=>{
 const action=e.target.closest('[data-ev-date],[data-ev-reset],[data-ev-focus]');
 if(!action)return;
 const {evFocus,evIndex,evDate}=action.dataset;
 if(view==='health')go('reports');
 if(view!=='reports')return;
 filter=evIndex??(filter===evDate?'':evDate??'');
 $('filter').value=filter;
 if($('evSection'))$('evSection').value=evFocus||'';
 $('query').value=term='';
 evidenceReportRows();syncButton();
 if(evFocus){$('evSection')?.focus({preventScroll:true});$('results').scrollIntoView({block:'start'})}
});

const evCareHeadlines=[evSurveyQuestions[3],'Did you see someone from health care in reception?','Have you been helped with your mental health problems in this prison?'];
const evCareRows=s=>s.rows.filter(r=>['Health care','Health and well-being'].includes(r[0])||evCareHeadlines.includes(r[2]));
function evCareComparison(s,list){
 const unit=evSurveyUnit(s),questions=evCareRows(s);
 const candidates=list.filter(x=>x.published<s.published&&unit&&evSurveyUnit(x)===unit).sort((a,b)=>b.published.localeCompare(a.published));
 let prior,pairs=new Map();
 for(const x of candidates){
  if(prior&&prior.published!==x.published)break;
  const matched=evPairs(s,x);
  if(!questions.some(r=>matched.has(r)))continue;
  if(prior)return {questions,pairs:new Map()}; // Two plausible files from the same round.
  prior=x;pairs=matched;
 }
 return {questions,prior,pairs};
}
function evCareChanges(s,{questions,prior,pairs}){
 if(!prior)return questions.length?'<small>No earlier survey with an unambiguous match for these health questions.</small>':'';
 const rows=questions.filter(r=>pairs.has(r));
 const value=(row,survey)=>`<div class="evValue"><small class="evColumn">${dateText(survey.published)}</small><b>${evPercent(row)}</b>${proportionBar(row[3])}<small>${number(row[4])} valid · row ${row[5]}</small></div>`;
 const render=r=>{
  const p=pairs.get(r);
  return `<div class="evPair"><span>${r[1]?'<small>'+esc(r[1])+'</small>':''}${esc(r[2])}</span>${value(r,s)}${value(p,prior)}<strong><small class="evColumn">Change</small>${evChange(r,p)}</strong></div>`;
 };
 const highlights=rows.filter(r=>!r[1]&&evCareHeadlines.includes(r[2]));
 const preview=highlights.length?highlights:rows.slice(0,3),more=rows.filter(r=>!preview.includes(r));
 return `<div class="evHealthChange"><h3>Changes since ${dateText(prior.published)}</h3>
 <p class="evExplain">${evCount(rows.length,'matching item')} in the previous comparable survey for this unit. Change is in percentage points (pp). The people answering may differ.</p>
 <div class="evPair evPairHead"><span>Question or option</span><span>${dateText(s.published)}</span><span>${dateText(prior.published)}</span><span>Change</span></div>
 ${preview.map(render).join('')}
 ${more.length?`<details class="evExcerpt"><summary><span>${evCount(more.length,'more matching item')}</span>${ico('ChevronDown')}</summary>${more.map(render).join('')}</details>`:''}
 <div class="row evFocus">${evSourceLink(sourceUrl(prior.source),'Earlier workbook')}<small>${esc(prior.header)} · ${esc(prior.sheet)}</small></div></div>`;
}
function evPatientExport(index){
 const s=db.surveys[selected]?.[index];if(!s)return;
 const {questions,prior,pairs}=evCareComparison(s,db.surveys[selected]);
 const cols=['Earlier survey','Earlier publication','Earlier percent','Earlier valid responses','Earlier row','Earlier sheet','Earlier source URL','Change (pp)'];
 exportCSV([['Site','Survey','Published','Topic','Prompt','Question or option','Percent','Valid responses','Worksheet row','Sheet','Source URL',...cols],...questions.map(r=>{
  const p=pairs.get(r);
  const extra=p?[prior.header,prior.published,p[3],p[4],p[5],prior.sheet,F[prior.source][7],+(r[3]-p[3]).toFixed(2)]:cols.map(()=>'');
  return [full(selected),s.header,s.published,...r,s.sheet,F[s.source][7],...extra];
 })],selected+'-patient-experience-'+s.published);
}
function evPatientView(index){
 const list=db.surveys[selected]||[],s=list[index];
 const choice=list.length>1?`<label class="evChooser"><span>Published</span><select id="evPatient">${options(list.map((x,i)=>[i,dateText(x.published)+' · '+x.header]),index)}</select></label>`:'';
 const heading=`<div class="teHeading"><div><h2>Healthcare</h2><small>${s?'HM Inspectorate of Prisons · '+esc(s.header)+' · Published '+dateText(s.published):'No prisoner survey linked for this site.'}</small></div>${choice}</div>`;
 const hasCare=(db.reports[selected]||[]).some(x=>x.sections.some(([h])=>evClinical.test(h)));
 const link=(s&&evReportLink(s,true))||(hasCare?'<button type="button" class="btn" data-ev-focus="evCare">'+ico('FileText')+'All healthcare findings</button>':btn('go','Inspection reports','FileText','btn','reports'));
 const comparison=s&&evCareComparison(s,list);
 const controls='<div class="row seam">'+(s?evSurveyLink(s,'Full survey'):'')+link+(comparison?.questions.length?btn('evPatientExport','Health survey CSV','Download','btn',index):'')+'</div>';
 const evidence=teHealthView(s,comparison);
 const note=!s?'':comparison.questions.length?'Percentages use valid responses to each question. They describe the survey sample and cannot be attributed to an individual provider.':'No matching healthcare questions in this summary. Check the published workbook for other wording.';
 return heading+evidence+'<div class="tePanel teSources">'+(s?'<p class="teNote">'+note+'</p>':'')+controls+(s?'<div class="evWorkbook">'+fileLink(s.source,s.sheet)+'</div>':'')+'</div>';
}
document.addEventListener('change',e=>{
 if(view==='health'&&e.target.id==='evPatient'){
  $('evExperience').innerHTML=evPatientView(+e.target.value);
  $('evPatient').focus({preventScroll:true});
 }
});
function evDirectory(){
 const records=db.health[selected]||[],providers=new Map();
 for(const r of records){
  if(!providers.has(r.provider))providers.set(r.provider,[]);
  providers.get(r.provider).push(r);
 }
 const cqc=evSourceLink('https://www.cqc.org.uk/about-us/transparency/using-cqc-data','CQC directory');
 const head=miniHead('Healthcare services','Care Quality Commission · England · '+dateText(db.healthDate||'2026-12-23'),'<div class="row">'+cqc+(records.length?btn('export','Registrations CSV','Download','btn'):'')+'</div>');
 const no=A[selected].country==='Wales'?'The Care Quality Commission covers England. For this Welsh establishment, use the prisoner survey and inspection reports.':'Check any joint reporting unit or the inspection reports. A missing registration does not establish whether a service is available.';
 const info=`<div class="evTop"><strong>${evCount(providers.size,'provider')}</strong><span>${evCount(records.length,'service registration')}</span></div><p class="evExplain">Each entry is a registered service. This directory does not measure care quality or how many people received treatment.</p>`;
 const services=[...providers].map(([provider,list])=>`<article class="evProvider"><h3>${esc(provider)}</h3>${list.map(r=>`<div class="evService"><div><strong>${esc(r.type)}</strong><small>${esc(r.name)} · ${esc(r.postcode)}</small></div><div><small>How the site was matched</small><span>${esc(r.match)}</span></div>${evSourceLink(r.url,'Registration')}</div>`).join('')}</article>`).join('');
 return head+(records.length?info+services:noData('No CQC registrations linked',no));
}
function evidenceHealth(){
 const records=db.health[selected]||[];
 rowsExport=[['Site','CQC name','Type','Provider','Postcode','Match','CQC URL','Directory date'],...records.map(r=>[full(selected),r.name,r.type,r.provider,r.postcode,r.match,r.url,db.healthDate||'2026-12-23'])];
 return chooseSite()+jointNote()+'<section class="ev ob tePage" id="evExperience">'+evPatientView(0)+'</section>';
}

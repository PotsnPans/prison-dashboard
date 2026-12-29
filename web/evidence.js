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
function evSurveyHeadlines(s,questions=evSurveyQuestions){
 const items=questions.map(q=>s.rows.find(r=>!r[1]&&r[2]===q&&r[4]>0)).filter(Boolean);
 if(!items.length)return '';
 return '<div class="evHeadlines">'+items.map(r=>`<div class="evHeadline"><span>${esc(r[2])}</span><div><strong>${evPercent(r)}${r[4]?proportionBar(r[3]):''}</strong><small>answered yes</small></div><small>${evCount(r[4],'valid response')} · Row ${r[5]}</small></div>`).join('')+'</div>';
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
 return chooseSite()+jointNote()+`<section class="panel ev">${miniHead('Prisoner survey','HM Inspectorate of Prisons',picker)}
 <div class="evTop"><strong>${esc(s.header)}</strong><span>${evCount(s.questionnaires,'completed questionnaire')}</span><span>${evCount(topics.length,'topic')}</span></div>
 ${evSurveyHeadlines(s)}
 <p class="evExplain">Each percentage uses the people who answered that item. The sample can differ from the prison population, and people may select more than one option.</p>
 <div class="evWorkbook">${fileLink(s.source,s.sheet)}</div></section>
 <section class="panel ev">${miniHead('Questions and responses','Search by wording or select a topic. For partial answer labels, check the original prompt at the worksheet row shown.')}
 ${tableFilters(topics,filter,'Search questions and answers')}<div id="results"></div></section>`;
}
function evidenceSurveyRows(){
 const s=db.surveys[selected]?.[report];if(!s)return;
 const results=s.rows.filter(r=>(!filter||r[0]===filter)&&has(r.slice(0,3).join(' '),term));
 rowsExport=[['Site','Published','Survey','Questionnaires','Topic','Prompt','Question or option','Percent','Valid responses','Worksheet row','Sheet','File','Source URL'],...results.map(r=>[full(selected),s.published,s.header,s.questionnaires,...r,s.sheet,F[s.source][0],F[s.source][5]])];
 $('results').innerHTML=paginate(results,list=>{
  if(!list.length)return noData('No matching answers','Try another topic or a shorter search.');
  let html='<div class="evMeta" role="status">'+evCount(results.length,'result')+' · '+dateText(s.published)+'</div>',topic=null,prompt=null;
  for(const r of list){
   if(topic!==r[0]){
    html+='<h3 class="evTopic">'+esc(r[0]||'Additional questions')+'</h3>';topic=r[0];prompt=null;
   }
   if(r[1]&&r[1]!==prompt)html+='<p class="evPrompt">'+esc(r[1])+'</p>';
   prompt=r[1];
   html+=`<div class="evAnswer"><span>${esc(r[2])}</span><small>Row ${r[5]}</small><strong>${evPercent(r)}${r[4]?proportionBar(r[3]):''}</strong><small>${r[4]?evCount(r[4],'valid response'):'No valid responses'}</small></div>`;
  }
  return html;
 });
}

function evidenceReports(){
 const items=db.reports[selected]||[];
 const opts=[['','All publications'],...items.map((r,i)=>[String(i),dateText(r.day)+' · '+r.label])];
 const head=miniHead('Inspection reports','HM Inspectorate of Prisons',btn('go','Inspection scores','ClipboardCheck','btn','inspections'));
 if(!items.length)return chooseSite()+jointNote()+'<section class="panel ev">'+head+noData('No publications linked','Look in Site sources or check a joint reporting unit.')+'</section>';
 const sections=[...new Set(items.flatMap(r=>r.sections.map(s=>s[0])).filter(Boolean))];
 const sectionPicker=sections.length>1?'<select id="evSection" aria-label="Report section">'+options([['','All sections'],...sections.sort((a,b)=>a.localeCompare(b)).map(h=>[h,h])],'')+'</select>':'';
 return chooseSite()+jointNote()+`<section class="panel ev">${head}
 <p class="evExplain">Search the saved text or expand a section. Dates show publication. For the full inspection, including figures, attachments and footnotes, use the original report.</p>
 <div class="filters">${field('query','Search findings or topics',term)}<select id="filter" aria-label="Publication">${options(opts,filter)}</select>${sectionPicker}</div><div id="results"></div></section>`;
}
function evHighlight(text){
 if(!term.trim())return esc(text);
 const words=[...new Set(term.match(/[A-Za-z0-9]+/g)||[])].filter(w=>w.length>1).slice(0,12);
 if(!words.length)return esc(text);
 return text.split(new RegExp('('+words.join('|')+')','ig')).map((s,i)=>i%2?'<mark>'+esc(s)+'</mark>':esc(s)).join('');
}
function evPassage(t){
 const concern=t.match(/^(\d+\.)\s*\|\s*(.+)$/);
 if(concern)return '<p class="evItem"><b>'+esc(concern[1])+'</b><span>'+evHighlight(concern[2])+'</span></p>';
 if(t==='Key concerns'||t==='Priority concerns')return '<h4>'+esc(t)+'</h4>';
 if(t.includes(' | '))return '<div class="evCells">'+t.split(' | ').map(cell=>'<span>'+evHighlight(cell)+'</span>').join('')+'</div>';
 return '<p>'+evHighlight(t)+'</p>';
}
function evidenceReportRows(){
 const items=db.reports[selected]||[],matches=[],section=$('evSection')?.value||'';
 rowsExport=[['Site','Release','Published','Introduction','Section','Extract','Page URL','Saved web page']];
 items.forEach((r,i)=>{
  if(filter!==''&&i!==+filter)return;
  const matchAll=!term||has(r.intro+' '+r.label+' '+r.day+' '+dateText(r.day),term);
  const parts=r.sections.filter(([h,t])=>(!section||h===section)&&(matchAll||has(h+' '+t,term)));
  if((section||!matchAll)&&!parts.length)return;
  matches.push([r,parts]);
  for(const [h,t] of parts.length?parts:[['','']])rowsExport.push([full(selected),r.label,r.day,r.intro,h,t,r.url,r.path]);
 });
 const count=matches.reduce((n,[,p])=>n+p.length,0);
 const meta='<div class="evMeta" role="status">'+evCount(matches.length,'publication')+' · '+evCount(count,'saved extract')+'</div>';
 $('results').innerHTML=!matches.length?noData('No matching publication','Try a different section or clear the search. Some publications have no saved text.'):meta+matches.map(([r,parts],i)=>{
  const groups=[];
  for(const [h,t] of parts){
   if(groups.at(-1)?.heading!==h)groups.push({heading:h,text:[]});
   groups.at(-1).text.push(t);
  }
  const preferred=groups.find(g=>['What we found','What needs to improve'].includes(g.heading))||groups[0];
  let body=groups.map(g=>{
   const opened=section||!!term.trim()||(!i&&preferred===g);
   return `<details class="evExcerpt" ${opened?'open':''}><summary><span>${evHighlight(g.heading||'Report')}</span><small>${evCount(g.text.length,'extract')}</small>${ico('ChevronDown')}</summary><div class="evReading">${g.text.map(evPassage).join('')}</div></details>`;
  }).join('');
  if(!parts.length)body='<small class="evOnly">Only the publication details are saved. Use the original report to read the findings.</small>';
  return `<article class="evPublication"><div class="row between"><h3>${dateText(r.day)} <span>${evHighlight(r.label)}</span></h3>${evSourceLink(r.url,'Original report')}</div>${r.intro?'<p class="evIntro">'+evHighlight(r.intro)+'</p>':''}${body}</article>`;
 }).join('');
}
document.addEventListener('change',e=>{
 if(e.target.id==='evSection'&&view==='reports'){evidenceReportRows();syncButton()}
});

function evidenceHealth(){
 const records=db.health[selected]||[],providers=new Map();
 for(const r of records){
  if(!providers.has(r.provider))providers.set(r.provider,[]);
  providers.get(r.provider).push(r);
 }
 rowsExport=[['Site','CQC name','Type','Provider','Postcode','Match','CQC URL','Directory date'],...records.map(r=>[full(selected),r.name,r.type,r.provider,r.postcode,r.match,r.url,db.healthDate||'2026-12-23'])];
 const head=miniHead('Healthcare services','Care Quality Commission · England · '+dateText(db.healthDate||'2026-12-23'),evSourceLink('https://www.cqc.org.uk/about-us/transparency/using-cqc-data','CQC directory'));
 const no=A[selected].country==='Wales'?'The Care Quality Commission covers England. For this Welsh establishment, use the prisoner survey and inspection reports.':'Check any joint reporting unit or the inspection reports. A missing registration does not establish whether a service is available.';
 const info=`<div class="evTop"><strong>${evCount(providers.size,'provider')}</strong><span>${evCount(records.length,'service registration')}</span></div><p class="evExplain">Each entry is a registered service. This directory does not measure care quality or how many people received treatment.</p>`;
 const services=[...providers].map(([provider,list])=>`<article class="evProvider"><h3>${esc(provider)}</h3>${list.map(r=>`<div class="evService"><div><strong>${esc(r.type)}</strong><small>${esc(r.name)} · ${esc(r.postcode)}</small></div><div><small>How the site was matched</small><span>${esc(r.match)}</span></div>${evSourceLink(r.url,'Registration')}</div>`).join('')}</article>`).join('');
 const survey=(db.surveys[selected]||[])[0];
 const questions=survey?evSurveyHeadlines(survey,[evSurveyQuestions[3],'Did you see someone from health care in reception?','Have you been helped with your mental health problems in this prison?']):'';
 const evidence=questions?miniHead('Patient experience','HM Inspectorate of Prisons · '+survey.header+' · Published '+dateText(survey.published))+questions+'<p class="evExplain">Results describe the people who answered each question. They cannot be attributed to an individual provider.</p>':miniHead('Related evidence','Look for patient experience in surveys and healthcare findings in inspection reports.');
 return chooseSite()+jointNote()+'<section class="panel ev">'+head+(records.length?info+services:noData('No CQC registrations linked',no))+'</section><section class="panel ev">'+evidence+'<div class="row seam">'+btn('go','Prisoner surveys','MessageSquareText','btn','survey')+btn('go','Inspection reports','FileText','btn','reports')+'</div></section>';
}

// Source checks and data changes are independent. Older snapshots have check dates only.
function freshnessStatus(check){
 if(!check?.ok || check.warnings?.length)return 'Review needed';
 if(!check.date)return 'No check recorded';
 return Date.now()-Date.parse(check.date)>3*86400000?'Check overdue':'Checked';
}
function freshnessWarning(){
 const checks=Object.values(db.checks||{}),issues=checks.filter(c=>freshnessStatus(c)!=='Checked').length;
 const withdrawals=(db.revisions||[]).filter(r=>r.site===selected && r.withdrawn && Date.now()-Date.parse(r.checked)<7*86400000).length;
 if(!issues&&!withdrawals)return '';
 const message=issues?(issues===1?'One source group needs':number(issues)+' source groups need')+' attention. Check the reporting periods before using these figures. ':'';
 const note=withdrawals?(withdrawals===1?'One result was':number(withdrawals)+' results were')+' withdrawn for this establishment in the last seven days. ':'';
 return `<div class="callout frAlert">${message}${note}${btn('go','See data updates','','','freshness')}</div>`;
}
function freshnessSources(){
 const reporting={
  'Monthly population':[['Population and capacity','population']],
  'Population groups and releases':[['Nationality','op_nat_total'],['Prison releases','op_releases'],['SDS40','op_sds40']],
  'HMPPS statistics':[['Deaths','saf_deaths_sep'],['Incidents','saf_assaults_month'],['Youth safety','saf_youth_assaults'],['Staffing','wf_staff'],['Ratings','perf_rating'],['Programmes','perf_programme_behaviour'],['Annual digest','saf_crowding'],['Costs','perf_cost_prisoner']],
  'Proven reoffending':[['Adult cohort','reoff_rate'],['Youth cohort','reoff_youth_rate']],
  'Inspection scores, staff survey and attendance':[['Inspections','wf_hmip_safety'],['Staff survey','wf_survey_morale'],['Attendance','perf_attendance']]
 };
 const sources={};
 for(const [name,series] of Object.entries(reporting)){
  sources[name]=series.flatMap(([label,id])=>{
   const s=M[id]?.slots.at(-1);
   return s?[{label,period:s[1],url:sourceUrl(s[2]),sheet:s[3],file:F[s[2]][1]}]:[];
  });
 }
 const national=db.national||{};
 sources['National figures']=['population','releases','prison-staff-overview'].flatMap(id=>{
  const n=national[id];
  return n?[{label:n.name,period:n.period||n.rows.at(-1)?.[0],url:n.api}]:[];
 });
 const report=Object.values(db.reports||{}).flat().sort((a,b)=>b.day.localeCompare(a.day))[0];
 sources['Inspection reports and surveys']=report?[{label:'Latest report',period:dateText(report.day),url:report.url}]:[];
 const care=F.findLastIndex(f=>f[2]===db.healthDate && f[6]==='csv' && f[5].includes('cqc.org.uk'));
 sources['CQC care directory']=[{label:'Directory',period:dateText(db.healthDate),url:care<0?'':sourceUrl(care)}];
 return sources;
}
function freshnessSummary(changes){
 if(!changes)return '';
 const {files=[],periods,records,revised,withdrawn,national,reports,surveys,care,directory}=changes;
 const parts=[];
 const add=(n,s,p=s+'s')=>{if(n)parts.push(number(n)+' '+(Math.abs(n)===1?s:p))};
 add(files.length,'new file');
 add(periods,'measure period');
 add(records,'net row');
 add(revised,'revision');
 add(withdrawn,'withdrawal');
 add(changes.bulletins,'monthly bulletin');
 add(national,'national series','national series');
 add(reports,'site with changed reports','sites with changed reports');
 add(surveys,'site with changed surveys','sites with changed surveys');
 add(care,'site with changed care records','sites with changed care records');
 if(directory)parts.push('Directory dated '+dateText(directory));
 return parts.join(' · ')||'Updated source records';
}
function freshnessLink(url,text,title=''){
 const label=esc(text);
 return url?`<a href="${esc(url)}" target="_blank" rel="noopener" title="${esc(title||text)}">${label}</a>`:label;
}
function freshnessPage(){
 const sources=freshnessSources(),checks=Object.entries(db.checks||{}),revisions=db.revisions||[];
 const order=entry=>freshnessStatus(entry[1])==='Checked'?1:0;
 checks.sort((a,b)=>order(a)-order(b)||a[0].localeCompare(b[0]));
 const checked=checks.filter(order).length,latest=checks.map(([,c])=>c.changed).filter(Boolean).sort().at(-1);
 const dates=checks.map(([,c])=>c.date).filter(Boolean).sort();
 const cards=[['Recently checked',checked+' of '+checks.length,'Source groups in the last 3 days'],
  ['Oldest successful check',dates.length===checks.length&&dates.length?dateText(dates[0]):'Incomplete','Across all source groups'],
  ['Last accepted change',latest?dateText(latest):'Not recorded','Any monitored source'],
  ['Revised results',number(revisions.length),'Establishment results since tracking began']];
 rowsExport=[['Row type','Source group','Status','Last check attempted','Last successful check','Latest accepted change','Change summary','Review notes','Series or measure','Reporting period','Source title','Source URL','Worksheet','Establishment','Revision recorded','Prior value','Accepted value','Withdrawn','Prior source title','Prior source URL','Prior worksheet','Unit']];
 const rows=checks.map(([name,c])=>{
  const state=freshnessStatus(c),summary=freshnessSummary(c.changes),notes=c.warnings||[],list=sources[name]||[];
  const fields=['Source',name,state,c.attempt||c.date,c.date,c.changed,summary,notes.join(' | ')];
  for(const s of list.length?list:[{}])rowsExport.push([...fields,s.label,s.period,s.file,s.url,s.sheet,...Array(9).fill('')]);
  const files=(c.changes?.files||[]).filter(i=>F[i]);
  for(const i of files)rowsExport.push(['Accepted file',...fields.slice(1),'','',F[i][1],sourceUrl(i),...Array(10).fill('')]);
  const releaseLinks=files.length?`<details><summary>View ${files.length===1?'file':number(files.length)+' files'}</summary><ul>${files.map(i=>`<li>${freshnessLink(sourceUrl(i),F[i][1])}</li>`).join('')}</ul></details>`:'';
  const periods=list.map(s=>`<span>${esc(s.label)} ${freshnessLink(s.url,s.period,[s.file,s.sheet].filter(Boolean).join(' · '))}</span>`).join('');
  return `<div class="frRow">
   <div><h3>${esc(name)}</h3><div class="frPeriods">${periods}</div></div>
   <div class="frCheck"><span class="frState ${state==='Checked'?'':'frPending'}">${state}</span>
   <span>${c.date?dateText(c.date):'No successful check'}</span></div>
   <div class="frChange"><span>${c.changed?dateText(c.changed):'Not recorded'}</span>${summary?`<p>${esc(summary)}</p>`:''}${releaseLinks}</div>
   ${notes.length||c.changes?.withdrawn?`<div class="frNotes"><strong>${notes.length?'Review needed':'Withdrawals recorded'}${c.attempt&&notes.length?' · '+dateText(c.attempt):''}</strong>${notes.map(t=>`<p>${esc(t)}</p>`).join('')}${c.changes?.withdrawn?'<p>Previously numeric results are now unavailable or withheld. See the revision history.</p>':''}</div>`:''}
  </div>`;
 }).join('');
 for(const r of revisions){
  rowsExport.push(['Revision','','','','','','','',M[r.metric].label,r.period,F[r.source][1],sourceUrl(r.source),r.sheet,full(r.site),r.checked,r.before,r.after,r.withdrawn?'Yes':r.redacted?'Redacted':'No',F[r.priorSource][1],sourceUrl(r.priorSource),r.priorSheet,M[r.metric].unit]);
 }
 const revisionsTable=(items,title)=>`<div class="scroll" role="region" tabindex="0" aria-label="${esc(title)}"><table><thead><tr><th scope="col">Recorded</th><th scope="col">Establishment</th><th scope="col">Measure and period</th><th scope="col">Previous</th><th scope="col">Revised</th></tr></thead><tbody>${items.slice(-25).reverse().map(r=>`<tr><td>${dateText(r.checked)}</td><td>${esc(full(r.site))}</td><td>${esc(M[r.metric].label)}<small>${esc(r.period)}</small></td><td>${r.withdrawn||r.redacted?'Removed':code(r.metric,r.before)}<small>${freshnessLink(sourceUrl(r.priorSource),r.priorSheet,F[r.priorSource][1])}</small></td><td>${r.redacted?'Removed':code(r.metric,r.after)}${r.withdrawn?'<small>Withdrawn</small>':''}<small>${freshnessLink(sourceUrl(r.source),r.sheet,F[r.source][1])}</small></td></tr>`).join('')}</tbody></table></div>`;
 const local=revisions.filter(r=>r.site===selected),withdrawals=revisions.filter(r=>r.withdrawn);
 const history=revisions.length?`${local.length?`<details><summary>${esc(full(selected))} · ${number(local.length)} changes</summary>${revisionsTable(local,'Changes at the selected establishment')}</details>`:''}${withdrawals.length?`<details><summary>Withdrawals · ${number(withdrawals.length)}</summary>${revisionsTable(withdrawals,'Withdrawn results')}</details>`:''}${revisionsTable(revisions,'Recent revised results')}`:'<p class="frEmpty">No revisions have been recorded since tracking began. Earlier publications may include corrections.</p>';
 return `<div class="titlebar"><div><h1>Data updates</h1><div class="meta">England and Wales · ${archiveEdition?'Local archive snapshot':'Online refresh'}</div></div>${btn('go','Full catalogue','LibraryBig','btn','library')}</div>
  <div class="frCards">${cards.map(([label,value,hint])=>`<div class="kpi"><span>${label}</span><strong>${value}</strong><small>${hint}</small></div>`).join('')}</div>
  <section class="panel frFeeds">${miniHead('Publication checks','Follow a period to its source. Groups can contain several reporting windows. Checks older than three days are flagged.')}
  <div class="frRow frLabels" aria-hidden="true"><span>Source and key reporting periods</span><span>Last successful check</span><span>Last accepted change</span></div>
  ${rows||'<p class="frEmpty">No online checks have been recorded in this snapshot.</p>'}
  <p class="frFoot">A successful check can find no new data. Change dates are recorded only from the start of tracking. Online updates leave the dated local archive unchanged.</p></section>
  <section class="panel frHistory">${miniHead('Revision history','The latest 25 changes to previously published establishment results are shown per list. Export CSV for the complete recorded history and workbook links.')}${history}</section>`;
}

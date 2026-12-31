// The reference is the first site in the saved selection. Inspecting a site
// changes the breakdown only. Sorting never changes the comparison baseline.
let lcPanel='benchmarks';
function lcItem(){return cmTable.find(x=>x.id===cmActive)}
function lcOrderedSites(){
 const item=lcItem();
 return item?cmSortRecords(item).map(r=>r.k):cmSites()
}
function lcHeading(keys){
 const warning=cmLinkWarning;cmLinkWarning='';
 return `<div class="titlebar lcHeading">
 <div><h1>Compare sites</h1><div class="meta row">${ico('MapPin')}${esc(full(selected))} · Reference<span class="dot"></span>${keys.length} ${keys.length===1?'site':'sites'} selected</div></div>
 <div class="row"><small id="cmCopied" role="status"></small>
 ${btn('go','Overview','LayoutDashboard','btn','overview','Open the overview for '+full(selected))}
 ${cmTable.length?btn('cmCopy','Copy link','ClipboardList','btn'):''}
 ${btn('cmChoose','Choose sites','Plus','btn primary')}</div></div>${warning?'<p role="status" class="cmNotice">'+esc(warning)+'</p>':''}`
}
function lcShortcuts(item){
 // Prefer a relevant youth indicator for groups with more youth returns.
 const shortlist=[
  [['saf_assault_rate','saf_youth_assault_rate'],'Assault rate'],
  [['saf_crowding'],'Crowding'],[['wf_sickness'],'Staff sickness'],
  [['perf_rating','perf_youth_expectations'],'Performance'],
  [['perf_housed'],'Housing on release'],[['perf_employment_6m'],'Employment'],
  [['perf_cost_prisoner'],'Cost per prisoner'],[['occupancy'],'Occupancy']
 ];
 const links=shortlist.map(([ids,label])=>{
  const first=cmTable.filter(x=>ids.includes(x.id)).sort((a,b)=>Number(b.id===item.id)-Number(a.id===item.id)||b.reported-a.reported)[0];
  if(!first)return '';
  return `<button type="button" data-act="lcMetric" data-v="${first.id}" aria-pressed="${first===item}" title="${esc(M[first.id].label)}">${label}</button>`
 }).join('');
 return `<div class="lvTopics lcMeasures" role="group" aria-label="Quick comparisons">${links}${btn('cmJump','Browse '+cmTable.length+' measures','Table2')}</div>`
}
function lcBreakdown(item){
 const {id,t,national,records}=item,r=records.find(r=>r.k===ctInspected)||records[0];
 const site=A[r.k],ref=records[0],grade=M[id].unit==='rating';
 const reference=r.k===selected;
 const change=cmChanges(r.k,id,t);
 const source=readingSource(id,r.row||[t]);
 const gap=reference||!num(ref.value)||!num(r.value)||M[id].unit==='rank'?'':`<div class="lcReference"><span>vs ${esc(full(selected))}</span>${cmResult(id,r.value,cmAgainst(id,ref.value))}</div>`;
 const siteLabel=`<div class="lcSiteName"><h2>${esc(full(r.k))}</h2><small>${esc(site.cohort||site.kind)}${change?' · '+esc(change):''}</small></div>`;
 const inspect=`<div class="lcActions">
 ${reference?'':btn('cmFirst','Make reference','MapPin','textlink',r.k)}
 ${btn('switch','Site overview','ArrowRight','textlink',r.k,'Open '+full(r.k)+' overview')}
 ${records.length>1?btn('cmRemove','Remove','X','textlink',r.k,'Remove '+full(r.k)) :''}</div>`;
 const row=(label,stats,k)=>`<div class="lcStat"><span>${label}</span>${cmBadge(id,stats,k)}</div>`;
 const value=num(r.value)?cmReading(id,r.value):r.row?code(id,r.row[1]):'No return';
 const label=grade&&national.grades?' rated 3–4':'';
 const facts=`<div class="lcFacts"><div class="lcStat"><span>${esc(M[id].label)}<small>${cmLabel(id,t)}</small></span><b>${value}</b></div>
 ${row('Similar prisons'+(grade&&r.peer.grades?' rated 3–4':''),r.peer,r.k)}
 ${row('England &amp; Wales'+label,national,'')}${gap}</div>`;
 const bar=(name,stats)=>stats.grades?`<div><div class="between"><b>${name}</b><span>Median grade ${cmBandText(stats)}</span></div>${cmGradeMeter(stats)}<small>${stats.bins.map((n,i)=>'Grade '+(i+1)+' · '+n).join(' &nbsp; ')}</small></div>`:'';
 let chart=cmDistribution(item,r);
 if(!chart&&grade&&(national.grades||r.peer.grades)){
  chart=`<div class="lcGrades"><h2>Grades by group</h2>${bar('Similar prisons',r.peer)}${bar('England &amp; Wales',national)}</div>`
 }
 if(!chart){
  const reason=({'Incomplete log':'This log can omit prisons without a recorded event. Missing entries cannot be counted as zero.','Operational counts':'These operational totals describe the number of people or releases. No group average is calculated.','Separate visits':'Inspections and surveys take place on different dates. Only the sites in this return can be shown together.'})[national.reason]||
    (M[id].unit==='rank'?'Ranks are positions in an ordered list and cannot be averaged.':'A group comparison needs at least two comparable returns.');
  chart=`<div class="lcContext"><h2>Reading these results</h2><p>${reason}</p><p>${esc(M[id].note)}</p></div>`
 }
 const official=cmOfficialFigure(id,t);
 const officialNote=official?`<p class="cmOfficial">${esc(official.label)} <a target="_blank" rel="noopener" href="${esc(official.source)}">${fmt(id,official.value)} ${ico('ExternalLink')}</a> This whole-population figure can differ from the average across prisons.</p>`:'';
 return `<section class="panel lcBreakdown" aria-label="Selected establishment benchmarks">
 <div class="lcDetail"><div class="lcSummary">${siteLabel}${facts}${ctInspection(item,r)}${inspect}</div>
 <div class="lcGraphs">${chart}${officialNote}</div></div>
 <div class="lcMethod"><span>${cmMethod(id,t)}</span><a href="${esc(source.url)}" target="_blank" rel="noopener">Source file${source.sheet?' · '+esc(source.sheet):''} ${ico('ExternalLink')}</a></div>
 ${editionNote(id,t)}</section>`
}
// Grades are discrete judgements. Preserve gaps in the series, including
// non-numeric publication years, instead of connecting grades with a line.
function lcGradeHistory(item,keys){
 const {id,t,times}=item;
 if(M[id].unit!=='rating'||!times.some(([j])=>j<t&&comparable(id,[j],[t],null)))return '';
 const data=cmDataFor(id);
 const start=Math.min(...times.map(([j])=>j).filter(j=>j<=t&&comparable(id,[j],[t],null)));
 const periods=[];
 for(let j=t;j>=start;j--){
  if(!comparable(id,[j],[t],null)||!keys.some(k=>data[j].has(k)))continue;
  const cells=keys.map(k=>{
   const row=data[j].get(k);
   if(!row||!comparable(id,row,[t],k))return '<td>—</td>';
   return '<td>'+(num(row[1])?cmReading(id,row[1]):'<small>'+code(id,row[1])+'</small>')+'</td>'
  }).join('');
  const title=cmLabel(id,j),selectable=j!==t&&times.some(([idx])=>idx===j);
  const name=selectable?btn('lcPeriod',title+' '+ico('ArrowRight'),'','textlink',String(j),'Compare '+readable(title)):title;
  periods.push(`<tr${j===t?' class="cmPicked"':''}><th scope="row">${name}</th>${cells}</tr>`)
 }
 return `<section class="panel lcGradeHistory"><h2>${esc(M[id].label)} · Grade history</h2>
 <p class="cmHelp">Choose an earlier period to compare its results. Each cell shows the published grade. A dash means no comparable return.</p>
 <div class="cmScroll" role="region" tabindex="0" aria-label="Grades by period and establishment"><table>
 <thead><tr><th scope="col">Period</th>${keys.map(k=>'<th scope="col" data-site="'+esc(k)+'">'+esc(full(k))+'</th>').join('')}</tr></thead>
 <tbody>${periods.join('')}</tbody></table></div></section>`
}
function lcComparison(item,matrix){
 const {id,t,records}=item,controls=cmControls(item),keys=lcOrderedSites();
 const history=lcGradeHistory(item,keys)||cmHistory(id,t,keys,true),trajectory=ctPanel(keys);
 const panes=[
  ['benchmarks','Benchmarks',lcBreakdown(item)],
  ['results','Site results',cmSiteTable(item)],
  ['history','History',history],
  ['trajectory','Performance trajectory',trajectory],
  ['measures','All '+cmTable.length+' measures',matrix]
 ].filter(([,name,body])=>body);
 if(!panes.some(([key])=>key===lcPanel))lcPanel='benchmarks';
 const panels=panes.map(([key,name,body])=>`<div class="lcPane" id="lc-${key}" role="region" aria-label="${esc(name)}" ${lcPanel===key?'':'hidden'}>${body}</div>`).join('');
 const tabs=panes.map(([key,name])=>`<button type="button" data-act="${key==='trajectory'?'ctBack':'lcPanel'}" data-v="${key}" aria-pressed="${lcPanel===key}" aria-controls="lc-${key}">${key==='measures'?ico('Table2'):''}${name}</button>`).join('');
 const note=cmDirection(id)?(M[id].unit==='rating'?'Grades are compared with the middle grade or pair of grades.':M[id].unit==='%'?'Gaps are in percentage points.':''):cmContextReason(id);
 return lcHeading(keys)+lcShortcuts(item)+`<div class="cmFocus lcCompare" id="cmFocus">
 ${controls}<div class="lcExplanation"><div>${cmNote(id)}<span>${esc(note)}</span></div>
 <div>${cmSource(id,t,'Publication')}${btn('cmExport','Measure CSV','Download','textlink','','Download this measure for the selected sites')}</div></div>
 ${cmWarnings(item)}${lcSites(item,ctInspected||selected)}
 <div class="tpSections lcTabs" role="group" aria-label="Comparison views">${tabs}</div>
 ${panels}
 ${cmMethodNotes(item)}</div>`
}
function lcMount(){
 const panel=$('lc-history')?.querySelector('.cmhLinked');
 if(lcPanel==='history'&&panel&&!panel.querySelector('.cmhBody').childElementCount)cmhMount(panel);
 lcFocusColumn();
 if(lcPanel==='trajectory')ctArrowState()
}
// A large selection may scroll. Keep the inspected prison in view even if
// a different sort order puts its column beyond the right edge.
function lcFocusColumn(){
 const scroll=$('lc-'+lcPanel)?.querySelector('.cmScroll,#ctScroll');
 if(!scroll)return;
 const cell=Array.from(scroll.querySelectorAll('thead th[data-site]')).find(h=>h.dataset.site===(ctInspected||selected));
 if(!cell)return;
 cell.classList.add('lcInspected');
 const bounds=scroll.getBoundingClientRect(),box=cell.getBoundingClientRect(),label=scroll.querySelector('thead th');
 const left=bounds.left+(getComputedStyle(label).position==='sticky'?label.offsetWidth:0);
 if(box.right>bounds.right+1)scroll.scrollLeft+=box.right-bounds.right+1;
 else if(box.left<left-1)scroll.scrollLeft+=box.left-left
}
function lcWatch(){
 lcSitesWatch();
 if(view!=='compare'||!$('cmFocus'))return;
 lcMount();
 const quick=document.querySelector('.lcMeasures [aria-pressed=true]');
 if(quick)quick.parentElement.scrollLeft=quick.offsetLeft-(quick.parentElement.clientWidth-quick.offsetWidth)/2
}
function lcShow(key,scroll=false){
 if(!$('lc-'+key))return;
 lcPanel=key;navSection='';
 for(const el of document.querySelectorAll('.lcPane')){
  el.hidden=el.id!=='lc-'+key;
  el.querySelector('.lcInspected')?.classList.remove('lcInspected')
 }
 for(const b of document.querySelectorAll('.lcTabs button'))b.setAttribute('aria-pressed',String(b.dataset.v===key));
 lcMount();
 if(scroll)document.querySelector('.lcTabs').scrollIntoView({block:'start'})
}
function lcAction(act,v){
 if(view!=='compare')return;
 if(act==='lcPanel'){lcShow(v);return}
 if(act==='lcExportTable'){exportCSV(rowsExport,'prison-comparison-'+cmSelection.length+'-sites');return}
 const item=lcItem();
 if(!item)return;
 if(act==='lcReading'){
  const [k,id]=v.split('|');
  if(!cmSelection.includes(k)||!cmTable.some(x=>x.id===id))return;
  ctInspected=k===selected?'':k;navSection='cmFocus';cmSelect(id);return
 }
 if(act==='lcSite'||act==='lcInspect'){
  if(!cmSelection.includes(v))return;
  ctInspected=v===selected?'':v;
  for(const el of document.querySelectorAll('[data-act=lcSite]'))el.setAttribute('aria-pressed',String(el.dataset.v===v));
  $('lc-benchmarks').innerHTML=lcBreakdown(item);
  $('lc-results').innerHTML=cmSiteTable(item);
  lcShow('benchmarks');lcSitesWatch();
  const active=document.querySelector('[data-act=lcSite][aria-pressed=true]');
  if(act==='lcInspect'){active?.focus({preventScroll:true});$('cmFocus').scrollIntoView({block:'start'})}
  return
 }
 if(act==='lcPeriod'){
  if(!item.times.some(([t])=>t===+v))return;
  cmPeriodIndex=+v;navSection='cmFocus';lcPanel='benchmarks';render();
  $('cmPeriod').focus({preventScroll:true});$('cmFocus').scrollIntoView({block:'start'});return
 }
 if(act==='lcMetric'){
  navSection='';
  if(cmActive!==v){cmActive=v;cmPeriodIndex=null}
  if(['trajectory','measures'].includes(lcPanel))lcPanel='benchmarks';
  render();document.querySelector('.lcMeasures [aria-pressed=true]')?.focus({preventScroll:true})
 }
}

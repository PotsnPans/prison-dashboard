
function cmReading(id,v){
 if(!num(v))return '—';
 if(M[id].unit==='rating'){
  const name=assessment(id,v);
  return `<span class="grade grade${v}">${number(v)}${name?' · '+esc(name):' / 4'}</span>`;
 }
 if(M[id].unit==='rank')return 'Rank '+number(v);
 return fmt(id,v)
}
function cmGap(id,v,target){
 if(!num(v)||!num(target)||cmCategory(id))return '—';
 const change=+(v-target).toFixed(5),unit=M[id].unit;
 if(!change)return 'Equal';
 return (change>0?'+':'−')+(unit==='£'?'£':'')+number(Math.abs(change),Math.abs(change)<.01?5:2)+(unit==='%'?' pp':'')
}
function cmStatsText(id,stats){
 if(stats.grades)return number(100*(stats.bins[2]+stats.bins[3])/stats.n,1)+'% at 3–4';
 return num(stats.value)?fmt(id,stats.value):'—'
}
function cmBenchmarkLabel(){
 return cmPeerMode==='official'?'MoJ comparators · '+cmYear:'Same prison function'
}
function cmSource(id,t,caption='Source'){
 const f=F[M[id].slots[t][2]];
 return `<a class="cmSource" href="${esc(f[5])}" target="_blank" rel="noopener" title="${esc(f[1])}">${esc(caption)} ${ico('ExternalLink')}</a>`;
}
function cmStatsCaption(stats){
 if(!stats.possible)return 'No group listed';
 if(stats.incomplete)return stats.n+' reporting · incomplete log';
 if(stats.n<2)return stats.n+' reporting · need 2';
 return number(stats.n)+' reporting'
}
function cmBadge(id,stats,k){
 const html=`<span>${cmStatsText(id,stats)}</span><small>${cmStatsCaption(stats)}</small>`;
 if(!stats.possible)return `<div class="cmBadge">${html}</div>`;
 const text=readable(cmStatsText(id,stats))+' · '+cmStatsCaption(stats);
 return btn('cmMembers',html,'','cmBadge',k,text+'. See contributing prisons'+(k?' for '+full(k):' in England and Wales'))
}
function cmContributors(k){
 const data=cmTable.find(x=>x.id===cmActive);
 if(!data)return;
 const {id,t,national,records}=data;
 const stats=k?records.find(x=>x.k===k).peer:national;
 const map=cmDataFor(id)[t];
 const members=(k?cmPeerKeys(k):cmCurrent).slice().sort((a,b)=>{
  const x=map.get(a)?.[1],y=map.get(b)?.[1];
  return (num(y)?y:-Infinity)-(num(x)?x:-Infinity)||byName(a,b)
 });
 const names=members.map(site=>{
  const q=map.get(site),label=num(q?.[1])?cmReading(id,q[1]):q?code(id,q[1]):'No return';
  const button=cmSites().includes(site)?'<small>Selected</small>':btn('cmAdd','Add','Plus','textlink',site,'Add '+full(site));
  return `<li><span>${esc(full(site))}</span><b>${label}</b>${button}</li>`;
 }).join('');
 const missing=members.filter(p=>!cmSelection.includes(p));
 const why=k?cmBenchmarkLabel()+' · '+full(k):'England and Wales · current register';
 showModal(k?'Similar prisons':'National comparison',`<div class="cmMembers">
 <h3>${esc(why)}</h3><p>${esc(M[id].label)} · ${cmLabel(id,t)}</p>
 <div class="between row"><strong>${cmStatsText(id,stats)} <small> · ${stats.n} of ${members.length} reporting</small></strong>
 ${k&&missing.length?btn('cmGroup','Add remaining '+missing.length,'Plus','btn',k):''}</div>
 ${k&&cmPeerMode==='official'?cmSource('perf_peers',M.perf_peers.slots.length-1,'MoJ group publication'):''}
 ${cmSource(id,t,'Measure publication')}<ul>${names}</ul></div>`);
}
function cmSortRecords(item){
 const records=item.records.slice();
 if(cmSort==='name')return records.sort((a,b)=>byName(a.k,b.k));
 if(cmSort==='chosen')return records;
 const byGap=cmSort.startsWith('gap');
 const key=r=>!byGap?r.value:num(r.value)&&num(r.peer.value)?r.value-r.peer.value:null;
 const direction=cmSort==='high'||cmSort==='gapHigh'?-1:1;
 return records.sort((a,b)=>{
  const x=key(a),y=key(b);
  if(num(x)!==num(y))return num(x)?-1:1;
  return direction*(x-y)||byName(a.k,b.k)
 })
}
function cmGradeMeter(stats){
 if(!stats.grades)return '';
 return `<span class="cmGradeTrack" title="${stats.bins.map((v,i)=>`${v} at grade ${i+1}`).join(' · ')}">${stats.bins.map((n,i)=>n?`<i class="grade${i+1}" style="width:${100*n/stats.n}%">${100*n/stats.n>=13?n:''}</i>`:'').join('')}</span>`
}
function cmScale(item){
 const {id,national,records}=item;
 const all=[national.value,...records.flatMap(x=>[x.value,x.peer.value])].filter(num);
 if(!all.length||cmCategory(id))return null;
 let lo=Math.min(...all),hi=Math.max(...all);
 const pad=(hi-lo)*.1||Math.max(Math.abs(lo)*.05,1);
 lo=lo>=0?Math.max(0,lo-pad):lo-pad;hi+=pad;
 if(M[id].unit==='%'&&Math.max(...all)<=100)hi=Math.min(100,hi);
 const pos=x=>Math.min(100,Math.max(0,100*(x-lo)/(hi-lo)));
 return {lo,hi,pos}
}
function cmPoint(item,r,scale){
 const {id,national}=item;
 if(!scale)return '';
 const pin=(value,name,label)=>num(value)?`<i class="${name}" style="left:${scale.pos(value)}%" title="${label} · ${fmt(id,value)}"></i>`:'';
 const edge=num(r.peer.value)&&num(r.value)?`<span style="left:${Math.min(scale.pos(r.peer.value),scale.pos(r.value))}%;width:${Math.abs(scale.pos(r.peer.value)-scale.pos(r.value))}%"></span>`:'';
 return `<div class="cmTrack" aria-hidden="true">${edge}${pin(national.value,'cmMarkN','England and Wales')}${pin(r.peer.value,'cmMarkP','Similar prisons')}${pin(r.value,'cmMarkV','Site')}</div>`;
}
function cmMeasureOptions(id){
 const common=['occupancy','saf_crowding','saf_assault_rate','saf_youth_assault_rate','wf_gap','perf_rating','perf_cost_prisoner','perf_housed','perf_employment_6m'];
 const groups=new Map([['Key measures',[]]]);
 for(const {id:k} of cmTable){
  const group=common.includes(k)?'Key measures':M[k].group;
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(k)
 }
 return [...groups.keys()].sort((a,b)=>Number(b==='Key measures')-Number(a==='Key measures')||a.localeCompare(b)).map(group=>{
  const ids=groups.get(group);
  if(!ids.length)return '';
  ids.sort((a,b)=>group==='Key measures'?common.indexOf(a)-common.indexOf(b):M[a].label.localeCompare(M[b].label));
  return `<optgroup label="${esc(group)}">${options(ids.map(k=>[k,M[k].label+' · '+M[k].group]),id)}</optgroup>`
 }).join('')
}
function cmSpotlight(item){
 const {id,t,records,national,times}=item;
 const m=M[id],grade=m.unit==='rating',category=cmCategory(id),scale=cmScale(item),first=records[0];
 const official=cmOfficialFigure(id,t);
 const per=times.map(([idx,n])=>[idx,cmLabel(id,idx)+' · '+n+'/'+records.length+' sites']);
 const periods=`<label>Period<select id="cmPeriod">${options(per,t)}</select></label>`;
 const orders=[['chosen','Selection order'],['name','Name A–Z'],['high','Highest first'],['low','Lowest first']];
 if(records.some(r=>num(r.value)&&num(r.peer.value)))orders.push(['gapHigh','Gap vs similar · highest first'],['gapLow','Gap vs similar · lowest first']);
 if(!orders.some(([key])=>cmSort===key))cmSort='chosen';
 const controls=`<div class="cmControls"><label>Measure<select id="cmMetric">${cmMeasureOptions(id)}</select></label>${periods}
 <label>Similar prisons<select id="cmPeerMode">${options([['official','MoJ comparators · '+cmYear],['function','Same function · register']],cmPeerMode)}</select></label></div>`;

 const header=`<div class="cmBenchmarks">
  <div><small>${esc(full(selected))} · reference</small><strong>${cmReading(id,first.value)}</strong><small>${esc(A[selected].cohort||A[selected].kind)}</small></div>
  <div><small>${grade?'Rated 3 or 4':'Similar prisons'} · ${grade?'similar prisons':'reference group'}</small>${cmBadge(id,first.peer,selected)}</div>
  <div><small>England &amp; Wales · ${grade?'rated 3 or 4':category?'rank coverage':'unweighted site average'}</small>${cmBadge(id,national,'')}</div></div>`;
 const info=official?`<p class="cmOfficial"><span>${esc(official.label)} <a target="_blank" rel="noopener" href="${esc(official.source)}">${fmt(id,official.value)} ${ico('ExternalLink')}</a>. This uses the whole population and can differ from the average across prisons.</span></p>`:'';
 const legend=scale?`<div class="cmLegend"><span><i class="cmMarkV"></i>Site</span><span><i class="cmMarkP"></i>Similar average</span><span><i class="cmMarkN"></i>National average</span></div>`:grade?`<div class="cmLegend">${[1,2,3,4].map(n=>`<span><b class="grade${n}">${n}</b>${esc(assessment(id,n)||'Grade '+n)}</span>`).join('')}</div>`:'';
 const heading=`<div class="cmLine cmLabels"><span>Establishment</span><span>Result</span>
 <span class="cmAxis">${scale?`<span>${fmt(id,scale.lo,true)}</span><span>${fmt(id,scale.hi,true)}</span>`:grade?'Similar prisons by grade':''}</span>
 <span>${grade?'Peers rated 3–4':category?'Peers reporting':'Similar average'}</span>${category?'':`<span>vs similar</span><span>vs national</span>`}</div>`;
 const lines=cmSortRecords(item).map(r=>{
  const site=A[r.k],isFirst=r.k===selected;
  const name=`<div class="cmWho">${btn('cmFirst',esc(full(r.k)),'','',r.k,isFirst?'Reference establishment':'Make '+full(r.k)+' the reference')}<small>${esc(site.cohort||site.kind)}</small></div>`;
  const value=num(r.value)?cmReading(id,r.value):`<small>${r.row?code(id,r.row[1]):'No return'}</small>`;
  const diff=(title,stats)=>`<div class="cmDelta"><small>${title}</small>${cmGap(id,r.value,stats.value)}</div>`;
  return `<div class="cmLine${isFirst?' cmReference':''}">${name}<strong>${value}</strong><div class="cmPlot">${scale?cmPoint(item,r,scale):cmGradeMeter(r.peer)}</div>
  <div class="cmPeer"><small>Similar prisons</small>${cmBadge(id,r.peer,r.k)}</div>${category?'':diff('vs similar',r.peer)+diff('vs national',national)}</div>`;
 }).join('');
 const hint=m.unit==='rank'?'Ranks are ordinal, so no averages are calculated.':grade?'Grades are categories. Benchmarks show the share rated 3 or 4, with counts by grade.':
  (m.unit==='%'?'Gaps are in percentage points. ':'Gaps use the same units as the result. ')+(m.unit==='count'?'Counts are affected by the size of the prison. ':'')+(national.incomplete?'Averages are hidden for incomplete event logs.':'');
 const matched=records.length===item.reported;
 const notice=[
  !matched?'Some sites have no comparable figure for this period.':t!==item.latest?'Newer figures exist for some sites.':'',
  cmPeerMode==='official'&&records.some(r=>!r.peer.possible&&cmCohort(r.k)&&cmGroups.get(cmCohort(r.k))?.length>1)?
   'Some sites have no MoJ comparator group. Choose Same function to compare them by their role.':''
 ].filter(Boolean).join(' ');
 const method=`<details class="cmNotes"><summary>How these comparisons work</summary>
 <p>${esc(m.note)}</p>
 <p>The national comparison includes each current prison and young offender institution in England and Wales with a numeric return for this measure and period, including selected sites. Each counts once, regardless of size. This is a calculated site average. Coverage varies by publication.</p>
 <p>Similar prisons exclude the site itself. ${cmPeerMode==='official'?'Each row uses that prison’s named MoJ group from '+esc(cmYear)+' for every period. '+cmSource('perf_peers',M.perf_peers.slots.length-1,'Comparator source'):'Each row uses other establishments with the same combination of functions in the October 2026 register.'} Group membership is held fixed for older periods. Click an average to inspect its contributors.</p>
 <p>Historical, combined and secure training centre returns are excluded from both averages. Figures for individual sites can still be shown. At least two numeric returns are needed. Missing and withheld values are excluded, and genuine zeros count. Rankings, grades and incomplete event logs are never averaged. Split operator years are omitted.</p></details>`;
 return `<section class="panel cmFocus${category?' cmCategorical':''}" id="cmFocus">${controls}
 <div class="cmTitle"><h2>${esc(m.label)}</h2><div class="row"><span>${cmLabel(id,t)}</span>${cmSource(id,t,'Publication')}</div></div>
 ${notice?`<p class="cmNotice">${notice}</p>`:''}
 ${header}
 <div class="cmTools">${legend}<select id="cmSort" aria-label="Order sites">${options(orders,cmSort)}</select></div>
 <div class="cmLines">${heading}${lines}</div><p class="cmHelp">${hint} Each row uses its own similar prisons. Select a site name to change the reference.</p>
 ${info}${method}
 ${!category?cmHistory(id,t,records.map(x=>x.k)):''}</section>`;
}


function siteComparison(){
 cmSync();
 const keys=cmSites();
 cmTable=cmMakeTable(keys);
 let focus=cmTable.find(x=>x.id===cmActive);
 if(!focus){focus=cmTable[0];cmActive=focus?.id||''}
 if(focus?.t!==cmPeriodIndex)cmPeriodIndex=null;
 const groups=[...new Set(cmTable.map(x=>M[x.id].group))].sort();
 const title=`<div class="titlebar"><div><h1>Compare sites</h1><p class="meta">Compare reporting prisons across England and Wales</p></div>
 <div class="row">${btn('go','Overview','LayoutDashboard','btn','overview')}${btn('cmChoose','Choose sites','Plus','btn primary')}</div></div>`;
 const selectedChips=keys.map((k,i)=>`<div class="cmChip ${i?'':'first'}">
 ${btn('cmFirst',esc(full(k)),i?'':'MapPin','',k,i?'Make '+full(k)+' the reference':'Reference site')}
 ${keys.length>1?iconbtn('cmRemove','X','Remove '+full(k),k):''}</div>`).join('');
 const chips=`<div class="cmSelection"><div class="cmChips">${selectedChips}</div><small>${keys.length} selected · first site is the reference</small></div>`;
 if(!focus)return title+chips+noData('No numeric measures','Choose a prison with published figures to compare.');
 const table=`<section class="panel cmMatrix" id="cmMatrix">
 ${miniHead('Compare measures','Select a row to inspect its benchmarks and source.',btn('cmExport','Selected measure CSV','Download','btn'))}
 <div class="cmSettings">
 <div role="group" aria-label="Values to show" class="segment">${[['values','Values'],['peer','vs similar'],['national','vs national'],['reference','vs reference']].map(([key,label])=>`<button data-act="cmDisplay" data-v="${key}" aria-pressed="${cmDisplay===key}" class="${cmDisplay===key?'on':''}">${label}</button>`).join('')}</div>
 <label>Period rule <select id="cmRule">${options([['shared','Latest shared'],['latest','Latest available']],cmRule)}</select></label></div>
 ${tableFilters(groups,filter,'Search measures and definitions',`<select id="cmCoverage" aria-label="Site coverage">${options([['all','All measures'],['full','Every site reporting'],['national','With national average'],['peers','With peer averages for all']],cmCoverage)}</select>`)}
 <div id="results"></div>
 <p class="cmHelp">Each row uses one source period. When no period covers every site, the most recent return among your sites is shown with gaps. A period chosen above overrides the rule for that measure. Reoffending by releasing prison is excluded because differences in release groups can distort comparisons.</p></section>`;
 return title+chips+cmSpotlight(focus)+table
}
let cmCoverage='all';
function cmCSV(items){
 const csv=[['Measure ID','Measure','Topic','Period','Period date','Site','Unit','Value','Return status','Peer method','Peer mean','Peers reporting','Peer group size','Site minus peers','England and Wales site mean','National sites reporting','Site minus national','Reference','Site minus reference','Gap unit','Peers % rated 3 or 4','National % rated 3 or 4','Published estate figure','Publication URL','File URL','Peer source','Peer contributors']];
 const round=n=>num(n)?+n.toFixed(5):'';
 const grades=stat=>stat.grades?round(100*(stat.bins[2]+stat.bins[3])/stat.n):'';
 for(const item of items){
  const {id,t,records,national}=item,m=M[id],[day,p,i]=m.slots[t],file=F[i],official=cmOfficialFigure(id,t);
  for(const {k,value,peer,row} of records){
   const gap=base=>num(value)&&num(base)&&!cmCategory(id)?round(value-base):'';
   csv.push([id,m.label,m.group,readable(cmLabel(id,t)),day,full(k),m.unit,value,num(value)?'Reported':row?readable(code(id,row[1])):'No comparable return',
    cmBenchmarkLabel(),round(peer.value),peer.n,peer.possible,gap(peer.value),round(national.value),national.n,gap(national.value),full(selected),gap(records[0].value),
    cmCategory(id)?'':m.unit==='%'?'pp':m.unit,grades(peer),grades(national),round(official?.value),file[5],file[7],cmPeerMode==='official'?F[cmPeerSlot[2]][5]:'October 2026 register',peer.contributors.map(full).join(' | ')])
  }
 }
 return csv
}
function cmValueCell(item,r){
 const {id,national,records}=item;
 if(!num(r.value))return '<span class="muted" title="'+(r.row?code(id,r.row[1]):'No comparable return')+'">—</span>';
 if(cmDisplay==='values')return cmReading(id,r.value);
 const target=cmDisplay==='peer'?r.peer.value:cmDisplay==='national'?national.value:records[0].value;
 if(cmDisplay==='reference'&&r.k===selected)return '<small>Reference</small>';
 return cmGap(id,r.value,target);
}
function siteCompareRows(){
 const ids=cmTable.filter(item=>{
  const m=M[item.id];
  if(filter&&m.group!==filter)return false;
  if(cmCoverage==='full'&&item.reported!==item.records.length)return false;
  if(cmCoverage==='national'&&!num(item.national.value))return false;
  if(cmCoverage==='peers'&&!item.records.every(r=>num(r.peer.value)&&num(r.value)))return false;
  return has([m.group,m.label,m.note,item.id].join(' '),term)
 });
 rowsExport=cmCSV(ids);
 const note=cmDisplay==='values'?'The national column shows the mean per reporting site, or the share rated 3 or 4 for grades.':`Gaps show site minus ${cmDisplay==='peer'?'its own similar group':cmDisplay==='national'?'the national site average':esc(full(selected))}. Percentages use percentage points. Grades and ranks have no numeric gap.`;
 const info=`<p class="cmHelp" aria-live="polite">${ids.length} measures · ${note}</p>`;
 $('results').innerHTML=info+paginate(ids,items=>{
  if(!items.length)return noData();
  const cols=cmSelection.map(k=>`<th scope="col">${esc(full(k))}</th>`).join('');
  const body=items.map(item=>{
   const {id,t,national,records}=item;
   return `<tr data-act="cmMeasure" data-v="${id}" class="${id===cmActive?'cmPicked':''}">
   <th scope="row"><button type="button" data-act="cmMeasure" data-v="${id}">${esc(M[id].label)}</button><small>${esc(M[id].group)} · ${cmLabel(id,t)}</small></th>
   <td>${cmStatsText(id,national)}<small>${national.n} reporting</small></td>${records.map(r=>`<td>${cmValueCell(item,r)}</td>`).join('')}</tr>`;
  }).join('');
  return `<div class="cmScroll" role="region" aria-label="Comparison table" tabindex="0"><table><thead><tr><th scope="col">Measure and period</th><th scope="col">England &amp; Wales</th>${cols}</tr></thead><tbody>${body}</tbody></table></div>`;
 });
}
function cmSelect(id,jump=true){
 cmActive=id;cmPeriodIndex=null;
 render();if(jump)$('cmFocus')?.scrollIntoView({block:'start'});$('cmMetric')?.focus({preventScroll:true})
}
function cmAction(act,v){
 const keys=cmSites();
 switch(act){
 case 'cmChoose':editComparisonSites();break;
 case 'cmRemove':if(keys.length>1)cmSaveSites(keys.filter(k=>k!==v));break;
 case 'cmFirst':if(v!==selected)cmSaveSites([v,...keys]);break;
 case 'cmMembers':cmContributors(v);break;
 case 'cmGroup':cmSaveSites([...keys,...cmPeerKeys(v)]);break;
 case 'cmAdd':cmSaveSites([...keys,v]);break;
 case 'cmMeasure':cmSelect(v);break;
 case 'cmExport':exportCSV(cmCSV(cmTable.filter(item=>item.id===cmActive)),'prison-comparison-'+cmActive);break;
 case 'cmDisplay':cmDisplay=v;
   document.querySelectorAll('[data-act=cmDisplay]').forEach(b=>{const on=b.dataset.v===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});
   siteCompareRows();syncButton();break;
 }
}
document.addEventListener('change',e=>{
 if(view!=='compare')return;
 const {id,value}=e.target;
 if(id==='cmCoverage'){cmCoverage=value;page=0;siteCompareRows();syncButton();return}
 if(id==='cmMetric'){cmSelect(value,false);return}
 if(id==='cmRule'){cmRule=value;cmPeriodIndex=null;page=0}
 else if(id==='cmPeriod')cmPeriodIndex=+value;
 else if(id==='cmPeerMode'){cmPeerMode=value;set('cmPeers',value)}
 else if(id==='cmSort')cmSort=value;
 else return;
 render();$(id)?.focus({preventScroll:true})
});

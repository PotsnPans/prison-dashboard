
function cmReading(id,v){
 if(!num(v))return '—';
 if(M[id].unit==='rating'){
  if(!cmIsGrade(v))return number(v,2)+' / 4';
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
function cmBenchmarkLabel(id,t){
 return cmPeerMode==='function'?'Same prison function':(cmPeerMode==='historical'?'Peers at the time · ':'Fixed peer group · ')+cmGroupYear(id,t)
}
function cmSource(id,t,caption='Source'){
 const f=F[M[id].slots[t][2]];
 return `<a class="cmSource" href="${esc(f[5])}" target="_blank" rel="noopener" title="${esc(f[1])}">${esc(caption)} ${ico('ExternalLink')}</a>`;
}
function cmStatsCaption(stats){
 if(!stats.possible)return 'No group listed';
 if(stats.incomplete)return stats.n+' reporting · '+stats.reason;
 if(stats.n<2)return stats.n+' reporting · need 2';
 return number(stats.n)+' of '+number(stats.possible)+' reporting'
}
function cmBadge(id,stats,k){
 const html=`<span>${cmStatsText(id,stats)}</span><small>${stats.band&&cmDirection(id)?'Median '+cmBandText(stats)+' · ':''}${cmStatsCaption(stats)}</small>`;
 if(!stats.possible)return `<div class="cmBadge">${html}</div>`;
 const text=readable(html.replace('</span>','</span> · '));
 return btn('cmMembers',html,'','cmBadge',k,text+'. See contributing prisons'+(k?' for '+full(k):' in England and Wales'))
}
function cmContributors(k){
 const data=cmTable.find(x=>x.id===cmActive);
 if(!data)return;
 const {id,t,national,records}=data;
 const stats=k?records.find(x=>x.k===k).peer:national;
 const map=cmDataFor(id)[t];
 const members=(k?cmPeerKeys(k,id,t):cmCurrent).slice().sort((a,b)=>{
  const x=map.get(a)?.[1],y=map.get(b)?.[1];
  return (num(y)?y:-Infinity)-(num(x)?x:-Infinity)||byName(a,b)
 });
 const names=members.map(site=>{
  const q=map.get(site),label=num(q?.[1])?cmReading(id,q[1]):q?code(id,q[1]):'No return';
  const button=cmSites().includes(site)?'<small>Selected</small>':btn('cmAdd','Add','Plus','textlink',site,'Add '+full(site));
  return `<li><span>${esc(full(site))}</span><b>${label}</b>${button}</li>`;
 }).join('');
 const missing=members.filter(p=>!cmSelection.includes(p));
 const why=k?cmBenchmarkLabel(id,t)+' · '+full(k):'England and Wales · current register';
 showModal(k?'Similar prisons':'National comparison',`<div class="cmMembers">
 <h3>${esc(why)}</h3><p>${esc(M[id].label)} · ${cmLabel(id,t)}</p>
 <div class="between row"><strong>${cmStatsText(id,stats)} <small> · ${stats.n} of ${members.length} reporting</small></strong>
 ${k&&missing.length?btn('cmGroup','Add remaining '+missing.length,'Plus','btn',k):''}</div>
 ${k?cmMethod(id,t):''}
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
 const official=cmOfficialFigure(id,t),directed=cmDirection(id),showGaps=!category||directed;
 const interpretation=directed?(grade?'Compare the grade with the middle grade or pair of grades in each group.':''):cmContextReason(id);
 const labels=times.map(([idx])=>cmLabel(id,idx));
 const per=times.map(([idx,n],i)=>{
  const label=labels[i],first=labels.indexOf(label);
  const extra=first!==i||labels.lastIndexOf(label)!==i?
    ' · '+records.filter(r=>num(cmDataFor(id)[idx].get(r.k)?.[1])).map(r=>full(r.k)).join(', '):'';
  return [idx,label+' · '+n+'/'+records.length+' sites'+extra]
 });
 const periods=`<label>Period<select id="cmPeriod">${options(per,t)}</select></label>`;
 const orders=[['chosen','Selection order'],['name','Name A–Z'],['high','Highest first'],['low','Lowest first']];
 if(records.some(r=>num(r.value)&&num(r.peer.value)))orders.push(['gapHigh','Gap vs similar · highest first'],['gapLow','Gap vs similar · lowest first']);
 if(!orders.some(([key])=>cmSort===key))cmSort='chosen';
 const controls=`<div class="cmControls"><label>Measure<select id="cmMetric">${cmMeasureOptions(id)}</select></label>${periods}
 <label>Similar prisons<select id="cmPeerMode">${options(cmPeerOptions(),cmPeerMode)}</select></label></div>`;

 const header=`<div class="cmBenchmarks">
  <div><small>${esc(full(selected))} · reference</small><strong>${cmReading(id,first.value)}</strong><small>${esc(A[selected].cohort||A[selected].kind)}</small></div>
  <div><small>${grade&&!first.peer.incomplete?'Rated 3 or 4 · similar prisons':'Similar prisons · reference group'}</small>${cmBadge(id,first.peer,selected)}</div>
  <div><small>England &amp; Wales · ${national.incomplete?'reporting coverage':grade?'rated 3 or 4':category?'rank coverage':'unweighted site average'}</small>${cmBadge(id,national,'')}</div></div>`;
 const info=official?`<p class="cmOfficial"><span>${esc(official.label)} <a target="_blank" rel="noopener" href="${esc(official.source)}">${fmt(id,official.value)} ${ico('ExternalLink')}</a>. This uses the whole population and can differ from the average across prisons.</span></p>`:'';
 const legend=scale?`<div class="cmLegend"><span><i class="cmMarkV"></i>Site</span><span><i class="cmMarkP"></i>Similar average</span><span><i class="cmMarkN"></i>National average</span></div>`:grade?`<div class="cmLegend">${[1,2,3,4].map(n=>`<span><b class="grade${n}">${n}</b>${esc(assessment(id,n)||'Grade '+n)}</span>`).join('')}</div>`:'';
 const heading=`<div class="cmLine cmLabels"><span>Establishment</span><span>Result</span>
 <span class="cmAxis">${scale?`<span>${fmt(id,scale.lo,true)}</span><span>${fmt(id,scale.hi,true)}</span>`:grade?'Similar prisons by grade':''}</span>
 <span>${grade?'Peers rated 3–4':category?'Peers reporting':'Similar average'}</span>${!showGaps?'':`<span>vs similar</span><span>vs national</span>`}</div>`;
 const lines=cmSortRecords(item).map(r=>{
  const site=A[r.k],isFirst=r.k===selected;
  const name=`<div class="cmWho">${btn('cmFirst',esc(full(r.k)),'','',r.k,isFirst?'Reference establishment':'Make '+full(r.k)+' the reference')}<small>${esc(site.cohort||site.kind)}</small><small>${esc(cmChanges(r.k,id,t))}</small></div>`;
  const value=num(r.value)?cmReading(id,r.value):`<small>${r.row?code(id,r.row[1]):'No return'}</small>`;
  const diff=(title,stats)=>`<div class="cmDelta"><small>${title}</small>${cmResult(id,r.value,stats)}</div>`;
  return `<div class="cmLine${isFirst?' cmReference':r.k===ctInspected?' ctPicked':''}">${name}<strong>${value}${cmPosition(id,r.value,national)?'<small class="cmPosition">'+cmContextCount(id,r.value,national)+'</small>':''}</strong><div class="cmPlot">${scale?cmPoint(item,r,scale):cmGradeMeter(r.peer)}</div>
  <div class="cmPeer"><small>Similar prisons</small>${cmBadge(id,r.peer,r.k)}</div>${!showGaps?'':diff('vs similar',r.peer)+diff('vs national',national)}</div>`;
 }).join('');
 const hint=m.unit==='rank'?'':grade?'Bars count peers in each grade. The percentage is the share rated 3 or 4.':
  (m.unit==='%'?'Gaps are in percentage points. ':'Gaps use the same units as the result. ')+(m.unit==='count'?'Counts are affected by the size of the prison. ':'')+(national.incomplete?'No group averages are calculated for '+national.reason.toLowerCase()+'.':'');
 const matched=records.length===item.reported;
 const notice=[
  !matched?'Some sites have no comparable figure for this period.':t!==item.latest?'Newer figures exist for some sites.':'',
  cmPeerMode!=='function'&&records.some(r=>!r.peer.possible&&cmCohort(r.k)&&cmGroups.get(cmCohort(r.k))?.length>1)?
   'Some sites have no MoJ comparator group for '+cmGroupYear(id,t)+'. Choose Same function to compare by registered role.':''
 ].filter(Boolean).join(' ');
 const method=`<details class="cmNotes"><summary>How these comparisons work</summary>
 <p>${esc(m.note)}</p>
 <p>Better and worse describe the direction of the difference for this measure. These labels are guidance. Differences may be small, reflect a prison’s population or role, or arise by chance. They do not establish an official rating or statistical significance. Level means the same result at the precision shown.</p>
 ${grade?'<p>For an ordered scale of 1 to 4, the median is the middle grade when sorted. With two different middle grades, a result between them is labelled In band. Only results outside this band are better or worse. A group with fractional grades has no grade comparison.</p>':''}
 <p>The national comparison includes each current prison and young offender institution in England and Wales with a numeric return for this measure and period, including selected sites. Each counts once, regardless of size. This is a calculated site average. Coverage varies by publication.</p>
 <p>Similar prisons exclude the site itself. ${cmMethod(id,t)} Click an average to inspect its contributors.</p>
 <p>Coverage counts all reporting sites against the current register or peer list. Some sites can be outside the scope of the measure.</p>
 <p>The median is the middle result. Each bar counts reporting sites in an equal interval on that chart’s own scale. Percentiles count the share of less favourable results plus half of ties, so higher is always more favourable. Row counts refer to the national distribution. A pooled population rate requires compatible denominators.</p>
 <p>Historical, combined and secure training centre returns are excluded from both averages. Figures for individual sites can still be shown. At least two numeric returns are needed. Missing and withheld values are excluded, and genuine zeros count. Rankings, grades and incomplete event logs are never averaged. Split operator years are omitted.</p></details>`;
 return `<section class="panel cmFocus${!showGaps?' cmCategorical':''}" id="cmFocus">${controls}
 <div class="cmTitle"><div class="row"><h2>${esc(m.label)}</h2>${cmNote(id)}</div><div class="row"><span>${cmLabel(id,t)}</span>${cmSource(id,t,'Publication')}${btn('ctBack','Trajectory','ArrowUp','textlink')}</div></div>
 ${interpretation?`<p class="cmRuleHint">${esc(interpretation)}</p>`:''}
 ${notice?`<p class="cmNotice">${notice}</p>`:''}
 ${ctInspection(item)}${header}<p class="cmHelp">${cmMethod(id,t)}</p>${cmDistribution(item)}${editionNote(id,t)}${costCaution(id,t,records.map(r=>r.k),national)}
 <div class="cmTools">${legend}<select id="cmSort" aria-label="Order sites">${options(orders,cmSort)}</select></div>
 <div class="cmLines"${records.length>7?' tabindex="0" role="region" aria-label="Selected prison results"':''}>${heading}${lines}</div><p class="cmHelp">${hint} Each prison has its own peer group. Select a site name to change the reference.</p>
 <div class="cmFoot"><div class="row">${btn('cmCopy','Copy comparison link','ClipboardList','btn')}${btn('cmExport','Selected measure CSV','Download','btn')}<small id="cmCopied" role="status"></small></div>${info}</div>${method}
 ${!category?cmHistory(id,t,records.map(x=>x.k)):''}</section>`;
}


// Only include public selection identifiers. The fragment never contains notes or browser settings.
function cmLink(){
 const item=cmTable.find(i=>i.id===cmActive);
 const [day,period]=M[item.id].slots[item.t];
 const params=new URLSearchParams({sites:cmSites().join(','),measure:item.id,day,period,peers:cmPeerMode,order:cmSort});
 params.set('groupYear',cmGroupYear(item.id,item.t));
 const s=M[item.id].slots[item.t];
 if(M[item.id].slots.filter(x=>x[0]===day&&x[1]===period).length>1){
  params.set('edition',F[s[2]][7]);params.set('sheet',s[3]||'')
 }
 return routeComparisonLink('https://potsnpans.github.io/prison-dashboard/?page=compare#'+params)
}
async function cmCopyLink(feedback='cmCopied'){
 const target=new URL(cmLink()),p=new URLSearchParams(target.hash.slice(1));
 if(feedback==='ctCopied')p.set('section','cmTrajectory');
 target.hash=p;
 const url=target.href,el=$(feedback);
 try{
  await navigator.clipboard.writeText(url);
  el.textContent='Link copied · sites, measure, period and peers';
  setTimeout(()=>{el.textContent=''},6000)
 }catch{
  showModal('Copy comparison link','<p class="note">This link opens your chosen sites, measure, period and peer group on the public dashboard.</p><textarea id="copyText" aria-label="Comparison link" readonly>'+esc(url)+'</textarea>',true);
  $('copyText').select()
 }
}
let cmLinkWarning='';
function cmOpenLink(){
 const params=new URLSearchParams(location.hash.slice(1));
 if(!params.has('sites'))return null;
 const requested=params.get('sites').split(','),keys=cmUnique(requested);
 if(!keys.length){cmLinkWarning='The linked establishments are unavailable. Showing your usual selection.';return null}
 selected=keys[0];cmSetup();cmAutomatic=false;cmSelection=keys;
 if(requested.length!==keys.length)cmLinkWarning='Some linked establishments are unavailable.';
 if(['official','function','historical'].includes(params.get('peers')))cmPeerMode=cmUserMode=params.get('peers');
 cmFixedYear=cmPeerMode==='official'&&/^\d{4}–\d{2}$/.test(params.get('groupYear'))?params.get('groupYear'):'';
 if(cmFixedYear&&!cmYears.has(cmFixedYear))cmLinkWarning+=' The requested peer list is unavailable for '+cmFixedYear+'.';
 cmSort=params.get('order')||'chosen';
 const id=params.get('measure');
 if(Object.hasOwn(M,id)&&!id.startsWith('reoff_')&&!['text','date'].includes(M[id].unit)){
  cmActive=id;
  const matches=M[id].slots.map((s,t)=>({s,t})).filter(({s})=>s[0]===params.get('day')&&s[1]===params.get('period')&&
    (!params.has('edition')||(F[s[2]][7]===params.get('edition')&&(s[3]||'')===params.get('sheet'))));
  const t=matches.length===1?matches[0].t:-1;
  if(t>=0&&cmTimes(id,keys).some(([idx])=>idx===t))return t
 }
 cmLinkWarning+=' The linked measure or period is unavailable. Check the selection below.';
 return null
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
 <div class="row">${btn('go','Overview','LayoutDashboard','btn','overview')}${focus?btn('cmJump','Compare measures','Table2','btn'):''}${btn('cmChoose','Choose sites','Plus','btn primary')}</div></div>`;
 const selectedChips=keys.map((k,i)=>`<div class="cmChip ${i?'':'first'}">
 ${btn('cmFirst',esc(full(k)),i?'':'MapPin','',k,i?'Make '+full(k)+' the reference':'Reference site')}
 ${keys.length>1?iconbtn('cmRemove','X','Remove '+full(k),k):''}</div>`).join('');
 const chips=`<div class="cmSelection"><div class="cmChips">${selectedChips}</div><small>${keys.length} selected · first site is the reference</small></div>${cmLinkWarning?'<p role="status" class="cmNotice">'+esc(cmLinkWarning)+'</p>':''}`;
 cmLinkWarning='';
 if(!focus)return title+chips+noData('No numeric measures','Choose a prison with published figures to compare.');
 const table=`<section class="panel cmMatrix" id="cmMatrix" tabindex="-1">
 ${miniHead('Compare measures','Select a row to explore the figures for each prison.',btn('cmTop','Back to comparison','ArrowUp','btn'))}
 ${cmKey()}
 <div class="cmSettings">
 <div role="group" aria-label="Values to show" class="segment">${[['values','Values'],['peer','vs similar'],['national','vs national'],['reference','vs reference']].map(([key,label])=>`<button data-act="cmDisplay" data-v="${key}" aria-pressed="${cmDisplay===key}" class="${cmDisplay===key?'on':''}">${label}</button>`).join('')}</div>
 <label>Period rule <select id="cmRule">${options([['shared','Latest shared'],['latest','Latest available']],cmRule)}</select></label></div>
 ${tableFilters(groups,filter,'Search measures and definitions',`<select id="cmCoverage" aria-label="Site coverage">${options([['all','All measures'],['performance','Performance comparisons'],['worseBoth','Reference worse than both'],['betterBoth','Reference better than both'],['mixed','Reference has mixed results'],['full','Every site reporting'],['national','With national average'],['peers','With peer averages for all']],cmCoverage)}</select>`)}
 <div id="results"></div>
 <p class="cmHelp">Each row uses one source period. When no period covers every site, the most recent return among your sites is shown with gaps. A period chosen above overrides the rule for that measure. Reoffending by releasing prison is excluded because differences in release groups can distort comparisons.</p></section>`;
 return title+chips+ctPanel(keys)+cmSpotlight(focus)+table
}
let cmCoverage='all';
function cmCSV(items){
 const csv=[['Measure ID','Measure','Topic','Period','Period date','Site','Unit','Value','Return status','Peer method','Peer mean','Peers reporting','Peer group size','Site minus peers','England and Wales site mean','National sites reporting','Site minus national','Reference','Site minus reference','Gap unit','Peers % rated 3 or 4','National % rated 3 or 4','Published estate figure','Publication URL','File URL','Peer source','Peer contributors','Direction','Peer grade median','National grade median','Vs peers','Vs national','Vs reference','Group year','Worksheet','Peer median','National median','Peers more favourable','National more favourable','Peer performance percentile','National performance percentile','Peer or function change','Benchmark workbooks','Coverage note']];
 const round=n=>num(n)?+n.toFixed(5):'';
 const grades=stat=>stat.grades?round(100*(stat.bins[2]+stat.bins[3])/stat.n):'';
 for(const item of items){
  const {id,t,records,national}=item,m=M[id],[day]=m.slots[t],official=cmOfficialFigure(id,t);
  const sources=readingEditions(id,t).map(s=>s.url+' · '+s.sheet).join(' | ');
  for(const {k,value,peer,row} of records){
   const source=readingSource(id,row||[t]),pPos=cmPosition(id,value,peer),nPos=cmPosition(id,value,national);
   const gap=base=>num(value)&&num(base)&&!cmCategory(id)?round(value-base):'';
   csv.push([id,m.label,m.group,readable(cmLabel(id,t)),day,full(k),m.unit,value,num(value)?'Reported':row?readable(code(id,row[1])):'No comparable return',
    cmBenchmarkLabel(id,t),round(peer.value),peer.n,peer.possible,gap(peer.value),round(national.value),national.n,gap(national.value),full(selected),gap(records[0].value),
    cmCategory(id)?'':m.unit==='%'?'pp':m.unit,grades(peer),grades(national),round(official?.value),source.publication,source.url,cmPeerSource(id,t),peer.contributors.map(full).join(' | '),
    cmRuleText(id),cmBandText(peer),cmBandText(national),cmWords[cmStatus(id,value,peer)],cmWords[cmStatus(id,value,national)],k===selected?'Reference':cmWords[cmStatus(id,value,cmAgainst(id,records[0].value))],
    cmGroupYear(id,t),source.sheet,round(peer.median),round(national.median),pPos?.better,nPos?.better,pPos?.percentile,nPos?.percentile,cmChanges(k,id,t),sources,national.reason])
  }
 }
 return csv
}
function cmValueCell(item,r){
 const {id,national,records}=item;
 if(!num(r.value))return '<small>'+(r.row?code(id,r.row[1]):'No return')+'</small>';
 if(cmDisplay==='values')return cmReading(id,r.value)+cmDual(id,r,national);
 const target=cmDisplay==='peer'?r.peer:cmDisplay==='national'?national:cmAgainst(id,records[0].value);
 if(cmDisplay==='reference'&&r.k===selected)return cmReading(id,r.value)+'<small>Reference</small>';
 if(cmStatus(id,r.value,target)==='missing')return '<small>No comparison</small>';
 return cmResult(id,r.value,target);
}
function siteCompareRows(){
 const ids=cmTable.filter(item=>{
  const m=M[item.id];
  if(filter&&m.group!==filter)return false;
  const {id,records,national}=item,ref=records[0];
  if(cmCoverage==='performance'&&(!cmDirection(id)||!records.some(r=>[r.peer,national].some(s=>cmStatus(id,r.value,s)!=='missing'))))return false;
  if(['betterBoth','worseBoth','mixed'].includes(cmCoverage)){
   const p=cmStatus(id,ref.value,ref.peer),n=cmStatus(id,ref.value,national);
   if(!['better','worse'].includes(p)||!['better','worse'].includes(n))return false;
   if(cmCoverage==='mixed'?p===n:p!==n||cmCoverage!==p+'Both')return false
  }
  if(cmDisplay!=='values'){
   if(cmCategory(id)&&!cmDirection(id))return false;
   if(!records.some(r=>{
    if(cmDisplay==='reference'&&r.k===selected)return false;
    const target=cmDisplay==='peer'?r.peer:cmDisplay==='national'?national:cmAgainst(id,ref.value);
    return cmStatus(id,r.value,target)!=='missing'
   }))return false
  }
  if(cmCoverage==='full'&&item.reported!==item.records.length)return false;
  if(cmCoverage==='national'&&!num(item.national.value))return false;
  if(cmCoverage==='peers'&&!item.records.every(r=>num(r.peer.value)&&num(r.value)))return false;
  return has([m.group,m.label,m.note,item.id].join(' '),term)
 });
 rowsExport=cmCSV(ids);
 const note=cmDisplay==='values'?'Labels show performance where the direction is clear. N/A means the comparison is unavailable.':`Site minus ${cmDisplay==='peer'?'its own peer average':cmDisplay==='national'?'the national site average':esc(full(selected))}. Percentage gaps use percentage points. Ratings use grades. Rows with no comparison are hidden.`;
 const info=`<p class="cmHelp" aria-live="polite">${ids.length} measures · Reference ${esc(full(selected))} · ${note}</p>`;
 $('results').innerHTML=info+paginate(ids,items=>{
  if(!items.length)return noData('No matching comparisons',cmDisplay==='reference'&&cmSelection.length<2?'Choose a second site to compare with the reference.':'Change the filters or switch to Values to see results without benchmarks.');
  const cols=cmSelection.map(k=>`<th scope="col">${esc(full(k))}${cmDisplay==='values'?'':'<small>'+(cmDisplay==='reference'&&k===selected?'Reference':'Gap')+'</small>'}</th>`).join('');
  const body=items.map(item=>{
   const {id,t,national,records}=item;
   return `<tr data-act="cmMeasure" data-v="${id}" class="${id===cmActive?'cmPicked':''}">
   <th scope="row"><button type="button" data-act="cmMeasure" data-v="${id}">${esc(M[id].label)}</button><small>${esc(M[id].group)} · ${cmLabel(id,t)}</small>${cmNote(id)}</th>
   <td>${cmStatsText(id,national)}<small>${national.band&&cmDirection(id)?'Median '+cmBandText(national)+' · ':''}${cmStatsCaption(national)}</small></td>${records.map(r=>`<td>${cmValueCell(item,r)}</td>`).join('')}</tr>`;
  }).join('');
  return `<div class="cmScroll" role="region" aria-label="Comparison table" tabindex="0"><table><thead><tr><th scope="col">Measure and period</th><th scope="col">England &amp; Wales<small>Benchmark</small></th>${cols}</tr></thead><tbody>${body}</tbody></table></div>`;
 });
}
function cmSelect(id,jump=true){
 ctInspected='';cmActive=id;cmPeriodIndex=jump?(cmTable.find(item=>item.id===id)?.t??null):null;
 render();if(jump)$('cmFocus')?.scrollIntoView({block:'start'});$('cmMetric')?.focus({preventScroll:true})
}
function cmAction(act,v){
 const keys=cmSites();
 switch(act){
 case 'cmJump':$('cmMatrix')?.scrollIntoView({block:'start'});$('query')?.focus({preventScroll:true});break;
 case 'cmTop':$('cmFocus')?.scrollIntoView({block:'start'});$('cmMetric')?.focus({preventScroll:true});break;
 case 'cmChoose':editComparisonSites();break;
 case 'cmCopy':cmCopyLink();break;
 case 'cmRemove':if(keys.length>1)cmSaveSites(keys.filter(k=>k!==v));break;
 case 'cmFirst':if(v!==selected)cmSaveSites([v,...keys]);break;
 case 'cmMembers':cmContributors(v);break;
 case 'cmGroup':cmSaveSites([...keys,...cmPeerKeys(v,cmActive,cmTable.find(x=>x.id===cmActive).t)]);break;
 case 'cmAdd':cmSaveSites([...keys,v]);break;
 case 'cmMeasure':cmSelect(v);break;
 case 'cmExport':exportCSV(cmCSV(cmTable.filter(item=>item.id===cmActive)),'prison-comparison-'+cmActive);break;
 case 'cmDisplay':cmDisplay=v;page=0;
   document.querySelectorAll('[data-act=cmDisplay]').forEach(b=>{const on=b.dataset.v===v;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))});
   siteCompareRows();syncButton();break;
 }
}
document.addEventListener('change',e=>{
 if(view!=='compare')return;
 const {id,value}=e.target;
 if(id==='cmCoverage'){cmCoverage=value;page=0;siteCompareRows();syncButton();return}
 if(id==='cmMetric'){cmSelect(value,false);return}
 if(['cmPeriod','cmRule'].includes(id))ctInspected='';
 if(id==='cmRule'){cmRule=value;cmPeriodIndex=null;page=0}
 else if(id==='cmPeriod')cmPeriodIndex=+value;
 else if(id==='cmPeerMode'){cmFixedYear='';cmPeerMode=cmUserMode=value;set('cmPeers',value);page=0}
 else if(id==='cmSort')cmSort=value;
 else return;
 render();$(id)?.focus({preventScroll:true})
});

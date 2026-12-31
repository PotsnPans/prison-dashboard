// One index across the complete measure catalogue and the selected site's evidence.
// Keep national, joint and individual results separate even when their labels match.
let dxMetric='',dxPeriod=null,dxKind='',dxIndex=null,dxFiles=null,dxSite='',dxEvidence=[];
const dxTypes={metrics:'Measures',national:'National',survey:'Survey answers',reports:'Inspections',health:'Healthcare',files:'Source files'};
const dxAliases=[
 ['crowding overcrowding','^saf_(double_)?crowd'],
 ['health healthcare health care','hospital|health|clinic|medical|dentist|nurse|sick|treatment'],
 ['crowding overcrowding crowded sharing capacity accommodation places cna','saf_crowd|saf_double_crowd|^above$|^occupancy$|cna|^operational_capacity$'],
 ['violence violent attacks fights assault safety','assault|saf_staff|saf_prisoner|saf_serious'],
 ['staffing recruitment officers workforce shortfall headcount','^wf_(?!hmip|survey)'],
 ['absence sickness sick leave','sickness|wf_lost|wf_average_staff'],
 ['housing accommodation homelessness resettlement','housed|housing'],
 ['jobs work employment resettlement','employment|earlier_jobs|rotl_work'],
 ['harm selfharm injury self harm','harm|hospital'],
 ['education learning teaching classroom courses','attendance|perf_hours|qualification|vocational|programme'],
 ['spending expenditure finance budget cost','cost|budget'],
 ['nationality foreign british nationals','op_nat_'],
 ['releases discharge sds40','op_releases|op_sds40'],
 ['reoffending reconviction recidivism','reoff_']
].map(([a,re])=>[a,new RegExp(re)]);
function dxEntry(type,id,title,desc,terms='',data=null){
 return {type,id,title,desc,data,name:norm(title),search:norm([title,desc,terms].join(' '))}
}
function dxBuild(){
 if(!dxIndex){
  dxIndex=Object.entries(M).map(([id,m])=>{
   const aliases=dxAliases.filter(([,re])=>re.test(id)).map(([a])=>a).join(' ');
   return dxEntry('metrics',id,m.label,m.group,[id,m.note,m.unit,aliases].join(' '),norm(aliases+' '+id))
  });
  for(const [id,m] of Object.entries(db.national||{})){
   dxIndex.push(dxEntry('national',id,m.name,nationalTopics[m.topic]||'England and Wales',[m.note,id,...m.rows.map(r=>r[0])].join(' '),m))
  }
 }
 if(dxSite!==selected){
  dxSite=selected;dxEvidence=[];
  for(const [i,s] of navSurveys().entries())for(const r of s.rows){
   dxEvidence.push(dxEntry('survey',i,r[2],[r[0],r[1]].filter(Boolean).join(' · '),s.header+' '+s.published,{s,r}))
  }
  for(const [i,r] of (db.reports[selected]||[]).entries()){
   dxEvidence.push(dxEntry('reports',i,r.intro||r.label,evReportType(r),[r.label,r.day,...r.sections.flat()].join(' '),r))
  }
  for(const [i,h] of (db.health[selected]||[]).entries())dxEvidence.push(dxEntry('health',i,h.name,h.provider,h.type+' '+h.postcode,h))
 }
 if(!dxFiles)dxFiles=F.map((f,i)=>dxEntry('files',i,f[1],f[3],f.slice(2,7).join(' '),f))
}
function dxSearch(){
 dxBuild();
 const needle=norm(term),words=needle.split(' ').filter(Boolean),out={};
 for(const e of [dxIndex,dxEvidence,dxFiles]){
  for(const x of e){
   if(!words.every(w=>x.search.includes(w)))continue;
   if(!out[x.type])out[x.type]=[];
   out[x.type].push(x)
  }
 }
 // Prefer a direct title match to a mention in a definition.
 for(const type of ['metrics','national','survey']){
  if(!out[type])continue;
  const crowd=['crowding','overcrowding','crowded'].includes(needle);
  const score=x=>(x.name===needle?30:0)+words.reduce((n,w)=>n+(x.name.includes(w)?6:type==='metrics'&&x.data.includes(w)?2:0),0)+
   (type==='metrics'?(last(x.id)?.[1]!=null?1:0)+(needle&&norm(x.id).includes(needle)?4:0)+(crowd&&x.id.startsWith('saf_crowd')?5:0):0);
  if(needle||type==='metrics'){
   const ranks=new Map(out[type].map(item=>[item,score(item)]));
   out[type].sort((a,b)=>ranks.get(b)-ranks.get(a))
  }
 }
 return out
}
function dxTitle(){
 return `<div class="titlebar"><div><h1>Find data</h1><p class="meta">England and Wales · Measures, evidence and original publications</p></div>
 <div class="row">${btn('find',esc(full(selected)),'MapPin','btn','','Change establishment · '+full(selected))}${btn('go','Overview','LayoutDashboard','btn','overview')}</div></div>`
}
function dxPage(){
 if(dxMetric)return dxLandscape();
 return dxTitle()+`<section class="panel dxFind">${field('query','Search measures and evidence',term)}
 <div class="dxExamples"><span>Try</span>${['Crowding','Assaults','Staffing','Self-harm','Employment','Healthcare','SDS40'].map(w=>btn('dxSearch',w,'','',w)).join('')}</div>
 <div id="results"></div></section>`
}
const dxTopics=[
 ['population','How full is the prison?','population','Population and places'],
 ['safety','What has changed in safety?','saf_assault_rate','Assaults and self-harm'],
 ['workforce','Is staffing on plan?','wf_gap','Staffing and absence'],
 ['performance','Which ratings changed?','perf_rating','Performance and targets'],
 ['outcomes','What happens after release?','perf_housed','Housing and employment'],
 ['cost','How did costs change?','perf_cost_prisoner','Costs and population'],
 ['survey','What do prisoners say?','','Survey questions and responses'],
 ['reports','What did inspectors find?','','Findings and concerns'],
 ['health','Which services are recorded?','','Healthcare and experience']
];
function dxHome(){
 const topics=dxTopics.map(([key,title,metric,caption])=>{
  let id=metric;
  if(A[selected].cohort==='Children'&&key==='safety')id='saf_youth_assault_rate';
  const r=last(id),show=num(r?.[1])&&currentReturn(id);
  const label=show?esc(M[id].label)+' · '+fmt(id,r[1])+' · '+labelPeriod(id,r):esc(caption);
  return `<button type="button" data-act="go" data-v="${key}"><span>${ico(pages[key][2])}${esc(title)}</span><small>${label}</small></button>`
 }).join('');
 return `<h2>Explore ${esc(full(selected))}</h2><div class="dxPrompts">${topics}</div>
 <div class="dxJumps">${btn('go','Browse '+metricList().length+' site measures','Table2','btn','all')}
 ${btn('dxKind','All '+Object.keys(M).length+' measures across sites','Building2','btn','metrics')}
 ${db.national?btn('go','National figures','Scale','btn','national'):''}${btn('go','Full catalogue','LibraryBig','btn','library')}</div>`
}
function dxShow(e,visible){
 const {type,id,title,desc,data}=e;
 if(type==='files'&&!visible)return {row:[dxTypes.files,'England and Wales',title,desc,'',dateText(data[2]),data[6].toUpperCase(),'','','',data[7]]};
 if(type==='survey'&&!visible){const {s,r}=data;return {row:[dxTypes.survey,full(selected),title,desc,'',dateText(s.published)+' · '+number(r[4])+' responses',evPercent(r),r[3],'%',s.sheet+' · row '+r[5],F[s.source][7]]}}
 let label=esc(title),note=esc(desc),value='',when='',action='',url='',sheet='',raw='',unit='',kind='';
 if(type==='metrics'){
  const m=M[id],r=rows(id).findLast(q=>q[1]!=null),past=r&&(A[selected].kind==='Historical'||!vmVisits(id)&&slot(id,r)[0]!==m.slots.at(-1)[0]);
  const joint=Object.keys(db.related).find(k=>A[k]?.kind==='Combined'&&db.related[k].includes(selected)&&currentReturn(id,k)&&last(id,k)?.[1]!=null);
  value=r?readValue(id,r):'';
  kind=r?(past?'Historical':A[selected].kind==='Combined'?'Joint return':'Site return'):joint?'Joint return available':'No site return';
  when=r?labelPeriod(id,r):joint?esc(full(joint)):'Other reporting units';
  if(past)when='Historical · '+when;
  if(r&&joint){when+=' · Joint return at '+esc(full(joint));kind+=' with joint return available'}
  if(!r)value=joint?'Joint return':'No site return';
  if(r&&handover(id,r,selected)){value='Split operator year';kind='Split returns · See history'}
  if(r&&!handover(id,r,selected)){const src=readingSource(id,r);url=src.url;sheet=src.sheet;raw=r[1];unit=m.unit}
  action=(r?btn('detail','History','','textlink',id,'Open '+m.label+' for '+full(selected)):'')+(joint?btn('dxSite','Joint history','','textlink',joint+'|'+id):'')+btn('dxMetric','Across sites','Columns2','btn',id,'Explore '+m.label+' across sites');
  note=esc(desc)+(m.unit==='text'?'':' · '+esc(m.unit));
 }else if(type==='national'){
  if(data.series){raw=data.rows.at(-1)?.[2]??'';unit='As supplied'}
  when=esc(data.series?data.rows.at(-1)?.[0]:data.period||'National breakdown');
  value=data.series?esc(data.rows.at(-1)?.[3]??'—'):number(data.rows.length)+' categories';
  action=btn('dxNational','View national data','ArrowRight','textlink',id);url=data.api;
 }else if(type==='survey'){
  const {s,r}=data;value=evPercent(r);when=dateText(s.published)+' · '+number(r[4])+' responses';
  action=btn('dxSurvey','Open question','ArrowRight','textlink',id+'|'+r[5]);
  url=F[s.source][7];sheet=s.sheet+' · row '+r[5];unit='%';raw=r[3]
 }else if(type==='reports'){
  when=dateText(data.day);value=data.sections.length?number(data.sections.length)+' extracts':'Original report';
  action=btn('dxReport','View report','ArrowRight','textlink',id);url=data.url;
  const found=term&&data.sections.find(pair=>has(pair.join(' '),term));
  if(found)note=evHighlight(found[0]+' · '+found[1].slice(0,185)+(found[1].length>185?'…':''))
 }else if(type==='health'){
  value=esc(data.type);when='CQC registration';action=btn('go','View healthcare','ArrowRight','textlink','health');url=data.url
 }else{
  value=esc(data[6].toUpperCase());when=dateText(data[2]);url=data[7];
  action=evSourceLink(sourceUrl(id),'Open source')+evSourceLink(data[5],'Publication')
 }
 const location=['national','files'].includes(type)?'England and Wales':full(selected);
 return {row:[dxTypes[type],location,title,desc,kind,readable(when),readable(value),raw,unit,sheet,url],html:`<div class="dxResult"><div><b>${label}</b><small>${note}</small></div><div><strong>${value}</strong><small>${when}</small></div><div class="row">${action}</div></div>`}
}
function dxRows(){
 if(dxMetric){dxLandscapeRows();return}
 const matches=dxSearch(),kinds=Object.keys(dxTypes).filter(k=>matches[k]?.length||k===dxKind);
 const items=dxKind?matches[dxKind]||[]:kinds.flatMap(k=>matches[k]||[]);
 const tabs=[['','All results'],...kinds.map(k=>[k,dxTypes[k]+' '+number(matches[k]?.length||0)])];
 const buttons=tabs.map(([k,t])=>`<button type="button" data-act="dxKind" data-v="${k}" aria-pressed="${dxKind===k}">${esc(t)}</button>`).join('');
 const initial=!term.trim()&&!dxKind;
 const bar=`<div class="dxTypes" role="group" aria-label="Result category">${buttons}</div>`;
 let html='';
 rowsExport=[['Result type','Search context','Item','Topic or provider','Site coverage','Period or evidence','Display','Source value','Unit','Worksheet','Source URL']];
 const visible=new Map(),start=Math.min(page,Math.max(0,Math.ceil(items.length/pageSize)-1))*pageSize;
 const showing=new Set(initial?[]:dxKind?items.slice(start,start+pageSize):kinds.flatMap(k=>matches[k].slice(0,4)));
 if(!initial){
  for(const item of items){
   const show=showing.has(item),result=dxShow(item,show);if(show)visible.set(item,result.html);rowsExport.push(result.row)
  }
 }
 if(initial)html=dxHome();
 else if(!items.length)html=noData('No results','Try a shorter search or choose All results.');
 else if(dxKind)html=paginate(items,group=>group.map(x=>visible.get(x)).join(''));
 else html=kinds.map(k=>{
  const list=matches[k];
  return `<section class="dxGroup"><div class="between"><h2>${dxTypes[k]}</h2>${list.length>4?btn('dxKind','See all '+number(list.length),'ChevronRight','textlink',k):''}</div>
   ${list.slice(0,4).map(x=>visible.get(x)).join('')}</section>`
 }).join('');
 const sites=!dxKind&&norm(term).length>1?Object.keys(A).filter(k=>has(searchName(k),term)).sort((a,b)=>Number(A[b].kind==='Current')-Number(A[a].kind==='Current')||byName(a,b)):[];
 const pins=sites.slice(0,5).map(k=>btn('switch',esc(full(k)),'MapPin','btn',k,'Open '+full(k)+' · '+A[k].kind));
 if(sites.length>5)pins.push(btn('find','All establishments','Search','btn'));
 if(sites.length&&!items.length)html='';
 $('results').innerHTML=bar+(pins.length?'<div class="row dxJumps obSites">'+pins.join('')+'</div>':'')+`<p class="dxGuide" role="status">${initial?'':number(items.length)+' matching data entries. '}Measures cover all reporting units. Surveys, inspections and healthcare are for ${esc(full(selected))}. Files cover the full catalogue.</p>`+html
}
function dxAction(act,v){
 if(act==='dxRelated'&&M[v]){
  go('explore',null,new URLSearchParams({q:M[v].group}));return
 }
 if(act==='dxKind'||act==='dxSearch'){
  if(act==='dxKind')dxKind=v;
  else{dxKind='';term=v;$('query').value=v}
  page=0;dxRows();syncButton();
  const focus=act==='dxKind'?Array.from(document.querySelectorAll('[data-act=dxKind]')).find(b=>b.dataset.v===v):$('query');
  focus?.focus({preventScroll:true});$('query')?.scrollIntoView({block:'nearest'});return
 }
 if(act==='dxMetric'||act==='dxClose'){
  if(act==='dxMetric'&&!Object.hasOwn(M,v))return;
  if($('dialog').open)$('dialog').close();
  const p=new URLSearchParams();
  if(act==='dxMetric'){
   p.set('metric',v);
   if(view==='explore'&&!dxMetric){p.set('from',term);p.set('type',dxKind);p.set('start',page)}
  }else{
   const old=new URLSearchParams(location.hash.slice(1));
   p.set('q',old.get('from')||'');p.set('type',old.get('type')||'');p.set('results',String(1+(Number(old.get('start'))||0)))
  }
  go('explore',null,p);return
 }
 if(act==='dxNational'){go('national',null,new URLSearchParams());click('nationalItem',v);return}
 if(act==='dxSurvey'){
  const [i,line]=v.split('|'),s=navSurveys()[+i],r=s?.rows.find(q=>String(q[5])===line);
  if(!r)return;
  go('survey',null,new URLSearchParams({report:navSurveyKey(s),filter:r[0],q:[r[1],r[2]].filter(Boolean).join(' ')}));$('results').scrollIntoView({block:'start'});return
 }
 if(act==='dxReport'){
  const r=db.reports[selected]?.[v];if(!r)return;
  go('reports',null,new URLSearchParams({filter:r.url,q:r.sections.some(x=>has(x.join(' '),term))?term:''}));$('results').scrollIntoView({block:'start'});return
 }
 if(act==='dxClear'){dxChosen.clear();dxLandscapeRows();syncButton();return}
 if(act==='dxCompare')dxCompare();
 if(act==='dxSite'){
  const [k,id]=v.split('|');
  if(A[k]&&last(id,k)){selected=k;go('all');modalRange='All';detail(id)}
 }
}

// Place the topic index in the header so it remains within reach on long pages.
function dxIndexSections(){
 if(!$('measureBrowser')&&view!=='overview')return;
 const headings=Array.from($('main').querySelectorAll('.panel h2')).filter(h=>!h.closest('#results,details:not([open])'));
 if(headings.length<3)return;
 const entries=[['',pages[view][1]],['top','Back to top']];
 for(const h of headings){
  const name=h.textContent.trim(),slug='jump-'+norm(name).replaceAll(' ','-');
  if(!name||entries.some(r=>r[0]===slug))continue;
  h.dataset.jump=slug;
  entries.push([slug,name])
 }
 const crumb=document.querySelector(view==='overview'?'.obJump strong':'#header .crumb strong');
 if(!crumb)return;
 crumb.outerHTML=`<select id="dxSections" aria-label="Jump to a section in ${esc(pages[view][1])}" title="Jump to a section">${options(entries,'')}</select>`;
 $('dxSections').options[0].disabled=true;
 $('dxSections').addEventListener('change',e=>{
  const key=e.target.value;
  e.target.value='';
  dxJump(key)
 })
}
function dxJump(key){
 const head=key==='top'?$('main').querySelector('h1'):Array.from($('main').querySelectorAll('h2[data-jump]')).find(h=>h.dataset.jump===key);
 if(!head)return;
 lvReveal(head);
 tpReveal(head);
 navSection=key==='top'?'':key;
 head.tabIndex=-1;head.focus({preventScroll:true});
 if(key==='top')window.scrollTo(0,0);else head.scrollIntoView({block:'start'})
}
function dxOverviewLinks(ids){
 const surveys=navSurveys(),reports=db.reports[selected]||[],health=db.health[selected]||[];
 const latest=(items,k)=>dateText(items.map(r=>r[k]).filter(Boolean).sort().at(-1));
 const links=[
  ['all','Site measures',ids.length,'Visuals, trends and tables'],
  ['survey','Prisoner surveys',surveys.length,surveys.length?'Latest · '+latest(surveys,'published'):''],
  ['reports','Inspection reports',reports.length,reports.length?'Latest · '+latest(reports,'day'):''],
  ['health','Healthcare services',health.length,'CQC registrations']
 ].filter(r=>r[2]);
 if(!links.length)return '';
 return `<section class="panel dxEvidence"><div class="between"><h2>Evidence for this site</h2><div class="row">${btn('go','Site sources','Database','textlink','sources')}${btn('go','Find data','FileSearch','textlink','explore')}</div></div>
 <div>${links.map(([key,title,n,note])=>`<button type="button" data-act="go" data-v="${key}"><strong>${number(n)}</strong><span>${title}<small>${esc(note)}</small></span>${ico('ChevronRight')}</button>`).join('')}</div></section>`
}

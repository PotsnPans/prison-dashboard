// Keep the closed phone drawer out of the tab order, even while it slides away.
function syncDrawer(){
 const mobile=matchMedia('(max-width:760px)').matches,layout=$('layout'),side=$('sidebar');
 if(!mobile)layout.classList.remove('open');
 const open=layout.classList.contains('open'),button=$('header').querySelector('[data-act=mobile]');
 button.setAttribute('aria-controls','sidebar');
 button.setAttribute('aria-expanded',String(open));
 if(!$('drawerClose').firstElementChild)$('drawerClose').innerHTML=ico('X');
 layout.querySelector('.main').inert=open;
 if(mobile&&!open&&side.contains(document.activeElement))button.focus({preventScroll:true});
 side.inert=mobile&&!open;
 if(open){side.setAttribute('role','dialog');side.setAttribute('aria-modal','true')}
 else{side.removeAttribute('role');side.removeAttribute('aria-modal')}
}
function toggleDrawer(open){
 $('layout').classList.toggle('open',open);
 syncDrawer();
 if(open)($('nav').querySelector('.active')||$('drawerClose')).focus();
 else $('header').querySelector('[data-act=mobile]').focus({preventScroll:true})
}
function drawerKey(e){
 if(e.key==='Escape'){e.preventDefault();toggleDrawer(false);return}
 if(e.key!=='Tab')return;
 const buttons=Array.from($('sidebar').querySelectorAll('button')).filter(b=>b.getClientRects().length);
 const end=e.shiftKey?buttons[0]:buttons.at(-1);
 if(document.activeElement===end){e.preventDefault();(e.shiftKey?buttons.at(-1):buttons[0]).focus()}
}

// Site and page are public identifiers. Keep searches and filters in the fragment
// so that the browser never sends them to the web host on reload.
let navSection='',navRestoring=false,navTyping=false;
const navRanges=['1Y','3Y','5Y','All'];
function navFilters(p){
 if(term)p.set('q',term);
 if(filter)p.set('filter',view==='reports'?db.reports[selected][+filter].url:filter);
 if(order)p.set('sort',order);
 if(page)p.set('results',page+1);
}
function routeComparisonLink(base){
 const url=new URL(base),p=new URLSearchParams(url.hash.slice(1));
 p.set('panel',lcPanel);
 p.set('display',cmDisplay);p.set('coverage',cmCoverage);p.set('rule',cmRule);
 if(cmSelection.includes(ctInspected))p.set('inspect',ctInspected);
 if(ctView!=='trajectory')p.set('trajectory',ctView);
 if(ctRank!=='both')p.set('rank',ctRank);
 if(ctYears!==1)p.set('years',ctYears);
 if(ctAll)p.set('expandTrajectory','1');
 if(ctHidden)p.set('hideTrajectory','1');
 navFilters(p);url.hash=p;
 return url.href
}
// Use the publisher and sheet instead of array offsets, which shift on refresh.
const navSurveys=()=>db.surveys[selected]||[];
const navSurveyKey=s=>[s.published,s.header,s.sheet,F[s.source][7]].join('|');
function navSurveyIndex(key){return navSurveys().findIndex(s=>navSurveyKey(s)===key)}
function navURL(includeDetail=true){
 const url=new URL(location.href),offline=url.protocol==='file:';
 const comparing=view==='compare'&&cmTable.some(i=>i.id===cmActive);
 const p=comparing?new URLSearchParams(new URL(cmLink()).hash.slice(1)):new URLSearchParams();
 // Local file history accepts fragment changes only. A fragment takes priority
 // over an original query, including on a downloaded copy with a deep link.
 if(!offline)url.search='';
 const main=offline?p:url.searchParams;
 main.set('page',view);
 if(!comparing)main.set('site',selected);
 if(!comparing)navFilters(p);
 if(view==='explore')dxSerialize(p);
 tpSave(p);teSave(p);
 if(navSection)p.set('section',navSection);
 if(range!=='3Y')p.set('range',range);
 if($('measureBrowser'))p.set('layout',measureMode);
 if(view==='cost'&&costBasis!=='overall')p.set('basis',costBasis);
 if(view==='overview'){
  if(lvMetric)p.set('focus',lvMetric);
  if(lvWindow!==lvDefault(lvMetric))p.set('windowFocus',lvWindow);
  const end=document.querySelector('[data-lv-period]')?.value;
  if(end!=null&&+end!==last(lvMetric)[0])p.set('focusDate',M[lvMetric].slots[+end][0]);
  if($('lvReleaseYear')?.selectedIndex>0)p.set('releaseDate',$('lvReleaseYear').value);
  if(lvSection)p.set('panel',lvSection);
  if(overviewSet!=='core')p.set('set',overviewSet);
  if($('strengths')){
   if(stScope!=='both')p.set('rank',stScope);
   if(stFilter!=='all')p.set('trend',stFilter);
   if(stYears!==1)p.set('years',stYears);
   if(stExpanded)p.set('expanded','1')
  }
 }
 if(!comparing&&cmPeerMode&&(view==='overview'||$('measureBrowser')||view==='highlights')){
  p.set('peers',cmPeerMode);
  if(cmPeerMode==='official')p.set('groupYear',cmFixedYear||cmYear)
 }
 if(view==='directory'){
  if(scope!=='Current')p.set('scope',scope);
  if($('sxMonth').value)p.set('snapshot',$('sxMonth').value)
 }
 if($('evSection')?.value)p.set('extract',$('evSection').value);
 for(const id of ['report','evBase','evPatient']){
  const el=$(id);
  if(el)p.set(id,el.value===''?'':navSurveyKey(navSurveys()[+el.value]))
 }
 if($('evShared')?.checked)p.set('shared','1');
 for(const el of document.querySelectorAll('select[data-custody]'))p.set(el.dataset.custody,el.value);
 if(includeDetail&&$('dialog').open&&$('modal').querySelector('.detailHero')){
  p.set('detail',detailKey);
  if(modalRange!=='All')p.set('window',modalRange)
 }
 url.hash=p;
 return url.href
}
// Restore values that affect the page structure before it renders.
function navOptions(p){
 tpRestore(p);teRestore(p);
 if(navRanges.includes(p.get('range')))range=p.get('range');
 if(['visual','table','trends'].includes(p.get('layout')))measureMode=p.get('layout');
 if(view==='cost'&&Object.hasOwn(costIds,p.get('basis')))costBasis=p.get('basis');
 if(view==='survey')report=Math.max(0,navSurveyIndex(p.get('report')));
 if(view!=='compare'){
  cmFixedYear='';
  if(['official','function','historical'].includes(p.get('peers')))cmUserMode=cmPeerMode=p.get('peers');
  if(p.has('groupYear')){
   cmSetup();
   if(cmYears.has(p.get('groupYear')))cmFixedYear=p.get('groupYear')
  }
 }
 if(view==='overview'){
  stReset();
  lvMetric=p.get('focus')||'';
  lvWindow=navRanges.includes(p.get('windowFocus'))?p.get('windowFocus'):lvDefault(lvMetric);
  lvFocusDate=p.get('focusDate')||'';
  lvReleaseSite=selected;lvReleaseDate=p.get('releaseDate')||'';
  lvSection=p.get('panel')||(p.has('set')?'figures':'');
  if(Object.hasOwn(readingSets,p.get('set')))overviewSet=p.get('set');
  if(Object.hasOwn(stScopes,p.get('rank')))stScope=p.get('rank');
  if(Object.hasOwn(stTrendText,p.get('trend'))||['sustained','risk','recovery','priority'].includes(p.get('trend')))stFilter=p.get('trend');
  stYears=p.get('years')==='3'?3:1;stExpanded=p.get('expanded')==='1'
 }
 if(view==='compare'){
  const section=p.get('section');
  lcPanel=section==='cmMatrix'?'measures':section==='cmTrajectory'?'trajectory':p.get('panel')||
   (p.has('q')||p.has('filter')?'measures':'benchmarks');
  ctInspected=cmSelection.includes(p.get('inspect'))?p.get('inspect'):'';
  ctView=Object.hasOwn(ctViews,p.get('trajectory'))?p.get('trajectory'):'trajectory';
  ctRank=Object.hasOwn(stScopes,p.get('rank'))?p.get('rank'):'both';
  ctYears=p.get('years')==='3'?3:1;
  ctAll=p.get('expandTrajectory')==='1';
  ctHidden=p.get('hideTrajectory')==='1';
  cmRule=p.get('rule')==='latest'?'latest':'shared';
  if(['values','peer','national','reference'].includes(p.get('display')))cmDisplay=p.get('display')
 }
}
// Validate the remaining filter values against choices for the restored site
// before generating rows or their CSV. Unknown or obsolete options fall back.
function navInputs(p){
 function choose(id,key,value=p.get(key)){
  const el=$(id);if(!el)return '';
  if(p.has(key)&&Array.from(el.options).some(o=>o.value===value))el.value=value;
  return el.value
 }
 if($('query'))term=$('query').value=p.get('q')||'';
 const publication=view==='reports'?(db.reports[selected]||[]).findIndex(r=>r.url===p.get('filter')):null;
 filter=choose('filter','filter',publication===null?p.get('filter'):String(publication));
 order=choose('sort','sort');
 if(view==='directory'){scope=choose('scope','scope');choose('sxMonth','snapshot')}
 if(view==='compare'&&$('cmCoverage'))cmCoverage=choose('cmCoverage','coverage');
 if(view==='reports')choose('evSection','extract');
 if($('evBase')){
  const key=p.get('evBase');
  choose('evBase','evBase',key?String(navSurveyIndex(key)):'');
  $('evShared').checked=p.get('shared')==='1'
 }
 if($('evPatient')){
  const i=navSurveyIndex(p.get('evPatient'));
  if(i>0)$('evExperience').innerHTML=evPatientView(i)
 }
 for(const el of document.querySelectorAll('select[data-custody]')){
  const id=el.dataset.custody,choice=p.get(id);
  if(choice!==el.value&&Array.from(el.options).some(o=>o.value===choice)){
   el.value=choice;
   el.closest('.custodyPanel').querySelector('.custodyBody').innerHTML=custodyBody(id,choice)
  }
 }
 tpSyncCustody();
 const result=Number(p.get('results'));
 if(Number.isSafeInteger(result)&&result>0&&$('results'))page=result-1;
}
function navRecord(replace=false){
 if(navRestoring)return;
 const href=navURL();
 if(href===location.href)return;
 const modal=$('dialog').open&&$('modal').querySelector('.detailHero');
 const parent=history.state?.detailParent;
 if(parent===href&&!replace){history.back();return}
 const state=modal?{detailParent:parent||(!replace?location.href:null)}:{};
 history[replace||parent&&modal?'replaceState':'pushState'](state,'',href)
}
function navRestore(event){
 // Returning from one measure leaves the calling control and scroll position intact.
 if(event&&location.href===navURL(false)){
  if($('dialog').open)$('dialog').close();
  return
 }
 navRestoring=true;navTyping=false;
 try{
  const p=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
  const name=p.get('page')||query.get('page'),site=p.get('site')||query.get('site');
  if(Object.hasOwn(A,site))selected=site;
  go(Object.hasOwn(pages,name)?name:'overview',name==='compare'?cmOpenLink():null,p);
  const section=p.has('strengths')?'strengths':p.get('section');
  if(view==='overview'&&lvSection&&!section)lvOpen(lvSection,true);
  if(section?.startsWith('jump-'))dxJump(section);
  if(view==='national'&&section?.startsWith('nat-')&&$(section)?.querySelector('details'))click('nationalItem',section.slice(4));
  if(['strengths','measureBrowser','cmMatrix','cmFocus','cmTrajectory'].includes(section)&&$(section)){
   tpReveal($(section));
   navSection=section;
   if(section==='strengths')stJump();else $(section).scrollIntoView({block:'start'})
  }
  for(const el of document.querySelectorAll('select[data-custody]')){
   if(el.dataset.custody===section){tpReveal(el);navSection=section;el.closest('.custodyPanel').scrollIntoView({block:'start'})}
  }
  const id=p.get('detail');
  if(Object.hasOwn(M,id)&&rows(id).length){
   modalRange=navRanges.includes(p.get('window'))?p.get('window'):'All';
   detail(id)
  }
 }finally{navRestoring=false}
 navRecord(true)
}
function navStart(){
 history.scrollRestoration='manual';
 // Document handlers have updated the selected site, rendered rows and export
 // before these events bubble to window. One typing session is one Back step.
 window.addEventListener('click',e=>{
  const act=e.target.closest('[data-act]')?.dataset.act;
  if(!act&&!e.target.closest('[data-ev-date],[data-ev-reset],[data-ev-focus]'))return;
  navTyping=false;
  if(['stJump','stFilter','stMore','obGroup'].includes(act))navSection='strengths';
  if(act==='jumpMeasures')navSection='measureBrowser';
  if(view==='national'&&['dxNational','nationalItem'].includes(act))navSection='nat-'+e.target.closest('[data-act]').dataset.v;
  if(act==='cmJump'||act==='cmDisplay')navSection='cmMatrix';
  if(['cmTop','cmMeasure','ctInspect','ctFocus'].includes(act))navSection='cmFocus';
  if(['ctView','ctBack','ctExpand','ctFold'].includes(act))navSection='cmTrajectory';
  if(['showSet','range','costBasis'].includes(act))navSection='';
  if(act!=='close')navRecord()
 });
 document.addEventListener('toggle',e=>{
  if(view!=='national'||!e.target.matches('.natItem')||!e.target.isConnected)return;
  const key=e.target.parentElement.id;
  if(e.target.open)navSection=key;else if(key===navSection)navSection='';
  navRecord(true)
 },true);
 window.addEventListener('change',e=>{
  if(e.target.matches('[data-lv-period],[data-tp-period]')){navSection='';navRecord();return}
  const id=e.target.id;
  if(e.target.matches('select[data-custody]')){navSection=e.target.dataset.custody;navRecord();return}
  if(!id||id==='query'||$('dialog').open)return;
  if(view==='national')navSection='';
  navTyping=false;
  if(['stScope','stYears','stPeers'].includes(id))navSection='strengths';
  if(view==='compare')navSection=['ctRank','ctYears'].includes(id)?'cmTrajectory':['cmCoverage','cmRule','filter'].includes(id)?'cmMatrix':'cmFocus';
  if($('measureBrowser')&&['sort','filter'].includes(id))navSection='measureBrowser';
  navRecord()
 });
 window.addEventListener('input',e=>{
  if(e.target.id!=='query')return;
  if(view==='national')navSection='';
  if(view==='compare')navSection='cmMatrix';
  if($('measureBrowser'))navSection='measureBrowser';
  navRecord(navTyping);navTyping=true
 });
 window.addEventListener('focusout',e=>{if(e.target.id==='query')navTyping=false});
 $('dialog').addEventListener('close',()=>{
  if(!$('dialog').open&&new URLSearchParams(location.hash.slice(1)).has('detail'))navRecord(!history.state?.detailParent)
 });
 window.addEventListener('popstate',navRestore);
 navRestore()
}

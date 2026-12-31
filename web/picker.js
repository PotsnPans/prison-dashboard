// Edit a local draft. Only applying calls the comparison dashboard.
function editComparisonSites(){
 const keys=Object.keys(A).sort(byName);
 let chosen=[...new Set(cmSites())].filter(k=>Object.hasOwn(A,k));
 const names=new Map(keys.map(k=>[k,norm(searchName(k))]));
 const scopeOptions=[['','All reporting units'],['Current','Current prisons & YOIs'],['Combined','Combined units'],['Historical','Historical units'],['STC','Secure training centre']];
 showModal('Choose comparison sites',`
  <div id="cpEditor">
   <div class="cpLayout">
    <div class="cpSearch">
     ${field('cpQuery','Search by prison, place or postcode')}
     <div class="cpFilter">
      <select id="cpScope" aria-label="Reporting unit type">${options(scopeOptions,'')}</select>
      <button type="button" id="cpSimilar" aria-pressed="false">${ico('Users')}Same function</button>
     </div>
     <div class="cpHeader"><span id="cpFound" role="status"></span><button type="button" class="textlink" id="cpReset">Reset filters</button></div>
     <div id="cpResults" role="group" aria-label="Matching sites"></div>
    </div>
    <section class="cpDraft">
     <div class="cpHeader"><h3 id="cpCount" aria-live="polite"></h3><button type="button" class="textlink" id="cpClear">Clear all</button></div>
     <div id="cpChips" aria-label="Selected sites. Use up and down to move between sites, left and right to choose an action." role="group"></div>
    <div class="cpPeers"><span id="cpHint"></span><button type="button" class="textlink" id="cpMoJ"></button><button type="button" class="textlink" id="cpAdd"></button></div>
    </section>
   </div>
   <div class="cpFooter">
    <small>Use the up arrow beside a site to make it the reference.</small>
    ${btn('close','Cancel','','btn')}
    <button type="button" id="cpApply" class="btn primary">${ico('Check')}Apply selection</button>
   </div>
  </div>`);
 const editor=$('cpEditor'),query=$('cpQuery'),scope=$('cpScope'),similar=$('cpSimilar');
 const list=$('cpResults'),chips=$('cpChips'),add=$('cpAdd'),apply=$('cpApply');
 const reference=()=>chosen[0],cohort=()=>reference()?cmCohort(reference()):'';
 const matching=()=>similar.getAttribute('aria-pressed')==='true';
 const toggleFilter=on=>similar.setAttribute('aria-pressed',String(on));
 const remainingPeers=()=>{
  const group=cohort();
  return group?keys.filter(k=>!chosen.includes(k)&&cmCohort(k)===group):[];
 };
 function results(){
  const q=norm(query.value),kind=scope.value,peer=matching()?cohort():'';
  const found=keys.filter(k=>(!kind||A[k].kind===kind)&&(!peer||cmCohort(k)===peer)&&has(names.get(k),q));
  const rank=k=>(q&&norm(A[k].name).startsWith(q)?0:5)+['Current','Combined','STC','Historical'].indexOf(A[k].kind);
  found.sort((a,b)=>rank(a)-rank(b));
  $('cpFound').textContent=found.length+' '+(found.length===1?'result':'results');
  $('cpReset').hidden=!kind&&!q&&!peer;
  list.innerHTML=found.map((k,i)=>{
   const s=A[k];
   const info=s.kind==='Current'?[s.district,s.postcode,s.cohort].filter(Boolean).join(' · '):s.kind==='STC'?'Secure training centre':s.kind+' reporting unit';
   return `<label class="cpOption"><input type="checkbox" value="${esc(k)}" ${chosen.includes(k)?'checked':''} tabindex="${i?-1:0}"><span><b>${esc(full(k))}</b><small>${esc(info)}</small></span></label>`;
  }).join('')||noData('No sites found','Try a different name or reset your filters.');
  list.scrollTop=0;
 }
 function draft(){
  $('cpCount').textContent=chosen.length+' selected';
  $('cpClear').disabled=apply.disabled=!chosen.length;
  chips.innerHTML=chosen.map((k,i)=>{
   const name=esc(full(k));
   const first=i===0;
   const promote=first?'':`<button type="button" tabindex="-1" data-promote="${esc(k)}" title="Make first" aria-label="Make ${name} first">${ico('ArrowUp')}</button>`;
   return `<div class="cpChip"><span>${first?'<small>Reference</small>':''}${name}</span>${promote}<button type="button" tabindex="${first?0:-1}" aria-label="Remove ${name}" title="Remove" data-remove="${esc(k)}">${ico('X')}</button></div>`;
  }).join('')||'<p class="cpEmpty">Choose a site to start. You can add more at any time.</p>';
  const first=reference(),group=cohort(),peers=remainingPeers();
  similar.disabled=!group;
  if(!group)toggleFilter(false);
  similar.title=group?'Same function as '+full(first):'Select a reference prison with a recorded function';
  $('cpHint').textContent=group?full(first)+' · '+A[first].cohort:first?'No comparable function recorded for this reference.':'Select a reference prison to find similar sites.';
  const official=(cmPickerGroups().get(first)||[]).filter(k=>!chosen.includes(k));
  $('cpMoJ').hidden=!cmPickerGroups().has(first);
  $('cpMoJ').disabled=!official.length;
  $('cpMoJ').textContent=official.length?'Add '+official.length+' MoJ comparator'+(official.length===1?'':'s'):'All MoJ comparators selected';
  add.hidden=!group;
  add.disabled=!peers.length;
  add.textContent=peers.length?'Add '+peers.length+' with the same function':'All same-function sites selected';
  for(const input of list.querySelectorAll('input'))input.checked=chosen.includes(input.value);
 }
 function update(next){
  const before=reference(),filtered=matching();
  chosen=[...new Set(next)].filter(k=>Object.hasOwn(A,k));
  draft();
  if(filtered&&reference()!==before){
   const focused=list.contains(document.activeElement),pos=list.scrollTop;
   results();
   list.scrollTop=pos;
   if(focused)(list.querySelector('input')||query).focus();
  }
 }
 query.addEventListener('input',results);
 scope.addEventListener('change',()=>{toggleFilter(false);results()});
 similar.onclick=()=>{toggleFilter(!matching());scope.value='';results()};
 $('cpReset').onclick=()=>{scope.value='';query.value='';toggleFilter(false);results();query.focus()};
 $('cpClear').onclick=()=>{update([]);query.focus()};
 $('cpMoJ').onclick=()=>{update(chosen.concat(cmPickerGroups().get(reference())||[]));apply.focus()};
 add.onclick=()=>{update(chosen.concat(remainingPeers()));apply.focus()};
 apply.onclick=()=>{
  if(!chosen.length)return;
  cmSaveSites([...chosen]);
  navSection='';
  navRecord();
  document.querySelector('[data-act=cmChoose]')?.focus()
 };
 list.addEventListener('change',e=>{
  const key=e.target.value;
  update(e.target.checked?chosen.concat(key):chosen.filter(k=>k!==key));
 });
 chips.onclick=e=>{
  const action=e.target.closest('button');
  if(!action)return;
  const {promote,remove}=action.dataset,index=chosen.indexOf(remove);
  if(promote){
   update([promote,...chosen.filter(k=>k!==promote)]);
   chips.scrollTop=0;
   chips.querySelector('[data-remove]')?.focus();
  }else if(index>=0){
   update(chosen.filter(k=>k!==remove));
   (chips.querySelectorAll('[data-remove]')[Math.min(index,chosen.length-1)]||query).focus();
  }
 };
 // Keep both long lists traversable without tabbing past every entry.
 chips.addEventListener('focusin',e=>{
  const was=chips.querySelector('button[tabindex="0"]');
  if(was)was.tabIndex=-1;
  e.target.tabIndex=0;
 });
 chips.addEventListener('keydown',e=>{
  const row=e.target.closest('.cpChip');
  if(!row||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  const dest=({ArrowUp:row.previousElementSibling,ArrowDown:row.nextElementSibling,ArrowLeft:row,ArrowRight:row,Home:chips.firstElementChild,End:chips.lastElementChild})[e.key];
  if(!dest)return;
  const promote=e.key==='ArrowLeft'||(e.key!=='ArrowRight'&&e.target.hasAttribute('data-promote'));
  (dest.querySelector(promote?'[data-promote]':'[data-remove]')||dest.querySelector('button')).focus();
 });
 list.addEventListener('focusin',e=>{
  if(e.target.type!=='checkbox')return;
  const was=list.querySelector('input[tabindex="0"]');
  if(was)was.tabIndex=-1;
  e.target.tabIndex=0;
 });
 editor.addEventListener('keydown',e=>{
  if(e.isComposing)return;
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();apply.click();return}
  if(e.target!==query&&!list.contains(e.target))return;
  const fields=[...list.querySelectorAll('input')];
  if(!fields.length)return;
  if(e.key==='Enter'){e.preventDefault();(e.target===query?fields[0]:e.target).click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();
  const pos=fields.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
  (pos<0?query:fields[Math.min(pos,fields.length-1)]).focus();
 });
 draft();results();query.focus();
}

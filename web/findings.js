const stQuadrants={
 sustained:['Sustained strengths','Favourable and improving','strength','better'],
 risk:['Emerging risks','Favourable but worsening','strength','worse'],
 recovery:['Positive recovery','Behind and improving','improve','better'],
 priority:['Priority concerns','Behind and worsening','improve','worse']
};
function stQuadrant(x){
 return Object.keys(stQuadrants).find(k=>stQuadrants[k][2]===x.side&&stQuadrants[k][3]===x.trend)
}
function stTrajectory(items){
 const cells=Object.entries(stQuadrants).map(([key,[label,desc]])=>{
  const matches=items.filter(x=>stQuadrant(x)===key);
  const top=matches.slice(0,2).map(x=>esc(stLabel(x.id))).join(' · ');
  return `<button type="button" data-act="stFilter" data-v="${key}" aria-pressed="${stFilter===key}" ${matches.length?'':'disabled'}>
   <span><b>${label}</b><strong>${matches.length}</strong></span>
   <span>${desc}</span><small>${top||'No measures in this group'}${matches.length>2?' +'+(matches.length-2):''}</small>
   </button>`
 }).join('');
 const other=items.filter(x=>!stQuadrant(x)).length;
 return `<section class="stTrajectory" aria-label="Performance trajectory"><h3>Performance trajectory</h3>
 <p>Current position against ${stScope==='both'?'both averages':stScope==='peer'?'similar prisons':'the national average'} and change over ${stYears===1?'one year':'three years'}. Select a group to see the measures.</p>
 <div>${cells}</div><p>${other?other+' of '+items.length+' measures have mixed, level or incomplete comparisons. Select All to include them. ':''}Change uses two dates and may include reversals in between.</p></section>`
}
function stEvidence(x){
 const {id,t,row,value,peer,national,old,reason,trend}=x;
 const source=readingSource(id,row);
 const result=readable(fmt(id,value)),before=old?readingSource(id,old):null;
 const ref=s=>s.sheet+' · '+s.url;
 const group=(name,stats,state)=>num(stats.value)?
  name+' · '+cmWords[state]+' against mean '+readable(fmt(id,stats.value))+', median '+readable(fmt(id,stats.median))+' ('+stats.n+' of '+stats.possible+' reporting, '+cmContextCount(id,value,stats)+').':
  name+' · No comparable average ('+stats.n+' of '+stats.possible+' reporting).';
 const lines=[
  full(selected)+' · '+stLabel(id)+' · '+readable(cmLabel(id,t)),
  result+' · '+cmRuleText(id)+'. '+stLabels[x.side]+' against '+stScopes[stScope].toLowerCase()+'.',
  group(cmBenchmarkLabel(id,t),peer,x.p),
  peer.contributors.length?'Reporting peers · '+peer.contributors.map(full).join(', '):'',
  group('England and Wales',national,x.n),
  'Averages give each reporting site equal weight.',
  old?stTrendText[trend]+' from '+readable(fmt(id,old[1]))+' in '+readable(labelPeriod(id,old))+' ('+cmGap(id,value,old[1])+').':
    'No '+stYears+'-year comparison · '+reason+'.',
  'Source · '+ref(source),before?'Earlier result · '+ref(before):'',
  'Peer source · '+cmPeerSource(id,t),
  ...readingEditions(id,t).filter(s=>s.url!==source.url).map(s=>'Other benchmark source · '+ref(s))
 ];
 return lines.filter(Boolean).join('\n')
}
async function stCopy(id){
 const x=stResults().find(x=>x.id===id);
 if(!x)return;
 const text=stEvidence(x),status=$('stCopied');
 try{
  await navigator.clipboard.writeText(text);
  status.textContent='Copied '+stLabel(id)+' with sources';
  setTimeout(()=>{status.textContent=''},5000)
 }catch{
  showModal('Copy finding','<p class="note">Select and copy this finding with its supporting figures and sources.</p><textarea readonly id="findingCopy" aria-label="Finding and sources">'+esc(text)+'</textarea>',true);
  $('findingCopy').select()
 }
}

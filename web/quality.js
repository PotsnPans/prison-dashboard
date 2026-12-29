// Keep the original workbook per establishment while aligning equivalent Table 21 windows.
// The compressed source stays unchanged so the archive and revision history remain auditable.
function canonicalPeriods(){
 for(const id of ['wf_sickness','wf_lost','wf_average_staff']){
  const metric=M[id];if(!metric)continue;
  const slots=metric.slots,chosen=new Map();
  const identity=s=>JSON.stringify([s[0],s[1],s[3]]);
  const newer=(a,b)=>F[a[2]][2]>F[b[2]][2];
  for(const s of slots){
   const key=identity(s);
   if(!chosen.has(key)||newer(s,chosen.get(key)))chosen.set(key,s)
  }
  if(chosen.size===slots.length)continue;
  metric.slots=[...chosen.values()];
  const indices=new Map([...chosen.keys()].map((key,i)=>[key,i]));
  for(const series of Object.values(B)){
   if(!series[id])continue;
   const aligned=new Map();
   for(const row of series[id]){
    const source=slots[row[0]],index=indices.get(identity(source)),prior=aligned.get(index);
    if(!prior||newer(source,prior.sourceSlot)){
     row.sourceSlot=source;row[0]=index;aligned.set(index,row)
    }
   }
   series[id]=[...aligned.values()].sort((a,b)=>a[0]-b[0])
  }
 }
}
function currentReturn(id,k=selected){
 const r=last(id,k);
 return !!r&&slot(id,r)[0]===M[id].slots.at(-1)[0]
}
function pastReturn(id,k=selected){
 return A[k].kind==='Current'&&!!last(id,k)&&!currentReturn(id,k)
}
function returnHistory(ids){
 if(A[selected].kind!=='Current')return '';
 const units=Object.keys(db.related).filter(k=>A[k]?.kind==='Combined'&&db.related[k].includes(selected));
 const past=[],joint=[];
 for(const id of ids){
  if(!M[id]||currentReturn(id))continue;
  const r=last(id);
  if(num(r?.[1]))past.push(btn('detail',esc(M[id].label)+' · '+fmt(id,r[1])+' · '+labelPeriod(id,r),'','textlink',id));
  for(const k of units){
   const q=last(id,k);
   if(currentReturn(id,k)&&num(q[1]))joint.push(btn('jointDetail',esc(full(k))+' · '+esc(M[id].label)+' · '+fmt(id,q[1])+' · '+labelPeriod(id,q),'','textlink',k+'|'+id))
  }
 }
 if(!past.length&&!joint.length)return '';
 return `<div class="reportHistory">${joint.length?'<strong>Reported jointly</strong> · These results cover the whole unit. '+joint.join(' '):''}
 ${past.length?'<details><summary>Historical figures for '+esc(full(selected))+' · superseded returns</summary>'+past.join(' ')+'</details>':''}</div>`
}
const transitionCosts={
 dartmoor:'Dartmoor ceased custodial operations in summer 2024.',
 cookhamwood:'Cookham Wood moved from youth to adult custody during 2024–25.',
 hollesleythebay:'Hollesley Bay and Warren Hill moved to joint management in 2024–25.',
 hollesleywarrenhill:'Hollesley Bay and Warren Hill moved to joint management in 2024–25.'
};
function costCaution(id,t,keys=[selected],national=null){
 if(!id.startsWith('perf_cost')||M[id].slots[t]?.[0]!=='2025-03-31')return '';
 const unusual=['dartmoor','cookhamwood'];
 const site=keys.filter(k=>Object.hasOwn(transitionCosts,k)).map(k=>transitionCosts[k]);
 let note=[...new Set(site)].join(' ');
 if(keys.some(k=>unusual.includes(k)))note+=' Fixed costs continued while prisoner numbers fell, distorting unit costs.';
 if(id==='perf_cost_prisoner'&&national&&unusual.every(k=>national.contributors.includes(k))){
  const others=cmGroupStats(id,cmDataFor(id)[t],cmCurrent.filter(k=>!unusual.includes(k)));
  note+=' Closure at Dartmoor and the change of role at Cookham Wood affected the average. Excluding those two sites gives '+fmt(id,others.value)+' across '+others.n+' sites. The main figure includes both.'
 }
 return note?`<p class="cmNotice">${esc(note.trim())} <a href="${esc(sourceUrl(M[id].slots[t][2]))}" target="_blank" rel="noopener">Workbook notes · Notes_to_T3</a></p>`:''
}
function readingSource(id,row){
 const s=slot(id,row),f=F[s[2]];
 return {url:f[7],sheet:s[3],publication:f[5],date:f[2]}
}
function readingEditions(id,t){
 const files=new Map();
 for(const row of cmDataFor(id)[t].values()){
  const src=readingSource(id,row);
  files.set(src.url,src)
 }
 return [...files.values()]
}
function editionNote(id,t){
 if(!['wf_sickness','wf_lost','wf_average_staff'].includes(id))return '';
 const editions=readingEditions(id,t);
 if(editions.length<2)return '';
 return `<p class="cmHelp">One return per reporting prison. Individual returns come from the latest available edition for each site. Joint units are excluded from the averages. ${editions.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.sheet)} · ${dateText(s.date)}</a>`).join(' · ')}</p>`
}

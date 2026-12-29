
// All comparisons use a published slot, never the last figure independently for each site.
let cmSelection=[],cmActive='',cmPeriodIndex=null,cmRule='shared',cmDisplay='values',cmSort='chosen',cmPeerMode='',cmTable=[];
const cmData=new Map(),cmGroups=new Map();
const cmYears=new Map();
let cmFixedYear='',cmAutomatic=true;
function cmStarters(k){
 return cmUnique([k,...(cmOfficial.get(k)||cmGroups.get(cmCohort(k))||[])]).slice(0,3)
}
let cmCurrent=[],cmOfficial=new Map(),cmPeerSlot,cmYear;
const cmUnique=keys=>[...new Set(keys.filter(k=>typeof k==='string'&&Object.hasOwn(A,k)))];
function cmSites(){return [...cmSelection]}
function cmCohort(k){
 const a=A[k];
 return a?.kind==='Current'&&a.cohort?a.cohort.toLowerCase().split(/, | & /).map(x=>x.trim()).sort().join('|'):''
}
function cmSetup(){
 if(cmCurrent.length){
  cmPeerMode=cmUserMode||(cmOfficial.has(selected)?'official':'function');
  return
 }
 cmCurrent=Object.keys(A).filter(k=>A[k].kind==='Current');
 for(const k of cmCurrent){
  const key=cmCohort(k);
  if(key){if(!cmGroups.has(key))cmGroups.set(key,[]);cmGroups.get(key).push(k)}
 }
 const slots=M.perf_peers.slots;
 for(const [t,s] of slots.entries()){
 const groups=new Map();
 cmYears.set(s[1],{groups,t,year:s[1]});
 const entries=cmCurrent.map(k=>[k,rows('perf_peers',k).find(q=>q[0]===t)]).filter(([,q])=>q);
 const lookup=new Map();
 for(const [k,row] of entries){
  const label=norm(row[2]);
  lookup.set(label,lookup.has(label)?null:k)
 }
 for(const [k,row] of entries){
  if(typeof row[1]!=='string'||emptySymbols[row[1]])continue;
  const mapped=row[1].split(',').map(n=>lookup.get(norm(n)));
  // A changed label requires review. Never quietly drop an unrecognised comparator.
  if(mapped.every(Boolean)&&!mapped.includes(k))groups.set(k,cmUnique(mapped))
 }
 }
 cmPeerSlot=slots.at(-1);cmYear=cmPeerSlot[1];cmOfficial=cmYears.get(cmYear).groups;
 let saved=[];
 try{const list=JSON.parse(get('cmSites'));if(Array.isArray(list))saved=cmUnique(list)}catch{}
 cmAutomatic=!saved.length;
 cmSelection=cmAutomatic?cmStarters(selected):saved;
 cmPeerMode=cmUserMode||(cmOfficial.has(selected)?'official':'function');
}
let cmUserMode=['official','function','historical'].includes(get('cmPeers'))?get('cmPeers'):'';
function cmOpenResult(id,other){
 cmSetup();
 cmActive=id;
 if(cmAutomatic)cmSelection=cmStarters(selected);
 if(other)cmAutomatic=false;
 cmSelection=cmUnique([selected,other,...cmSelection]);
 go('compare',last(id)?.[0]);
 if($('cmFocus')){navSection='cmFocus';$('cmFocus').scrollIntoView({block:'start'});$('cmMetric')?.focus({preventScroll:true});navRecord(true)}
}
function cmSync(){
 cmSetup();
 if(cmAutomatic&&cmSelection[0]!==selected)cmSelection=cmStarters(selected);
 if(cmSelection[0]!==selected){
  const rest=cmSelection.includes(selected)?cmSelection:cmSelection.slice(1);
  cmSelection=cmUnique([selected,...rest]);
  cmPeriodIndex=null
 }
 if(!cmAutomatic)set('cmSites',JSON.stringify(cmSelection))
}
function cmSaveSites(keys){
 cmSetup();
 const list=cmUnique(keys);
 if(!list.length)return;
 if($('dialog').open)$('dialog').close();
 cmAutomatic=false;cmSelection=list;selected=list[0];compare=list[1]||compare;
 set('site',selected);set('compare',compare);set('cmSites',JSON.stringify(list));
 if(view!=='compare')cmPeriodIndex=null;
 page=0;filter='';term='';
 if(view!=='compare')go('compare');else render()
}
function cmGroupYear(id,t){
 if(cmPeerMode==='function')return 'October 2026';
 if(cmPeerMode!=='historical'||!M[id]?.slots[t])return cmFixedYear||cmYear;
 return cmHistoricalYear(id,t)
}
function cmPeerSource(id,t){
 if(cmPeerMode==='function')return 'October 2026 register';
 const info=cmYears.get(cmGroupYear(id,t));
 return info?readingSource('perf_peers',[info.t]).url:'Group unavailable'
}
function cmPeerOptions(){
 return [['official','Fixed peer group · '+(cmFixedYear||cmYear)],['historical','Peers at the time'],['function','Same function · register']]
}
function cmPeerKeys(k,id,t){
 if(cmPeerMode!=='function')return cmYears.get(cmGroupYear(id,t))?.groups.get(k)||[];
 return (cmGroups.get(cmCohort(k))||[]).filter(p=>p!==k)
}
function cmCategory(id){return ['rating','rank'].includes(M[id].unit)}
function cmDataFor(id){
 if(cmData.has(id))return cmData.get(id);
 const index=M[id].slots.map(()=>new Map());
 for(const k of Object.keys(A)){
  for(const row of rows(id,k)){
   if(!handover(id,row,k))index[row[0]].set(k,row)
  }
 }
 cmData.set(id,index);
 return index
}
function cmEventLog(id){return /event log may omit|only prisons with recorded deaths/i.test(M[id].note)}
function cmGroupStats(id,map,units){
 const contributors=[],values=[],bins=[0,0,0,0];
 let sum=0;
 for(const k of units){
  const v=map.get(k)?.[1];if(!num(v))continue;
  contributors.push(k);values.push(v);sum+=v;
  if(Number.isInteger(v)&&v>=1&&v<=4)bins[v-1]++
 }
 const n=contributors.length;
 // Where an event log omits sites without a record, averaging just listed sites is misleading.
 const reason=id.startsWith('op_')?'Operational counts':/^wf_(survey|hmip)_/.test(id)?'Separate visits':cmEventLog(id)&&n<units.length?'Incomplete log':'';
 const incomplete=!!reason,usable=n>=2&&!incomplete;
 values.sort((a,b)=>a-b);
 const median=usable&&!cmCategory(id)?(values[Math.floor((n-1)/2)]+values[Math.floor(n/2)])/2:null;
 const grades=usable&&M[id].unit==='rating'&&bins.reduce((a,b)=>a+b,0)===n;
 return {n,possible:units.length,contributors,incomplete,reason,bins,values,median,value:usable&&!cmCategory(id)?sum/n:null,
   grades,band:grades?cmMiddle(bins,n):null}
}
function cmPeriod(id,t,keys){
 const map=cmDataFor(id)[t],national=cmGroupStats(id,map,cmCurrent);
 const records=keys.map(k=>{
  const row=map.get(k)||null;
  return {k,row,value:num(row?.[1])?row[1]:null,peer:cmGroupStats(id,map,cmPeerKeys(k,id,t))}
 });
 return {id,t,records,national,reported:records.filter(r=>num(r.value)).length}
}
function cmTimes(id,keys){
 const slots=cmDataFor(id),times=[];
 for(let t=slots.length-1;t>=0;t--){
  let n=0;
  for(const k of keys)if(num(slots[t].get(k)?.[1]))n++;
  if(n)times.push([t,n])
 }
 return times
}
function cmMakeTable(keys){
 const ids=new Set();
 for(const k of keys)for(const id of Object.keys(B[k]||{})){
  if(!id.startsWith('reoff_')&&!['text','date'].includes(M[id].unit))ids.add(id)
 }
 const priority=['saf_assault_rate','saf_youth_assault_rate','saf_crowding','perf_rating','perf_housed','perf_employment_6m','wf_sickness','perf_activity','occupancy','wf_gap','perf_cost_prisoner','population','operational_capacity'];
 const items=[];
 for(const id of ids){
  const times=cmTimes(id,keys);if(!times.length)continue;
  const shared=times.find(([,n])=>n===keys.length);
  const pick=cmRule==='shared'&&shared?shared:times[0];
  const t=id===cmActive&&times.some(([t])=>t===cmPeriodIndex)?cmPeriodIndex:pick[0];
  items.push({...cmPeriod(id,t,keys),times,latest:times[0][0],shared:shared?.[0]})
 }
 const weight=x=>priority.includes(x.id)?priority.indexOf(x.id):100;
 return items.sort((a,b)=>Number(b.reported===keys.length)-Number(a.reported===keys.length)||weight(a)-weight(b)||M[a.id].group.localeCompare(M[b.id].group)||M[a.id].label.localeCompare(M[b.id].label))
}
function cmLabel(id,t){return labelPeriod(id,[t])}
function cmOfficialFigure(id,t){
 const [day,p]=M[id].slots[t],estate=db.estate;
 if(id==='occupancy'&&estate?.date===day&&estate.capacity>0){
  return {value:100*estate.population/estate.capacity,source:estate.url,label:'Estate occupancy after the operating margin'}
 }
 if(id==='saf_crowding'){
  const series=db.national?.crowding2;
  const r=series?.rows.find(row=>row[0].replace('–','-')===p.replace('–','-'));
  if(num(r?.[2]))return {value:r[2]*100,source:series.api,label:'Prisoners in crowded accommodation across the estate'}
 }
}

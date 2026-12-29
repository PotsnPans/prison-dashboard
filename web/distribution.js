// Direction-adjusted, using the same rounded comparison as the verdict labels.
function cmPosition(id,value,stats){
 const direction=cmDirection(id);
 if(!direction||!num(value)||!num(stats.median))return null;
 const key=n=>Math.sign(n)*Math.round(Math.abs(n)*100+1e-9),target=key(value);
 const boundary=upper=>{
  let lo=0,hi=stats.values.length;
  while(lo<hi){
   const i=(lo+hi)>>1,v=key(stats.values[i]);
   if(v<target||(upper&&v===target))lo=i+1;else hi=i
  }
  return lo
 };
 const left=boundary(false),right=boundary(true),ties=right-left;
 const better=direction===1?stats.n-right:left;
 return {better,ties,percentile:+(100*(stats.n-better-ties/2)/stats.n).toFixed(1)}
}
function cmContextCount(id,v,stats){
 const pos=cmPosition(id,v,stats);
 return pos?pos.better+' of '+stats.n+' '+(cmDirection(id)===1?'higher':'lower'):''
}
function cmDistribution(item){
 const {id,national,records}=item,first=records[0];
 if(!num(national.median))return '';
 const spread=(name,stats)=>{
  if(!num(stats.median))return '';
  const values=stats.values,lo=Math.min(values[0],first.value??Infinity),hi=Math.max(values.at(-1),first.value??-Infinity);
  const x=v=>hi===lo?150:5+290*(v-lo)/(hi-lo);
  const bins=Array(30).fill(0);
  for(const v of values)bins[Math.min(29,Math.floor((x(v)-5)/290*30))]++;
  const peak=Math.max(...bins);
  const bars=bins.map((n,i)=>n?`<rect x="${5+i*290/30}" width="8" y="${43-35*n/peak}" height="${35*n/peak}" rx="1"/>`:'').join('');
  const pin=(n,key)=>num(n)?`<path class="${key}" d="M${x(n)} 3v41"/>`:'';
  const count=cmContextCount(id,first.value,stats),pos=cmPosition(id,first.value,stats);
  const caption=`${name} · ${stats.n} reporting · mean ${fmt(id,stats.value)} · median ${fmt(id,stats.median)}. Range ${fmt(id,values[0])} to ${fmt(id,values.at(-1))}. ${count}`;
  return `<div><div class="distTitle"><b>${name}</b><span>Median <strong>${fmt(id,stats.median)}</strong></span></div>
   <svg viewBox="0 0 300 46" preserveAspectRatio="none" role="img" aria-label="${esc(readable(caption))}">${bars}${pin(stats.value,'dMean')}${pin(stats.median,'dMedian')}${pin(first.value,'dSite')}</svg>
   <div class="distRange"><span>${fmt(id,lo,true)}</span><span>${fmt(id,hi,true)}</span></div>
   <small>${pos?count+' · Performance percentile '+number(pos.percentile,1):stats.n+' sites reporting · Mean '+fmt(id,stats.value)}</small></div>`
 };
 const minority=cmStatus(id,first.value,national)==='better'&&cmPosition(id,first.value,national)?.better>national.n/2;
 return `<div class="distPanel">
 <div class="distLegend"><b>Distribution · ${esc(full(first.k))}</b><span class="dSite">Site</span><span class="dMean">Mean</span><span class="dMedian">Median</span></div>
 <div class="distGrid">${spread('Similar prisons',first.peer)}${spread('England &amp; Wales',national)}</div>
 ${minority?'<p class="cmNotice">This result beats the national mean, but most reporting sites recorded a more favourable result.</p>':''}
 </div>`
}
function cmMethod(id,t){
 if(cmPeerMode==='function')return 'The group uses the same combination of functions in the October 2026 register, held fixed across periods.';
 const year=cmGroupYear(id,t),info=cmYears.get(year);
 const basis=cmPeerMode==='historical'?'The group comes from the financial year in which the reporting period ends.':'The named group stays fixed across reporting periods.';
 return basis+' '+(info?cmSource('perf_peers',info.t,'MoJ comparators · '+year):'No MoJ group list is available for '+esc(year)+'.')
}
function cmChanges(k,id,t){
 if(cmPeerMode==='function')return '';
 const chosen=cmYears.get(cmGroupYear(id,t)),anchor=cmYears.get(cmYear);
 if(!chosen?.groups.has(k))return 'No named group for '+cmGroupYear(id,t);
 const other=chosen===anchor?(cmYears.get(cmHistoricalYear(id,t))||[...cmYears.values()].at(-2)):anchor;
 const ref=other===chosen?[...cmYears.values()].at(-2):other;
 if(!ref?.groups.has(k))return '';
 const role=year=>rows('perf_function',k).find(r=>slot('perf_function',r)[1]===year)?.[1];
 const diff=[];
 if([...chosen.groups.get(k)].sort().join()!==[...ref.groups.get(k)].sort().join())diff.push('Peer list differs');
 if(role(chosen.year)&&role(ref.year)&&role(chosen.year)!==role(ref.year))diff.push('Prison function differs');
 return diff.length?diff.join(' · ')+' vs '+ref.year:''
}
function cmHistoricalYear(id,t){
 const day=M[id].slots[t][0],start=+day.slice(0,4)-Number(+day.slice(5,7)<=3);
 return start+'–'+String(start+1).slice(-2)
}
function cmPickerGroups(){
 const item=cmTable.find(x=>x.id===cmActive);
 if(!item||cmPeerMode==='function')return cmOfficial;
 return cmYears.get(cmGroupYear(item.id,item.t))?.groups||new Map()
}

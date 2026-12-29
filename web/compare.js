// Read the directory against one bulletin at a time, or each unit's last return.
function siteDirectory(){
 const dates=M.population.slots.slice().reverse().map(([d,p])=>[d,p]);
 const pick=(id,label,choices,v)=>'<label><span>'+label+'</span><select id="'+id+'" aria-label="'+label+'">'+options(choices,v)+'</select></label>';
 return '<div class="titlebar"><div><h1>Establishments</h1><p class="meta">England and Wales · October 2026 register</p></div>'+btn('go','Back to site','','btn','overview')+'</div>'+
 '<section class="panel sxDirectory"><div class="sxSearch">'+field('query','Name, district, postcode or operator',term)+
 pick('scope','Reporting unit',[['Current','Prisons & YOIs'],['Combined','Combined units'],['Historical','Historical units'],['STC','Secure training centre'],['','All reporting units']],scope)+
 pick('filter','Location',[['','All locations'],['England','England'],['Wales','Wales']],filter)+
 pick('sxMonth','Population snapshot',[['','Latest by site'],...dates],'')+
 pick('sort','Sort directory',[['','Name A–Z'],['population','Largest population'],['occupancy','Highest occupancy'],['operational_capacity','Largest capacity'],['above','Most above uncrowded level']],order)+
 '</div><div id="results"></div></section>';
}

function siteDirectoryRows(){
 const d=$('sxMonth')?.value||'';
 const filters=k=>(!scope||A[k].kind===scope)&&(!filter||A[k].country===filter)&&has(searchName(k),term);
 const sites=Object.keys(A).filter(filters).sort(byName).map(k=>{
  const r=d?rows('population',k).find(q=>slot('population',q)[0]===d):last('population',k),day=slot('population',r)[0];
  const line={k,r,day};
  for(const id of ['population','operational_capacity','in_use_cna','occupancy','above']){
   const q=day&&(d?rows(id,k).find(a=>slot(id,a)[0]===day):last(id,k));
   const v=q&&slot(id,q)[0]===day?q[1]:null;
   line[id]=num(v)?v:null;
  }
  return line;
 });
 if(order)sites.sort((a,b)=>(b[order]??-Infinity)-(a[order]??-Infinity));
 rowsExport=[['Establishment','Type','Location','Country','Operator','Period','Population','Operational capacity','Occupancy (%)','Uncrowded capacity','Population minus uncrowded capacity','Source URL'],...sites.map(l=>{
  const a=A[l.k];return [a.name,a.kind,a.district,a.country,a.operator,l.day,l.population,l.operational_capacity,l.occupancy,l.in_use_cna,l.above,l.r?F[slot('population',l.r)[2]][5]:''];
 })];
 const count=sites.filter(l=>l.population!==null).length;
 const desc=d?'Population on '+dateText(d):'Most recent population by site';
 const explanation=(scope==='Historical'||scope==='Combined'?'Historical and combined units may lack a registered location. ':'')+'Occupancy uses operational capacity. The last column compares population with in-use uncrowded capacity. A dash indicates unavailable or inapplicable data.';
 function renderLine(l){
  const a=A[l.k],info=[a.district,a.country,sector(a)].filter(Boolean).join(' · ');
  const gap=l.above===null?'—':l.above===0?'At level':number(Math.abs(l.above))+(l.above>0?' above':' below');
  const at=d?dateText(d):period('population',l.r);
  return '<button type="button" class="sxUnit" data-act="switch" data-v="'+l.k+'">'+
   '<span class="sxWho"><strong>'+esc(full(l.k))+'</strong><small>'+esc(info)+'</small></span>'+
   '<span class="sxDate">'+at+'</span>'+
   '<span><small>Population</small>'+fmt('population',l.population,true)+'</span>'+
   '<span><small>Operational</small>'+fmt('operational_capacity',l.operational_capacity,true)+'</span>'+
   '<span class="sxPct"><small>Occupancy</small>'+fmt('occupancy',l.occupancy,true)+'</span>'+
   '<span class="sxBalance '+(l.above>0?'sxAbove':'')+'"><small>Against uncrowded level</small>'+gap+'</span></button>';
 }
 const summary='<div class="sxCount"><h2>'+desc+'</h2><span aria-live="polite">'+count+' of '+sites.length+' matching units with figures</span></div>';
 $('results').innerHTML=summary+'<p class="sxHelp">'+explanation+'</p>'+paginate(sites,list=>list.length?
 '<div class="sxUnits"><div class="sxUnit sxColumn" aria-hidden="true"><span>Establishment</span><span>Period</span><span>Population</span><span>Operational<br>capacity</span><span>Occupancy</span><span>Against<br>uncrowded level</span></div>'+list.map(renderLine).join('')+'</div>':
 noData('No matching establishments','Try another name or change the reporting unit or location.'));
}
document.addEventListener('change',e=>{
 if(view==='directory'&&e.target.id==='sxMonth'){page=0;siteDirectoryRows();syncButton();}
});

// Match one period per measure. Keep assessment categories separate from quantities.
function sxCategory(id){return ['rank','rating'].includes(M[id].unit)}
function sxReading(id,v){
 if(id==='perf_rating')return number(v)+' · '+status(v);
 if(id.startsWith('wf_hmip_')&&Number.isInteger(v)&&v>0&&v<=4)return v+' · '+['','Poor','Not sufficiently good','Reasonably good','Good'][v];
 if(M[id].unit==='rating')return number(v,2)+' / 4';
 if(M[id].unit==='rank')return 'Rank '+number(v);
 return fmt(id,v);
}
function sxGap(id,x,y,verbose=false){
 const d=+(x-y).toFixed(5),u=M[id].unit;
 if(sxCategory(id))return d===0?'Same '+u:'Different '+(u==='rank'?'ranks':'ratings');
 if(!d)return 'Equal';
 const mag=Math.abs(d);
 const value=u==='%'?number(mag,mag<.01?5:2)+(verbose?(mag===1?' percentage point':' percentage points'):' pp'):
  (u==='£'?'£':'')+number(mag,mag<.01?5:2)+(['FTE','hours','days','months','places','people','per 1,000','per 100','per person','per 100,000 days'].includes(u)?' '+esc(u):'');
 return verbose?value+(d>0?' higher':' lower'):(d>0?'+':'−')+value;
}
function sxChoice(id,k,r,which){
 const a=A[k],facts=[a.cohort||a.kind,sector(a)].filter(Boolean).join(' · ');
 const button=btn(which?'findOther':'find',esc(full(k))+ico('ChevronDown'),'','sxPick','', 'Change '+(which?'second':'first')+' site, '+full(k));
 return '<div class="sxPlace"><div class="sxOverline">'+(which?'Second':'First')+' site</div>'+button+'<small>'+esc(facts)+'</small>'+
 (r?'<div class="sxResult">'+sxReading(id,r[1])+'</div><a class="sxLink" target="_blank" rel="noopener" href="'+esc(F[slot(id,r)[2]][5])+'">Source publication '+ico('ExternalLink')+'</a>':'')+'</div>';
}
function sxTrend(id){
 if(sxCategory(id)||displayMode(id)!=='trend'||displayMode(id,compare)!=='trend')return '';
 const dates=new Set(rows(id,compare).filter(q=>num(q[1])&&!handover(id,q,compare)).map(q=>slot(id,q)[0]));
 const count=rows(id).filter(q=>num(q[1])&&!handover(id,q,selected)&&dates.has(slot(id,q)[0])).length;
 if(count<3)return '';
 const names=[[id,full(selected),selected],[id,full(compare),compare]];
 return '<details class="sxTrend" '+(sxExpanded===id?'open':'')+'><summary>Historical trend</summary><div class="between row">'+legend(names)+segment(range)+'</div>'+chart(id,names,range)+'<p class="sxHelp">Each line shows the available history. Only paired periods are used for the comparison above.</p></details>';
}
let sxExpanded='';
document.addEventListener('toggle',e=>{
 if(view==='compare'&&e.target.matches?.('.sxTrend')&&e.target.isConnected){
  sxExpanded=e.target.open?order:'';
  if(e.target.open)redraw();
 }
},true);
function siteComparison(){
 const ids=shared(),groups=[...new Set(ids.map(id=>M[id].group))].sort();
 if(!ids.includes(order))order=ids.includes('occupancy')?'occupancy':ids[0]||'';
 const pair=order?matched(order):[];
 const head='<div class="titlebar"><div><h1>Compare sites</h1><p class="meta">Each measure uses its most recent shared reporting period.</p></div>'+btn('go','Back to overview','','btn','overview')+'</div>';
 const pick=order?'<div class="sxMetric"><label><span class="sxOverline">Measure</span><select id="sort" aria-label="Comparison measure">'+options([...ids].sort((a,b)=>M[a].label.localeCompare(M[b].label)).map(id=>[id,M[id].label]),order)+'</select></label><span class="sxCommon">'+period(order,pair[0])+'</span></div>':'';
 const sites='<div class="sxPair">'+sxChoice(order,selected,pair[0],false)+iconbtn('swap','Repeat2','Swap establishments')+sxChoice(order,compare,pair[1],true)+'</div>';
 if(!pair.length)return head+'<section class="panel sxCompare">'+sites+noData('No shared numerical periods','Choose another site to compare, or check whether the results were published for a joint unit.')+'</section>';
 const gap=sxGap(order,pair[0][1],pair[1][1],true);
 const diff='<div class="sxVerdict"><span>'+esc(full(selected))+' compared with '+esc(full(compare))+'</span><strong>'+gap+'</strong></div>';
 const why='<div class="sxDefine"><p>'+esc(M[order].note)+'</p>'+btn('detail','First site history','FileText','textlink',order)+'</div>';
 const table='<section class="panel sxList">'+miniHead('Shared measures','Select any measure for the comparison above. Differences show the first site minus the second. One pp is one percentage point.')+
  '<p class="sxHelp">Prison functions, sizes and populations differ. Reoffending by releasing prison cannot measure the prison’s effectiveness and is excluded.</p>'+tableFilters(groups,filter)+'<div id="results"></div></section>';
 return head+'<section class="panel graphpanel sxCompare">'+pick+sites+diff+why+sxTrend(order)+'</section>'+table;
}
function siteCompareRows(){
 const ids=shared().filter(id=>(!filter||M[id].group===filter)&&has(M[id].label+' '+M[id].group,term));
 const lines=ids.map(id=>[id,...matched(id)]);
 rowsExport=[['Measure','Period','Date','Unit',full(selected),full(compare),'First minus second','Source 1','Source 2','Difference unit','Source URL 1','Source URL 2'],...lines.map(([id,a,b])=>{
  const af=F[slot(id,a)[2]],bf=F[slot(id,b)[2]],m=M[id];
  return [m.label,slot(id,a)[1],slot(id,a)[0],m.unit,a[1],b[1],sxCategory(id)?'':+(a[1]-b[1]).toFixed(5),af[0],bf[0],sxCategory(id)?'':m.unit==='%'?'pp':m.unit,af[5],bf[5]];
 })];
 const place=esc(prettify(selected)),other=esc(prettify(compare));
 const header='<div aria-hidden="true" class="sxCompareLine sxColumn"><span>Measure and period</span><span>'+place+'</span><span>'+other+'</span><span>Difference</span></div>';
 const line=([id,a,b])=>'<button type="button" data-act="compareMetric" data-v="'+id+'" class="sxCompareLine '+(id===order?'sxChosen':'')+'"><span><strong>'+esc(M[id].label)+'</strong><small>'+esc(M[id].group)+' · '+period(id,a)+'</small></span><span><small>'+place+'</small>'+sxReading(id,a[1])+'</span><span><small>'+other+'</small>'+sxReading(id,b[1])+'</span><span><small>Difference</small>'+sxGap(id,a[1],b[1])+'</span></button>';
 $('results').innerHTML='<p class="sxMatches" aria-live="polite">'+number(lines.length)+' shared '+(lines.length===1?'measure':'measures')+'</p>'+paginate(lines,list=>list.length?header+list.map(line).join(''):noData('No matching measures','Try another search or topic.'));
}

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

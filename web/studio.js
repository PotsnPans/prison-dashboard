// Operations workspace. The overview is a compact entry point to the existing
// histories, sources, comparisons and performance assessment.
function obHeader(dark){
 const title=view==='overview'||['national','compare','directory','library'].includes(view)?'':`<div class="crumb"><strong>${esc(pages[view][1])}</strong></div>`;
 const links=[['directory','Establishments'],['compare','Compare sites'],['national','National data'],['library','Sources']];
 const current=view==='compare'||view==='national'?view:['library','sources','freshness'].includes(view)?'library':'directory';
 const menu=links.filter(([k])=>k!=='national'||db.national).map(([k,t])=>btn('go',t,'','obTab'+(current===k?' on':''),k)).join('');
 return `${iconbtn('mobile','Menu','Open menu')}${btn('go','Debriefed','','obLogo','overview','Debriefed overview')}
 <div class="obTabs">${menu}</div>${title}
 <div class="obTools"><div class="obSearch">
 ${btn('find','','Search','obFind','','Find an establishment')}
 ${btn('go','<span>Search data or prisons</span>','FileSearch','dxLaunch','explore','Find measures and evidence')}
 ${btn('find','<kbd>/</kbd>','','obKey','','Find an establishment with /')}</div>
 ${iconbtn('go','Star','Highlights','highlights')}${iconbtn('about','CircleHelp','About the data')}
 ${iconbtn('theme','Settings2',dark?'Use light theme':'Use dark theme')}
 ${view==='overview'?'':btn('export','<span>Export CSV</span>','Download','btn','','Export this view as CSV')}</div>`
}
function obTitle(){
 const site=A[selected],where=site.hmpps_region==='London Group'&&site.country==='England'?'London, England':site.district?[site.district,site.country].filter(Boolean).join(', '):site.kind+' reporting unit';
 const meta=[where,site.operator?sector(site):'',site.cohort?.replace(' & Resettlement',' & resettlement')||''].filter(Boolean);
 return `<div class="between pageTitle"><div><h1><button type="button" data-act="find" title="Change establishment">${esc(full(selected))}${ico('ChevronDown')}</button></h1>
 ${btn('profile',meta.map(esc).join(' &nbsp; / &nbsp; '),'MapPin','meta','','Open site details · '+full(selected))}</div>
 <div class="row"><button type="button" class="row status" data-act="go" data-v="freshness"><i class="dots ${checkLabel().startsWith('Checked')?'mint':''}"></i> ${esc(checkLabel())}</button>
 ${btn('export','Export CSV','Download','btn') }${btn('go','Compare sites','GitCompareArrows','btn fill','compare')}</div></div>`
}
function obPlot(key,values,col,width,height,lo,hi,left,top){
 const nums=values.filter(num);
 if(nums.length<2)return '';
 lo=lo??Math.min(...nums);hi=hi??Math.max(...nums);
 if(lo===hi){lo-=1;hi+=1}
 const pts=values.map((v,i)=>num(v)?[i*width/(values.length-1)+left,top+height-height*(v-lo)/(hi-lo)]:null);
 let svg=`<defs><linearGradient id="${key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.32"/><stop offset="1" stop-color="${col}" stop-opacity="0.01"/></linearGradient></defs>`;
 let segment=[];
 for(const [i,p] of pts.entries()){
  if(!p)continue;
  segment.push(p);
  if(pts[i+1])continue;
  const path='M'+segment.map(pair=>pair.join(',')).join(' L');
  svg+=`<path d="${path}V${top+height}H${segment[0][0]}Z" fill="url(#${key})"/><path d="${path}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${col}" stroke="var(--obStroke)" stroke-width="1.6"/>`;
  segment=[]
 }
 return svg
}
function obHistory(id,n){
 const series=rows(id),end=series.at(-1),bySlot=new Map(series.map(r=>[r[0],r]));
 const start=Math.max(0,end[0]-n+1);
 return Array.from({length:end[0]-start+1},(_,i)=>{
  const t=start+i,r=bySlot.get(t);
  return [t,r&&comparable(id,r,end)&&num(r[1])?r[1]:null]
 })
}
function obTiles(young){
 const tiles=[
  ['population','Users','Population','var(--blue)'],
  [young?'saf_youth_assault_rate':'saf_assault_rate','Shield','Assault rate','var(--mint)'],
  ['wf_gap','BriefcaseBusiness','Officer staffing','var(--amber)'],
  ['wf_sickness','Activity','Sickness','var(--purple)'],
  ['operational_capacity','BedDouble','Capacity','var(--amber)'],
  ['occupancy','Users','Occupancy','var(--purple)']
 ].filter(([id])=>currentReturn(id)&&num(last(id)?.[1])).slice(0,4);
 if(!tiles.length)return '';
 return '<div class="tiles">'+tiles.map(([id,icon,name,col])=>{
  const r=last(id),gap=id==='wf_gap',value=r[1],old=stEarlier(id,r,1).old;
  const unit=gap?'FTE':id==='wf_sickness'?'days':id.includes('assault_rate')?young?'/ 100':'/ 1,000':id==='operational_capacity'?'places':id==='occupancy'?'%':'';
  const diff=old?+(value-old[1]).toFixed(2):null;
  const msg=gap?(value<0?'Below plan':value>0?'Above plan':'On plan'):!old?'No yearly comparison':diff===0?'No yearly change':number(Math.abs(diff),2)+(id==='wf_sickness'?' days':id==='occupancy'?' pp':'')+' in a year';
  const arrow=gap?'CircleAlert':!diff?'Minus':diff<0?'ArrowDownRight':'ArrowUpRight';
  const display=(value<0?'−':gap&&value>0?'+':'')+number(Math.abs(value),2);
  const values=obHistory(id,gap?12:young&&id.includes('youth')?5:13).map(q=>q[1]);
  return `<button type="button" class="card tile" data-act="detail" data-v="${id}" style="--color:${col}" title="${esc(M[id].label)} · History and source">
   <span class="row top">${ico(icon)} ${name}<span class="push">${labelPeriod(id,r)}</span></span>
   <strong>${display} <small>${unit}</small></strong><span class="sm">${ico(arrow)} ${diff&&!gap?'<span class="obSr">'+(diff<0?'Down':'Up')+'</span>':''}${msg}</span>
   <svg class="trend" aria-hidden="true" viewBox="0 0 108 52" width="108" height="52">${obPlot('spark'+id,values,col,100,40,undefined,undefined,1,5)}</svg></button>`
 }).join('')+'</div>'
}

function obChart(young,items){
 const id=young?'saf_youth_assault_rate':'saf_assault_rate',item=items.find(x=>x.id===id);
 if(!currentReturn(id)||!num(last(id)?.[1]))return '';
 const series=obHistory(id,range==='All'?M[id].slots.length:(young?4:12)*parseInt(range));
 const values=series.map(q=>q[1]),nums=values.filter(num);
 if(nums.length<2)return `<section class="card obGraph"><div class="between"><h2>Assault rate</h2>${segment(range)}</div><p>Too few returns for a trend in this window.</p>${btn('detail','View the full history','History','btn',id)}</section>`;
 const refs=[['Peers',item?.peer.value,'var(--amber)'],['National',item?.national.value,'var(--obNational)']].filter(q=>num(q[1]));
 const all=nums.concat(refs.map(q=>q[1])),low=Math.min(...all),high=Math.max(...all);
 const raw=Math.max(1,(high-low)/4),pow=10**Math.floor(Math.log10(raw)),step=[1,1.5,2,2.5,3,4,5,10].map(n=>n*pow).find(n=>n>=raw)||raw;
 const lo=Math.floor(low/step)*step,hi=Math.max(lo+step,Math.ceil(high/step)*step);
 const y=n=>12+155*(hi-n)/(hi-lo);
 const ticks=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>hi-step*i);
 const xs=[...new Set(Array.from({length:Math.min(7,series.length)},(_,i)=>Math.min(series.length-1,Math.round(series.length*i/Math.min(6,series.length-1)))))];
 const title='Assaults per '+(young?'100 young people':'1,000 prisoners');
 const short=s=>s.replace(/(19|20)(\d{2})$/,'$2'),end=values.at(-1);
 const axis=xs.map((idx,i)=>`<text class="obTick${i}" x="${i===xs.length-1?774:42+731*idx/(series.length-1)}" y="193" text-anchor="${i===0?'start':i===xs.length-1?'end':'middle'}">${short(period(id,series[idx]))}</text>`).join('');
 return `<section class="card obGraph"><div class="between"><h2>${btn('detail',title,'','',id)}</h2><div class="tabs">${['1Y','3Y','5Y','All'].map(t=>`<button type="button" data-act="range" data-v="${t}" aria-pressed="${t===range}" class="${range===t?'active':''}">${t}</button>`).join('')}</div></div>
 <div class="row legend"><span><i></i>${esc(A[selected].name)} · rolling year</span>
 ${refs.map(([name,v,c])=>`<span><i style="border-top:2px dashed ${c}"></i>${name} ${number(v,2)}</span>`).join('')}
 ${refs.length?`<span class="push muted">Benchmarks at ${period(id,last(id))}</span>`:''}</div>
 <div class="obHistory" tabindex="0" role="slider" aria-label="${title} · use arrow keys to explore dates" aria-valuemin="0" aria-valuemax="${series.length-1}" aria-valuenow="${series.length-1}" aria-valuetext="${labelPeriod(id,last(id))} · ${number(end,2)}" data-series="${id}" data-start="${series[0][0]}">
 <svg class="lineplot" viewBox="0 0 790 203" preserveAspectRatio="none" aria-hidden="true" font-size="13" fill="var(--muted)">
 ${ticks.map(n=>`<path d="M42 ${y(n)}H773" stroke="var(--hair)"/><text x="0" y="${y(n)+4}">${number(n,2)}</text>`).join('')}${axis}
 ${refs.map(([,v,c])=>`<path d="M42 ${y(v)}H773" stroke="${c}" stroke-width="1.4" stroke-dasharray="6 5"/>`).join('')}
 ${obPlot('obMain',values,'var(--mint)',731,155,lo,hi,42,12)}
 <circle cx="773" cy="${y(end)}" r="9" fill="var(--obGlow)"/><text text-anchor="end" x="776" y="${y(end)<44?y(end)+21:y(end)-16}" font-weight="600" fill="var(--mint)">${number(end,2)}</text></svg>
 <output hidden></output></div></section>`
}
function obCursor(el,index){
 const id=el.dataset.series,max=+el.getAttribute('aria-valuemax'),n=Math.max(0,Math.min(max,Math.round(index)));
 const t=+el.dataset.start+n,r=rows(id).find(q=>q[0]===t)||[t,null],out=el.querySelector('output');
 const text=labelPeriod(id,r)+' · '+(num(r[1])?number(r[1],2):'No return');
 el.setAttribute('aria-valuenow',n);el.setAttribute('aria-valuetext',text);
 out.hidden=false;out.textContent=text;
 out.style.left=(42+731*n/max)/790*100+'%';
 out.style.transform='translateX(-'+n/max*100+'%)'
}
document.addEventListener('pointermove',e=>{
 const el=e.target.closest('.obHistory');if(!el)return;
 const b=el.getBoundingClientRect();obCursor(el,((e.clientX-b.left)/b.width*790-42)/731*+el.getAttribute('aria-valuemax'))
});
for(const event of ['focusout','pointerout'])document.addEventListener(event,e=>{
 const el=e.target.closest('.obHistory');if(el&&!el.contains(e.relatedTarget))el.querySelector('output').hidden=true
});
document.addEventListener('keydown',e=>{
 const el=e.target.closest('.obHistory');if(!el)return;
 const i=+el.getAttribute('aria-valuenow'),n=({ArrowLeft:i-1,ArrowDown:i-1,ArrowUp:i+1,ArrowRight:i+1,Home:0,End:+el.getAttribute('aria-valuemax')})[e.key];
 if(num(n)){e.preventDefault();obCursor(el,n)}
 if(e.key==='Escape')el.querySelector('output').hidden=true
});
function obHeat(){
 const metrics=[['saf_assaults_month','All assaults'],['saf_staff_month','On staff'],['saf_prisoner_month','Between prisoners'],['saf_harm_month','Self-harm']];
 const id=metrics[0][0],slots=M[id].slots.slice(-12);
 if(!metrics.some(([k])=>rows(k).some(r=>slot(k,r)[0]>=slots[0][0]&&num(r[1]))))return '';
 const band=metrics.map(([key,name])=>{
  const map=new Map(rows(key).map(r=>[slot(key,r)[0],r[1]])),values=slots.map(s=>map.get(s[0])),numbers=values.filter(num);
  const min=Math.min(...numbers),max=Math.max(...numbers);
  return `<div>${name}</div>`+values.map((v,i)=>{
   const light=num(v)?19+33*(v-min)/(max-min||1):0;
   const text=num(v)?number(v):'—',label=name+' · '+slots[i][1]+' · '+(num(v)?text:symbolLabel(key,v)||'No return');
   return `<button type="button" class="cell" data-act="detail" data-v="${key}" aria-label="${esc(label)}" title="${esc(label)}" style="${light?'background:hsl(205 61% '+light+'%)':''}">${text}</button>`
  }).join('')
 }).join('');
 return `<section class="card obHeat"><div class="between"><h2>Monthly incidents</h2>${btn('obCalendar',esc(slots[0][1])+' – '+esc(slots.at(-1)[1])+' '+ico('ChevronDown'),'CalendarDays','sm muted row','','Explore monthly safety incidents')}</div>
 <div class="obHeatScroll"><div class="heat"><div></div>${slots.map(s=>'<div class="mo">'+esc(s[1].split(' ')[0])+'</div>').join('')}${band}</div></div>
 <div class="between legendend"><span>Colours compare months within each row. Assault categories overlap.${band.includes('>—<')?' A dash means missing or withheld.':''}</span><span class="scale">Fewer &nbsp; ${[19,28,37,46,52].map(v=>`<i style="background:hsl(205 61% ${v}%)"></i>`).join(' ')} &nbsp; More</span></div></section>`
}

function obBench(items,young){
 const names=young?{saf_youth_assault_rate:'Assault rate',saf_youth_staff_rate:'On staff',saf_youth_peer_rate:'On peers',saf_youth_harm_rate:'Self-harm rate'}:
 {saf_crowding:'Crowding',saf_assault_rate:'Assault rate',perf_harm:'Self-harm rate',wf_sickness:'Sickness days'};
 const shortlist=Object.keys(names).map(id=>items.find(x=>x.id===id)).filter(Boolean);
 const lines=[...shortlist,...items.filter(x=>!shortlist.includes(x))].slice(0,4);
 return `<section class="card"><div class="between"><h2>Benchmark check</h2>${iconbtn('obGroup','ArrowUpRight','See all benchmarks','all')}</div><div class="muted sm space">Latest results against the same reporting period</div>
 <div class="bench head"><div>Measure</div><div>Site</div><div>Peers</div><div>National</div></div>
 ${lines.map(x=>{
  const {id,side,peer,national,value}=x;
  const tone=({strength:'mint',mixed:'amber',improve:'pink',partial:'muted'})[side];
  const amount=v=>num(v)?number(v,2)+(M[id].unit==='%'?'%':''):'—';
  const label=stLabel(id)+' · '+readable(labelPeriod(id,x.row))+' · '+stLabels[side]+' · Site '+fmt(id,value)+' · Peers '+amount(peer.value)+' · National '+amount(national.value);
  return `<button type="button" class="bench" data-act="dxMetric" data-v="${id}" title="${esc(label)}" aria-label="${esc(label)}"><div>${esc(names[id]||stLabel(id))}</div><b style="color:var(--${tone})">${amount(value)}</b><span>${amount(peer.value)}</span><span>${amount(national.value)}</span></button>`
 }).join('')}
 <div class="tagline"><span><i class="dots mint"></i>Better than both</span><span><i class="dots" style="color:var(--amber)"></i>Mixed</span><span><i class="dots" style="color:var(--pink)"></i>Worse than both</span></div></section>`
}
function obTrajectory(items){
 const matches=k=>items.filter(x=>stQuadrant(x)===k);
 const list=['priority','recovery','sustained','risk'].sort((a,b)=>Number(!!matches(b).length)-Number(!!matches(a).length));
 const lastKey=list.pop(),n=matches(lastKey).length;
 const short={saf_crowding:'Crowding',perf_housed:'First-night housing'};
 const cards=list.map(key=>{
  const rows=matches(key),count=rows.length;
  const text=rows.slice(0,2).map(({id},i)=>{
   const word=short[id]||stLabel(id);return i?word[0].toLowerCase()+word.slice(1):word
  }).join(', ')+(count>2?' and '+(count-2)+' more':'');
  const label=key==='sustained'&&count===1?'Sustained strength':ctBands[key][0];
  return `<button type="button" data-act="obGroup" data-v="${key}" class="trendrow ${key}"><span class="box">${count}</span><span><b>${label}</b><span class="sm">${esc(text||'No measures in this group')}</span></span>${ico('ChevronRight')}</button>`
 }).join('');
 return `<section class="card obTraj"><div class="between"><h2>Performance trajectory</h2>
 <label class="obYears">${stYears} year${stYears===1?'':'s'} ${ico('ChevronDown')}<select id="obYears" aria-label="Trajectory period">${options([[1,'1 year'],[3,'3 years']],stYears)}</select></label></div>
 ${cards}<div class="between more">${btn('obGroup',n+' '+ctBands[lastKey][0].toLowerCase(),'','muted',lastKey)}
 <button type="button" class="mint" data-act="obGroup" data-v="all">See all ${items.length} measures ${ico('ArrowRight')}</button></div></section>`
}
function obPanels(){
 const young=A[selected].cohort==='Children',items=stResults(selected,'both',stYears);
 const left=obChart(young,items)+(young?'':obHeat());
 const right=items.length?obBench(items,young)+obTrajectory(items):'';
 return obTiles(young)+(left||right?`<div class="cols">${left?'<div class="left">'+left+'</div>':''}${right?'<div class="right">'+right+'</div>':''}</div>`:'')
}
function obOverview(){
 return `<div class="ob">${obTitle()}${freshnessWarning()}${jointNote()}${A[selected].kind==='Current'?'<div id="obPanels">'+obPanels()+'</div>':''}</div>
 <div class="between obJump"><div class="row">${btn('profile','Site details','Info','btn')}${btn('stJump','Strengths','ArrowDown','btn')}${btn('go','All measures','Table2','btn','all')}</div><strong>Overview</strong></div>`
}
function obRefresh(){
 if($('obPanels'))$('obPanels').innerHTML=obPanels()
}
function obGroup(key){
 stScope='both';stFilter=key;stExpanded=false;
 stRefresh('#stScope');stJump();navSection='strengths'
}
document.addEventListener('change',e=>{
 if(e.target.id!=='obYears')return;
 stYears=+e.target.value;stFilter='all';stExpanded=false;
 stRefresh('#stYears');obRefresh();$('obYears').focus({preventScroll:true})
});

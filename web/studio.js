// Linked views use published measures and a separate time window from the topic charts.
let lvMetric='',lvWindow='1Y',lvSection='',lvFocusDate='';
function obHeader(dark){
 const title=['overview','national','compare','directory','library'].includes(view)?'':`<div class="crumb"><strong>${esc(pages[view][1])}</strong></div>`;
 const links=[['directory','Establishments'],['national','England &amp; Wales'],['library','Data catalogue']];
 const current=view==='national'?view:['library','sources','freshness'].includes(view)?'library':'directory';
 const menu=links.filter(([k])=>k!=='national'||db.national).map(([k,t])=>btn('go',t,'','obTab'+(current===k?' on':''),k)).join('');
 return `${iconbtn('mobile','Menu','Open menu')}${btn('go','Debriefed','','obLogo','overview','Debriefed overview')}
 <div class="obTabs">${menu}</div>${title}
 <div class="obTools"><div class="obSearch">
 ${btn('find','','Search','obFind','','Find an establishment')}
 ${btn('go','<span>Search data or prisons</span>','FileSearch','dxLaunch','explore','Find measures and evidence')}
 ${btn('find','<kbd>/</kbd>','','obKey','','Find an establishment with /')}</div>
 ${iconbtn('go','Star','Highlights','highlights')}<i></i>${iconbtn('about','CircleHelp','About the data')}
 ${iconbtn('theme','Settings2',dark?'Use light theme':'Use dark theme')}
 ${view==='overview'?'':btn('export','<span>Export CSV</span>','Download','btn','','Export this view as CSV')}</div>`
}
function lvTopics(){
 const topicKeys=['overview',...navGroups[1].slice(1).map(item=>item[0]).filter(k=>k!=='reports'),'all'];
 const active=view==='reports'?'inspections':view;
 const links=topicKeys.map(k=>`<button type="button" data-act="go" data-v="${k}"${active===k?' aria-current="page"':''}>${k==='all'?ico('Table2'):''}${esc(k==='inspections'?'Inspections':pages[k][1])}</button>`);
 const reports=active==='inspections'?`<div class="row lvInspection">${btn('go','Inspection scores','ClipboardCheck','btn'+(view==='inspections'?' primary':''),'inspections')}${btn('go','Inspection reports','FileText','btn'+(view==='reports'?' primary':''),'reports')}</div>`:'';
 return '<nav class="lvTopics" aria-label="Establishment topics">'+links.join('')+'</nav>'+reports
}
function lvPlaceNav(){
 if(view==='compare'||view==='national')return;
 if(view!=='overview'){
  const title=$('main').querySelector('.titlebar');
  if(title)title.insertAdjacentHTML('afterend',lvTopics());
  else $('main').insertAdjacentHTML('afterbegin',lvTopics())
 }
 const bar=$('main').querySelector('.lvTopics'),current=bar?.querySelector('[aria-current]');
 if(current)bar.scrollLeft=current.offsetLeft-(bar.clientWidth-current.offsetWidth)/2
}
function obTitle(){
 const site=A[selected],where=site.hmpps_region==='London Group'&&site.country==='England'?'London, England':site.district?[site.district,site.country].filter(Boolean).join(', '):site.kind+' reporting unit';
 const meta=[where,site.operator?sector(site):'',site.cohort?.replace(' & Resettlement',' & resettlement')||''].filter(Boolean);
 return `<div class="between pageTitle"><div><h1><button type="button" data-act="find" title="Change establishment">${esc(full(selected))}${ico('ChevronDown')}</button></h1>
 ${btn('profile',meta.map(esc).join('<span class="dot"></span>'),'MapPin','meta','','Open site details · '+full(selected))}</div>
 <div class="row"><button type="button" class="row status" data-act="go" data-v="freshness"><i class="dots ${checkLabel().startsWith('Checked')?'ok':''}"></i> ${esc(checkLabel())}</button>
 ${btn('export','Export CSV','Download','btn')}${btn('go','Compare sites','GitCompareArrows','btn fill','compare')}</div></div>`
}
function obPlot(key,values,col,width,height,lo,hi,left,top,breaks){
 const nums=values.filter(num);
 if(nums.length<2)return '';
 lo=lo??Math.min(...nums);hi=hi??Math.max(...nums);
 if(lo===hi){lo-=1;hi+=1}
 const pts=values.map((v,i)=>num(v)?[i*width/(values.length-1)+left,top+height-height*(v-lo)/(hi-lo)]:null);
 let svg=`<defs><linearGradient id="${key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0.18"/><stop offset="1" stop-color="${col}" stop-opacity="0.01"/></linearGradient></defs>`;
 let segment=[];
 for(const [i,p] of pts.entries()){
  if(!p)continue;
  segment.push(p);
  if(pts[i+1]&&!breaks.has(i+1))continue;
  const path='M'+segment.map(pair=>pair.join(',')).join(' L');
  svg+=`<path d="${path}V${top+height}H${segment[0][0]}Z" fill="url(#${key})"/><path d="${path}" fill="none" stroke="${col}" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${p[0]}" cy="${p[1]}" r="3.4" fill="${col}" stroke="var(--obStroke)" stroke-width="1.6"/>`;
  segment=[]
 }
 return svg
}
function obHistory(id,n){
 const series=rows(id),end=series.at(-1),bySlot=new Map(series.map(r=>[r[0],r]));
 const start=Math.max(0,end[0]-n+1);
 return Array.from({length:end[0]-start+1},(_,i)=>{
  const t=start+i,r=bySlot.get(t);
  return [t,num(r?.[1])?r[1]:null]
 })
}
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
   return `<button type="button" class="cell" data-act="detail" data-v="${key}" aria-label="${esc(label)}" title="${esc(label)}" style="${light?'background:hsl(210 31% '+light+'%)':''}">${text}</button>`
  }).join('')
 }).join('');
 return `<section class="card obHeat"><div class="between"><h2>Monthly incidents</h2>${btn('obCalendar',esc(slots[0][1])+' – '+esc(slots.at(-1)[1])+' '+ico('ChevronDown'),'CalendarDays','sm muted row','','Explore monthly safety incidents')}</div>
 <div class="obHeatScroll"><div class="heat"><div></div>${slots.map(s=>'<div class="mo">'+esc(s[1].split(' ')[0])+'</div>').join('')}${band}</div></div>
 <div class="between legendend"><span>Colours compare months within each row. Assault categories overlap.${band.includes('>—<')?' A dash means missing or withheld.':''}</span><span class="scale">Fewer &nbsp; ${[19,28,37,46,52].map(v=>`<i style="background:hsl(210 31% ${v}%)"></i>`).join(' ')} &nbsp; More</span></div></section>`
}

function lvTiles(young){
 const show=id=>currentReturn(id)&&num(last(id)?.[1]);
 const staff=show('wf_adjusted')?'wf_adjusted':'wf_gap';
 return [
  ['population','Users','Population',''],
  [young?'saf_youth_assault_rate':'saf_assault_rate','ShieldCheck','Assault rate',young?'/ 100':'/ 1,000'],
  [staff,'BriefcaseBusiness',staff==='wf_gap'?'Staffing gap':'Officer staffing','FTE'],
  ...young?[]:[['saf_crowding','BedDouble','Crowding','%']],
  ['wf_sickness','Activity','Sickness','days'],
  ['operational_capacity','BedDouble','Capacity','places'],
  ['occupancy','Users','Occupancy','%']
 ].filter(([id])=>show(id)).slice(0,5)
}
function lvTile([id,icon,name,unit]){
 const r=last(id),value=r[1],old=stEarlier(id,r,1).old;
 const diff=old?+(value-old[1]).toFixed(2):null;
 const staffed=['wf_adjusted','wf_gap'].includes(id),gap=staffed&&last('wf_gap');
 const plan=gap&&num(gap[1])&&slot('wf_gap',gap)[0]===slot(id,r)[0];
 const pct=unit==='%';
 const msg=plan?(gap[1]===0?'On plan':number(Math.abs(gap[1]),2)+(gap[1]<0?' below plan':' above plan')):
 !old?'No yearly comparison':diff===0?'No yearly change':number(Math.abs(diff),2)+(id==='wf_sickness'?' days':pct?' pp':'')+' in a year';
 const arrow=plan?(gap[1]<0?'CircleAlert':'CircleCheck'):!diff?'Minus':diff<0?'ArrowDownRight':'ArrowUpRight';
 const warn=plan?gap[1]<0:id==='saf_crowding'&&diff>0;
 const display=(value<0?'−':id==='wf_gap'&&value>0?'+':'')+number(Math.abs(value),2)+(pct?'%':'');
 const history=obHistory(id,13),values=history.map(q=>q[1]),breaks=new Set();
 // Leave a visible gap between periods that use different reporting definitions.
 history.forEach((r,i)=>{if(i&&!comparable(id,history[i-1],r))breaks.add(i)});
 return `<button type="button" class="tile${warn?' warn':''}" data-act="lvMetric" data-v="${id}" aria-controls="lvDetail" aria-pressed="${id===lvMetric}" title="${esc(M[id].label)} · Show trend and breakdown">
  <span class="row top">${ico(icon)} ${name}<span class="push">${labelPeriod(id,r)}</span></span>
  <strong>${display}${unit&&!pct?' <small>'+unit+'</small>':''}</strong><span class="sm">${ico(arrow)} ${diff&&!plan?'<span class="obSr">'+(diff<0?'Down':'Up')+'</span>':''}${msg}</span>
  <svg class="trend" aria-hidden="true" viewBox="0 0 76 40" width="76" height="40">${obPlot('spark'+id,values,'var(--tone)',65,30,undefined,undefined,5,5,breaks)}</svg></button>`
}
function lvDefault(id){
 return id==='saf_crowding'?'5Y':id==='population'||id==='operational_capacity'||id==='occupancy'?'1Y':'3Y'
}
function obPanels(){
 const young=A[selected].cohort==='Children',items=stResults(selected,'both',stYears),tiles=lvTiles(young);
 if(!tiles.some(([key])=>key===lvMetric)){
  lvMetric=tiles[0]?.[0]||'';lvWindow=lvDefault(lvMetric)
 }
 const panels=tiles.length?`<div class="tiles" style="--tiles:${tiles.length}" role="group" aria-label="Select a headline to update the chart">${tiles.map(lvTile).join('')}</div>
 <div id="lvDetail" aria-live="polite">${lvFocus(lvMetric,lvWindow,items)}</div>`:'';
 return panels+lvResults(items)
}
function obRefresh(){
 if($('obPanels'))$('obPanels').innerHTML=obPanels()
}
function lvChange(act,v){
 const strip=$('obPanels');
 if(!strip||!strip.querySelector('[data-act="'+act+'"][data-v="'+CSS.escape(v)+'"]'))return;
 if(act==='lvMetric'){
  if(lvMetric===v)return;
  lvMetric=v;lvWindow=lvDefault(v);lvFocusDate='';
  for(const b of strip.querySelectorAll('.tile'))b.setAttribute('aria-pressed',String(b.dataset.v===lvMetric))
 }else lvWindow=v;
 navSection='';
 $('lvDetail').innerHTML=lvFocus(lvMetric,lvWindow,stResults(selected,'both',stYears));
 if(act==='lvRange')strip.querySelector('[data-act=lvRange][aria-pressed=true]')?.focus({preventScroll:true})
}
function obOverview(){
 return `<div class="ob">${obTitle()}${lvTopics()}${freshnessWarning()}${jointNote()}${A[selected].kind==='Current'?'<div id="obPanels">'+obPanels()+'</div>':''}</div>`
}
function obGroup(key){
 stScope='both';stFilter=key;stExpanded=false;
 stRefresh('#stScope');stJump();navSection='strengths'
}

// Keep the existing deep links and reports. Only one supporting section is open at a time.
function lvMore(groups){
 const present=groups.filter(([, ,html])=>html);
 if(!present.length)return '';
 if(!present.some(([key])=>key===lvSection))lvSection='';
 if(!lvSection&&(A[selected].kind!=='Current'||!lvMetric))lvSection=present.find(([key])=>key==='figures')?.[0]||present[0][0];
 const links=present.map(([key,name])=>`<button type="button" data-act="lvSection" data-v="${key}" aria-expanded="${key===lvSection}" aria-controls="lv-${key}">${esc(name)}${ico('ChevronDown')}</button>`).join('');
 return `<div class="between obJump"><div class="row">${links}</div><strong>Overview</strong></div>`+
 present.map(([key,name,html])=>`<div class="lvExtra" id="lv-${key}" aria-label="${esc(name)}" role="region"${key===lvSection?'':' hidden'}>${html}</div>`).join('')
}
function lvOpen(section,scroll=false){
 const area=$('lv-'+section);
 lvSection=area?section:'';
 for(const el of document.querySelectorAll('.lvExtra'))el.hidden=el!==area;
 for(const el of document.querySelectorAll('.obJump [data-act=lvSection]'))el.setAttribute('aria-expanded',String(el.dataset.v===lvSection));
 if(area){
  redraw();
  if(scroll)document.querySelector('.obJump').scrollIntoView({block:'start'})
 }
}
function lvReveal(el){
 const panel=el?.closest('.lvExtra');
 if(panel?.hidden)lvOpen(panel.id.slice(3))
}

'use strict';
let db,A,M,F,B,selected,view='overview',compare,scope='Current',range='3Y',term='',filter='',order='',page=0,detailKey,report=0,rowsExport=[],modalExport=[],placeMode='',graphDefs=[],graphId=0,modalRange='All';
const $=id=>document.getElementById(id),ico=n=>icons[n]||'', esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), number=(n,precision=1)=>n.toLocaleString('en-GB',{maximumFractionDigits:precision}), num=x=>typeof x==='number'&&Number.isFinite(x);
const get=k=>{try{return localStorage.getItem('prisons.v1.'+k)}catch{return null}}, set=(k,v)=>{try{localStorage.setItem('prisons.v1.'+k,v)}catch{}};
const dateText=d=>d?new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):'Date unavailable';
const navGroups=[
['Workspace',['overview','Overview','LayoutDashboard'],['explore','Find data','FileSearch'],['national','England & Wales','Scale'],['directory','Establishments','Building2'],['compare','Compare sites','GitCompareArrows'],['highlights','Highlights','Star']],
['Analysis',['population','Population','Users','Population'],['safety','Safety & security','ShieldCheck','Safety','Security'],['workforce','Workforce','BriefcaseBusiness','Workforce'],['performance','Performance','ChartNoAxesCombined','Performance','Measure ratings','Targets','Context','Prison life','Youth custody'],['outcomes','Learning & release','GraduationCap','Education','Outcomes','Programmes'],['cost','Costs','PoundSterling','Costs'],['inspections','Inspection scores','ClipboardCheck','Inspections'],['reports','Inspection reports','FileText'],['survey','Prisoner surveys','MessageSquareText'],['health','Healthcare','HeartPulse']],
['Explore',['all','All measures','Table2'],['sources','Site sources','Database'],['library','Full catalogue','LibraryBig'],['freshness','Data updates','History']]];
const navs=navGroups.flatMap(a=>a.slice(1)), pages=Object.fromEntries(navs.map(n=>[n[0],n]));
const estatePages=['directory','library','national','freshness'];
const prettify=k=>A[k]?.name||k;
function full(k){let s=A[k];if(!s)return '';if(s.kind!=='Current')return s.name;return (s.designation==='Young Offender Institution'?'HMYOI ':'HMP ')+s.name.replace(' (YCS)','').replace('Hollesley - The Bay','Hollesley Bay').replace('Hollesley - Warren Hill','Warren Hill')}
function sector(s){return s.operator==='PSP'?'Public sector':s.operator?'Private · '+s.operator:s.kind+' reporting unit'}
const byName=(a,b)=>A[a].name.localeCompare(A[b].name), pathLink=p=>p.split('/').map(encodeURIComponent).join('/'), norm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const has=(str,q)=>norm(q).split(' ').every(w=>norm(str).includes(w));
const options=(list,val)=>list.map(([v,n])=>`<option value="${esc(v)}" ${v===val?'selected':''}>${esc(n)}</option>`).join('');
function btn(a,t,i='',type='',value='',title=''){return `<button type="button" class="${type}" data-act="${a}" data-v="${esc(value)}" ${title?'title="'+esc(title)+'" aria-label="'+esc(title)+'"':''}>${ico(i)}${t}</button>`}
const iconbtn=(a,i,title,v='')=>btn(a,'',i,'icon',v,title);
const field=(id,placeholder,v='')=>`<label class="field">${ico('Search')}<input type="search" id="${id}" placeholder="${esc(placeholder)}" value="${esc(v)}" aria-label="${esc(placeholder)}" autocomplete="off"></label>`;
function noData(title='No matching records',note='Try a different search or topic.'){return `<div class="empty"><strong>${esc(title)}</strong>${esc(note)}</div>`}
const emptySymbols={'x':'Unavailable','z':'Not applicable','c':'Withheld','-':'Not reported','~':'Not reported','..':'Not available','. .':'Withheld','*':'Withheld','[c]':'Withheld','[x]':'Unavailable','[z]':'Not applicable','[u]':'Unreliable estimate'};
function symbolLabel(id,v){
 if(id.startsWith('perf_youth_')&&v==='-')return 'Not applicable';
 if(id.startsWith('saf_youth_')&&['[x]','~','[u]','[z]'].includes(v))return {'[x]':'Withheld','~':'Withheld','[u]':'Small base','[z]':'Unavailable'}[v];
 if(v==='. .'&&/\. \. (?:means|marks) unavailable/i.test(M[id]?.note))return 'Unavailable';
 if(M[id]?.group==='Programmes'&&Object.hasOwn({'-':1,'..':1,'~':1},v))return {'-':'Not applicable','..':'Unavailable','~':'Withheld'}[v];
 return Object.hasOwn(emptySymbols,v)?emptySymbols[v]:''
}
function fmt(id,v,compact=false){
 if(v==null||v==='')return '—';
 if(M[id].unit==='date'&&/^\d{4}-\d{2}-\d{2}$/.test(v))return dateText(v);
 if(['perf_moderation','perf_youth_amended'].includes(id)&&['Y','N'].includes(v))return v==='Y'?'Yes':'No';
 if(!num(v))return esc(symbolLabel(id,v)||v);
 let u=M[id].unit;
 if(u==='£')return '£'+number(v,0);
 if(u==='%')return number(v,2)+'%';
 if(u==='rating')return number(v,2)+' / 4';
 return number(v,2)+(compact||['count','rank','text','score','number','date'].includes(u)||!u?'':' '+esc(u));
}
function code(id,v){if(v==null)return 'Missing';if(!num(v)&&symbolLabel(id,v))return symbolLabel(id,v)+' ('+esc(v)+')';return fmt(id,v)}
const rows=(id,k=selected)=>B[k]?.[id]||[], slot=(id,r)=>r?(r.sourceSlot||M[id].slots[r[0]]):[],last=(id,k=selected)=>rows(id,k).at(-1);
// A management change can yield two part-year observations with the same date.
function handover(id,r,k){
 return id.startsWith('perf_cost')&&['birmingham','northumberland'].includes(k)&&rows(id,k).some(q=>q!==r&&slot(id,q)[0]===slot(id,r)[0])
}
function points(id,k=selected){return rows(id,k).map(r=>[slot(id,r)[0],num(r[1])&&!handover(id,r,k)?r[1]:null,slot(id,r)[1]])}
function previous(id,r,k=selected){if(!r||['date','text','rating','rank'].includes(M[id].unit))return;const d=slot(id,r)[0],prev=(+d.slice(0,4)-1)+d.slice(4,7);if(handover(id,r,k))return;return rows(id,k).findLast(q=>slot(id,q)[0].slice(0,7)===prev&&comparable(id,q,r,k)&&!handover(id,q,k))}
function delta(id,n,old,tone=false){if(!num(n)||!num(old))return '<span class="muted">—</span>';let v=+(n-old).toFixed(2),u=M[id].unit,sign=v>0?'+':v<0?'−':'',suffix=u==='%'?' pp':'';
return `<span title="Change in published values" class="delta ${tone&&v?(v>0?'up':'down'):''}">${v?ico(v>0?'ArrowUpRight':'ArrowDownRight'):ico('Minus')}${v?sign+(u==='£'?'£':'')+number(Math.abs(v),2)+suffix:'No change'}</span>`}
const pageSize=30;
function period(id,r){return esc(slot(id,r)[1]||'—')}
function status(v){return v===1?'Serious concern':v===2?'Concern':v===3?'Good':v===4?'Outstanding':''}
function miniHead(label,sub,right=''){return `<div class="panelhead"><div><h2>${esc(label)}</h2>${sub?'<p>'+esc(sub)+'</p>':''}</div>${right}</div>`}
function chooseSite(){
 const s=A[selected],line=[s.district?[s.district,s.country].filter(Boolean).join(', '):s.kind+' reporting unit',s.operator?sector(s):'',s.cohort||''].filter(Boolean);
 const jump=view==='overview'&&s.kind==='Current'?btn('stJump','Strengths','ArrowDown','btn','','Jump to strengths and areas for improvement'):'';
 return `<div class="titlebar"><div><h1><button class="name" data-act="find" title="Change establishment">${esc(full(selected))}${ico('ChevronDown')}</button></h1><div class="meta">${ico('MapPin')}${line.map(esc).join('<span class="dot"></span>')}</div></div><div class="row siteTools">${btn('profile','Site details','Info','btn')}${jump}${btn('go','Compare','GitCompareArrows','btn primary','compare')}</div></div>`
}
function jointNote(){
 const s=A[selected],j=Object.keys(db.related).filter(k=>A[k]&&db.related[k].includes(selected));
 const list=(db.related[selected]||j).filter(k=>A[k]);if(!list.length&&s.kind==='Current'&&selected!=='dartmoor')return '';
 let t=s.kind==='Combined'?'This is a joint reporting unit. Where available, inspect the individual sites separately.':s.kind==='Historical'?'Historical reporting unit. Figures refer to the dates shown.':s.kind==='STC'?'Oakhill is a secure training centre and is listed separately from prisons and YOIs.':selected==='dartmoor'?'The October 2026 register lists this establishment as empty.':'Some releases combine this site with others. Joint figures are available separately.';
 return `<div class="callout">${t} ${list.map(k=>btn('switch',esc(prettify(k))+'','','',k)).join(' ')}</div>`
}
function header(){
 $('nav').innerHTML=navGroups.map(g=>'<div class="navhead">'+g[0]+'</div>'+g.slice(1).filter(n=>n[0]!=='national'||db.national).map(([k,n,i])=>btn('go','<span>'+n+'</span>',({safety:'Shield',performance:'ChartColumn',inspections:'ClipboardList'})[k]||i,'navitem'+(view===k?' active':''),k,n)).join('')).join('');
 $('nav').querySelector('.active')?.setAttribute('aria-current','page');
 $('bottom').innerHTML=btn('about','<span>About the data</span>','CircleHelp','navitem','','About the data')+btn('go',checkLabel(),'','stamp','freshness');
 let dark=document.documentElement.dataset.theme==='dark';
 $('layout').dataset.page=view;$('header').innerHTML=obHeader(dark);
 $('header').querySelector('[data-act=mobile]').classList.add('mobile');
 updateCollapse();
}
let navPinned=get('pinNav')==='yes';
function updateCollapse(){
 const pinned=navPinned,layout=$('layout'),toggle=$('collapse');
 layout.classList.toggle('compact',!pinned);
 toggle.innerHTML=ico(pinned?'PanelLeftClose':'PanelLeftOpen');
 toggle.title=pinned?'Unpin navigation':'Pin navigation';
 toggle.setAttribute('aria-label',toggle.title);
 toggle.setAttribute('aria-pressed',String(pinned));
 syncDrawer();
}
function chart(id,names,selection,modal=false){
 let i=graphDefs.push({id,names,selection,modal})-1;
 return `<div class="chart" tabindex="0" aria-label="${esc(names.map(s=>s[1]).join(' and '))} over time. Use arrow keys to inspect periods, Home for first or End for latest." data-graph="${i}"></div>`;
}
function segment(v,action='range'){return '<div class="segment">'+['1Y','3Y','5Y','All'].map(k=>btn(action,k,'',k===v?'on':'',k)).join('')+'</div>'}
function legend(names){return '<div class="legend">'+names.map((s,i)=>'<span><i class="'+(i?'dash':'')+'"></i>'+esc(s[1])+'</span>').join('')+'</div>'}
const observer=new ResizeObserver(entries=>{for(const {target:el} of entries)if(el.isConnected)plot(el)});
function redraw(){observer.disconnect();document.querySelectorAll('[data-graph]').forEach(el=>{plot(el);observer.observe(el)})}
function plot(el){
 const cfg=graphDefs[+el.dataset.graph];if(!cfg)return;
 const w=el.clientWidth,h=el.clientHeight;if(w<60||h<60)return;
 const {names,selection,id}=cfg;
 const sources=names.map(([metric,n,k])=>points(metric,k||selected));
 const dates=[...new Set(sources.flatMap(s=>s.map(p=>p[0])))].sort();
 const end=dates.at(-1),since=end?new Date(end+'T00:00:00Z'):null;
 if(since&&selection!=='All'){since.setUTCDate(1);since.setUTCMonth(since.getUTCMonth()-parseInt(selection)*12+1)}
 let ds=end?dates.filter(d=>selection==='All'||d>=since.toISOString().slice(0,10)):[],maps=sources.map(a=>new Map(a.map(p=>[p[0],p])));
 const vals=maps.flatMap(m=>ds.map(d=>m.get(d)?.[1]).filter(num));
 if(!vals.length){el.innerHTML=noData('No numeric observations for this period','Choose another period or check the source table.');el.removeAttribute('tabindex');el.removeAttribute('aria-label');return}
 let lo=Math.min(...vals),hi=Math.max(...vals),spread=(hi-lo)||Math.max(hi*.12,1),steps=4;
 const inc=(spread*1.08)/steps,pow=Math.pow(10,Math.floor(Math.log10(inc))),step=[1,1.5,2,2.5,3,4,5,6,8,10].map(u=>u*pow).find(v=>v>=inc)||inc;
 let min=Math.floor((lo-spread*.06)/step)*step,max=Math.ceil((hi+spread*.06)/step)*step;
 if(lo>=0)min=Math.max(0,min);
 if(M[id].unit==='rating'&&lo>=1&&hi<=4){min=0;max=4}
 if(M[id].unit==='%'&&hi<=100)max=Math.min(100,max);
 const tick=M[id].unit==='rating'&&max===4?1:step;
 function ax(v){return (M[id].unit==='£'?'£':'')+(Math.abs(v)>=1e6?number(v/1e6,2)+'m':Math.abs(v)>=10000?number(v/1e3,1)+'k':number(v,2))+(M[id].unit==='%'?'%':'')}
 const L=Math.max(34,ax(max).length*6.7+10),R=w-16,T=14,Z=h-27;
 const x=t=>ds.length<=1?(L+R)/2:L+(Date.parse(t)-Date.parse(ds[0]))/(Date.parse(ds.at(-1))-Date.parse(ds[0]))*(R-L);
 const y=v=>Z-(v-min)/(max-min)*(Z-T),xs=ds.map(x);
 let uid='area'+(++graphId),out=`<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="${uid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".30"/><stop offset="1" stop-color="var(--accent)" stop-opacity=".025"/></linearGradient></defs>`;
 for(let z=min,n=0;z<=max+.0001&&n<11;z+=tick,n++){out+=`<path d="M${L} ${y(z)}H${R}" stroke="var(--cs2r-chart-grid)" stroke-dasharray="3 4"/><text x="${L-9}" y="${y(z)+4}" text-anchor="end">${ax(z)}</text>`}
 let count=Math.min(ds.length,Math.max(2,Math.floor((R-L)/94)+1)),px=-60;
 for(let i=0;i<count;i++){
 const ix=Math.round((ds.length-1)*i/Math.max(count-1,1)),dt=ds[ix];
 if(i>0&&i<count-1&&(xs[ix]-px<(px===xs[0]?91:62)||xs.at(-1)-xs[ix]<90))continue;px=xs[ix];
 const txt=new Date(dt+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'2-digit',timeZone:'UTC'});
 out+=`<text x="${xs[ix]}" y="${h-5}" text-anchor="${count===1?'middle':i===0?'start':i===count-1?'end':'middle'}">${txt}</text>`}
 const colors=['var(--accent)','var(--amber)'];
 maps.forEach((m,j)=>{
 let chunks=[],seq=[];
 const flush=()=>{if(seq.length)chunks.push(seq);seq=[]};
 for(const d of ds){let p=m.get(d);if(!p)continue;if(!num(p[1])){flush();continue}seq.push([x(d),y(p[1])])}flush();
 for(const c of chunks){const line='M'+c.map(a=>a.join(',')).join(' L');
 if(!j&&c.length>1)out+=`<path d="${line} L${c.at(-1)[0]},${Z} L${c[0][0]},${Z} Z" fill="url(#${uid})"/>`;
 out+=`<path d="${line}" stroke="${colors[j]}" stroke-width="${j?2:2.6}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${j?'stroke-dasharray="6 5"':''}/>`;
 for(const [ix,p] of c.entries())if(ds.length<16||ix===c.length-1)out+=`<circle cx="${p[0]}" cy="${p[1]}" r="${ix===c.length-1?4:2.9}" fill="${colors[j]}" stroke="var(--surface)" stroke-width="1.5"/>`}
 });
 el.innerHTML=out+'<g class="cursor"></g></svg>';
 // Give keyboard and screen reader users the same period and values as the pointer tooltip.
 let pos=cfg.position??ds.length-1;
 el.setAttribute('role','slider');
 el.setAttribute('aria-valuemin','1');el.setAttribute('aria-valuemax',String(ds.length));
 function readout(i){
  const d=ds[i],values=maps.map((m,j)=>{
   const v=m.get(d)?.[1];
   return names[j][1]+' '+(num(v)?readable(fmt(names[j][0],v)):'no reading')
  });
  el.setAttribute('aria-valuenow',String(i+1));
  el.setAttribute('aria-valuetext',[dateText(d),...values].join(' · '))
 }
 function focus(i){cfg.position=pos=i;readout(i);const d=ds[i],tip=$('tip'),box=el.getBoundingClientRect();
 if(el.closest('dialog'))$('dialog').append(tip);else document.body.append(tip);
 let line=`<path d="M${xs[i]} ${T}V${Z}" stroke="var(--muted)" stroke-dasharray="3 3"/>`;
 let inner='<b>'+dateText(d)+'</b>';
 maps.forEach((m,j)=>{let v=m.get(d)?.[1];if(num(v))line+=`<circle cx="${xs[i]}" cy="${y(v)}" r="4.5" fill="${colors[j]}" stroke="var(--surface)" stroke-width="2"/>`;inner+=`<div class="tiprow"><span>${esc(names[j][1])}</span><b>${fmt(names[j][0],v)}</b></div>`});
 el.querySelector('.cursor').innerHTML=line;tip.innerHTML=inner;tip.hidden=false;
 let tx=box.left+xs[i]+15;if(tx+tip.offsetWidth>innerWidth-10)tx=box.left+xs[i]-tip.offsetWidth-15;
 tip.style.left=Math.max(8,tx)+'px';tip.style.top=Math.max(10,Math.min(innerHeight-tip.offsetHeight-8,box.top+10))+'px';
 }
 el.onpointermove=e=>{let xx=e.clientX-el.getBoundingClientRect().left;focus(xs.reduce((a,v,i)=>Math.abs(xx-v)<Math.abs(xx-xs[a])?i:a,0))};
 el.onkeydown=e=>{
  const next={ArrowLeft:pos-1,ArrowDown:pos-1,ArrowRight:pos+1,ArrowUp:pos+1,Home:0,End:ds.length-1};
  if(Object.hasOwn(next,e.key)){e.preventDefault();focus(Math.max(0,Math.min(ds.length-1,next[e.key])))}
 };
 el.onfocus=()=>focus(pos);
 el.onblur=hideTip;
 el.onpointerleave=()=>{if(!el.matches(':focus-visible'))hideTip()};
 if(el.matches(':focus-visible'))focus(pos);else readout(pos);
}
function hideTip(){$('tip').hidden=true;document.querySelectorAll('.cursor').forEach(x=>x.innerHTML='')}

function metricList(k=selected){return Object.keys(B[k]||{}).filter(id=>rows(id,k).some(q=>q[1]!=null))}
function available(list,k=selected){return [...new Set(list)].filter(id=>id&&num(last(id,k)?.[1]))}
function trend(id,comparison=false){
 let names=comparison?[[id,full(selected),selected],[id,full(compare),compare]]:id==='population'?[[id,'Population'],['operational_capacity','Operational capacity']]:[[id,M[id].label]];
 const t=comparison?[...rows(id),...rows(id,compare)].sort((a,b)=>slot(id,a)[0].localeCompare(slot(id,b)[0])):rows(id),end=slot(id,t.at(-1)),ds=t.filter(r=>range==='All'||slot(id,r)[0].slice(0,7)>=(new Date(Date.UTC(+end[0].slice(0,4)-parseInt(range),+end[0].slice(5,7),1))).toISOString().slice(0,7));
 const a=ds[0],b=ds.at(-1);
 let title=comparison?M[id].label:id==='population'?'Population and capacity':M[id].label;
 return `<section class="panel graphpanel">${miniHead(title,'',segment(range))}${legend(names)}${chart(id,names,range)}<div class="chartfoot"><span>${a?period(id,a)+(slot(id,a)[0]!==slot(id,b)[0]?' – '+period(id,b):''):''}${!comparison&&a&&b&&a!==b&&num(a[1])&&num(b[1])?' &nbsp; · &nbsp; '+delta(id,b[1],a[1])+' over period':''}</span>${btn('detail',(comparison?'View first site':'View data'),'','textlink',id)}</div></section>`
}
function getIds(){const groups=pages[view]?.slice(3)||[];return metricList().filter(id=>!groups.length||groups.includes(M[id].group))}
function tableFilters(list,value,placeholder='Search measures',extra=''){
 return `<div class="filters">${field('query',placeholder,term)}${list.length?'<select aria-label="Topic" id="filter">'+options([['','All topics'],...list.map(t=>[t,t])],value)+'</select>':''}${extra}</div>`
}
function paginate(arr,fn){
 const pagesN=Math.ceil(arr.length/pageSize);page=Math.max(0,Math.min(page,pagesN-1));
 return fn(arr.slice(page*pageSize,(page+1)*pageSize))+(pagesN<2?'':`<div class="pager">${number(page*pageSize+1)}–${number(Math.min((page+1)*pageSize,arr.length))} of ${number(arr.length)} <button class="icon" data-act="back" ${page===0?'disabled':''} aria-label="Previous page">${ico('ArrowLeft')}</button><button class="icon" data-act="more" ${page+1>=pagesN?'disabled':''} aria-label="Next page">${ico('ArrowRight')}</button></div>`)
}
function filtered(){
 const box=$('results');if(!box||view==='freshness')return;
 if(view==='explore'){dxRows();return}
 if(view==='national'){nationalRows();return}
 if(view==='directory'){siteDirectoryRows();return}
 if(view==='survey'){evidenceSurveyRows();return}
 if(view==='reports'){evidenceReportRows();return}
 if(view==='sources'||view==='library'){sourceRows();return}
 if(view==='compare'){siteCompareRows();return}
 listMeasures(box);

}
function searchName(k){let s=A[k];return [full(k),s.name,s.postcode,s.district,s.country,s.cohort,s.operator,sector(s),s.hmpps_region,s.register_address,s.nhs_ods_codes].join(' ')}
function sourceData(){
 if(view==='library')return F.map((f,i)=>[i,'Archive','']);
 let list=new Map();
 function add(i,type,tabs=[]){if(!list.has(i))list.set(i,{type,tabs:new Set()});for(let a of tabs)list.get(i).tabs.add(a)}
 for(const id of metricList())for(const r of rows(id)){let s=slot(id,r);if(r[1]!=null)add(s[2],'Measure',[s[3]])}
 for(const s of db.surveys[selected]||[])add(s.source,'Survey',[s.sheet]);
 for(const [i,tabs] of Object.entries(db.hits[selected]||{}))add(+i,tabs[0]==='Survey publication'?'Survey':'Name match',tabs);
 return [...list].map(([i,r])=>[i,r.type,[...r.tabs].join(' · ')]).sort((a,b)=>F[b[0]][2].localeCompare(F[a[0]][2]))
}
function sourceRows(){
 let list=sourceData().filter(([i,t,s])=>(!filter||F[i][3]===filter)&&(!order||order===t)&&has(F[i].join(' ')+' '+s,term));
 rowsExport=[['Link type','Sheets','Path','Title','Published','Topic','Release','Publication URL','Format','File URL'],...list.map(([i,t,s])=>[t,s,...F[i]])];
 $('results').innerHTML=paginate(list,items=>items.length?`<div class="scroll"><table><thead><tr><th>Source and publication</th><th>Link</th><th>Published</th><th>Format</th></tr></thead><tbody>${items.map(([i,t,s])=>`<tr><td class="wrap">${fileLink(i,s)}<small>${esc(F[i][4])}</small></td><td><span class="chip">${t}</span></td><td class="nowrap">${dateText(F[i][2])}</td><td>${F[i][6].toUpperCase()}</td></tr>`).join('')}</tbody></table></div>`:noData())
}
function showModal(title,body,small=false){
 hideTip();let d=$('dialog');d.classList.toggle('narrow',small);
 $('modal').innerHTML=`<div class="between"><h2 id="modalTitle">${esc(title)}</h2>${iconbtn('close','X','Close')}</div>${body}`;
 if(!d.open)d.showModal();d.scrollTop=0;redraw()
}
function peerContext(id,r){
 const m=M[id],site=A[selected];
 if(!num(r?.[1])||site.kind!=='Current'||!site.cohort||id.startsWith('reoff_')||id.startsWith('op_')||/^wf_(survey|hmip)_/.test(id)||handover(id,r,selected)||['rating','rank','score','text','date'].includes(m.unit))return '';
 const group=k=>(A[k].cohort||'').toLowerCase().split(/, | & /).sort().join(' ');
 const peers=[];
 for(const k of Object.keys(A)){
 if(k===selected||A[k].kind!=='Current'||group(k)!==group(selected))continue;
 const q=rows(id,k).findLast(x=>x[0]===r[0]);
 if(num(q?.[1])&&!handover(id,q,k))peers.push([k,q[1]]);
 }
 if(peers.length<4||cmEventLog(id))return '';
 peers.sort((a,b)=>a[1]-b[1]);
 const n=peers.length,med=(peers[Math.floor(n/2)][1]+peers[Math.floor((n-1)/2)][1])/2;
 const items=peers.map(([k,v])=>'<tr><td>'+esc(full(k))+'</td><td class="end">'+fmt(id,v)+'</td><td class="end">'+btn('peer','Compare','GitCompareArrows','textlink',k)+'</td></tr>').join('');
 return '<details class="peers"><summary>Median for '+n+' other sites with the same function &nbsp; <b>'+fmt(id,med)+'</b></summary>'+peerScale(id,r[1],peers,med)+'<p class="note">'+esc(site.cohort)+' · '+period(id,r)+'. These sites returned a number in the same table. Functions come from the October 2026 register and may have changed. Prison sizes and populations differ.</p><div class="scroll"><table><thead><tr><th>Other establishment</th><th class="end">Value</th><th></th></tr></thead><tbody>'+items+'</tbody></table></div></details>';
}
function find(mode){
 placeMode=mode;showModal(mode==='findOther'?'Compare with':'Find an establishment',field('siteQuery','Search by prison, postcode, area or operator')+'<div class="between"><small id="siteCount"></small><select id="siteScope" aria-label="Reporting unit type">'+options([['','All reporting units'],['Current','Prisons and YOIs'],['Combined','Combined units'],['Historical','Historical units'],['STC','Secure training centre']],'')+'</select></div><div class="list" style="margin-top:8px" id="siteList"></div>',true);
 showSites();$('siteQuery').focus()
}
function showSites(){
 let q=$('siteQuery').value,s=$('siteScope').value,k1=placeMode==='findOther'?compare:selected;
 let candidates=Object.keys(A).filter(k=>(!s||A[k].kind===s)&&has(searchName(k),q)&&(placeMode!=='findOther'||k!==selected)).sort(byName);
 let rank=k=>((!q&&k===k1)?-100:0)+(norm(A[k].name).startsWith(norm(q))?0:6)+(['Current','Combined','STC','Historical'].indexOf(A[k].kind));
 candidates.sort((a,b)=>rank(a)-rank(b));
 $('siteCount').textContent=candidates.length+' results';
 $('siteList').innerHTML=candidates.map(k=>{
 let a=A[k],meta=a.kind==='Current'?[a.district,a.postcode,sector(a)].filter(Boolean).join(' · '):a.kind==='STC'?'Secure training centre':a.kind+' reporting unit';
 return btn('pick',`<div class="grow"><strong>${esc(full(k))}</strong><small>${esc(meta)}</small></div>${ico(k===k1?'Check':'ChevronRight')}`,'','option'+(k===k1?' selected':''),k)
 }).join('')||noData('No sites found','Try a prison name, location or postcode.')
}
function profile(){
 const s=A[selected];const fields=[['Reporting unit',s.name],['Designation',s.designation||s.kind],['Operator',s.operator==='PSP'?'Public Sector Prisons':s.operator],['Function',s.cohort],['Management group',s.hmpps_region],['Address',s.register_address],['Postcode',s.postcode],['Constituency',s.constituency],['NHS codes',s.nhs_ods_codes],['Linked measures',metricList().length],['HMIP publications',db.reports[selected]?.length||0],['Survey returns',db.surveys[selected]?.length||0],['CQC registrations',db.health[selected]?.length]];
 showModal(full(selected),'<dl>'+fields.filter(r=>r[1]!=null&&r[1]!=='').map(([n,v])=>'<dt>'+n+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+jointNote()+'<div class="row seam"><button type="button" class="btn" data-act="go" data-v="directory">Directory</button>'+(s.guidance_url?'<a class="btn" href="'+esc(s.guidance_url)+'" target="_blank" rel="noopener">Official profile</a>':'')+btn('go','Source files','Database','btn','sources')+'</div>',true)
}
function exportMeasures(ids){
 const out=[['Establishment','Topic','Measure','Period','Period date','Raw value','Unit','As published for','Source path','Sheet','Source URL','Notes']];
 for(const id of ids){
 let m=M[id];for(const r of rows(id)){let [d,p,i,s]=slot(id,r);out.push([full(selected),m.group,m.label,p,d,r[1],m.unit,r[2],F[i][0],s,F[i][5],m.note])}
 }return out
}
function exportCSV(array,label){
 if(array.length<2)return;
 const cell=v=>{let s=String(v??'');if(typeof v==='string'&&/^[=+@]|^-[a-zA-Z]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const blob=new Blob(['\uFEFF'+array.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=label+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function syncButton(){let b=document.querySelector('#layout [data-act=export]');if(!b)return;b.disabled=rowsExport.length<2;b.title=b.disabled?'No matching data to export':'Export '+number(rowsExport.length-1)+' rows as CSV'}
function render(route){
 hideTip();graphDefs=[];header();rowsExport=[];
 document.title=(estatePages.includes(view)?pages[view][1]:full(selected)+' · '+pages[view][1])+' | Debriefed';
 $('main').innerHTML=({overview,explore:dxPage,national,highlights,directory:siteDirectory,compare:siteComparison,survey:evidenceSurvey,sources,library:sources,freshness:freshnessPage,health:evidenceHealth,reports:evidenceReports}[view]||topic)();
 lvPlaceNav();
 if(route)navInputs(route);
 ctWatch();lcWatch();dxIndexSections();
 filtered();syncButton();updateStars();redraw();
}
function go(v='overview',comparisonPeriod=null,route=null){
 if(!Object.hasOwn(pages,v))return;
 if(v==='compare'&&view!=='compare'&&!route){
  ctInspected='';lcPanel='benchmarks';ctHidden=false;
  if(view==='overview'&&stSite===selected){ctRank=stScope;ctYears=stYears}
 }
 if(v==='compare'&&(view!=='compare'||route)){cmCoverage='all';cmDisplay='values';cmPeriodIndex=comparisonPeriod}
 if(v==='national'&&!db.national)v='overview';
 if($('dialog').open)$('dialog').close();
 overviewSet='core';costBasis='overall';page=0;scope='Current';order='';term='';filter='';report=0;view=v;range='3Y';$('layout').classList.remove('open');
 navSection='';lvSection='';lvFocusDate='';tpReset();
 if(view==='explore')dxRestore(route||new URLSearchParams());
 if(route)navOptions(route);
 if(compare===selected)compare=selected==='brixton'?'wandsworth':'brixton';
 set('site',selected);set('compare',compare);
 render(route);window.scrollTo(0,0);
 const active=$('nav').querySelector('.active');
 if(active){const box=$('nav').getBoundingClientRect(),a=active.getBoundingClientRect();if(a.bottom>box.bottom)$('nav').scrollTop+=a.bottom-box.bottom+8;else if(a.top<box.top)$('nav').scrollTop-=box.top-a.top+24}
 if(!route){$('main').focus({preventScroll:true});navRecord()}
}
function click(act,v){
 if(act.startsWith('lc')){lcAction(act,v);return}
 if(act==='tpAcross'){tpAcross();return}
 if(['tpMetric','tpRange','tpPane'].includes(act)){tpChange(act,v);return}
 if(act==='lvMetric'||act==='lvRange'){lvChange(act,v);return}
 if(act==='lvSection'){navSection='';lvOpen(lvSection===v?'':v,true);return}
 if(act==='obGroup'){obGroup(v);return}
 if(act==='obCalendar'){go('safety',null,new URLSearchParams());dxJump('jump-monthly-safety-incidents');return}
 if(act.startsWith('dx')){dxAction(act,v);return}
 if(act.startsWith('ct')){ctAction(act,v);return}
 if(act.startsWith('cm')){cmAction(act,v);return}
 if(['stFilter','stMore','stExport','stCopy'].includes(act)){stAction(act,v);return}
 if(act==='stJump'){stJump();return}
 switch(act){
 case 'evPatientExport':evPatientExport(+v);break;
 case 'costBasis':costBasis=v;$('costHistory').innerHTML=costLedger();$('costHistory').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});break;
 case 'visualMode':measureMode=v;set('measureMode',v);filtered();syncButton();updateMeasureSwitch();break;
 case 'jumpMeasures':tpReveal($('measureBrowser'));$('measureBrowser')?.scrollIntoView();$('query')?.focus({preventScroll:true});break;
 case 'star':toggleStar(v);break;
 case 'copy':copyHighlights();break;
 case 'showSet':overviewSet=v;render();break;
 case 'collapse':navPinned=!navPinned;set('pinNav',navPinned?'yes':'no');updateCollapse();break;
 case 'mobile':toggleDrawer(true);break;
 case 'close-menu':toggleDrawer(false);break;
 case 'theme':{let h=document.documentElement;h.dataset.theme=h.dataset.theme==='dark'?'light':'dark';set('theme',h.dataset.theme);header();if(view!=='overview')dxIndexSections();updateStars();syncButton();$('header').querySelector('[data-act=theme]').focus({preventScroll:true});break}
 case 'go':go(v);break;
 case 'close':$('dialog').close();break;
 case 'detail':modalRange='All';detail(v);break;
 case 'find':case 'findOther':if(view==='compare')editComparisonSites();else find(act);break;
 case 'pick':if(placeMode==='findOther'){compare=v;go('compare')}else{selected=v;go(estatePages.includes(view)?'overview':view,null,view==='explore'?new URLSearchParams(location.hash.slice(1)):null)}break;
 case 'switch':selected=v;go();break;
 case 'jointDetail':{
  const [unit,id]=v.split('|');
  if(!A[unit]||!last(id,unit))break;
  selected=unit;go(id.startsWith('perf_cost')?'cost':'workforce');modalRange='All';detail(id);break
 }
 case 'profile':profile();break;
 case 'peer':cmOpenResult(detailKey,v);break;
 case 'compareResult':cmOpenResult(v);break;
 case 'nationalItem':{const el=$('nat-'+v).querySelector('details');el.open=true;el.scrollIntoView({block:'start'});el.querySelector('summary').focus({preventScroll:true});break}
 case 'about':if($('layout').classList.contains('open'))toggleDrawer(false);about();break;
 case 'range':range=v;render(new URLSearchParams(location.hash.slice(1)));break;
 case 'detailRange':modalRange=v;detail(detailKey);break;


 case 'export':exportCSV(rowsExport,view==='national'?'england-and-wales':view==='directory'?'establishments':view==='library'?'prison-catalogue':view==='freshness'?'prison-data-updates':selected+'-'+view+(view==='compare'?'-'+cmSelection.length+'-sites':''));break;
 case 'exportDetail':exportCSV(modalExport,selected+'-'+detailKey);break;
 case 'more':case 'back':page+=act==='more'?1:-1;filtered();$('results').scrollIntoView({block:'start'});break;
 }
}
async function init(){
 document.documentElement.dataset.theme=get('theme')||'dark';
 const bytes=Uint8Array.from(atob($('payload').textContent.trim()),c=>c.charCodeAt(0));
 db=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 if($('checks'))db.checks=JSON.parse($('checks').textContent);
 $('payload').remove(); A=db.sites;M=db.metrics;F=db.files;B=db.series;
 canonicalPeriods();
 selected=Object.hasOwn(A,get('site'))?get('site'):'wandsworth';compare=Object.hasOwn(A,get('compare'))?get('compare'):'brixton';
 document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(t&&!t.disabled)click(t.dataset.act,t.dataset.v)});
 document.addEventListener('input',e=>{if(e.target.id==='siteQuery')showSites();else if(e.target.id==='query'){term=e.target.value;page=0;filtered();syncButton()}});
 document.addEventListener('change',e=>{let id=e.target.id,v=e.target.value;if(id==='siteScope'){showSites();return}
 if(!['report','scope','sort','filter'].includes(id))return;
 page=0;
 if(id==='report'){report=+v;term='';filter='';render();return}
 if(id==='scope')scope=v;if(id==='sort')order=v;if(id==='filter')filter=v;
 if(view==='compare'&&id==='sort'){range='All';render()}else{filtered();syncButton()}
 });
 document.addEventListener('keydown',e=>{
 if($('layout').classList.contains('open')){drawerKey(e);return}
 if(e.key==='Escape'){
  hideTip();
  if($('sidebar').contains(document.activeElement))$('header').querySelector('[data-act=find]')?.focus({preventScroll:true})
 }
 if($('dialog').open&&$('siteQuery')){
 if(e.key==='Enter'&&e.target.id==='siteQuery'){$('siteList').querySelector('button')?.click();e.preventDefault()}
 if(['ArrowDown','ArrowUp'].includes(e.key)&&e.target.id!=='siteScope'){
 let b=[...$('siteList').querySelectorAll('button')];let i=b.indexOf(document.activeElement);
 b[Math.min(b.length-1,Math.max(0,i+(e.key==='ArrowDown'?1:-1)))]?.focus();e.preventDefault()
 }
 }else if(e.key==='/'&&!$('dialog').open&&!e.target.matches('input,select,textarea')){e.preventDefault();if(view==='compare')editComparisonSites();else find('find')}
 });
 $('dialog').addEventListener('click',e=>{if(e.target===$('dialog'))$('dialog').close()});
 $('dialog').addEventListener('close',()=>{if($('dialog').open)return;$('modal').replaceChildren();if(view==='highlights')render();hideTip();document.body.append($('tip'));modalExport=[];redraw()});
 window.addEventListener('scroll',hideTip,{passive:true});window.addEventListener('resize',updateCollapse);
 navStart()
}
// MODULES
init().catch(e=>{console.error(e);$('main').innerHTML='<div class="panel">Unable to open the data. Use a current version of Chrome, Edge or Firefox. Reload the file to try again.</div>'});


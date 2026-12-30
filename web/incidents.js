// Adult monthly returns can be added within a complete quarter. Youth figures
// already cover a rolling year. Never reconstruct a missing month from a total.
function incidentsPanel(){
 const youth=A[selected].cohort==='Children'||A[selected].kind==='STC';
 const volume=youth?['saf_youth_assaults','saf_youth_staff','saf_youth_harm']:['saf_assaults_month','saf_staff_month','saf_harm_month'];
 const severity=youth?[['saf_youth_serious','saf_youth_assaults','Serious assaults'],['saf_youth_harm_hospital','saf_youth_harm','Self-harm requiring hospital attendance']]:
  [['saf_serious','saf_assaults','Serious assaults'],['saf_hospital','saf_harm','Self-harm requiring hospital treatment']];
 const quarter=M[volume[0]].slots.findLast(s=>/-(03|06|09|12)-/.test(s[0]));
 if(!quarter)return '';
 const end=quarter[0].slice(0,7),month=+end.slice(5),year=+end.slice(0,4);
 const labels=youth?'Year to '+quarter[1].split(' ')[0]:['Jan–Mar','Apr–Jun','Jul–Sep','Oct–Dec'][month/3-1];
 const months=(y,n)=>Array.from({length:n},(_,i)=>y+'-'+String(month-n+i+1).padStart(2,'0'));
 const withheld=v=>['. .','[x]','~','[c]','c','*'].includes(v);
 const lookup=(id,ym)=>rows(id).findLast(q=>slot(id,q)[0].slice(0,7)===ym);
 const sum=(id,y)=>{
  const group=months(y,youth?1:3).map(ym=>lookup(id,ym));
  const valid=group.every(q=>num(q?.[1]))&&new Set(group.map(q=>q[2])).size===1;
  return {value:valid?group.reduce((total,q)=>total+q[1],0):null,
   unavailable:group.some(q=>withheld(q?.[1]))?'Withheld':'Incomplete',
   unit:valid?group[0][2]:null,present:group.some(q=>q?.[1]!=null)}
 };
 const pair=volume.map((id,i)=>({id,label:['All assaults','Assaults on staff','Self-harm'][i],now:sum(id,year),was:sum(id,year-1)}));
 const scale=Math.max(1,...pair.flatMap(x=>[x.now.value,x.was.value]).filter(num));
 const read=(point,y)=>`<span class="incReading"><small>${labels} ${y}</small><i aria-hidden="true">${num(point.value)?`<i style="width:${100*point.value/scale}%"></i>`:''}</i><b>${num(point.value)?number(point.value):point.unavailable}</b></span>`;
 const lines=pair.filter(x=>rows(x.id).length).map(({id,label,now,was})=>{
  const diff=num(now.value)&&num(was.value)&&now.unit===was.unit?now.value-was.value:null;
  const change=!num(diff)?'No comparison':diff===0?'No change':number(Math.abs(diff))+(diff>0?' more':' fewer');
  return btn('detail',`<span class="incName">${label}<strong>${change}</strong></span>${read(now,year)}${read(was,year-1)}`,'','incPair',id)
 }).join('');
 const card=(title,icon,content,note)=>`<section class="panel opPanel incPanel"><div class="opHead"><h2>${ico(icon)}${esc(title)}</h2></div><div class="opBody">${content}</div><p class="opNote">${esc(note)}</p></section>`;
 const counts=pair.some(x=>x.now.present)?card(youth?'Youth incidents year on year':'Same quarter last year','CalendarDays',lines,
  (youth?'Each figure covers 12 months.':'Quarterly totals require three published months.')+' Assault categories overlap. Counts depend on population size.'):'';
 const annual=M[severity[0][1]].slots.at(-1);
 const annualMonth=annual[0].slice(0,7);
 const ratios=severity.map(([part,base,label],i)=>{
  const p=lookup(part,annualMonth),b=lookup(base,annualMonth);
  if(!p||!b||p[1]==null&&b[1]==null)return '';
  const aligned=slot(part,p)[0]===slot(base,b)[0]&&slot(part,p)[1]===slot(base,b)[1]&&p[2]===b[2];
  const pct=aligned&&num(p[1])&&num(b[1])&&b[1]>0&&p[1]>=0&&p[1]<=b[1]?100*p[1]/b[1]:null;
  const value=v=>num(v)?number(v):withheld(v)?'Withheld':'Unavailable';
  const tag=num(pct)?(pct>0&&pct<.05?'&lt;0.1%':number(pct,1)+'%'):b[1]===0?'No incidents':'No share';
  const detail=(id,txt)=>btn('detail',txt,'','incSource',id,'Open '+M[id].label+' · '+txt);
  const subset=num(p[1])?value(p[1])+(i?(youth?' requiring hospital attendance':' requiring hospital treatment'):' serious'):value(p[1]);
  return `<div class="incSeverity"><div class="incName">${label}<strong>${tag}</strong></div>
   ${num(pct)?`<div class="incShare" aria-hidden="true"><i style="width:${pct}%"></i></div>`:''}
   <div class="incBase">${detail(part,subset)}<span>${num(p[1])?'of':'·'}</span>${detail(base,value(b[1])+(i?' self-harm incidents':' assaults'))}</div></div>`
 }).join('');
 const severityCard=ratios?card('Incident severity · '+(youth?'Year to ':'')+annual[1],'ShieldAlert',ratios,
  (youth?'Youth custody uses rolling years.':'Shares use published calendar-year counts.')+' Each incident counts once within its category. A person may be involved more than once.'):'';
 return counts||severityCard?'<div class="opGroup incGroup">'+counts+severityCard+'</div>':''
}

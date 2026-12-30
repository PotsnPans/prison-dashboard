// A monthly snapshot, an annual average and a quarterly staffing plan are distinct comparisons.
function pressurePanel(view){
 if(!['population','workforce'].includes(view))return '';
 const latest=id=>currentReturn(id)&&num(last(id)?.[1])?last(id):null;
 const value=(id,s)=>{
  const r=rows(id).findLast(q=>{
   const [day,label,file]=slot(id,q);
   return day===s[0]&&label===s[1]&&file===s[2]
  });
  return num(r?.[1])?r[1]:null
 };
 const link=(id,body)=>btn('detail',body,'','prLink',id);
 const box=(title,stamp,html)=>`<div class="prBox"><div class="prHeader"><h2>${title}</h2><span>${esc(stamp)}</span></div>${html}</div>`;
 const signed=v=>(v>0?'+':v<0?'−':'')+number(Math.abs(v),2);
 const row=(id,name,a,b,pct=false)=>link(id,`<span>${name}</span><span>${number(a,2)}${pct?'%':''}</span><b>${number(b,2)}${pct?'%':''}</b><strong>${signed(+(b-a).toFixed(2))}${pct?' pp':''}</strong>`);
 const heads=(a,b)=>`<div class="prLabels"><span>Measure</span><span>${esc(a)}</span><span>${esc(b)}</span><span>Change</span></div>`;
 function places(){
  const id='above',r=latest(id),old=previous(id,r);
  if(!r||!num(old?.[1]))return '';
  const before=slot(id,old),now=slot(id,r);
  const a=value('population',before),b=value('population',now),c=value('in_use_cna',before),d=value('in_use_cna',now);
  if(![a,b,c,d].every(num)||a-c!==old[1]||b-d!==r[1]||!c||!d)return '';
  const from=r[1]-old[1];
  const words=(n,up,down)=>n===0?'stayed the same':(n>0?up:down)+' by '+number(Math.abs(n));
  const note=`Population ${words(b-a,'rose','fell')} and uncrowded capacity ${words(d-c,'rose','fell')}. The difference ${words(from,'rose','fell')}.`;
  return box('Pressure on places', 'Monthly snapshots',heads(before[1],now[1])+row('population','Population',a,b)+row('in_use_cna','Uncrowded places',c,d)+row(id,'People above (+) or below (−)',old[1],r[1])+`<p>${note}</p>`)
 }
 function crowd(){
  const id='saf_crowding',r=latest(id),old=previous(id,r);
  if(!r||!num(old?.[1]))return '';
  const before=slot(id,old),now=slot(id,r);
  if(['felthama','felthamb','parcadult','parcypu'].includes(selected)&&before[0]<'2026-03-31'&&now[0]>='2026-03-31')return '';
  const a=value('saf_average_population',before),b=value('saf_average_population',now);
  const c=value('saf_crowded',before),d=value('saf_crowded',now);
  if(![a,b,c,d].every(num)||a<=0||b<=0)return '';
  const pair=value('saf_double_crowded',now);
  const note=(d-c)*(r[1]-old[1])<0?(d<c?'The count fell but the share rose as the average population fell faster.':'The count rose but the share fell as the average population grew faster.'):'The share uses the annual average population.';
  const part=num(pair)&&pair>=0&&pair<=d&&d>0?link('saf_double_crowded',`<span>${number(pair)} of ${number(d)} in crowded cells shared a cell designed for one in ${esc(now[1])}.</span>`):'';
  return box('Crowding in context','Annual averages',heads(before[1],now[1])+row('saf_average_population','Population',a,b)+row('saf_crowded','In crowded cells',c,d)+row(id,'Share crowded',old[1],r[1],true)+`<p>${note}</p>${part}`)
 }
 function plan(){
  const gap=latest('wf_gap');
  if(!gap)return '';
  const s=slot('wf_gap',gap),staff=value('wf_adjusted',s),target=value('wf_target',s);
  if(!num(staff)||staff<0||!(target>0))return '';
  const pct=100*staff/target;
  // Count only adjacent quarters with a published shortfall and a positive target.
  let run=0;
  for(let j=gap[0];j>=0;j--){
   const date=M.wf_gap.slots[j];
   if(stMonth(s[0])-stMonth(date[0])!==run*3)break;
   const v=value('wf_gap',date);
   if(!num(v)||v>=0||!(value('wf_target',date)>0))break;
   run++
  }
  const note=run?run===1?'Below plan in the latest quarter.':run+' consecutive reported quarters below plan.':gap[1]>0?'Above plan this quarter.':'On plan this quarter.';
  return box('Officer staffing against plan',s[1],
   link('wf_gap',`<span><strong>${number(pct,1)}%</strong> of plan (rounded FTE)</span><b>${signed(gap[1])} FTE</b>`)+
   `<div class="prTrack" aria-hidden="true"><i style="width:${Math.min(pct,100)}%"></i></div>
   <div class="prPlan">${link('wf_adjusted',number(staff)+' adjusted FTE')}${link('wf_target',number(target)+' planned')}</div>
   <p><b>${note}</b> The published gap uses unrounded figures. Staffing plans do not establish minimum safe staffing.</p>`)
 }
 function retention(){
  const ids=['perf_resignation','perf_sickness'].filter(i=>latest(i));
  if(!ids.length)return '';
  const anchor=ids.map(id=>slot(id,last(id))).sort((a,b)=>b[0].localeCompare(a[0]))[0];
  const lines=ids.map(id=>{
   const v=value(id,anchor),target=value(id+'_target',anchor),old=previous(id,last(id))?.[1];
   if(!num(v)||!num(target))return '';
   const unit=id==='perf_sickness'?' days':' pp',gap=+(v-target).toFixed(2);
   const change=num(old)?`${signed(+(v-old).toFixed(2))}${unit} over a year`:'No comparable prior year';
   return `<div class="prOutcome">${link(id,`<span>${id==='perf_sickness'?'Sickness absence':'Officer resignations'}<small>${change}</small></span><b>${fmt(id,v)}</b>`)}
    ${link(id+'_target',`<span>Target ${fmt(id,target)}</span><strong data-verdict="${gap>0?'worse':'better'}">${gap===0?'On target':number(Math.abs(gap),2)+unit+(gap>0?' above':' below')}</strong>`)}</div>`
  }).join('');
  return lines?box('Annual workforce targets',anchor[1],lines+'<p>Lower is better. The annual assessment can differ from later workforce returns.</p>'):''
 }
 const panels=(view==='population'?[places(),crowd()]:[plan(),retention()]).filter(Boolean);
 return panels.length?`<section class="panel pressurePanel" aria-label="${view==='population'?'Population changes':'Workforce pressure'}">${panels.join('')}</section>`:''
}

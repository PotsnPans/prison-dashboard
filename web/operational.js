// The quarterly panel and its active chart share a date. The measure browser
// and saved highlights always describe their own latest published period.
function operationalPanel(topic){
 const ids=topic==='population'?['op_nat_total']:topic==='outcomes'?['op_releases','op_sds40']:[];
 const panels=ids.filter(id=>last(id)).map(id=>{
  const [title,picker,icon]={
   op_nat_total:['Nationality at quarter end','Population snapshot','Users'],
   op_releases:['Quarterly prison releases','Release quarter','CalendarDays'],
   op_sds40:['Monthly SDS40 releases','SDS40 release year','CalendarDays']
  }[id];
  const choices=id==='op_sds40'
   ?[...new Set(M[id].slots.map(s=>s[0].slice(0,4)))].map(y=>[y,y])
   :rows(id).map(r=>[slot(id,r)[0],slot(id,r)[1]]);
  const latest=choices.at(-1)[0];
  return `<section class="panel opPanel custodyPanel">
   <div class="opHead"><h2>${ico(icon)}${title}</h2>
    <select data-custody="${id}" aria-label="${picker}">${options(choices.reverse(),latest)}</select>
   </div>
   <div class="custodyBody" aria-live="polite" aria-atomic="true">${custodyBody(id,latest)}</div>
  </section>`;
 });
 return panels.length?'<div class="opGroup">'+panels.join('')+'</div>':'';
}

function custodyBody(id,choice){
 const at=(key,day)=>rows(key).find(r=>slot(key,r)[0]===day);
 const history=(key,content,cls)=>btn('detail',content,'',cls,key);
 const source=(index,table)=>`<a href="${esc(sourceUrl(index))}" target="_blank" rel="noopener">${esc(table)} · ODS</a>`;
 const body=(contents,note,links)=>`<div class="opBody">${contents}</div>
  <div class="opNote">${note}<div class="custodyLinks">${links}</div></div>`;
 const line=(key,name,value,extra,share)=>history(key,
  `<span>${esc(name)}</span><b>${value}</b>${extra}
   ${num(share)?`<span class="opBar" aria-hidden="true"><i style="width:${Math.min(100,share)}%"></i></span>`:''}`,
  'custodyLine'+(extra?' custodyShare':''));
 const entry=at(id,choice);
 if(id==='op_sds40'){
  const months=M[id].slots.filter(s=>s[0].slice(0,4)===choice);
  const entries=months.map(s=>at(id,s[0]));
  const codes=[...new Set(entries.map(r=>r?.[1]).filter(v=>v!=null&&!num(v)))];
  const cells=months.map(([day,label],i)=>{
   const v=entries[i]?.[1];
   return `<span class="custodyMonth${num(v)?'':' custodyAbsent'}">
    <small>${esc(label.split(' ')[0])}</small><b>${num(v)?number(v):esc(v||'—')}</b></span>`;
  }).join('');
  const key=[...codes.map(v=>code(id,v)),...(entries.includes(undefined)?['— No row published']:[])].join(' · ');
  const sources=[...new Set(months.map(s=>s[2]))].map(i=>source(i,'Table 8 · '+dateText(F[i][2]))).join('');
  const start=choice==='2024'?' The scheme began on 10 September 2024.':'';
  return body(`<p class="custodyIntro">Releases under the Standard Determinate Sentence 40% scheme</p>`+
   history(id,cells,'custodyMonths')+(key?`<p class="custodyKey">${key}</p>`:''),
   'These releases can also appear in quarterly counts. Do not add the two series.'+start,sources);
 }
 if(!entry)return '';
 const [day,,file]=slot(id,entry),v=entry[1];
 const dated=day===slot(id,last(id))[0]&&day<M[id].slots.at(-1)[0]
  ?' The latest table has no row for this establishment.':'';
 if(id==='op_nat_total'){
  const groups=[['op_nat_british','British nationals'],['op_nat_foreign','Foreign nationals'],['op_nat_unknown','Nationality not recorded']];
  const breakdown=groups.map(([key,name])=>{
   const count=at(key,day)?.[1];
   const share=num(count)&&num(v)&&v>0?100*count/v:null;
   const pct=share>0&&share<0.05?'&lt;0.1%':num(share)?number(share,1)+'%':'—';
   return line(key,name,code(key,count),`<span>${pct}</span>`,share);
  }).join('');
  const total=history(id,`<strong>${code(id,v)}</strong><span>people on ${dateText(day)}</span>`,'opHero');
  return body(total+breakdown,
   'Each share uses everyone in this snapshot, including people with no recorded nationality. Shares are rounded.'+dated,
   source(file,'Table 1.Q.13'));
 }
 const prior=previous(id,entry),before=prior?.[1];
 const scale=Math.max(num(v)?v:0,num(before)?before:0);
 const comparison=(r)=>line(id,slot(id,r)[1],code(id,r[1]),'',num(r[1])&&scale?100*r[1]/scale:null);
 let summary='No comparable count for the same quarter a year earlier.';
 if(num(v)&&num(before)){
  const change=v-before;
  summary=change?`<strong>${number(Math.abs(change))}</strong> ${change>0?'more':'fewer'} releases than a year earlier`
   :'The same number of releases as a year earlier.';
 }else if(!num(v))summary='No comparison is available for this quarter.';
 const links=source(file,'Table 3.Q.9')+(prior&&slot(id,prior)[2]!==file?source(slot(id,prior)[2],'Prior year · Table 3.Q.9'):'');
 return body(`<p class="custodyLead">${summary}</p>`+comparison(entry)+(prior?comparison(prior):''),
  'These counts cover releases from determinate and indeterminate sentences. Use the change to plan release support.'+dated,links);
}

document.addEventListener('change',event=>{
 const picker=event.target.closest('select[data-custody]');
 if(!picker)return;
 picker.closest('.custodyPanel').querySelector('.custodyBody').innerHTML=custodyBody(picker.dataset.custody,picker.value);
});

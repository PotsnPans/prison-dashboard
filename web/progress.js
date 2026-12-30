// Keep the two annual reporting windows and their respective targets together.
function progressPanel(view){
 const anchor=({performance:'perf_score',outcomes:'perf_housed',cost:'perf_cost_prisoner'})[view];
 if(!anchor||!M[anchor]||!['Current','Combined'].includes(A[selected].kind))return '';
 const latest=M[anchor].slots.at(-1);
 if(!latest||!latest[0].endsWith('-03-31'))return '';
 const oldDay=(Number(latest[0].slice(0,4))-1)+'-03-31';
 const prior=M[anchor].slots.find(s=>s[0]===oldDay);
 if(!prior)return '';
 const windows=[prior,latest],stamp=windows.map(s=>esc(s[1]));
 const pair=id=>windows.map(s=>rows(id).findLast(r=>{
  const [day,label]=slot(id,r);
  return day===s[0]&&label===s[1]&&!handover(id,r,selected)
 }));
 const valid=(id,p)=>p.every(r=>num(r?.[1]))&&comparable(id,p[0],p[1])&&norm(p[0][2])===norm(p[1][2]);
 const role=pair('perf_function').map(r=>r?.[1]);
 const frame=(title,html,note)=>`<section class="panel prPanel">${miniHead(title,prior[1]+' to '+latest[1])}${html}<p class="prNote">${note}</p></section>`;
 const drill=(id,html,cls='')=>`<button type="button" class="${cls}" data-act="detail" data-v="${id}" title="${esc(M[id].label)} · History and source">${html}</button>`;
 const change=(n,suffix=' pp')=>{const rounded=+n.toFixed(2);return (rounded>0?'+':rounded<0?'−':'')+number(Math.abs(rounded),2)+suffix};
 if(role.every(r=>r&&!emptySymbols[r])&&role[0]!==role[1]&&num(pair(anchor)[1]?.[1])){
  return frame('Change of prison function',`<strong>${esc(role[0])} → ${esc(role[1])}</strong>`,'The annual assessment records a different function. Review the individual returns before interpreting any change.')
 }
 if(view==='performance'){
  const score=pair('perf_score'),rating=pair('perf_rating');
  if(!valid(anchor,score))return '';
  const groups={up:[],down:[],same:[],other:[]};
  for(const id of getIds()){
   if(id==='perf_rating'||M[id].unit!=='rating')continue;
   const p=pair(id),[old,now]=p;
   if(!old&&!now)continue;
   const grade=r=>Number.isInteger(r?.[1])&&r[1]>=1&&r[1]<=4;
   const reason=!now?'No current return':!old?'No earlier return':!p.every(grade)?'Incomplete pair':!valid(id,p)?'Method or reporting unit changed':'';
   const step=reason?0:now[1]-old[1];
   const key=reason?'other':step>0?'up':step<0?'down':'same';
   const badge=r=>grade(r)?`<b class="grade grade${r[1]}">${r[1]}</b>`:`<small>${r?code(id,r[1]):'—'}</small>`;
   const body=`<span>${esc(M[id].label.replace(/ · rating$/,''))}${reason?'<small>'+reason+'</small>':''}</span><span class="prSteps">${badge(old)}<span>${reason?'·':'→'}</span>${badge(now)}</span>`;
   groups[key].push({step,html:drill(id,body,'prGrade')})
  }
  const n=groups.up.length+groups.down.length+groups.same.length;
  if(!n)return '';
  const row=(id,caption,p)=>drill(id,`<span>${caption}</span><b>${fmt(id,p[0][1])} → ${fmt(id,p[1][1])}</b>`);
  const head=`<div class="prSummary">${row(anchor,'Weighted score',score)}${valid('perf_rating',rating)?row('perf_rating','Overall rating',rating):''}</div>`;
  const lanes=Object.entries(groups).map(([key,a])=>{
   const label=({up:'Higher grade',down:'Lower grade',same:'Unchanged',other:'Not comparable'})[key];
   const caption=`<span>${label}</span><b>${a.length}</b>`;
   return a.length?`<details data-move="${key}" ${['up','down'].includes(key)?'open':''}><summary>${caption}${ico('ChevronDown')}</summary>${a.sort((x,y)=>Math.abs(y.step)-Math.abs(x.step)).map(r=>r.html).join('')}</details>`:`<div class="prAbsent">${caption}</div>`
  }).join('');
  return frame('Changes behind the overall rating',head+'<div class="prGrades">'+lanes+'</div>',`Comparing ${n} pairs of individual grades. Higher grades are better. Annual returns can reuse inspections and audits. Weights and moderation can change the overall rating.`)
 }
 if(view==='outcomes'){
  const cards=[];
  for(const [id,label] of [['perf_housed','First-night housing'],['perf_employment_6w','Employment at 6 weeks'],['perf_employment_6m','Employment at 6 months']]){
   const target=id+'_target',actual=pair(id),plan=pair(target);
   if(!valid(id,actual)||!valid(target,plan)||!actual.every((r,i)=>slot(id,r)[2]===slot(target,plan[i])[2]))continue;
   const gaps=actual.map((r,i)=>+(r[1]-plan[i][1]).toFixed(3));
   const diff=+(actual[1][1]-actual[0][1]).toFixed(3),move=+(gaps[1]-gaps[0]).toFixed(3);
   const state=diff>0?'better':diff<0?'worse':'equal';
   const line=(key,title,values)=>drill(key,`<span>${title}</span>${values.map(r=>'<b>'+fmt(key,r[1])+'</b>').join('')}`,'prPair');
   const exception=diff<0&&move>0?'The result fell, but the target fell further.':diff>0&&move<0?'The result rose, but the target rose further.':'';
   cards.push(`<div><h3>${label}</h3><strong data-verdict="${state}">${change(diff)} in the result</strong>
    <div class="prPair prDates"><span></span><span>${stamp[0]}</span><span>${stamp[1]}</span></div>
    ${line(id,'Result',actual)}${line(target,'Target',plan)}
    <div class="prPair prGap"><span>Gap</span>${gaps.map(g=>'<b>'+change(g)+'</b>').join('')}</div>
    <small>Gap change ${change(move)}. ${exception}</small></div>`)
  }
  if(!cards.length)return '';
  return frame('Release outcomes against changing targets','<div class="prTargets">'+cards.join('')+'</div>','The gap is the result minus that year’s target in percentage points (pp). A negative gap means the target was missed. Eligibility differs across measures.')
 }
 const costs=[['perf_cost_overall','Total spending'],['perf_cost_population','Average population'],[anchor,'Cost per prisoner']].map(([id,label])=>{
  const p=pair(id);
  if(!valid(id,p)||!p.every((r,i)=>r[1]>0&&slot(id,r)[2]===windows[i][2]))return null;
  return {id,label,p,pct:100*(p[1][1]/p[0][1]-1)}
 });
 if(costs.some(x=>!x))return '';
 const peak=Math.max(1,...costs.map(x=>Math.abs(x.pct)));
 const cells=costs.map(({id,label,p,pct})=>drill(id,`<span>${label}</span><strong>${change(pct,'%')}</strong>
  <span class="prAxis" aria-hidden="true"><i style="${pct<0?'right':'left'}:50%;width:${Math.abs(pct)*50/peak}%"></i></span>
  <small>${fmt(id,p[0][1])} → ${fmt(id,p[1][1])}</small>`,'prCost')).join('');
 return frame('What changed the cost per prisoner?',`<div class="prCosts">${cells}</div>`,'Cost per prisoner divides total spending by the average population. Bars show percentage changes from zero on the same scale. Figures use published rounded amounts in cash terms.')
}

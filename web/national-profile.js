// Justice Data breakdowns are snapshots. Keep their supplied labels and order.
// The reporting population varies across measures, even within a topic.
function enProfileDefault(key,m){
 const target=m.rows.findIndex(r=>r[0]==='Achieved target'&&num(r[2]));
 if(target>=0)return target;
 let best=0;
 m.rows.forEach((r,i)=>{if(num(r[2])&&(!num(m.rows[best][2])||r[2]>m.rows[best][2]))best=i});
 return best
}
function enProfile(key,m,index){
 const rows=m.rows;
 if(!rows.length)return noData('No categories reported');
 if(!Number.isInteger(index)||!rows[index])index=enProfileDefault(key,m);
 const selectedRow=rows[index],value=selectedRow[2],staff=key==='prison-staff-overview';
 const people=key.startsWith('jin-prison-population-'),offences=key==='jin-prison-population-offence';
 const grades=['performance-band','security-audit','risk-management-audit'].includes(key);
 const targets=['employment-on-release','accommodation-on-release'].includes(key);
 const prisons=grades||targets||['jin-prison-ownership','jin-prison-type'].includes(key);
 const unit=staff?'FTE':people?'people':prisons?'prisons':'reported units';
 const stamp=m.period|| (m.published?'Published '+dateText(m.published):key==='risk-management-audit'?'Latest audit per prison':'Period unspecified');
 const complete=rows.every(r=>num(r[2])&&r[2]>=0);
 const total=complete?rows.reduce((sum,r)=>sum+r[2],0):null;
 const decimal=n=>number(n,staff?2:1);
 const share=n=>total>0?100*n/total:null;
 const pct=n=>!num(n)?'—':n>0&&n<.05?'&lt;0.1%':n>99.95&&n<100?'&gt;99.9%':number(n,1)+'%';
 const reading=r=>num(r[2])?decimal(r[2]):esc(r[3]||'Unavailable');
 const list=rows.map((r,i)=>{
  const part=share(r[2]);
  const bar=num(part)?`<span class="enTrack" aria-hidden="true"><i style="width:${part}%"></i></span>`:'<span></span>';
  return `<button type="button" class="enProfileRow" data-act="enCategory" data-v="${i}" aria-pressed="${i===index}" aria-controls="enProfileDetail">
   <span>${esc(r[0])}</span>${bar}<b>${reading(r)}</b><span>${pct(part)}</span>
  </button>`
 }).join('');
 const facts=[],notes=[];
 if(total>0){
  const rest=total-value;
  if(key==='jin-prison-population-age'){
   // The published age bands are ordered from youngest to oldest.
   const younger=rows.slice(0,index).reduce((s,r)=>s+r[2],0);
   if(index)facts.push(['Younger',younger,1]);
   facts.push(['In this group',value,0]);
   if(index<rows.length-1)facts.push(['Older',rest-younger,2]);
   if(index>0&&index<rows.length-1)notes.push(`${pct(share(younger))} of the population were younger than this group and ${pct(share(rest-younger))} were older.`);
   notes.push('The published age bands cover different numbers of years.')
  }else{
   const other=rows.length===2?rows[1-index][0]:grades?'Other grades':offences?'Other offence groups':'Other categories';
   facts.push([grades?'Grade '+esc(selectedRow[0].split(' ')[0]):offences?'Selected group':esc(selectedRow[0]),value,0],[esc(other),rest,1]);
   if(offences&&rows.length>=2){
    const sorted=rows.slice().sort((a,b)=>b[2]-a[2]);
    const rank=sorted.findIndex(r=>r[2]===value)+1;
    const tied=sorted.filter(r=>r[2]===value).length>1;
    const neighbour=rank===1?sorted[1]:sorted[rank-2];
    const gap=decimal(Math.abs(value-neighbour[2]));
    notes.push(`<b>${tied?'Joint rank':'Rank'} ${rank} of ${rows.length}</b> by group size.`+(tied?'':` This group has ${gap} ${rank===1?'more':'fewer'} people than “${esc(neighbour[0])}”.`))
   }
   if(grades){
    const upper=rows.filter(r=>/^[34]\s/.test(r[0]));
    if(upper.length===2){
     const n=upper[0][2]+upper[1][2];
     notes.push(`<b>${decimal(n)} of ${decimal(total)} prisons (${pct(share(n))})</b> were rated good or outstanding.`)
    }
   }
  }
 }
 if(!complete)notes.push('Some categories have no usable count. Shares require a complete total.');
 else if(total===0)notes.push('The total is zero so no shares can be calculated.');
 if(targets)notes.push('Each prison counts once. This breakdown shows how many prisons met their target. Individual '+(key==='employment-on-release'?'employment':'housing')+' rates can vary between prisons.');
 if(key==='risk-management-audit')notes.push('Adult closed prisons only. Each result is the latest Safety Audit or, where unavailable, an earlier Risk Management Audit.');
 if(key==='security-audit')notes.push('Audit schedules differ across the estate. These assessments can cover different dates.');
 if(staff)notes.push('Staffing is measured in full-time equivalents (FTE). The total covers the two roles shown.');
 if(offences)notes.push('Shares use the population in the listed groups. '+esc(m.note||'Remand and non-criminal prisoners are excluded.'));
 if(key==='jin-prison-population-sex')notes.push('These percentages use the population counted on the date shown. Other prison population returns may use different dates.');
 if(key==='jin-prison-ownership'||key==='jin-prison-type')notes.push('Each establishment counts once, regardless of its size. The shares describe the mix of prisons in the estate.');
 if(selectedRow[4]||selectedRow[5])notes.push(esc(selectedRow[5]||'Break in series'));
 const bar=facts.length?`<div class="lvBar" aria-hidden="true">${facts.map(([,n,tone])=>n?`<i style="flex:${n};background:var(--lvPart${tone})"></i>`:'').join('')}</div>`:'';
 const metrics=facts.length?`<div class="lvKeys" style="--enCols:${facts.length}">${facts.map(([label,n,tone])=>`<div><span><i style="background:var(--lvPart${tone})"></i>${label}</span><b>${decimal(n)}</b></div>`).join('')}</div>`:'';
 const amount=total>0?`<strong>${pct(share(value))}</strong><span>of ${decimal(total)} ${unit}</span>`:`<strong>${reading(selectedRow)}</strong>${num(value)?'<span>'+unit+'</span>':''}`;
 return `<section class="lvFocus enProfile" data-metric="${esc(key)}" aria-label="${esc(m.name)}">
  <div class="lvTrend"><div class="lvHead"><h2>${esc(m.name)}</h2><span class="lvDate">${esc(stamp)}</span></div>
   <div class="enProfileHead" aria-hidden="true"><span>Category</span><span></span><span>${staff?'FTE':people?'People':prisons?'Prisons':'Value'}</span><span>Share</span></div>
   <div class="enProfileRows" role="group" aria-label="Select a category">${list}</div>
  </div>
  <div class="lvBreakdown" id="enProfileDetail"><div class="lvHead"><h2>${esc(selectedRow[0])}</h2></div>
   <div class="lvBig">${amount}</div>${bar}${metrics}
   ${notes.map(s=>'<p>'+s+'</p>').join('')}${enLinks(key)}
  </div></section>`
}


function checkDate(){
 return Object.values(db.checks||{}).map(s=>s.date).filter(Boolean).sort().at(-1);
}
function checkLabel(){
 const latest=checkDate();
 if(!latest)return '26 Dec 2026 snapshot';
 if(Object.values(db.checks).some(s=>!s.ok))return 'Some updates pending';
 if(Date.now()-Date.parse(latest)>3*86400000)return 'Last check · '+dateText(latest);
 return 'Checked '+dateText(latest);
}
function checkDetails(){
 if(!db.checks)return '';
 const lines=Object.entries(db.checks).map(([name,s])=>`<div><span>${esc(name)}</span><b>${s.ok?dateText(s.date):'Review needed'+(s.date?' · '+dateText(s.date):'')}</b></div>`).join('');
 return `<div class="checklist"><h3>Last successful checks</h3>${lines}</div><p class="note">Checks look for supported publications. Each figure has its own reporting period. If a check fails, the last validated figures stay available. The October 2026 register and historical catalogue are fixed references.</p><a target="_blank" rel="noopener" href="https://github.com/PotsnPans/prison-dashboard/actions/workflows/refresh.yml">View scheduled runs ${ico('ExternalLink')}</a>`;
}
function proportionBar(value){
 return num(value)&&value>=0&&value<=100?`<span class="surveyScale" aria-hidden="true"><i style="width:${value}%"></i></span>`:'';
}
function peerScale(id,value,peers,med){
 const low=Math.min(value,peers[0][1]),high=Math.max(value,peers.at(-1)[1]);
 if(low===high)return '';
 const pos=x=>100*(x-low)/(high-low);
 return `<div class="peerSpread"><div class="between"><strong>${esc(full(selected))} · ${fmt(id,value)}</strong><span>Peer median · ${fmt(id,med)}</span></div>
 <div class="peerAxis" aria-hidden="true">${peers.map(([k,v])=>`<i style="left:${pos(v)}%" title="${esc(full(k))}"></i>`).join('')}<b style="left:${pos(med)}%"></b><em style="left:${pos(value)}%"></em></div>
 <div class="between"><small>${fmt(id,low)}</small><small>${peers.length} peers · same function</small><small>${fmt(id,high)}</small></div></div>`;
}
// Method breaks apply to year comparisons and display periods. Keep the original rows in the source table.
function changedCrowdingUnit(id,k,day,otherDay){
 return id==='saf_crowding'&&['felthama','felthamb','parcadult','parcypu'].includes(k)&&(day>='2026-03-31')!==(otherDay>='2026-03-31')
}
function comparable(id,a,b,k=selected){
 const [da,pa]=slot(id,a),[dbDate,pb]=slot(id,b);
 if(changedCrowdingUnit(id,k,da,dbDate))return false;
 if(id==='perf_hours'&&(/^\d{4}[–-]\d{2}$/.test(pa)!==/^\d{4}[–-]\d{2}$/.test(pb)))return false;
 if(id==='perf_attendance'||id==='perf_attendance_pef'){
  // Annual financial years and short returns ending in March are different windows.
  const window=p=>/^\d{4}[–-]\d{2}$/.test(p)?'April–March':p.replace(/\d{4}/g,'').trim().replaceAll('-','–');
  if(window(pa)!==window(pb))return false
 }
 if(id.startsWith('perf_cost')&&Object.hasOwn(transitionCosts,k)&&da!==dbDate&&
   Math.min(+da.slice(0,4),+dbDate.slice(0,4))<=2025&&Math.max(+da.slice(0,4),+dbDate.slice(0,4))>=2025)return false;
 const cutoff=/^reoff_youth_/.test(id)?'2016-03-31':/^saf_(double_)?crowd(ed|ing)$/.test(id)?'2025-03-31':
   /^(perf_keywork(_rating|_target)?|perf_force)$/.test(id)?'2026-03-31':'';
 if(!cutoff)return true;
 return (slot(id,a)[0]>=cutoff)===(slot(id,b)[0]>=cutoff);
}
function displayMode(id,k=selected){
 const m=M[id],rs=rows(id,k);
 if(isRecord(id))return m.unit==='rating'?'grades':'record';
 const vals=rs.filter(r=>num(r[1])&&!handover(id,r,k));
 if(!vals.length)return 'record';
 if(vals.length<2||new Set(vals.map(r=>r[1])).size===1)return 'snapshot';
 if(rs.some(r=>handover(id,r,k))||id.startsWith('reoff_'))return 'record';
 const dates=vals.map(r=>Date.parse(slot(id,r)[0]));
 const gap=(dates.at(-1)-dates[0])/(dates.length-1)/86400000;
 if(gap>=270||vals.length<5||m.group==='Targets')return m.unit==='%'?'share':'periods';
 return 'trend';
}
function periodDisplay(id,mode){
 if(!['share','periods','grades'].includes(mode))return '';
 const data=rows(id).filter(r=>comparable(id,r,last(id))).slice(-5);
 if(data.length<2)return '';
 const max=Math.max(1,...data.map(r=>num(r[1])?r[1]:0));
 const safe=data.every(r=>!num(r[1])||r[1]>=0);
 return `<div class="periods"><h3>${mode==='grades'?'Recent assessments':'Recent periods'}</h3>${data.map(r=>{
  const v=r[1],grade=mode==='grades';
  const marks=grade&&Number.isInteger(v)&&v>=1&&v<=4?`<div class="steps" aria-hidden="true">${[1,2,3,4].map(n=>`<i class="${n<=v?'filled':''}"></i>`).join('')}</div>`:
   (num(v)&&!grade&&safe?proportionBar(100*v/(mode==='share'&&max<=100?100:max)):'');
  return `<div class="periodCell"><span>${labelPeriod(id,r)}</span><div>${marks}</div><b>${readValue(id,r)}</b></div>`
 }).join('')}</div>`;
}
const nationalTopics={'offender-management':'Population and movement','safety-and-order':'Safety and order','additional':'Performance and staffing','life-after-prison':'Life after prison','public-protection':'Public protection','prison-reform':'Drugs and treatment','overview':'Population and estate profile'};
// Financial years, dated snapshots and calendar quarters each have their own cadence.
function natPeriod(label){
 const fy=/^(\d{4})-(\d{2})$/.exec(label);
 if(fy&&(+fy[1]+1)%100===+fy[2])return ['fy',+fy[1],1];
 const quarter=/^(Jan-Mar|Apr-Jun|Jul-Sep|Oct-Dec) (\d{4})$/.exec(label);
 if(quarter)return ['quarter',4*+quarter[2]+['Jan-Mar','Apr-Jun','Jul-Sep','Oct-Dec'].indexOf(quarter[1]),4];
 const snapshot=/^((?:\d{2}-)?[A-Za-z]+[ -])(\d{4})$/.exec(label);
 return snapshot?[snapshot[1],+snapshot[2],1]:null;
}
function natTrend(rows){
 const times=rows.map(r=>natPeriod(r[0])),values=rows.map(r=>r[2]).filter(num);
 if(!values.length)return {preview:'',detail:'',changes:[]};
 const lo=Math.min(...values),hi=Math.max(...values),end=rows.length-1;
 // Keep missing values and marked breaks out of both the line and comparisons.
 const joins=rows.map((r,i)=>num(r[2])&&num(rows[i-1]?.[2])&&!r[4]&&times[i]&&times[i][0]===times[i-1]?.[0]&&times[i][1]===times[i-1][1]+1);
 const changes=rows.map((r,i)=>{
  if(!times[i])return null;
  const j=i-times[i][2];
  if(j<0||!joins.slice(j+1,i+1).every(Boolean))return null;
  // Compare published figures so the differences agree with displayed rounding.
  const parse=v=>/^([\d.]+)\s*(%|days)?$/.exec(String(v).replaceAll(',',''));
  const a=parse(rows[j][3]),b=parse(r[3]);
  if(!a||!b||a[2]!==b[2])return null;
  const d=+(+b[1]-a[1]).toFixed(4),unit=b[2]==='%'?' pp':b[2]?' '+b[2]:'';
  return {i,j,d,label:d?(d>0?'+':'−')+number(Math.abs(d),4)+unit:'Unchanged'};
 });
 const recent=changes[end],biggest=changes.filter(c=>c?.d).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d))[0];
 const x=i=>end?+(100*i/end).toFixed(3):50,y=r=>hi===lo?50:+(100*(hi-r[2])/(hi-lo)).toFixed(3);
 const path=rows.map((r,i)=>num(r[2])?(joins[i]?'L':'M')+x(i)+' '+y(r):'').join('');
 const plot=large=>`<span class="natPlot" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${path}" vector-effect="non-scaling-stroke"/></svg>${rows.map((r,i)=>{
  if(!num(r[2]))return '';
  const mark=i===end?'latest':i===recent?.j?'prior':!joins[i]&&!joins[i+1]?'isolated':'';
  return large||mark?`<i class="${mark}" style="left:${x(i)}%;top:${y(r)}%" title="${esc(r[0]+' · '+r[3])}"></i>`:'';
 }).join('')}</span>`;
 const preview=`<span class="natPreview">${plot(false)}</span><span class="natDelta">${recent?esc(recent.label):'—'}<small>${recent?'vs '+esc(rows[recent.j][0]):'No annual pair'}</small></span>`;
 const point=(label,i)=>`<div><small>${label} · ${esc(rows[i][0])}</small><b>${esc(rows[i][3]||'—')}</b></div>`;
 const detail=`<div class="natHistory"><div class="natFacts">${point('Latest',end)}${recent?point('Year earlier',recent.j):''}${biggest?`<div><small>Largest annual shift</small><b>${esc(biggest.label)} · ${esc(rows[biggest.j][0])} to ${esc(rows[biggest.i][0])}</b></div>`:''}</div>
 ${plot(true)}<div class="natAxis"><small>${esc(rows[0][0])}</small><small>${esc(rows[end][0])}</small></div>
 <small>Range ${esc(rows.find(r=>r[2]===lo)[3])} to ${esc(rows.find(r=>r[2]===hi)[3])}.${recent?' The hollow marker shows a year earlier.':''}${joins.slice(1).some(v=>!v)?' Gaps indicate missing values, breaks or unmatched periods.':''}</small></div>`;
 return {preview,detail,changes};
}
function national(){
 const a=db.estate,stats=db.national||{};
 const tile=(label,value,sub)=>`<div><small>${label}</small><strong>${value}</strong><span>${sub}</span></div>`;
 const hero=a?`<section class="panel estateHero">${miniHead('Population and capacity',dateText(a.date)+' · '+a.units+' reporting units',evSourceLink(a.url,'Monthly bulletin'))}<div>
 ${tile('Population',number(a.population),'People in the monthly return')}
 ${tile('Operational capacity',number(a.capacity),'After the estate operating margin')}
 ${tile('Occupancy',number(100*a.population/a.capacity,1)+'%','Of operational capacity')}
 ${tile('Uncrowded capacity',number(a.uncrowded),number(Math.abs(a.population-a.uncrowded))+' people '+(a.population>=a.uncrowded?'above':'below')+' this level')}</div></section>`:'';
 return `<div class="titlebar"><div><h1>England and Wales</h1><p class="meta">National totals and breakdowns · Separate from individual establishment returns</p></div>${btn('go',esc(full(selected)),'Building2','btn','overview')}</div>${hero}
 <section class="panel estateBody">${miniHead('National measures',Object.keys(stats).length+' series and breakdowns from Justice Data. Each line spans its own range. Changes compare published figures one year apart. Shares show the largest category.')}${tableFilters(Object.values(nationalTopics),filter,'Search national measures')}<div id="results"></div></section>`;
}
function nationalRows(){
 const all=Object.entries(db.national||{}).filter(([key,m])=>(!filter||nationalTopics[m.topic]===filter)&&has(m.name+' '+key+' '+m.rows.map(r=>r[0]).join(' '),term));
 rowsExport=[['Topic','National measure','Period or category','Period detail','Value as supplied','Published display','Break in series','Note','Publication date','Source']];
 const show=([key,m])=>{
  const series=m.series,lastRow=m.rows.at(-1)||[],trend=series?natTrend(m.rows):null;
  const dt=series?lastRow[0]:m.period|| (m.published?'Published '+dateText(m.published):'Period unspecified');
  const total=!series&&m.rows.length&&m.rows.every(r=>num(r[2])&&r[2]>=0)?m.rows.reduce((n,r)=>n+r[2],0):null;
  const top=total?m.rows.reduce((a,b)=>b[2]>a[2]?b:a):null,shareTop=top?100*top[2]/total:null;
  const preview=series?trend.preview:top?`<span class="natPreview">${proportionBar(shareTop)}</span><span class="natDelta">${number(shareTop,1)}%<small>${esc(top[0])}</small></span>`:'';
  const value=series?lastRow[3]||'—':!num(total)?'—':number(total)+(key==='prison-staff-overview'?' FTEs':key.startsWith('jin-prison-population')?' people':' prisons');
  const link='https://data.justice.gov.uk/prisons'+(m.topic==='overview'?'':'/'+m.topic+'#'+key);
  for(const r of m.rows)rowsExport.push([nationalTopics[m.topic],m.name,r[0],series?r[1]:m.period,r[2],r[3],r[4],r[5],m.published,m.api]);
  const lines=(series?[...m.rows].reverse():m.rows).map((r,i)=>{
   const years=series&&String(r[1]).match(/\b\d{4}\b/g);
   const label=series&&r[1]&&(!years||+years.at(-1)-years[0]<=1)?r[1]:r[0];
   const share=!series&&total>0&&num(r[2])?100*r[2]/total:null;
   const delta=trend?.changes[m.rows.length-i-1];
   return `<div class="natLine"><span>${esc(label)}${r[4]||r[5]?'<small>'+esc(r[5]||'Break in series')+'</small>':''}</span>${series?'':`<div>${proportionBar(share)}</div>`}<b>${esc(r[3]||'—')}</b><span>${series?esc(delta?.label||'—'):num(share)?number(share,1)+'%':'—'}</span></div>`
  }).join('');
  return `<details class="natItem"><summary>${ico('ChevronRight')}<span class="natName">${esc(m.name)}${key==='population'?' · offender management series':''}<small>${esc(dt)}</small></span><b>${esc(value)}</b>${preview}</summary><div class="natDetail">${trend?.detail||''}${m.note?`<p class="note">${esc(m.note)}</p>`:''}
  <p class="note">${series?'The last column shows change from a year earlier. Percentage changes are in percentage points (pp).':'Bars show each category’s share of the total shown.'}</p>
  <div class="natRows ${series?'natSeries':''}" role="region" aria-label="${esc(m.name)} figures" tabindex="0">${lines}</div><div class="row seam">${evSourceLink(link,'Justice Data')}${evSourceLink(m.api,'Raw data')}</div></div></details>`;
 };
 const spotlight=['jin-prison-population-age','jin-prison-population-offence','performance-band','employment-on-release'].map(k=>all.find(([id])=>k===id)).filter(Boolean);
 const feature=([key,m])=>{
  if(!m.rows.length||m.rows.some(r=>!num(r[2])))return '';
  const sorted=m.rows.slice().sort((a,b)=>b[2]-a[2]),top=sorted[0];
  const outcome=key==='employment-on-release',graded=key==='performance-band';
  const total=sorted.reduce((n,r)=>n+r[2],0),n=outcome?m.rows.find(r=>r[0]==='Achieved target')?.[2]:graded?m.rows.filter(r=>/^[34] /.test(r[0])).reduce((n,r)=>n+r[2],0):top[2];
  if(!num(n)||!total)return '';
  return `<button class="natFeature" data-act="nationalItem" data-v="${key}"><small>${outcome?'Employment at six weeks':graded?'Annual performance':key.endsWith('age')?'Largest age group':'Largest offence group'} ${ico('ChevronRight')}</small><strong>${outcome||graded?number(n)+' of '+number(total):esc(top[0])}</strong><span>${outcome?'prisons met their target':graded?'prisons rated good or outstanding':number(n)+' people · '+number(100*n/total,1)+'% of '+(key.endsWith('age')?'the population':'listed offences')}</span>${proportionBar(100*n/total)}<small>${esc(m.period|| (m.published?'Published '+dateText(m.published):''))}</small></button>`;
 };
 $('results').innerHTML=all.length?(!term&&!filter?`<div class="nationalFeatures">${spotlight.map(feature).join('')}</div>`:'')+Object.entries(nationalTopics).map(([topic,title])=>{
  const items=all.filter(([id,m])=>m.topic===topic);
  return items.length?`<h3 class="natHeading">${esc(title)}</h3>`+items.map(item=>`<div id="nat-${item[0]}">${show(item)}</div>`).join(''):''
 }).join(''):noData();
}


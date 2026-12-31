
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
const nationalTopics={'monthly':'Monthly population and capacity','offender-management':'Population and movement','safety-and-order':'Safety and order','additional':'Performance and staffing','life-after-prison':'Life after prison','public-protection':'Public protection','prison-reform':'Drugs and treatment','overview':'Population and estate profile'};
// Financial years, dated snapshots and calendar quarters each have their own cadence.
function natPeriod(label,monthly=false){
 if(monthly){
  const [name,year]=label.split(' '),m=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].indexOf(name);
  return m>=0&&Number.isInteger(+year)?['month',12*+year+m,12]:null
 }
 const fy=/^(\d{4})-(\d{2})$/.exec(label);
 if(fy&&(+fy[1]+1)%100===+fy[2])return ['fy',+fy[1],1];
 const quarter=/^(Jan-Mar|Apr-Jun|Jul-Sep|Oct-Dec) (\d{4})$/.exec(label);
 if(quarter)return ['quarter',4*+quarter[2]+['Jan-Mar','Apr-Jun','Jul-Sep','Oct-Dec'].indexOf(quarter[1]),4];
 const snapshot=/^((?:\d{2}-)?[A-Za-z]+[ -])(\d{4})$/.exec(label);
 return snapshot?[snapshot[1],+snapshot[2],1]:null;
}

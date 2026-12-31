// National time series retain their own publication calendar. Axis slots also
// include omitted periods, so the cursor, labels and gaps share the same scale.
function enTimeline(m,end){
 const rows=m.rows.slice(0,end+1).map((r,i)=>({r,i,period:natPeriod(r[0],!!m.monthly)}));
 const last=rows.at(-1)?.period;
 const regular=last&&rows.every(({period:p},i)=>p&&p[0]===last[0]&&(!i||p[1]>rows[i-1].period[1]));
 const frequency=regular?last[2]:0;
 const span=regular?last[1]-rows[0].period[1]:0;
 const ranges=[...(frequency>1?[1]:[]),3,5,10].filter(years=>frequency&&years*frequency<span).map(years=>years+'Y');
 return {rows,frequency,span,ranges:[...ranges,'All']}
}
function enRanges(m,end){return enTimeline(m,end).ranges}
// A zoomed line exaggerates tiny changes in two or three published rates.
const enShortRate=m=>m.unit==='%'&&m.rows.length>1&&m.rows.length<=3&&m.rows.every(r=>num(r[2])&&r[2]>=0&&r[2]<=1);
function enChart(key,m,end,range,other=null){
 const {rows,frequency,span,ranges}=enTimeline(m,end);
 if(!rows.length)return '';
 const selected=ranges.includes(range)?range:'All';
 const title=m.shortName||m.name;
 const buttons=ranges.map(k=>`<button type="button" data-act="enRange" data-v="${k}" aria-pressed="${k===selected}" aria-label="${k==='All'?'All available periods':parseInt(k)+(k==='1Y'?' year':' years')}">${k}</button>`).join('');
 const head=`<div class="lvHead"><h2>${esc(title)}</h2>${ranges.length>1?'<div class="lvRanges" role="group" aria-label="Chart range">'+buttons+'</div>':''}</div>`;
 const start=`<div class="lvTrend enChart" data-series="${esc(key)}">${head}`;
 if(enShortRate(m)){
  const bars=m.rows.map((r,i)=>`<button type="button" data-act="enReturn" data-v="${i}" aria-pressed="${i===end}">
    <span>${esc(enDateLabel(r[0]))}</span><span class="enRateBar" aria-hidden="true"><i style="width:${100*r[2]}%"></i></span><b>${esc(enPublished(r))}</b></button>`).join('');
  return `${start}<div class="lvLegend">Annual percentage · All ${m.rows.length} returns</div><div class="enShort" role="group" aria-label="Select a reporting year">${bars}</div>
   <small>Each bar uses the full 0–100% scale.</small></div>`
 }
 const percent=s=>s.unit==='%'||s.rows.some(r=>String(r[3]).includes('%'));
 const pct=percent(m),factor=pct?100:1;
 // A second line can use the same scale only if it is aligned and commensurate.
 const sameUnit=other&&pct===percent(other)&&(!m.unit||!other.unit||m.unit===other.unit||
  [m.unit,other.unit].every(s=>['places','people'].includes(s)));
 const pairs=new Map();
 if(sameUnit)other.rows.forEach((r,i)=>pairs.set(r[0],{r,i}));
 const steps=selected==='All'?span:parseInt(selected)*frequency;
 const points=frequency?Array(steps+1).fill(null):[...rows];
 if(frequency){
  const first=rows.at(-1).period[1]-steps;
  for(const p of rows)if(p.period[1]>=first)points[p.period[1]-first]=p
 }
 const n=points.length;
 const series=points.map(p=>p&&({r:p.r,i:p.i}));
 const paired=points.map(p=>p&&pairs.get(p.r[0]));
 const second=paired.some(p=>num(p?.r[2]));
 const values=[...series,...paired].flatMap(p=>num(p?.r[2])?[p.r[2]*factor]:[]);
 const display=p=>num(p?.r[2])?p.r[3]??number(p.r[2]*factor,2)+(pct?'%':''):'No return';
 if(n===1||!values.length){
  const secondary=second?'<span>'+esc(other.shortName||other.name)+' · '+esc(display(paired[0]))+'</span>':'';
  return start+'<div class="enSingle"><span>'+esc(rows.at(-1).r[0])+'</span><strong>'+esc(display(series.at(-1)))+'</strong>'+secondary+'</div></div>'
 }
 const low=Math.min(...values),high=Math.max(...values);
 const raw=(high-low||Math.max(1,Math.abs(high)/10))/4,base=10**Math.floor(Math.log10(raw));
 let step=[1,1.5,2,2.5,3,5,10].map(x=>x*base).find(x=>x>=raw)||raw;
 if(values.every(Number.isInteger)&&!pct)step=Math.max(1,Math.ceil(step));
 const floor=Math.floor(low/step)*step,ceil=Math.max(floor+step,Math.ceil(high/step)*step);
 const x=i=>+(100*i/(n-1)).toFixed(4),y=p=>+(100*(ceil-p.r[2]*factor)/(ceil-floor)).toFixed(4);
 const ticks=Array.from({length:Math.round((ceil-floor)/step)+1},(_,i)=>ceil-i*step);
 const grid=ticks.map(v=>`<div class="lvTick" style="top:${100*(ceil-v)/(ceil-floor)}%"><span>${number(+v.toFixed(5),4)}${pct?'%':''}</span></div>`).join('');
 const canJoin=(a,b)=>frequency&&num(a?.r[2])&&num(b?.r[2])&&!b.r[4]&&b.i===a.i+1;
 function draw(data,secondary){
  let path='',dots='',area='',run=[];
  data.forEach((p,i)=>{
   if(!num(p?.r[2]))return;
   const pos=x(i)+' '+y(p);
   run.push(pos);
   const next=canJoin(p,data[i+1]);
   if(n<=14||i===n-1||(!next&&!canJoin(data[i-1],p))){
    dots+=`<i class="lvPin${secondary?' enOther':''}" style="left:${x(i)}%;top:${y(p)}%"></i>`
   }
   if(next)return;
   if(run.length>1){
    const line='M'+run.join(' L');
    path+=line;
    if(!secondary)area+=line+' V100 H'+x(i-run.length+1)+' Z'
   }
   run=[]
  });
  const shade=area?`<path d="${area}" fill="url(#enArea)"/>`:'';
  return {svg:shade+`<path class="${secondary?'lvGuide':'lvCurve'}" d="${path}"/>`,dots}
 }
 const main=draw(series,false),guide=second?draw(paired,true):null;
 const axisLabel=p=>String(p.r[0]).replace(/^\d\d-([A-Za-z]+)-(\d{4})$/,'$1 $2')
  .replace(/^(\d{4})-(\d\d)$/,'$1–$2').replace(/^(\w{3})-(\w{3}) (?:19|20)(\d\d)$/,'$1–$2 $3');
 const count=Math.min(5,n);
 const marks=Array.from({length:count},(_,j)=>Math.round(j*(n-1)/(count-1)));
 const labels=marks.map((i,j)=>{
  if(!series[i])return '';
  const css=!j?'lvFirst':j===count-1?'lvLast':j===2&&count===5?'enMiddle':'enInner';
  return `<span class="lvX ${css}" style="left:${x(i)}%">${esc(axisLabel(series[i]))}</span>`
 }).join('');
 const cadence=({12:'Monthly',4:'Quarterly',1:'Annual'})[frequency]||'Separate returns';
 const unit=pct?'Percentage':second&&m.unit&&other.unit&&m.unit!==other.unit?'people and places':m.unit||'';
 const dates=[series.find(Boolean),series.at(-1)].map(p=>p.r[0]).join(' – ');
 const caption=second?[cadence,unit].filter(Boolean).join(' · '):dates;
 const legend=second?`<span><i></i>${esc(title)} <b>${esc(display(series.at(-1)))}</b></span><span><i class="lvRef0"></i>${esc(other.shortName||other.name)} <b>${esc(display(paired.at(-1)))}</b></span>`:
  '<span><i></i>'+esc([cadence,unit].filter(Boolean).join(' · '))+'</span>';
 const gaps=[series,...(second?[paired]:[])].some(data=>data.some((p,i)=>!num(p?.r[2])||i&&p.r[4]));
 const reading=(s,p)=>[s.shortName||s.name,display(p)].join(' ');
 const tips=series.map((p,i)=>p?[p.r[0],reading(m,p),second?reading(other,paired[i]):''].filter(Boolean).join(' · '):'No published return');
 const latest=series.at(-1);
 let endpoint='';
 if(!second&&num(latest.r[2])){
  const height=y(latest),prior=series.slice(-Math.ceil(n*.12)-1,-1);
  const below=height<18||height<84&&prior.some(p=>num(p?.r[2])&&y(p)<height);
  endpoint=`<b class="lvEnd" style="left:100%;top:${height}%;margin-top:${below?9:-24}px">${esc(display(latest))}</b>`
 }
 return `${start}<div class="lvLegend">${legend}<span class="lvStamp">${esc(caption)}</span></div>
 <div class="lvHistory enHistory" role="slider" tabindex="0" aria-label="${esc(title)}. Use arrow keys to preview a period and Enter to select it." aria-valuemin="0" aria-valuemax="${n-1}" aria-valuenow="${n-1}" aria-valuetext="${esc(tips.at(-1))}"
 data-tips="${esc(JSON.stringify(tips))}" data-rows="${JSON.stringify(series.map(p=>num(p?.r[2])?p.i:null))}">
 <div class="lvPlot" aria-hidden="true">${grid}
 <svg viewBox="0 0 100 100" preserveAspectRatio="none">
 <defs><linearGradient id="enArea" x2="0" y2="1"><stop stop-color="var(--lvTeal)" stop-opacity=".22"/><stop offset="1" stop-color="var(--lvTeal)" stop-opacity=".01"/></linearGradient></defs>
 ${main.svg}${guide?.svg||''}</svg>${guide?.dots||''}${main.dots}${endpoint}${labels}<output hidden></output><div class="enCursor"></div></div></div>
 ${gaps?'<small class="enGap">Gaps mark missing returns or a change in reporting.</small>':''}</div>`
}
// Linked Views already handles the pointer and arrow-key tooltip. A selection
// is deliberate so moving across the chart never changes the reporting date.
for(const event of ['pointermove','keydown','click'])document.addEventListener(event,e=>{
 const chart=e.target.closest('.enHistory');
 if(!chart)return;
 const total=+chart.getAttribute('aria-valuemax');
 let i=+chart.getAttribute('aria-valuenow');
 if(event!=='keydown'){
  const box=chart.querySelector('.lvPlot').getBoundingClientRect();
  i=Math.max(0,Math.min(total,Math.round((e.clientX-box.left)*total/box.width)))
 }
 chart.querySelector('.enCursor').style.left=100*i/total+'%';
 if(event!=='click'&&e.key!=='Enter')return;
 const row=JSON.parse(chart.dataset.rows)[i];
 if(num(row))enChoosePoint(row)
});

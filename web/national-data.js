// Presentation metadata. All published values and break notes stay in db.national.
// Monthly figures use the national row from each bulletin, never sums of site places.
const enSections={
 overview:['National overview','estate-population','estate-capacity','estate-occupancy','assaults-rate-staff','prison-staff-sickness'],
 capacity:['Capacity & crowding','estate-population','estate-capacity','estate-occupancy','estate-uncrowded','crowding2','estate-spare','estate-baseline','prison-opcap','crowding'],
 population:['Population','population','population-remand','population-life','population-ipp','jin-prison-population-age','jin-prison-population-sex','jin-prison-population-offence','jin-prison-type','jin-prison-ownership'],
 safety:['Safety & order','assaults-rate-prisoner','assaults-rate-staff','self-harm-rate','self-inflicted-deaths','incidents-at-height','barricades','hostage','concerted-indiscipline','risk-management-audit'],
 movement:['Receptions & release','receptions','releases','rotl','accommodation-on-release','employment-on-release'],
 workforce:['Staffing & ratings','prison-staff-in-post','prison-staff-sickness','prison-staff-overview','performance-band'],
 protection:['Public protection','escapes','absconds','temporary-release-failures','releases-in-error','security-audit'],
 treatment:['Drugs & treatment','alcohol-drug-treatment','random-mandatory-drug-testing','random-mandatory-drug-testing-nps']
};
const enMonthlyFields={
 population:['Monthly prison population','people','The number held on the bulletin date. The annual population series uses a separate 30 June snapshot.'],
 capacity:['Usable operational capacity','places','The operational capacity available across the estate after deducting the national operating margin.'],
 occupancy:['Occupancy','%','Calculated as the monthly population divided by usable operational capacity. Cell sharing is measured separately.'],
 uncrowded:['Uncrowded places in use','places','Certified normal accommodation in use on the bulletin date. Places temporarily out of use are excluded.'],
 spare:['Spare operational places','places','Usable operational capacity less the prison population. A negative value indicates more people than available places.'],
 baseline:['Baseline uncrowded places','places','Baseline certified normal accommodation includes places temporarily out of use.']
};
// Short label, icon, display unit, chart title, optional second line on the same calendar.
const enSpec={
 'estate-population':['Population','Users','people','Population','estate-capacity'],
 'estate-capacity':['Usable capacity','Building2','places','Usable capacity','estate-population'],
 'estate-occupancy':['Occupancy','Gauge','%'],
 'estate-uncrowded':['Uncrowded places','BedDouble','places','Uncrowded places in use','estate-population'],
 'estate-baseline':['Baseline places','Building2','places','Baseline uncrowded places','estate-uncrowded'],
 'estate-spare':['Spare places','Building2','places','Spare operational places'],
 population:['June population','Users','people','Population on 30 June'],
 'population-life':['Life sentences','Users','people','Unreleased life sentences'],
 'population-remand':['On remand','Users','people','Prisoners on remand'],
 'population-ipp':['Unreleased IPP','Users','people','Unreleased IPP prisoners'],
 'prison-opcap':['June capacity','Building2','places','Usable capacity in June'],
 'jin-prison-population-age':['Largest age group','Users'],
 'jin-prison-population-offence':['Largest offence group','FileText'],
 'jin-prison-population-sex':['Population by sex','Users'],
 'jin-prison-ownership':['Sector','Building2'],
 'jin-prison-type':['Prison type','Building2'],
 receptions:['First receptions','Users','people','First receptions','releases'],
 releases:['Releases','CalendarDays','people','Releases','receptions'],
 rotl:['Temporary licence','CalendarDays','people','People released on temporary licence'],
 'assaults-rate-prisoner':['On prisoners','ShieldCheck','per 1,000','Prisoner-on-prisoner assaults','assaults-rate-staff'],
 'assaults-rate-staff':['Staff assaults','ShieldCheck','per 1,000','Assaults on staff','assaults-rate-prisoner'],
 'self-harm-rate':['Self-harm','HeartPulse','per 1,000','Self-harm incidents'],
 'self-inflicted-deaths':['Self-inflicted deaths','HeartPulse','deaths','Self-inflicted deaths'],
 'incidents-at-height':['At height','Activity','incidents','Incidents at height'],
 barricades:['Barricades','ShieldCheck','incidents','Barricades or prevention of access'],
 hostage:['Hostage incidents','ShieldCheck','incidents'],
 'concerted-indiscipline':['Indiscipline','ShieldCheck','incidents','Concerted indiscipline'],
 'risk-management-audit':['Risk management','ClipboardCheck'],
 'accommodation-on-release':['Night 1 housing','Building2'],
 'employment-on-release':['Work at 6 weeks','BriefcaseBusiness'],
 'performance-band':['Annual ratings','ClipboardCheck'],
 crowding2:['Crowding','BedDouble','%','Prisoners in crowded cells'],
 crowding:['Historic crowding','BedDouble','%','Crowding before 2024–25'],
 'releases-in-error':['Releases in error','ShieldCheck','releases'],
 'prison-staff-in-post':['Prison officers','BriefcaseBusiness','FTE','Band 3–5 officers in post'],
 'prison-staff-sickness':['Staff sickness','Activity','days','Days lost to sickness per FTE'],
 'prison-staff-overview':['Staff by role','Users'],
 escapes:['Escapes','ShieldCheck','escapes','Escapes from prisons and escorts'],
 absconds:['Absconds','ShieldCheck','absconds'],
 'temporary-release-failures':['Licence failures','CalendarDays','failures','Temporary release failures'],
 'security-audit':['Security audit','ClipboardCheck'],
 'random-mandatory-drug-testing':['Traditional drugs','ClipboardCheck','%','Positive tests for traditional drugs'],
 'random-mandatory-drug-testing-nps':['New substances','ClipboardCheck','%','Positive tests for new psychoactive substances'],
 'alcohol-drug-treatment':['Free of dependence','HeartPulse','%','Leaving treatment free of dependence']
};
const enExplain={
 'estate-population':'The population and both capacity figures come from the same monthly bulletin.',
 'estate-capacity':'Usable capacity already allows for the national operating margin. It is lower than the sum of prison capacities.',
 'estate-occupancy':'Occupancy compares people with usable places. Crowding records how many people share accommodation designed for fewer.',
 'estate-uncrowded':'The gap above uncrowded capacity is a count of places. It does not count everyone sharing a cell.',
 'estate-baseline':'Baseline includes accommodation that is temporarily out of use.',
 'estate-spare':'A negative result means the population exceeded usable operational capacity.',
 population:'A 30 June snapshot. The monthly bulletin and annual capacity series use different reference dates.',
 'population-remand':'Includes people awaiting trial and people convicted but awaiting sentence.',
 'population-ipp':'Imprisonment for public protection. Recalled IPP prisoners are excluded.',
 'population-life':'People serving a life sentence who have yet to be released. Recalls are excluded.',
 'prison-opcap':'Capacity on the last working Friday in June, after the operating margin. Use the monthly bulletin for occupancy.',
 receptions:'First receptions and releases count different events. Their difference cannot explain the change in population.',
 releases:'Releases at the end of the custodial part of a sentence. First receptions cover a different group.',
 rotl:'Individuals released on temporary licence can appear in more than one quarter.',
 'assaults-rate-staff':'Rates per 1,000 prisoners. An incident can involve both staff and prisoners. Do not add these rates.',
 'assaults-rate-prisoner':'Rates per 1,000 prisoners. An incident can involve both staff and prisoners. Do not add these rates.',
 'self-harm-rate':'Incidents per 1,000 prisoners. One person can be involved in several incidents.',
 'self-inflicted-deaths':'Classifications can change after an inquest or when more information becomes available.',
 'prison-staff-in-post':'Full-time equivalent band 3–5 officers at the end of March. The staff profile has its own reference date.',
 'prison-staff-sickness':'Average working days lost to sickness per full-time equivalent operational staff member.',
 crowding2:'Automated monthly returns began in 2024–25. Earlier manual returns are available separately.',
 crowding:'Manual returns ended in 2023–24. The current series uses automated returns.',
 'random-mandatory-drug-testing':'Historic tests only. Weighting changed in 2018–19. The publisher reports insufficient coverage for a current estimate.',
 'random-mandatory-drug-testing-nps':'Historic tests for new psychoactive substances only. The publisher reports insufficient coverage for a current estimate.',
 'alcohol-drug-treatment':'Share of adults leaving treatment who were free from drug or alcohol dependence.'
};
const enMonthName=day=>['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+day.slice(5,7)-1]+' '+day.slice(0,4);
const enDateLabel=s=>String(s||'').replace(/^(\d\d)-(\w+)-(\d{4})$/,'$1 $2 $3').replace(/^(\d{4})-(\d\d)$/,'$1–$2').replace(/^(\w{3})-(\w{3}) /,'$1–$2 ');
const enMonths=()=>db.estateHistory||[db.estate].filter(Boolean);
const enPublished=r=>num(r?.[2])?String(r[3]??number(r[2],3)):String(r?.[3]||'No return');
const enRate=(a,b)=>b>0?number(100*a/b,1)+'%':'—';
function enCadence(m,i){return natPeriod(m.rows[i]?.[0]||'',m.monthly)}
function enContinuous(m,i){
 const a=enCadence(m,i-1),b=enCadence(m,i);
 return i>0&&a&&b&&a[0]===b[0]&&a[1]+1===b[1]&&num(m.rows[i-1][2])&&num(m.rows[i][2])&&!m.rows[i][4]
}
function enChange(m,i,steps=enCadence(m,i)?.[2]){
 const j=i-steps;
 if(!steps||j<0)return null;
 for(let p=j+1;p<=i;p++)if(!enContinuous(m,p))return null;
 // Match the rounded values readers can verify in the published table.
 const parse=r=>/^(-?[\d.]+)\s*(%|days)?$/.exec(enPublished(r).replaceAll(',','').replace('−','-'));
 const a=parse(m.rows[j]),b=parse(m.rows[i]);
 if(!a||!b||a[2]!==b[2])return null;
 const d=+(+b[1]-a[1]).toFixed(4),unit=b[2]==='%'?' pp':b[2]?' '+b[2]:'';
 return {i,j,d,label:d?(d>0?'+':'−')+number(Math.abs(d),4)+unit:'Unchanged'}
}
let enCache=null;
function enMeasures(){
 if(enCache)return enCache;
 const out={};
 for(const [key,raw] of Object.entries(db.national||{})){
  // The source notes a change in 2018–19 that the API's break flags omit.
  const rows=key==='random-mandatory-drug-testing'?raw.rows.map(r=>r[0]==='2018-19'?[...r.slice(0,4),true,r[5]||'New weighted method']:r):raw.rows;
  out[key]={...raw,rows}
 }
 const months=enMonths();
 if(months.length)for(const [field,[name,unit,note]] of Object.entries(enMonthlyFields)){
  const rows=months.map(b=>{
   const n=field==='occupancy'?b.population/b.capacity:field==='spare'?b.capacity-b.population:b[field];
   return [enMonthName(b.date),dateText(b.date),n,unit==='%'?enRate(b.population,b.capacity):number(n),false,'']
  });
  out['estate-'+field]={monthly:true,series:true,name,unit,note,rows,topic:'monthly',api:months.at(-1).url}
 }
 for(const [key,m] of Object.entries(out)){
  const [label,icon,unit,shortName,other]=enSpec[key]||[];
  Object.assign(m,{key,label:label||m.name,icon:icon||'Activity',unit:unit||m.unit||'',shortName:shortName||label||m.name,other});
  if(m.series)m.changes=m.rows.map((r,i)=>enChange(m,i));
 }
 enCache=out;return out
}
function enExport(items){
 const csv=[['Topic','National measure','Period or category','Period detail','Value as supplied','Published display','Break in series','Note','Publication date','Source']];
 for(const m of items){
  // Preserve Justice Data values, notes and original break flags exactly.
  const raw=db.national[m.key]||m;
  raw.rows.forEach((r,i)=>{
   const b=m.monthly?enMonths()[i]:null;
   const computed=['estate-spare','estate-occupancy'].includes(m.key);
   csv.push([nationalTopics[m.topic]||m.topic,m.name,r[0],m.series?r[1]:m.period,r[2],r[3],r[4],computed?'Calculated from bulletin totals. '+m.note:r[5],m.published||'',b?.url||m.api])
  })
 }
 return csv
}
function enBulletinCSV(){
 return [['Report date','Reporting units','Population','Usable operational capacity','Uncrowded places in use','Baseline uncrowded places','Occupancy (%) calculated','Spare places calculated','Source'],...enMonths().map(b=>[b.date,b.units,b.population,b.capacity,b.uncrowded,b.baseline,+(100*b.population/b.capacity).toFixed(4),b.capacity-b.population,b.url])]
}

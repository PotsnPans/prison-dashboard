// Run against the self-contained candidate before it reaches Pages, or pass a deployed URL.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {readFileSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const base=new URL(process.argv[2]||pathToFileURL(path.resolve(__dirname,'../index.html')));
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:1380,height:960}});
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  const run=(fn,arg)=>page.evaluate(fn,arg);
  const load=async(site,section='overview',fragment='')=>{
   const url=new URL(base);
   url.searchParams.set('page',section);url.searchParams.set('site',site);url.hash=fragment;
   await page.goto(url.href,{timeout:60000});
   await page.waitForFunction(name=>typeof view!=='undefined'&&view===name&&document.querySelector('#main h1'),section);
  };
  const download=async selector=>{
   const wait=page.waitForEvent('download');
   await page.locator(selector).click();
   return readFileSync(await (await wait).path(),'utf8');
  };
  // Fixed examples guard the audited population. Intentional corrections should pass the
  // same alignment checks without stopping publication on an obsolete expected value.
  const revised=(metric,day)=>run(([id,date])=>(db.revisions||[]).some(r=>r.metric===id&&r.day===date),[metric,day]);
  const comparison=(sites,id,day,period,peers='official')=>load(sites[0],'compare',
   new URLSearchParams({sites:sites.join(','),measure:id,day,period,peers,groupYear:'2025–26'}).toString());
  const current=()=>run(()=>{
   const x=cmTable.find(x=>x.id===cmActive),r=x.records[0],csv=cmCSV([x]);
   const exportRow=Object.fromEntries(csv[0].map((label,i)=>[label,csv[1][i]]));
   return {day:M[x.id].slots[x.t][0],value:r.value,mean:x.national.value,n:x.national.n,
    peer:r.peer.value,peers:r.peer.n,median:x.national.median,verdict:cmStatus(x.id,r.value,r.peer),
    more:cmPosition(x.id,r.value,x.national)?.better,link:cmLink(),exportRow}
  });
  await load('felthama','compare');
  assert(await run(()=>cmSites().length>1&&cmSites().every(k=>A[k].cohort==='Children')));
  await comparison(['hollesleythebay','hollesleywarrenhill','wandsworth'],'wf_sickness','2026-03-31','Mar 2026');
  const march=await current();
  assert.equal(march.day,'2026-03-31');assert(march.n>=100);
  if(!await revised('wf_sickness',march.day)){
   assert.equal(march.n,102);assert.equal(march.value,7);assert.equal(march.mean.toFixed(2),'11.88');
   assert.equal(march.exportRow.Worksheet,'Table_21');
   assert.match(march.exportRow['File URL'],/accessibility_tables__final/);
  }
  assert.equal(await run(()=>['wf_sickness','wf_lost','wf_average_staff'].every(id=>{
   const days=M[id].slots.map(s=>s[0]);return days.length===new Set(days).size
  })),true);
  await page.reload();await page.waitForSelector('#cmFocus');
  assert.deepEqual(await current(),march);
  await comparison(['wandsworth','brixton','pentonville'],'saf_assault_rate','2026-05-31','May 2026');
  const may=await current();
  assert.equal(may.day,'2026-05-31');
  const openPanel=async key=>{
   await page.locator('.lcTabs [data-v="'+key+'"]').click();
   assert.equal(await page.locator('.lcPane:visible').count(),1);
   assert.equal(await page.locator('.lcPane:visible').getAttribute('id'),'lc-'+key);
  };
  assert.equal(await page.locator('#lcSitesStrip .lcsCard').count(),3);
  await openPanel('measures');
  const row=page.locator('button[data-act=cmMeasure][data-v=saf_assault_rate]');
  await row.click();
  const picked=await current();
  assert.equal(picked.day,may.day);assert.equal(picked.value,may.value);
  const published=await run(()=>rows('saf_assault_rate','wandsworth').find(r=>slot('saf_assault_rate',r)[0]==='2026-05-31')[1]);
  assert.equal(picked.value,published);
  assert.equal(picked.exportRow.Value,published);assert.equal(picked.exportRow['Period date'],may.day);
  assert.match(await page.locator('#cmPeriod option:checked').innerText(),/May 2026/);
  assert((await page.locator('.lcFacts').innerText()).includes(String(+published.toFixed(2))));
  assert.match(await page.locator('.cmhHeading').textContent(),/May 2026/);
  assert.match(await download('[data-act=cmExport]'),/2026-05-31/);
  await openPanel('measures');
  await page.selectOption('#cmCoverage','performance');
  await page.locator('[data-act=cmDisplay][data-v=national]').click();
  await page.fill('#query','assault');
  const before=await current();
  assert.equal(new URLSearchParams(new URL(before.link).hash.slice(1)).get('day'),may.day);
  await page.reload();await page.waitForSelector('#cmFocus');
  assert.deepEqual(await current(),before);
  assert.equal(await page.inputValue('#query'),'assault');
  assert.equal(await page.inputValue('#cmCoverage'),'performance');
  assert.equal(await run(()=>cmDisplay),'national');
  assert(await page.locator('#cmMatrix').isVisible());
  assert.equal((await download('[data-act=lcExportTable]')).trim().split(/\r?\n/).length,await run(()=>rowsExport.length));
  await page.locator('[data-act=lcReading][data-v="brixton|saf_assault_rate"]').click();
  assert.match(await page.locator('.distLegend').innerText(),/Brixton/);
  assert.deepEqual(await run(()=>[selected,ctInspected,lcPanel]),['wandsworth','brixton','benchmarks']);
  assert.equal((await current()).day,may.day);
  await page.selectOption('#cmSort','high');
  const ordered=await run(()=>lcOrderedSites());
  assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('.lcsCard'),el=>el.dataset.v)),ordered);
  assert.deepEqual(await run(()=>ctData.map(s=>s.k)),ordered);
  assert.deepEqual(await run(()=>JSON.parse(document.querySelector('.cmhPanel').dataset.cmh)[2]),ordered);
  assert.deepEqual(await run(()=>Array.from(document.querySelectorAll('.cmScroll thead th')).slice(2).map(el=>el.firstChild.textContent)),await run(()=>lcOrderedSites().map(full)));
  await openPanel('history');
  await page.locator('.cmhTracks').press('ArrowLeft');
  const earlierSlot=Number(await page.getAttribute('[data-act=lcPeriod]','data-v'));
  assert(await page.locator('[data-act=lcPeriod]').isEnabled());
  await page.click('[data-act=lcPeriod]');
  assert.deepEqual(await run(()=>[cmPeriodIndex,lcPanel,ctInspected,selected]),[earlierSlot,'benchmarks','brixton','wandsworth']);
  assert.equal(Number(await page.inputValue('#cmPeriod')),earlierSlot);
  await page.goBack();await page.waitForSelector('.cmhTracks');
  assert.equal((await current()).day,may.day);
  await page.click('[data-act=lcMetric][data-v=perf_rating]');
  assert(await page.locator('.lcGradeHistory').isVisible());
  const gradePeriod=page.locator('.lcGradeHistory [data-act=lcPeriod]').first();
  const priorGrade=await gradePeriod.getAttribute('data-v');
  await gradePeriod.click();
  assert.equal(await page.inputValue('#cmPeriod'),priorGrade);
  assert(await page.locator('.lcGrades').isVisible());
  assert.equal(await run(()=>lcItem().national.value),null);
  await page.click('[data-act=lcMetric][data-v=occupancy]');
  assert.equal(await page.locator('.lcsCard .cmVerdict').count(),0);
  await page.click('[data-act=cmChoose]');
  await page.fill('#cpQuery','rye hill');
  await page.locator('#cpResults input[value=ryehill]').check();
  await page.click('#cpApply');
  await page.reload();await page.waitForSelector('#lcSitesStrip');
  assert.deepEqual(await run(()=>cmSites()),['wandsworth','brixton','pentonville','ryehill']);
  assert.deepEqual(await run(()=>[cmActive,ctInspected,selected]),['occupancy','brixton','wandsworth']);
  await page.click('.lcActions [data-act=cmFirst]');
  assert.deepEqual(await run(()=>[selected,...cmSites()]),['brixton','brixton','wandsworth','pentonville','ryehill']);
  await page.click('.lcActions [data-act=cmRemove]');
  assert.deepEqual(await run(()=>cmSites()),['wandsworth','pentonville','ryehill']);
  console.log('Linked site inspection, shared ordering, historical periods, ratings, neutral results and site editing passed.');
  console.log('Aligned periods, workbook provenance, shared state and downloaded figures passed.',may.day,may.value);
  await comparison(['ryehill'],'perf_harm','2025-03-31','2024–25');
  const fixed=await current();assert.equal(fixed.exportRow['Group year'],'2025–26');
  await page.selectOption('#cmPeerMode','historical');
  const then=await current();
  if(!await revised('perf_harm',then.day)&&!await revised('perf_peers',then.day)&&!await revised('perf_peers','2026-03-31')){
   assert.equal(fixed.peers,8);assert.equal(fixed.verdict,'worse');
   assert.equal(then.peers,3);assert.equal(then.verdict,'better');
  }
  assert.equal(then.exportRow['Group year'],'2024–25');
  await comparison(['leicester'],'perf_harm','2026-03-31','2025–26');
  const leicester=await current();
  assert.equal(leicester.more,await run(()=>cmTable.find(x=>x.id===cmActive).national.values.filter(n=>n<cmTable.find(x=>x.id===cmActive).records[0].value).length));
  if(!await revised('perf_harm',leicester.day)){
   assert.equal(leicester.more,88);assert.equal(leicester.median.toFixed(2),'574.65');
   assert.match(await page.locator('.distPanel').innerText(),/88 of 120/);
  }
  assert.equal(await run(()=>{
   const id='perf_attendance',s=M[id].slots;
   const first=s.push(['2030-03-31','Jan–Mar 2030'])-1;
   const second=s.push(['2031-03-31','2030–31'])-1;
   const ok=comparable(id,[first],[second]);s.splice(first);return ok
  }),false);
  for(const site of ['usk','grendon']){
   await load(site);
   await page.locator('[data-act=lvSection][data-v=figures]').click();
   assert.equal(await page.locator('.overviewFacts [data-v=perf_cost_prisoner]').count(),0);
   assert.match(await page.locator('.reportHistory').innerText(),/Historical/);
   if(site==='usk'){
    assert.match(await page.locator('.reportHistory').innerText(),/Usk.*Prescoed/i);
    await page.locator('[data-act=jointDetail][data-v*="perf_cost_prisoner"]').click();
    assert.equal(await run(()=>selected),'uskprescoed');
    await page.keyboard.press('Escape');
    // Closing the detail dialog returns to the joint unit via history.back().
    await page.waitForFunction(()=>!$('dialog').open&&!new URLSearchParams(location.hash.slice(1)).has('detail'));
   }
  }
  await load('wandsworth');
  // Linked headlines and benchmark rows must agree with the underlying reports.
  const headlines=await run(()=>[...document.querySelectorAll('.ob .tile')].map(b=>b.dataset.v));
  assert.deepEqual(headlines,['population','saf_assault_rate','wf_adjusted','saf_crowding','wf_sickness']);
  assert(await run(()=>lvMetric==='population'&&lvWindow==='1Y'&&[...document.querySelectorAll('.tile')].every(b=>currentReturn(b.dataset.v)&&num(last(b.dataset.v)[1]))));
  const boardParity=()=>run(()=>{
   const items=stResults(selected,'both',stYears), shown=[...document.querySelectorAll('.lvWatch tbody tr')];
   return shown.length===4&&shown.every(b=>{
    const x=items.find(y=>y.id===b.dataset.v);
    return x&&[x.value,x.peer.value,x.national.value].every((v,i)=>b.cells[[1,3,4][i]].textContent===readable(fmt(x.id,v,true)))&&
     b.cells[2].textContent===(x.old?cmGap(x.id,x.value,x.old[1]):'—');
   });
  });
  assert(await boardParity());
  for(const id of headlines){
   await page.locator('.tile[data-v="'+id+'"]').click();
   assert.equal(await page.getAttribute('.lvFocus','data-metric'),id);
   assert.equal(await page.getAttribute('.tile[aria-pressed=true]','data-v'),id);
   assert.equal(await page.getAttribute('.lvHead [data-act=detail]','data-v'),id);
  }
  await page.locator('.tile[data-v=population]').click();
  assert.equal(await page.getAttribute('.lvHistory','aria-valuemax'),'11');
  await page.locator('.lvHistory').press('ArrowLeft');
  assert.equal(await page.getAttribute('.lvHistory','aria-valuenow'),'10');
  const earlier=(await page.locator('[data-lv-period] option').nth(1).getAttribute('value'));
  await page.selectOption('[data-lv-period]',earlier);
  await page.locator('[data-act=lvRange][data-v="3Y"]').click();
  assert.equal(await page.getAttribute('.lvFocus','data-period'),earlier);
  await page.selectOption('#lvReleaseYear','2025-03-31');
  assert(await run(()=>[...document.querySelectorAll('.lvReleaseRow')].every(b=>{
   const id=b.dataset.v,r=rows(id).find(r=>slot(id,r)[0]==='2025-03-31');
   return r&&b.querySelector('b').textContent===fmt(id,r[1]);
  })));
  await page.reload();await page.waitForSelector('.lvFocus');
  assert.equal(await page.getAttribute('.lvFocus','data-period'),earlier);
  assert.equal(await page.getAttribute('.lvFocus','data-window'),'3Y');
  assert.equal(await page.inputValue('#lvReleaseYear'),'2025-03-31');
  await page.locator('[data-act=lvSection][data-v=incidents]').click();
  assert.equal(await page.locator('.obHeat .cell').count(),48);
  await page.locator('.obHeat .cell').first().click();
  assert.equal(await run(()=>detailKey),'saf_assaults_month');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!$('dialog').open&&!new URLSearchParams(location.hash.slice(1)).has('detail'));
  await page.locator('.lvWatch [data-act=obGroup]').click();
  assert.equal(await run(()=>stFilter),'all');
  assert.equal(await page.locator('.lvExtra:visible').count(),1);
  await page.selectOption('#stYears','3');
  assert(await boardParity());
  await page.selectOption('#stYears','1');
  assert(await boardParity());
  console.log('Linked headlines, peer and national parity, targets, timelines and monthly incidents passed.');
  assert.equal(await page.locator('.stTrajectory button').count(),4);
  await page.locator('.stTrajectory button:enabled').first().click();
  assert(await run(()=>[...document.querySelectorAll('.stCard')].every(b=>stQuadrant(stResults().find(x=>x.id===b.dataset.v))===stFilter)));
  const report=await download('[data-act=stExport]');
  assert.match(report,/National standard deviation/);assert.match(report,/Worksheet/);
  assert.match(await run(()=>stEvidence(stResults()[0])),/Source · .+https:\/\//);
  console.log('Historical groups, medians, trend windows, historical costs and evidence passed.');
  const group=['wandsworth','brixton','ryehill','dartmoor','uskprescoed','felthama'];
  await comparison(group,'saf_assault_rate','2026-05-31','May 2026');
  await openPanel('trajectory');
  assert.deepEqual(await run(()=>ctData.map(site=>site.k)),group);
  assert.equal(await page.locator('.ctGrid tbody tr').count(),4);
  assert(await run(()=>ctData.filter(s=>A[s.k].kind!=='Current').every(s=>!s.items.length)));
  const parity=()=>run(()=>{
   const before=cmSites(),ref=selected;
   for(const site of ctData){
    const overview=stResults(site.k,ctRank,ctYears);
    if(overview.length!==site.items.length)return false;
    for(const [i,x] of overview.entries()){
     const shown=site.items[i],key=stQuadrant(x);
     if(x.id!==shown.id||x.side!==shown.side||x.trend!==shown.trend||x.score!==shown.score||
       x.value!==shown.value||x.peer.contributors.includes(site.k))return false;
     if(key&&(!site.groups[key].includes(shown)||!x.old))return false;
    }
   }
   return ref===selected&&before.join()===cmSites().join()
  });
  assert(await parity());
  await page.click('[data-act=ctView][data-v=gaps]');
  const highlight=page.locator('.ctGrid [data-act=ctInspect][data-site=brixton]').first();
  const selectedFinding=await highlight.evaluate(b=>[b.dataset.measure,ctData.find(s=>s.k==='brixton').items.find(x=>x.id===b.dataset.measure).t]);
  await highlight.click();
  assert.deepEqual(await run(()=>[cmActive,cmPeriodIndex]),selectedFinding);
  assert.deepEqual(await run(()=>cmSites()),group);
  assert.match(await page.locator('.lcSummary').innerText(),/Brixton/);
  assert(await page.locator('.lcTrajectoryNote').isVisible());
  assert.equal(await page.getAttribute('.lcsCard[aria-pressed=true]','data-v'),'brixton');
  await page.selectOption('#cmPeerMode','function');
  await openPanel('trajectory');
  await page.selectOption('#ctRank','national');
  await page.selectOption('#ctYears','3');
  await page.click('[data-act=ctView][data-v=measures]');
  await page.reload();await page.waitForSelector('#ctScroll');
  assert.deepEqual(await run(()=>[ctRank,ctYears,ctView,cmPeerMode]),['national',3,'measures','function']);
  assert(await parity());
  assert(await run(()=>ctData.every(s=>s.items.every(x=>!x.old||stMonth(slot(x.id,x.row)[0])-stMonth(slot(x.id,x.old)[0])===36))));
  const trajectories=await download('[data-act=ctExport]');
  assert.match(trajectories,/Trajectory/);assert.match(trajectories,/Wandsworth/);assert.match(trajectories,/Brixton/);
  assert.equal(trajectories.trim().split(/\r?\n/).length,await run(()=>1+ctData.reduce((n,s)=>n+s.items.length,0)));
  await page.setViewportSize({width:390,height:850});
  await openPanel('benchmarks');
  assert(await run(()=>Math.abs($('lcSitesStrip').clientWidth/document.querySelector('.lcsCard').offsetWidth-2)<.03));
  await page.locator('.lcsCard').first().press('End');
  await page.keyboard.press('Enter');
  assert.deepEqual(await run(()=>[ctInspected,selected]),[group.at(-1),group[0]]);
  await page.click('[data-act=lcMetric][data-v=perf_cost_prisoner]');
  assert.equal(await run(()=>cmActive),'perf_cost_prisoner');
  await openPanel('trajectory');
  assert(await run(()=>$('ctScroll').scrollLeft>5&&document.querySelector('#ctScroll .lcInspected').dataset.site===ctInspected));
  await page.click('[data-act=ctScroll][data-v="-1"]');
  await page.waitForFunction(()=>$('ctScroll').scrollLeft+$('ctScroll').clientWidth<$('ctScroll').scrollWidth-5);
  const previousLeft=await run(()=>$('ctScroll').scrollLeft);
  await page.click('[data-act=ctScroll][data-v="1"]');
  await page.waitForFunction(x=>$('ctScroll').scrollLeft>x,previousLeft);
  assert(await run(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.setViewportSize({width:1380,height:960});
  await page.click('.ctFold');assert.equal(await page.locator('#ctScroll').count(),0);
  await page.click('.ctFold');await page.waitForSelector('#ctScroll');
  console.log('Cross-site trajectory, per-prison rankings, drill-through, mobile scrolling and export passed.');
  // Linked topic selections preserve complete records while bringing one group into view.
  await load('wandsworth','population');
  for(const topic of ['population','safety','workforce','performance','outcomes','cost','inspections']){
   await page.locator('.lvTopics [data-v="'+topic+'"]').click();
   const ids=await run(()=>[...document.querySelectorAll('.tpLinked .tile')].map(b=>b.dataset.v));
   assert(ids.length>=3&&ids.length<=5,topic+' linked choices');
   for(const id of ids){
    await page.locator('.tpLinked .tile[data-v="'+id+'"]').click();
    assert.equal(await page.getAttribute('.tpFocus','data-metric'),id);
    assert.equal(await page.getAttribute('.tpLinked .tile[aria-pressed=true]','data-v'),id);
    assert.equal(await page.getAttribute('.tpLinks [data-act=detail]','data-v'),id);
    assert.equal(await page.locator('.tpPane:visible').count(),1);
    assert(await run(()=>document.querySelector('.tpFocus').dataset.period===slot(tpKey,last(tpKey))[0]));
   }
   await page.locator('.siteTools [data-act=jumpMeasures]').click();
   assert(await page.locator('#measureBrowser').isVisible());
   assert(await run(()=>getIds().reduce((n,id)=>n+rows(id).length,0)===rowsExport.length-1));
  }
  await page.locator('.lvTopics [data-v=safety]').click();
  await page.locator('.tpLinked .tile[data-v=saf_staff_month]').click();
  const date=await page.locator('[data-tp-period] option').nth(1).getAttribute('value');
  await page.selectOption('[data-tp-period]',date);
  await page.click('[data-act=tpRange][data-v="3Y"]');
  assert(await page.locator('#tp-monthly').isVisible());
  await page.click('[data-act=tpAcross]');
  assert.deepEqual(await run(()=>[dxMetric,M[dxMetric].slots[dxPeriod][0]]),['saf_staff_month',date]);
  await page.goBack();await page.waitForSelector('.tpFocus');
  assert.deepEqual(await run(()=>[tpKey,tpEnd,tpWindow,tpPane]),['saf_staff_month',date,'3Y','monthly']);
  await page.selectOption('#dxSections','jump-monthly-safety-incidents');
  assert(await run(()=>document.activeElement.dataset.jump==='jump-monthly-safety-incidents'));
  await load('wandsworth','reports');
  await page.locator('[data-ev-date="0"]').click();
  assert(await run(()=>filter==='0'&&rowsExport.slice(1).every(row=>row[6]===db.reports[selected][0].url)));
  await page.locator('[data-ev-date=""]').click();
  assert.equal(await page.inputValue('#filter'),'');
  await load('wandsworth','survey');
  await page.locator('.tePage .tile').nth(1).click();
  await page.locator('[data-act=teTopic]').click();
  assert(await run(()=>$('teAnswers').open&&filter&&rowsExport.slice(1).every(row=>row[4]===filter)));
  await load('wandsworth','health');
  await page.click('[data-act=teSelect][data-v=services]');
  await page.reload();await page.waitForSelector('.evProvider');
  assert(await run(()=>document.querySelectorAll('.evService').length===db.health[selected].length));
  await page.click('[data-act=teSelect][data-v=questions]');
  assert.match(await download('[data-act=evPatientExport]'),/valid/i);
  console.log('Linked topic panels, period navigation, full measure tables, evidence and health CSV passed.');
  await load('cookhamwood','population');
  await page.click('[data-act=tpPane][data-v=nationality]');
  await page.locator('[data-custody=op_nat_total]').selectOption('2026-09-30');
  if(!await revised('op_nat_british','2026-09-30'))assert.match(await page.locator('.custodyBody').innerText(),/Withheld/);
  await load('wandsworth','outcomes');
  await page.click('[data-act=tpMetric][data-v=op_releases]');
  await page.locator('[data-custody=op_releases]').selectOption('2026-06-30');
  assert.equal(await page.inputValue('[data-tp-period]'),'2026-06-30');
  if(!await revised('op_releases','2026-06-30')&&!await revised('op_releases','2025-06-30'))assert.match(await page.locator('.custodyBody').first().innerText(),/29\s+fewer/);
  await page.selectOption('[data-tp-period]','2025-06-30');
  assert.equal(await page.inputValue('[data-custody=op_releases]'),'2025-06-30');
  await page.reload();await page.waitForSelector('.tpFocus');
  assert.equal(await page.inputValue('[data-tp-period]'),'2025-06-30');
  assert.equal(await page.inputValue('[data-custody=op_releases]'),'2025-06-30');
  assert(await run(()=>['op_nat_total','op_sds40','op_releases'].every(id=>!cmDirection(id)&&cmPeriod(id,0,[selected]).national.value===null)));
  await load('leicester','safety');
  await page.locator('.lvTopics [data-v=population]').click();
  await page.goBack();await page.waitForSelector('.tpFocus');
  assert.deepEqual(await run(()=>[view,selected]),['safety','leicester']);
  await page.goForward();await page.waitForSelector('.tpFocus[data-metric=population]');
  await page.reload();await page.waitForSelector('.tpFocus[data-metric=population]');
  assert.deepEqual(await run(()=>[view,selected]),['population','leicester']);
  const chart=page.locator('#main [role=slider]').first();
  await chart.focus();const reading=await chart.getAttribute('aria-valuetext');
  await page.keyboard.press('ArrowLeft');
  assert(reading&&reading!==await chart.getAttribute('aria-valuetext'));
  await page.setViewportSize({width:390,height:850});
  await load('wandsworth');
  await page.keyboard.press('Tab');
  assert(await run(()=>document.activeElement.matches('[data-act=mobile]')));
  await page.keyboard.press('Enter');
  assert.equal(await page.getAttribute('[data-act=mobile]','aria-expanded'),'true');
  await page.keyboard.press('Escape');
  assert(await run(()=>$('sidebar').inert&&document.activeElement.matches('[data-act=mobile]')));
  assert(await run(()=>document.documentElement.scrollWidth<=innerWidth+1));
  // Stay at phone width. Find data includes measures beyond the selected prison.
  await page.click('#header .dxLaunch');
  await page.click('.dxTypes [data-v=metrics]');
  assert(await run(()=>rowsExport.length-1===Object.keys(M).length&&Object.keys(M).length>metricList().length));
  await page.fill('#query','assault rate');
  assert(await run(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.click('[data-act=dxMetric][data-v=saf_assault_rate]');
  const mayIndex=await run(()=>M.saf_assault_rate.slots.findIndex(s=>s[0]==='2026-05-31'));
  await page.selectOption('#dxWhen',String(mayIndex));
  await page.fill('#query','Wandsworth');
  await page.check('[data-dx-pick=wandsworth]');
  const across=await download('#header [data-act=export]');
  assert.match(across,/Wandsworth/);assert.doesNotMatch(across,/Brixton/);
  assert.match(across,/2026-05-31/);assert(across.includes('"'+published+'"'));
  await page.fill('#query','Brixton');
  await page.check('[data-dx-pick=brixton]');
  assert(await run(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.click('[data-act=dxCompare]');
  assert.deepEqual(await run(()=>[cmSites(),cmActive,cmPeriodIndex]),[['wandsworth','brixton'],'saf_assault_rate',mayIndex]);
  await page.goBack();await page.waitForSelector('#dxWhen');
  assert.equal(await page.inputValue('#dxWhen'),String(mayIndex));
  assert.equal(await page.inputValue('#query'),'Brixton');
  assert.deepEqual(await run(()=>[...dxChosen]),['wandsworth','brixton']);
  await page.click('[data-act=dxClose]');
  assert.equal(await page.inputValue('#query'),'assault rate');
  await page.click('[data-act=mobile]');
  await page.click('#nav [data-v=all]');
  await page.fill('#query','saf_assault_rate');
  await page.click('[data-act=visualMode][data-v=trends]');
  const series=page.locator('.vmtRow:has([data-v=saf_assault_rate]) .vmtCell small');
  assert.deepEqual(await series.allTextContents(),await run(()=>{
   const id='saf_assault_rate',t=last(id)[0];
   return [t-3,t-2,t-1,t].map(i=>readable(labelPeriod(id,[i])))
  }));
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('layout'),'trends');
  assert(await run(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.match(await download('#header [data-act=export]'),/2026-05-31/);
  console.log('Find data, filtered downloads, cross-site comparison, history and dated mobile Trends passed.');
  // Check the distinction between the average site and the national population.
  await run(()=>go('explore',null,new URLSearchParams({metric:'saf_crowding'})));
  if(await run(()=>!!cmOfficialFigure(dxMetric,dxPeriod))){
   assert(await run(()=>document.querySelector('.dxOfficial').textContent.includes(fmt(dxMetric,cmOfficialFigure(dxMetric,dxPeriod).value))));
  }
  if(await page.locator('#filter option[value=lower]').count()){
   await page.selectOption('#filter','lower');
   assert(await run(()=>{
    const v=cmDataFor(dxMetric)[dxPeriod].get(selected)[1];
    return rowsExport.length>1&&rowsExport.slice(1).every(r=>r[1]==='Current'&&r[5]<v);
   }));
  }
  await run(()=>go('explore',null,new URLSearchParams({metric:'perf_rating'})));
  const categoryYear=await run(()=>M.perf_rating.slots.findIndex(s=>s[0]==='2022-03-31'));
  await page.selectOption('#dxWhen',String(categoryYear));
  assert.match(await page.locator('.dxGrades').innerText(),/Acceptable/);
  assert.equal(await page.locator('#sort option[value=high]').count(),0);
  await page.selectOption('#filter','missing');
  assert(await run(()=>rowsExport.slice(1).every(r=>!['Acceptable','Concern'].includes(r[5]))));
  await run(()=>go('explore',null,new URLSearchParams({metric:'wf_survey_morale'})));
  assert(await run(()=>dxPeriod===rows(dxMetric).findLast(r=>r[1]!=null)[0]));
  await run(()=>go('overview'));
  await page.selectOption('#dxSections','jump-evidence-for-this-site');
  assert(await run(()=>document.activeElement.dataset.jump==='jump-evidence-for-this-site'&&document.activeElement.getBoundingClientRect().top>=$('header').getBoundingClientRect().bottom));
  assert(await run(()=>symbolLabel('saf_youth_assault_rate','[x]')==='Withheld'&&symbolLabel('saf_crowding','. .')==='Unavailable'&&symbolLabel('perf_youth_amended','-')==='Not applicable'));
  console.log('Estate and site statistics, descriptive assessments, survey dates, section navigation and source codes passed.');
  await page.setViewportSize({width:1380,height:960});
  await load('wandsworth','national');
  const months=await run(()=>enMonths().length);
  const justiceRows=await run(()=>Object.values(db.national).reduce((n,m)=>n+m.rows.length,0));
  assert(months>=191&&justiceRows>=627);
  assert(await run(()=>{
   const all=enMeasures();
   return rowsExport.length===1+Object.values(all).reduce((n,m)=>n+m.rows.length,0)&&
    Object.values(all).every(m=>enKeys(enGroup(m.key)).includes(m.key)&&m.rows.length>0)&&
    $('results').querySelectorAll('.enIndicator').length===Object.keys(all).length&&
    document.querySelector('.enSummary .lvBig strong').textContent===number(db.estate.population)&&
    all['estate-capacity'].rows.at(-1)[2]===db.estate.capacity&&
    all['estate-occupancy'].rows.at(-1)[2]===db.estate.population/db.estate.capacity
  }));
  await page.click('[data-act=enRange][data-v="10Y"]');
  assert.equal(await page.getAttribute('.enHistory','aria-valuemax'),'120');
  await page.focus('.enHistory');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await run(()=>enEnd),months-1);
  await page.keyboard.press('Enter');
  assert.equal(await run(()=>enEnd),months-2);
  await page.click('[data-act=enMetric][data-v=estate-capacity]');
  assert.equal(await run(()=>enEnd),months-2);
  await page.click('.enPair');
  await page.selectOption('#enPeriod','8');
  await page.reload();
  await page.waitForSelector('.enSeries');
  assert.deepEqual(await run(()=>[enKey,enEnd,enWindow,enPaired]),['estate-capacity',8,'All',false]);
  assert.equal(await page.getAttribute('.enSummary a','href'),await run(()=>enMonths()[8].url));
  await page.click('.enLatest');
  await page.click('.enSummary [data-act=enShow]');
  assert.equal(await page.locator('.enTable tbody tr').count(),months);
  const bulletin=await download('[data-act=enMonthlyExport]');
  assert.equal(bulletin.trim().split(/\r?\n/).length,months+1);
  assert.match(bulletin,/2011-01-28/);
  assert(bulletin.includes(await run(()=>db.estate.url)));
  await page.locator('.enTable [data-act=enRow]').nth(12).click();
  assert.equal(await run(()=>enEnd),months-13);
  await page.click('[data-act=enPane][data-v=about]');
  assert.equal(await page.getAttribute('.enNotes a:first-of-type','href'),await run(()=>enMonths()[enEnd].url));
  await page.click('[data-act=enTopic][data-v=population]');
  assert(await run(()=>enKey==='population'&&document.querySelector('.enSeries').dataset.period.startsWith('30-Jun-')));
  await page.click('[data-act=enMetric][data-v=jin-prison-population-age]');
  await page.click('.enProfileRow[data-v="1"]');
  assert(await run(()=>enEnd===1&&$('enProfileDetail').innerText.includes(db.national[enKey].rows[1][0])));
  await page.click('[data-act=enPane][data-v=measures]');
  await page.selectOption('#enKind','justice');
  assert.equal(await run(()=>rowsExport.length),justiceRows+1);
  await page.selectOption('#enKind','profile');
  await page.fill('#query','Employment');
  assert.equal(await page.locator('#results .enIndicator').count(),1);
  assert.match(await download('[data-act=enFiltered]'),/Achieved target/);
  await page.click('#results [data-v=employment-on-release]');
  assert.match(await page.innerText('#enProfileDetail'),/Each prison counts once/);
  assert.equal(await run(()=>rowsExport.length),justiceRows+months*6+1);
  await page.goBack();
  await page.waitForSelector('#enKind:visible');
  assert.deepEqual(await run(()=>[enKind,term,enKey,enEnd]),['profile','Employment','jin-prison-population-age',1]);
  await page.fill('#query','no results here');
  assert(await page.isDisabled('#header [data-act=export]'));
  await load('wandsworth','national','section=nat-receptions');
  assert.deepEqual(await run(()=>[enKey,enPane]),['receptions','figures']);
  assert(await run(()=>{
   const m=enMeasures().receptions,i=m.rows.findIndex(r=>r[0]==='Apr-Jun 2014');
   const tests=enMeasures()['random-mandatory-drug-testing'];
   return i>0&&m.rows[i][2]==null&&m.changes.slice(i,i+5).every(c=>!c)&&
    !tests.changes[tests.rows.findIndex(r=>r[0]==='2018-19')]&&enMeasures().crowding2.changes[1]?.label.endsWith(' pp')
  }));
  assert.match(await download('[data-act=enDownload]'),/Apr-Jun 2014/);
  await page.click('[data-act=enTopic][data-v=capacity]');
  await page.click('[data-act=enMetric][data-v=crowding2]');
  if(await run(()=>enMeasures().crowding2.rows.length<=3)){
   await page.click('.enShort [data-v="0"]');
   assert.equal(await run(()=>enEnd),0);
   assert.match(await page.innerText('.enSummary'),/No annual comparison/);
  }
  await page.setViewportSize({width:320,height:800});
  await page.click('[data-act=enTopic][data-v=safety]');
  await page.click('#en-related [data-v=risk-management-audit]');
  assert(await run(()=>document.documentElement.scrollWidth<=innerWidth+1&&enKey==='risk-management-audit'));
  await page.click('.enTitle [data-act=go]');
  assert(await run(()=>view==='overview'&&selected==='wandsworth'));
  console.log('National monthly totals, calendar gaps, categories, accessible controls, routes and CSV downloads passed.');
  await load('wandsworth','freshness');
  assert(await run(()=>Object.keys(db.checks).length>=8));
  assert.deepEqual(errors,[]);
  console.log('Operational counts, suppression, browser history, keyboard controls and update status passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

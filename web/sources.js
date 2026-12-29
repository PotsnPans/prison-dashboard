// Saved files in the archive edition and publisher URLs in portable editions.
const sourceUrl=i=>archiveEdition?pathLink(F[i][0]):F[i][7];
const hosted=location.protocol!=='file:';
const workFiles=()=>!archiveEdition&&hosted?'<div class="row workFiles"><a class="btn" href="./index.html" download="Debriefed-Prisons.html">'+ico('Download')+'Offline dashboard</a></div>':'';
function sources(){
 const all=view==='library',a=sourceData();
 let heading=all?'Full catalogue':'Source files';
 let sub=number(a.length)+(all?' archived entries across England and Wales':' publications and name matches for '+full(selected));
 let note=all?'Search all releases, including national series and documents. The title opens the original file or service. The link beside it opens the publication page. Source links need an internet connection.':'Measures and surveys link to the original publications. A name match only identifies a possible reference. Check the sheet before using it. Source links need an internet connection.';
 if(archiveEdition)note=note.replace('Source links need an internet connection.','File names open the local copies. The adjacent icons open the online publications.');
 const extra=all?'':'<select id="sort" aria-label="Source type">'+options([['','All links'],['Measure','Measure'],['Survey','Survey'],['Name match','Name match']],order)+'</select>';
 return (all?'':chooseSite())+'<section class="panel">'+miniHead(heading,sub,all?btn('go','Back to site','','btn','overview'):btn('go','Full catalogue','LibraryBig','btn','library'))+'<p class="note">'+note+'</p>'+tableFilters([...new Set(a.map(x=>F[x[0]][3]))].sort(),filter,'Search titles and sources',extra)+'<div id="results"></div></section>';
}
function fileLink(i,sheet){
 const f=F[i];
 return '<div class="source"><a href="'+esc(sourceUrl(i))+'" aria-label="Source file" target="_blank" rel="noopener">'+ico('FileSpreadsheet')+'</a><div class="grow wrap"><a href="'+esc(sourceUrl(i))+'" target="_blank" rel="noopener">'+esc(f[1])+'</a> <a target="_blank" rel="noopener" title="Publication page" aria-label="Publication page" href="'+esc(f[5])+'">'+ico('ExternalLink')+'</a>'+(sheet?'<small class="path">'+esc(sheet)+'</small>':'')+'</div></div>';
}
function about(){
 showModal('About the data','<div class="aboutWork"><h3>England and Wales · '+checkLabel()+'</h3>'+checkDetails()+'<p>This dashboard includes '+Object.keys(M).length+' measures and fields, '+number(db.counts.values)+' numerical observations and '+db.counts.surveys+' prisoner survey summaries. The directory lists 126 prisons and young offender institutions. The secure training centre, historical sites and joint units have separate entries.</p><p>Check each period. Some figures are provisional, suppressed or unavailable. A blank is never counted as zero. A single event can appear under several headings. FTE means full-time equivalent and pp means percentage points.</p><p>Select the star beside a measure to save it under Highlights for this site. Selections stay in this browser. You can copy figures and publication links to use at work. Online sources need internet access.</p>'+(archiveEdition?'<div class="row"><a class="btn" href="START_HERE.html">Local archive</a><a class="btn" href="DASHBOARD_GUIDE.md">Dashboard guide</a></div>':workFiles())+'<div class="row">'+btn('go','Full catalogue','LibraryBig','btn','library')+btn('go','Data updates','Database','btn','freshness')+btn('go','Highlights','Star','btn','highlights')+'</div><p class="note">Independent analysis of public information from the Ministry of Justice, HMPPS, HM Inspectorate of Prisons and CQC. © Crown copyright, Open Government Licence v3.0 where applicable.</p></div>',true);
}


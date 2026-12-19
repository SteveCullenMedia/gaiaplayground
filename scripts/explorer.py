"""Build the parallel Explorer shell against the unmodified Playground release."""
from pathlib import Path
from hashlib import sha256
import subprocess
from tempfile import TemporaryDirectory
root=Path(__file__).resolve().parents[1]/'dist'
out=root/'explorer'
def read(n): return (root/n).read_text()
def emit(n,s):
 # Apply the workspace layer in memory so a mismatched Playground update
 # fails before the corresponding public file is replaced.
 base=s.replace('Gaia Playground','Gaia Explorer')
 patchfile=root.parent/'scripts'/('workspace-'+n+'.patch')
 with TemporaryDirectory() as tmp:
  target=Path(tmp)/n
  target.write_text(base)
  subprocess.run(['patch','--batch','--fuzz=0','-s',str(target),'-i',str(patchfile)],check=True)
  (out/n).write_bytes(target.read_bytes())
def patch(a,b):
 global s
 assert s.count(a)==1,a[:75]
 s=s.replace(a,b)
s=read('index.html')
patch('<head>','<head><base href="/"><meta name="theme-color" content="#070d18"><link rel="manifest" href="explorer/app.webmanifest">')
patch('<div id="sysCard"></div>','<div id="sysCard"></div><button class="earthWide" id="practiceLink">Virtual telescope</button>')
patch('</head>', '<link rel="stylesheet" href="explorer/design.css?v=3"></head>')
patch('<body>',"""<body data-scene="sky">
<div id="deck">
 <div id="signature"></div>
 <div id="destinations" role="group" aria-label="Views"></div>
 <div id="actions">
 <button title="Previous view" id="xBack" disabled data-icon="chev"></button>
 <button title="Search all views" id="xSearch" data-icon="search"></button>
 <button id="xLibrary" title="Saved views, projects and sharing"><svg width="19" height="21" viewBox="0 0 20 22" stroke="currentColor" fill="none" stroke-width="1.65"><path d="M4 3Q4 2 6 2H14Q16 2 16 3V19L10 15L4 19Z"/></svg></button>
 <button title="Save image or film" id="xCapture" data-icon="camera"></button>
 </div>
</div>
<dialog id="drawer">
 <div class="title"><span id="xTitle"></span><button title="Close" id="xClose" data-icon="close"></button></div>
 <section id="finder"><input type="search" id="xTerm" placeholder="Star, planet, region or Gaia ID" autocomplete="off" aria-label="Search Explorer"><div id="xHits"></div></section>
 <section id="collection" hidden>
  <div class="over" id="xKind">Current view</div>
  <input id="xName" maxlength="65" aria-label="Saved name">
  <div class="xPair"><button id="xSave">Save here</button><button id="xShare">Copy link</button></div>
  <div class="xPair"><button id="xFile">Export file</button><button id="xImport">Open file</button><input id="xUpload" type="file" accept=".json" hidden></div>
  <input id="xCopy" aria-label="Copy this link" hidden readonly>
  <p id="xStatus" role="status"></p>
  <div class="over">On this device</div><div id="xShelf"></div>
  <div class="over">Recent stops</div><div id="xRecent"></div>
  <div class="over">Travel offline</div>
  <button id="xOffline">Download essentials</button>
  <p id="offlineState">Sky maps, nearby 150K, Earth, systems and built-in flights. Larger samples and live queries require a connection.</p>
  <a href="/">Open Gaia Playground</a>
 </section>
</dialog>
<div id="iris" hidden></div>""")
patch('<span>Playground</span>','<span>Explorer</span>')
patch('<div id="localLayers" hidden>',"""<div id="localLayers" hidden>
<div id="sections" role="group" aria-label="Space settings"></div><div id="lab" hidden>""")
patch('<div id="visibility">', '</div><div id="looks"><div id="visibility">')
patch('<div class="over">Star sample</div>', '</div><div id="speedLab" hidden><div class="over">Star sample</div>')
patch('<div class="over">Color stars by</div>', '</div><div id="looks2"><div class="over">Color stars by</div>')
patch('<button id="trails"', '</div><div id="kinetics" hidden><button id="trails"')
patch('<div id="skyExposure">','</div><div id="skyExposure">')
patch('<div id="skyLayers">','''<div id="skyLayers">
<div class="over">All-sky atlas</div>''')
patch('<div id="layerbody">','<div id="layerbody">')
patch('<div id="skyExposure"><div','''<div id="skyExposure"><div id="survey"><div class="over">Archive · Gaia DR4</div>
<button id="loadCone">Resolve this field</button>
<p id="coneState">Load stars by sky position. Requests send field coordinates to GAVO.</p>
<div class="xPair"><button id="nextCone" disabled>Next page</button><button id="endCone" disabled>Clear</button></div>
</div><div''')
patch('</aside>', '''<div id="xUtility"><button id="xGuide" data-icon="info">Guide</button><button id="xScreen" data-icon="full">Full screen</button></div></aside>''')
patch('<div class="ob-cap">Observer</div>','''<div class="ob-cap">From Earth to orbit</div>
<button id="observeHost" class="earthWide">Locate TRAPPIST-1</button>
<p id="hostHorizon"></p>
<div class="ob-row" id="hostTrip" hidden><button id="hostNight">Find night</button><button id="hostLaunch">Fly to star</button></div>
<div class="ob-cap">Solar System</div>
<select id="solarTarget" aria-label="Track a Solar System object"></select>
<div class="ob-row"><button id="solarBodies">Planets</button><button id="solarMoon">Moon</button></div>
<p id="solarInfo"></p>
<div class="ob-cap">Observer</div>''')
patch('refraction, terrain, the Moon and planets.', 'refraction and terrain. Lunar and planetary positions use Astronomy Engine by Don Cross (MIT). Disk sizes are enlarged for visibility.')
patch('<div id="sysCard">','<button id="closeOrbit">Close approach</button><div id="sysCard">')
patch('<div class="cs-grow"></div>\n  <button id="csWatch"', '<div class="cs-grow"></div><button id="xStudio">Projects</button>\n  <button id="csWatch"')
patch('<script src="population.js?v=18">','<script src="explorer/astro.js"></script><script src="population.js?v=18">')
patch('src="observatory.js?v=24"', 'src="explorer/observatory.js?v=24"')
for n in ['studio','earth']: patch('src="'+n+'.js?v=18"', 'src="explorer/'+n+'.js?v=2"')
patch('</body>', '<script src="explorer/navigation.js?v=23"></script><script src="explorer/library.js?v=24"></script><script src="explorer/survey.js?v=2"></script></body>')
patch('<div id="obScale"></div>', '<div id="obScale"></div><button id="tripLaunch" hidden>Fly to star</button>')
patch('<div id="place">','<button hidden id="tripVisit">Explore planets</button><div id="place">')
patch('<h3>Zoom into the map</h3>', """<h3>From your sky to a planetary system</h3>
<p>Choose Earth, then Locate TRAPPIST-1. Find night checks the next 24 hours for a dark observing time. The marker shows where to aim, even for stars too faint to see. Choose Fly to star to depart from the Sun, then Explore planets to continue. Back retraces your stops. In Search, choose Earth beside a host to try another system.</p>
<h3>Save your journey</h3>
<p>The bookmark icon saves views and shares links. In Studio, choose Projects to save named cuts. Shared links carry camera settings, titles and any observing site. Device and custom locations are rounded to whole degrees in links and exported files. Local saves keep your chosen coordinates. Larger catalogs stay opt-in.</p>
<h3>Zoom into the map</h3>""")
patch('<div id="destinations" role="group" aria-label="Views"></div>', '<div id="destinations" role="group" aria-label="Views"><button id="researchLink">Research</button></div>')
patch('<div id="csFilms"></div>','<div class="cs-label">Transit documentary</div>\n<input id="csSubject" list="csSubjects" aria-label="Transit planet" value="HD 189733 b" autocomplete="off"><datalist id="csSubjects"></datalist>\n<button id="csStory" class="cs-wide">Build planet film</button>\n<p id="csFilmStatus">Fly to a star, follow its orbits and watch the planet cross.</p>\n<label id="csAnnotationBox" hidden>Transit caption<input id="csAnnotation" maxlength="62" placeholder="From Earth" autocomplete="off"></label>\n<div id="csFilms"></div>')
patch('<script src="explorer/studio.js?v=2">','<script src="explorer/documentary.js"></script><script src="explorer/studio.js?v=25">')
patch('</head>', '<link rel="stylesheet" href="explorer/inspector.css"></head>')
patch('<script src="explorer/documentary.js">','<script src="explorer/inspector.js"></script><script src="explorer/documentary.js">')
patch('<button class="earthWide" id="practiceLink">','<button class="earthWide" id="sysDetails">Planet details</button><button class="earthWide" id="practiceLink">')
patch('explorer/observatory.js?v=24','explorer/observatory.js?v=25')
patch('<div class="cs-label">Guided films</div>', '')
patch('<div id="csFilms"></div>', '<button id="csDetails" class="cs-wide" hidden>Planet details</button><div class="cs-label">Guided films</div><div id="csFilms"></div>')
patch('explorer/library.js?v=24','explorer/library.js?v=25')
patch('explorer/design.css?v=3','explorer/design.css?v=25')
patch('full circular projection','full orbital projection')
patch('Eccentricity, limb darkening, surface spots and other planets are excluded from light loss.', 'The model can use eccentricity and periastron angles, linear limb darkening and a second planet on an aligned orbit. Secondary eclipse depth is illustrative. No surface spots are modeled.')
patch('<div id="tessBox">','<button class="earthWide" id="stepContact">Play to next contact</button>\n<output id="contactRead"></output>\n<div id="tessBox"><output id="sampleRead"></output>')
patch('<button id="doubleDip">','<details id="transitSettings"><summary>Model settings</summary>\n<label>Linear limb coefficient <output id="uRead"></output><input id="linearU" type="range" min="0" max="1" step=".01" value=".54"></label>\n<label>Illustrative planet light (ppm)<input id="planetPpm" type="number" min="0" max="10000" value="100" step="1"></label>\n<p>These are adjustable assumptions. An overlap uses aligned nodes and linear ephemerides. Time zero is conjunction. On an eccentric orbit it can differ from minimum separation.</p></details>\n<button id="doubleDip">')
patch('<button id="csTall" title="Portrait">9:16</button>','<button id="csTall" title="Portrait">9:16</button><button id="csSquare" title="Square">1:1</button>')
patch('explorer/design.css?v=25"','explorer/design.css?v=26"')
patch('explorer/observatory.js?v=25"','explorer/observatory.js?v=26"')
patch('explorer/studio.js?v=25"','explorer/studio.js?v=26"')
patch('explorer/navigation.js?v=23"','explorer/navigation.js?v=26"')
patch('explorer/library.js?v=25"','explorer/library.js?v=26"')
patch('explorer/inspector.css"','explorer/inspector.css?v=26"')
patch('explorer/inspector.js"','explorer/inspector.js?v=26"')
patch('explorer/documentary.js"','explorer/documentary.js?v=26"')
patch('<div id="obScale"></div>','<div id="obScale"></div><div id="transitReadout" hidden></div>')
patch('Midpoint loss<b id="sightDepth">','Loss at conjunction<b id="sightDepth">')
patch('<output id="contactRead">','<output aria-live="off" id="contactRead">')
patch('<output id="sampleRead">','<output aria-live="off" id="sampleRead">')
patch('explorer/design.css?v=26','explorer/design.css?v=27')
patch('explorer/observatory.js?v=26','explorer/observatory.js?v=27')
patch('explorer/studio.js?v=26','explorer/studio.js?v=27')
patch('explorer/navigation.js?v=26','explorer/navigation.js?v=27')
patch('explorer/inspector.js?v=26','explorer/inspector.js?v=27')
patch('explorer/inspector.css?v=26','explorer/inspector.css?v=27')
patch('explorer/documentary.js?v=26','explorer/documentary.js?v=27')
patch('explorer/navigation.js?v=27','explorer/navigation.js?v=28')
patch('explorer/library.js?v=26','explorer/library.js?v=28')
emit('index.html',s.replace('Open Gaia Playground','Open Playground'))
s=read('studio.js')
patch('gaia.studio.cut.1','gaia.explorer.cut.1')
patch(' return state\n',''' state.project=()=>{commit();return clone({...film,playhead:nowAt,duration:sec,portrait,titles})};
 state.openProject=f=>{if(!state.active)enter();snapshot();choose({...f,id:-3});seek(f.playhead||0)};
 return state
''')
patch(' function overlay(t){',(root.parent/'scripts/studio-controls.js').read_text()+'\n function overlay(t){')
patch('  ctx.globalAlpha=1;credit(ctx,W,H);', '''  if(film.documentary){
   const scene=Documentary.scene(film.documentary);
   if(scene)Documentary.render(ctx,W,H,scene,t,titles,film.annotation)
  }
  ctx.globalAlpha=1;credit(ctx,W,H);''')
patch("  getEl('Title').value=film.name;",'''  getEl('AnnotationBox').hidden=getEl('Details').hidden=!film.documentary;
  getEl('Annotation').value=film.annotation||'';
  if(film.documentary)getEl('Subject').value=film.documentary;
  getEl('Title').value=film.name;''')
patch('  pause();film=clone(f);changed=false;', '''  pause();film=clone(f);changed=false;
  if(f.documentary&&!Documentary.scene(f.documentary)){
   Documentary.catalog().then(()=>{dirty=true;if(!Documentary.scene(f.documentary))note('Transit unavailable for this planet.')}).catch(()=>note('Reconnect to open this film.'))
  }''')
patch("  if(previewStars||requested!==tier)return note(", '''  if(film.documentary&&!Documentary.scene(film.documentary))return note('Transit unavailable. Check the planet catalog.');
  if(previewStars||requested!==tier)return note(''')
patch('   ctx.globalAlpha=clamp((t-.32)*15,0,1);','   ctx.globalAlpha=film.documentary?0:clamp((t-.32)*15,0,1);')
patch("film.caption='';film.info=","film.caption=film.documentary?film.caption:'';film.info=")
patch('repeat=false,portrait=false,titles=true','repeat=false,portrait=false,square=false,titles=true')
patch('film.portrait=portrait;','film.portrait=portrait;film.square=square;film.titles=titles;')
patch('portrait=!!film.portrait;','square=!!film.square;portrait=!square&&!!film.portrait;')
patch('const w=portrait?720:1280','const w=portrait||square?720:1280')
patch("press('Wide',!portrait);","press('Square',square);press('Wide',!portrait&&!square);")
patch("bind('Wide',()=>{portrait=false;resize();storeCut()});bind('Tall',()=>{portrait=true;resize();storeCut()});","for(const format of ['Wide','Tall','Square'])bind(format,()=>{\n  if(rendering)return;\n  portrait=format==='Tall';square=format==='Square';resize();storeCut()\n });")
patch('keys:[a,b],duration:sec,portrait,titles','keys:[a,b],duration:sec,portrait,square,titles')
patch('playhead:nowAt,duration:sec,portrait,titles','playhead:nowAt,duration:sec,portrait,square,titles')
patch('resume={film:clone(film),t:nowAt}','resume={film:clone({...film,square,portrait,titles,duration:sec}),t:nowAt}')
patch("  if(!state.active)return;\n  if(e.key==='Escape'){","  if(!state.active||$('targetInspector')?.open)return;\n  if(e.key==='Escape'){")
patch("bind('Mine',()=>{if(saved)choose(saved)});","bind('Mine',()=>{if(saved){choose(saved);seek(saved.playhead||0)}});")
patch("const name='Gaia-'+film.name.replace(/[^a-z0-9]+/gi,'-')+'-'+recipe.height+'h.'+ext;","const name='Gaia-'+film.name.replace(/[^a-z0-9]+/gi,'-')+'-'+recipe.width+'x'+recipe.height+'.'+ext;")
emit('studio.js',s.replace('if(film.id===-1){','if(film.id===-1||film.id===-3){'))


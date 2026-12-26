// Golden routes. Every route renders at 640x480, DPR 1, reduced motion, with the clock frozen at CLOCK
// (see golden.cjs). `controls` must be visible and inside the viewport. `gl: true` means the route has
// entered Space or Studio, which is where app.js creates its WebGL2 context (Sky, Systems, Earth and
// Research draw in 2D until then), so `gl` and `picker` must both be live. `after` runs once the route has settled.
const deck=['#deck','#dest-sky','#dest-space','#dest-earth','#dest-systems','#xSearch'];
// The Systems star card fetches the planets file (measured λ, task 023). Wait until it has applied so the star is
// drawn with the same spin axis on every run.
const measured=async page=>{await page.waitForFunction(()=>typeof HostParams!=='undefined'&&HostParams.applied('planets'),null,{timeout:15000})};
const field=async page=>{await measured(page);await page.evaluate(()=>document.getElementById('sysField').click());await page.waitForTimeout(300)};
const frame=page=>page.evaluate(()=>document.getElementById('space').toDataURL('image/png'));
const mapsIn=id=>async page=>{
   await page.evaluate(()=>SolMaps.ready());
   // The frozen clock drives drawing, and drawing asks for the maps: step it until they are in use.
   for(let i=0;i<60;i++){
    await page.clock.runFor(200);
    if(await page.evaluate(id=>{const held=SolMaps.cached().filter(x=>x.key.startsWith(id+'/'));return Sol.surface(id).kind==='map'&&held.length===SolMaps.layers(id).length&&held.every(x=>x.loaded)},id))return;
    await page.waitForTimeout(150)
   }
   throw Error(id+' maps did not load')
  };
module.exports=[
 {name:'sky',url:'/explorer/',controls:deck,
  // The first-run welcome card covers the sky on a fresh profile. Dismiss it so the golden shows the sky itself.
  after:async page=>{await page.evaluate(()=>{FirstVisit.close();document.getElementById('begin').hidden=true})}},
 {name:'space-orion',url:'/explorer/?constellation=Orion',controls:deck,gl:true},
 {name:'systems-wasp12b-orbit',url:'/explorer/?system=WASP-12%20b',controls:[...deck,'#sysPlay','#sysSeek']},
 {name:'systems-wasp12b-transit',url:'/explorer/?system=WASP-12%20b&transit=1',controls:[...deck,'#sysPlay','#sysSeek']},
 // Escaping atmospheres and a dust tail (task 025), Systems orbit view with the default effects.
 ...[['wasp69b','WASP-69%20b'],['gj436b','GJ%20436%20b'],['k2-22b','K2-22%20b']].map(([n,p])=>
  ({name:'systems-'+n+'-escape',url:'/explorer/?system='+p,controls:[...deck,'#sysPlay','#sysSeek']})),
 {name:'systems-kap-and-star',url:'/explorer/?system=kap%20And%20b&star=1&close=1',controls:[...deck,'#sysPlay'],after:measured},
 // GPU star classes (task 020, ?gl=1): Systems star close-ups. Reduced motion freezes flares and pulsation.
 ...[['kap-and','kap%20And%20b'],['kelt9','KELT-9%20b'],['trappist1','TRAPPIST-1%20b'],['8umi','8%20UMi%20b'],['wd1856','WD%201856%2B534%20b']].map(([n,p])=>
  ({name:'systems-'+n+'-star-gl',url:'/explorer/?system='+p+'&star=1&close=1&gl=1',controls:[...deck,'#sysPlay'],after:measured})),
 // Imaged dust disks (task 030): bet Pic edge-on belt and halo around the planets, PDS 70's gap and ring,
 // eps Eri's narrow ring framed by zooming out (the zoom floor follows the disk).
 {name:'systems-betpic-disk',url:'/explorer/?system=bet%20Pic%20b',controls:[...deck,'#sysPlay','#sysSeek']},
 {name:'systems-pds70-disk',url:'/explorer/?system=PDS%2070%20b',controls:[...deck,'#sysPlay','#sysSeek']},
 {name:'systems-epseri-disk',url:'/explorer/?system=eps%20Eri%20b',controls:[...deck,'#sysPlay','#sysSeek'],
  after:async page=>{for(let i=0;i<9;i++)await page.click('#obMinus')}},
 // Task 029: AU Mic spots sized to the measured 39 % coverage (Waalkes et al. 2024), CPU and GPU.
 {name:'systems-au-mic-star',url:'/explorer/?system=AU%20Mic%20b&star=1&close=1',controls:[...deck,'#sysPlay'],after:measured},
 {name:'systems-au-mic-star-gl',url:'/explorer/?system=AU%20Mic%20b&star=1&close=1&gl=1',controls:[...deck,'#sysPlay'],after:measured},
 // Task 033: "Magnetic field (model)" overlay switched on: AU Mic (ZDI dipole 450 G, 19°, Klein et al. 2021) on the
 // CPU star, Proxima Cen (135 G, 51°, Klein et al. 2021) on the GPU star. Off by default, so every other golden is unchanged.
 {name:'systems-au-mic-field',url:'/explorer/?system=AU%20Mic%20b&star=1&close=1',controls:[...deck,'#sysPlay'],after:field},
 {name:'systems-proxima-field-gl',url:'/explorer/?system=Proxima%20Cen%20b&star=1&close=1&gl=1',controls:[...deck,'#sysPlay'],after:field},
 // Our Solar System (task 035) at the frozen CLOCK, real ephemeris; maps=0 keeps the procedural surfaces so the
 // goldens do not depend on 036's spacecraft maps or their decode timing.
 {name:'systems-sol-overview',url:'/explorer/?system=Solar%20System&maps=0',controls:[...deck,'#sysPlay','#sysSeek']},
 {name:'systems-sol-saturn',url:'/explorer/?system=Saturn&close=1&maps=0',controls:[...deck,'#sysPlay','#sysSeek']},
 {name:'systems-sol-compare',url:'/explorer/?system=55%20Cnc',controls:[...deck,'#sysPlay','#sysSeek'],
  after:async page=>{await page.evaluate(()=>document.getElementById('sysSolar').click());await page.waitForTimeout(300)}},
 // Task 065: the discovery timeline at a fixed year, on the Sky and on a system.
 {name:'timeline-sky',url:'/explorer/?scene=sky&tl=2014',controls:[...deck,'#tl','#tlYear','#tlPlay'],
  after:async page=>{await page.evaluate(()=>{document.getElementById('begin').hidden=true});await page.waitForTimeout(500)}},
 {name:'timeline-systems',url:'/explorer/?system=55%20Cnc&tl=1999',controls:[...deck,'#tl','#tlYear','#tlPlay'],
  after:async page=>{await page.waitForTimeout(500)}},
 // Task 064: the sky from another world. A fixed date and look; maps=0 keeps Jupiter procedural.
 {name:'sky-from-trappist1e',url:'/explorer/?from=TRAPPIST-1+e&at=9852&stand=day',controls:['#sfHead','#sfFoot'],gl:false,
  after:async page=>{await page.waitForFunction(()=>window.SkyFrom?.isOpen,null,{timeout:30000});await page.click('#skyFrom >> text="TRAPPIST-1"');await page.waitForTimeout(500)}},
 {name:'sky-from-europa',url:'/explorer/?from=Europa&at=1798300000000&maps=0',controls:['#sfHead','#sfFoot'],
  after:async page=>{await page.waitForFunction(()=>window.SkyFrom?.isOpen,null,{timeout:30000});await page.click('#skyFrom >> text="Jupiter"');await page.waitForTimeout(500)}},
 // Task 067: the Milky Way model over Space, framed (reduced motion, so no glide). The grain is seeded.
 {name:'space-milkyway',url:'/explorer/?galaxy=1',controls:[...deck,'#milkyWay .mwBack','#milkyWay .mwToggle'],gl:true,
  after:async page=>{await page.waitForFunction(()=>window.MilkyWay?.isOpen&&!previewStars,null,{timeout:30000});await page.clock.runFor(2000)}},
 {name:'earth-horizon',url:'/explorer/?scene=earth',controls:[...deck,'#earthPlay','#earthSeek']},
 // Task 069: point at the sky, driven by one fixed simulated orientation (iOS-style compass) at the frozen CLOCK.
 {name:'earth-point-at-sky',url:'/explorer/?scene=earth',controls:['#arToggle','#earthPlay'],
  after:async page=>{
   await page.click('#arToggle');
   for(let i=0;i<20&&!await page.evaluate(()=>ArSky.active);i++)await page.clock.runFor(100);
   for(let i=0;i<4;i++){
    await page.evaluate(i=>{
     const e=new Event('deviceorientation');
     for(const [k,v] of Object.entries({alpha:20,beta:i?118:0,gamma:i?6:0,webkitCompassHeading:340,webkitCompassAccuracy:10}))Object.defineProperty(e,k,{value:v});
     dispatchEvent(e)
    },i);await page.clock.runFor(1000)
   }
  }},
 // Eclipses (task 063): the Moon's shadow and path on the Earth with the view from the ground (2 Aug 2027), and the Moon in
 // Earth's umbra (31 Dec 2028). Compared once the spacecraft map is in use.
 ...[['solar','Earth','s20270802','Earth surface'],['lunar','Moon','l20281231','Moon:']].map(([n,body,id,credit])=>
  ({name:'eclipse-'+n,url:'/explorer/?system='+body+'&eclipse='+id,controls:['#eclipseDialog .ecl-close'],
  after:async page=>{
   for(let i=0;i<60;i++){
    await page.clock.runFor(200);
    if(await page.evaluate(c=>document.querySelector('#eclipseDialog .ecl-source')?.textContent.includes(c),credit))break;
    if(i===59)throw Error('eclipse map did not load');
    await page.waitForTimeout(150)
   }
   await page.evaluate(()=>{const d=document.getElementById('eclipseDialog');d.scrollTop=d.querySelector('.ecl-stage').offsetTop-90})
  }})),
 {name:'studio-ui',url:'/explorer/?film=HD%20189733%20b',controls:['#exploreTab','#studioTab','#csPlay','#csSeek','#csWide'],gl:true,
  after:async page=>{
   await page.waitForFunction(()=>/Modeled transit/.test(document.getElementById('csFilmStatus')?.textContent||''),null,{timeout:15000});
   // t = 0.5 of the film
   await page.evaluate(()=>{const s=document.getElementById('csSeek');s.value=5000;s.dispatchEvent(new Event('input',{bubbles:true}))})
  }},
 {name:'studio-frame',same:'studio-ui',shot:frame},
 // /explorer/research/ opens the Research workbench in an iframe of the Explorer shell.
 // Two suns (task 031): TOI-1338 A and B on their measured orbit around the barycentre, in Space and a flyby film.
 {name:'flyby-toi1338-binary',url:'/explorer/?flyby=TOI-1338%20A',controls:['#exploreTab','#studioTab'],gl:true},
 {name:'flyby-toi1338-frame',same:'flyby-toi1338-binary',shot:frame},
 // 640 px is under the 790 px planet-first layout (task 057): the planet card is on screen, site and calendar follow.
 {name:'research-plan',url:'/explorer/research/?tab=plan',controls:['#exploreTab','#researchLink','#studioTab'],frameControls:{match:'/research/',selectors:['#hero','#heroSite']}},
 // Task 050: the Earth Transit Zone view. It does not depend on the date; reduced motion hides its Play button.
 {name:'research-etz',url:'/explorer/research/?etz=1',controls:['#exploreTab','#researchLink','#studioTab'],frameControls:{match:'/research/',selectors:['#etzStrip','#etzIn','#etzAll']},
  // Scrolled so the zoomed band and its controls are in the picture.
  after:async page=>{const f=page.frames().find(f=>f.url().includes('/research/'));await f.waitForSelector('#etzList li button');
   await f.evaluate(()=>document.querySelector('.etz-zoom').scrollIntoView({block:'end'}));await page.waitForTimeout(300)}},
 {name:'playground-root',url:'/',controls:['#launchStudio','#search','#sky','#local','#plus']},
 // Task 038. The Sun on its IAU pole and Carrington longitude at CLOCK, Titan's haze, Saturn's moons at their
 // mean-element places, and one close-up with spacecraft maps: Earth, compared only after SolMaps has its manifest and
 // every Earth layer is decoded and in use, so the picture does not depend on load timing.
 {name:'systems-sol-sun',url:'/explorer/?system=Sun&star=1&close=1&maps=0',controls:[...deck,'#sysPlay','#sysSeek']},
 {name:'systems-sol-titan',url:'/explorer/?system=Titan&close=1&maps=0',controls:[...deck,'#sysPlay','#sysSeek']},
 {name:'systems-sol-saturn-moons',url:'/explorer/?system=Saturn&close=1&maps=0',controls:[...deck,'#sysPlay','#sysSeek'],
  after:async page=>{for(let i=0;i<5;i++)await page.click('#obMinus')}},
 // Task 048: Earth and the Moon on the GPU renderer, compared only when every map and zoom tile asked for is in place;
 // the Moon as Earth sees it on that date. The last one is the CPU fallback (solgl=0).
 ...[['earth-maps','Earth',''],['moon-maps','Moon',''],['moon-relief','Moon',''],['earth-cpu','Earth','&solgl=0']].map(([n,name,q])=>
  ({name:'systems-sol-'+n,url:'/explorer/?system='+name+'&close=1'+q,controls:[...deck,'#sysPlay','#sysSeek'],
  after:async page=>{
   const id=name.toLowerCase();
   await page.evaluate(()=>SolMaps.ready());
   if(name==='Moon')await page.evaluate(()=>document.getElementById('solFromEarth').click());
   if(n==='moon-relief')await page.evaluate(()=>{const s=observatory.snapshot();observatory.restore({...s,fromEarth:false,...Sol.from('moon','earth',0),rotation:Sol.from('moon','earth',0).rotation-1.1,zoom:s.zoom*5})});
   // The frozen clock drives drawing, and drawing asks for the maps: step it until they are in use and nothing is waiting.
   let quiet=0;
   for(let i=0;i<120;i++){
    await page.evaluate(()=>observatory.invalidate());await page.clock.runFor(200);
    const done=await page.evaluate(async id=>{await Sol.ready(id);return Sol.surface(id).kind==='map'&&SolGL.status().pending===0},id);
    quiet=done?quiet+1:0;if(quiet>3)return;
    await page.waitForTimeout(80)
   }
   throw Error(name+' maps did not load')
  }})),
 // Task 049: Saturn's Cassini cloud map with the measured rings.
 {name:'systems-sol-saturn-maps',url:'/explorer/?system=Saturn&close=1',controls:[...deck,'#sysPlay','#sysSeek'],after:mapsIn('saturn')},
 // Sol in Space and in a Studio film (task 039), frozen CLOCK, real ephemeris, maps=0. The naked-eye sky (HYG) must
 // have loaded; the film frame is Saturn's sunlit rings at t = 0.6.
 {name:'space-sol-overview',url:'/explorer/?space=Solar%20System&maps=0',controls:['#exploreTab','#studioTab','[data-sh=select]','[data-sh=play]'],gl:true,
  after:async page=>{await page.waitForFunction(()=>window.SpaceFlight?.host==='Solar System'&&SolSpace.stars()&&!SpaceFlight.camera().state.motion,null,{timeout:20000});await page.waitForTimeout(400)}},
 // Task 043: a Space close-up of a ringed planet (HIP 41378 f, unconfirmed ring hypothesis switched on). The rings
 // lie in the planet's equator, on the orbit normal.
 {name:'space-hip41378f-rings',url:'/explorer/?space=HIP%2041378%20f',controls:['#exploreTab','#studioTab','[data-sh=select]','[data-sh=play]'],gl:true,
  after:async page=>{
   await page.waitForFunction(()=>window.SpaceFlight?.planet?.name==='HIP 41378 f'&&!SpaceFlight.camera().state.motion,null,{timeout:20000});
   await page.evaluate(()=>document.querySelector('[data-sh=rings]').click());
   await page.waitForFunction(()=>SpaceFlight.camera().state.rings,null,{timeout:5000});await page.waitForTimeout(400)
  }},
 {name:'studio-sol-film',url:'/explorer/?film=Saturn&maps=0',controls:['#exploreTab','#studioTab','#csPlay','#csSeek'],gl:true,shot:frame,
  after:async page=>{
   await page.waitForFunction(()=>typeof SolSpace!=='undefined'&&cinema.active&&cinema.project(false)?.sol&&SolSpace.isSettled(cinema.project(false).sol),null,{timeout:20000});
   await page.evaluate(()=>{const s=document.getElementById('csSeek');s.value=6000;s.dispatchEvent(new Event('input',{bubbles:true}))});await page.waitForTimeout(300)
  }},
 // Task 068: variable stars. The four classes marked on the sky, and one card (an RR Lyrae, reduced motion so it
 // rests at phase 0) with its packed Gaia DR4 light curve.
 {name:'variables-sky',url:'/explorer/?vars=cep,rrl,eb,lpv',controls:deck,
  after:async page=>{await page.waitForFunction(()=>Variables.spots.length>0,null,{timeout:20000});await page.evaluate(()=>{document.getElementById('begin').hidden=true})}},
 {name:'variables-card',url:'/explorer/?var=2966129192287164544',controls:['#targetInspector .var-star','#targetInspector header button'],
  after:async page=>{await page.waitForSelector('#targetInspector .var-curve',{state:'visible',timeout:20000});await page.waitForFunction(()=>!document.querySelector('.var-fig [role=status]'),null,{timeout:20000});
   await page.evaluate(()=>{const d=document.getElementById('targetInspector');d.scrollTop=d.querySelector('.var-card').offsetTop-70});await page.waitForTimeout(300)}}
];

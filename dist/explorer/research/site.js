'use strict';
// Observer site and presentation helpers for the transit planner. Pure functions only:
// nothing here changes a transit time, altitude or odds calculation (those stay in science.js and workbench.js),
// and nothing here asks the browser for a location. Geolocation is requested only by a tap handler in research.js.
const Site=(()=>{
 const day=86400000,km=Math.PI*6371/180;
 // A small built-in list: typed places resolve here, never through a network geocoder.
 const places={'Columbus, OH':[39.9612,-82.9988,'America/New_York'],'Mesa, AZ':[33.415,-111.832,'America/Phoenix'],'Prescott Valley, AZ':[34.61,-112.32,'America/Phoenix'],'Mauna Kea':[19.82,-155.47,'Pacific/Honolulu'],'Dublin, Ireland':[53.35,-6.26,'Europe/Dublin'],'Greenwich':[51.4779,0,'Europe/London'],'Atacama':[-23.02,-67.75,'America/Santiago'],'Cape Town':[-33.92,18.42,'Africa/Johannesburg'],'Sydney':[-33.87,151.21,'Australia/Sydney'],'Tokyo':[35.68,139.65,'Asia/Tokyo'],
  'New York, NY':[40.7128,-74.006,'America/New_York'],'Chicago, IL':[41.8781,-87.6298,'America/Chicago'],'Denver, CO':[39.7392,-104.9903,'America/Denver'],'Los Angeles, CA':[34.0522,-118.2437,'America/Los_Angeles'],'Seattle, WA':[47.6062,-122.3321,'America/Los_Angeles'],'Paris':[48.8566,2.3522,'Europe/Paris'],'Auckland':[-36.8485,174.7633,'Pacific/Auckland'],'São Paulo':[-23.5505,-46.6333,'America/Sao_Paulo'],'Mumbai':[19.076,72.8777,'Asia/Kolkata']};
 const fold=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const distance=(a,b)=>{
  const r=Math.PI/180,x=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;
  return 2*Math.asin(Math.min(1,Math.sqrt(x)))*6371
 };
 // "Columbus", "columbus oh", "39.96, -82.99", "33.87 S 151.21 E". Returns {lat,lon,zone,city,note} or {error}.
 function parsePlace(text,deviceZone){
  const raw=String(text||'').trim();
  if(!raw)return {error:'Type a place from the list or latitude, longitude.'};
  const key=fold(raw);
  const names=Object.keys(places);
  const hit=names.find(n=>fold(n)===key)||(()=>{const m=names.filter(n=>fold(n).startsWith(key)||fold(n.split(',')[0])===key);return m.length===1?m[0]:null})();
  if(hit){const [lat,lon,zone]=places[hit];return {lat,lon,zone,city:hit,note:''}}
  const m=/^([+-]?\d+(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*([EW])?$/i.exec(raw);
  if(!m)return {error:'Not in the built-in list. Enter latitude, longitude in degrees, for example 39.96, -82.99.'};
  let lat=+m[1],lon=+m[3];
  if(m[2]&&/s/i.test(m[2]))lat=-Math.abs(lat);
  if(m[4]&&/w/i.test(m[4]))lon=-Math.abs(lon);
  if(!(Math.abs(lat)<=90&&Math.abs(lon)<=180))return {error:'Latitude must be within ±90° and longitude within ±180° (east positive).'};
  let near=null,best=Infinity;
  for(const n of names){const d=distance([lat,lon],places[n]);if(d<best){best=d;near=n}}
  const nearby=best<=250;
  return {lat:+lat.toFixed(5),lon:+lon.toFixed(5),zone:nearby?places[near][2]:(deviceZone||'UTC'),city:'Custom',note:nearby?'Time zone taken from '+near+'. Check it in Observing setup.':'Time zone taken from this device. Check it in Observing setup.'}
 }
 // Safari: older versions reject some Intl options (timeZoneName:'shortOffset' before 15.4) or ignore hourCycle.
 // Every zone-dependent format goes through here; numbers are read from formatToParts, never from a locale's layout.
 const make=opt=>{try{return new Intl.DateTimeFormat('en-US',opt)}catch{return null}};
 function format(t,zone,opt={hour:'2-digit',minute:'2-digit'}){
  let f=make({timeZone:zone,...opt});
  if(!f){const {timeZoneName,hourCycle,...plain}=opt;f=make({timeZone:zone,...plain,...hourCycle==='h23'?{hour12:false}:{}})}
  // Last resort, labelled as what it is.
  return f?f.format(t):new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC'
 }
 // Wall clock at the site as numbers. Throws for an unknown zone, like Intl itself.
 function parts(t,zone){
  const f=new Intl.DateTimeFormat('en-US',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
  const p=Object.fromEntries(f.formatToParts(t).map(x=>[x.type,+x.value]));
  p.hour%=24;// some engines write midnight as 24
  return p
 }
 const two=n=>String(n).padStart(2,'0');
 const localDate=(t,zone)=>{const p=parts(t,zone);return p.year+'-'+two(p.month)+'-'+two(p.day)};
 const localHour=(t,zone)=>parts(t,zone).hour;
 // The planner's "tonight": the site's local calendar date, except that the small hours still belong to the night that began the evening before.
 const tonight=(t,zone)=>localDate(t-(localHour(t,zone)<8?day:0),zone);
 // "UTC−5", "UTC+11", "UTC+5:30", "UTC".
 function offset(t,zone){
  try{
   const v=new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'shortOffset'}).formatToParts(t).find(x=>x.type==='timeZoneName')?.value||'';
   if(/^(GMT|UTC)/.test(v))return v.replace(/^GMT/,'UTC').replace(/^UTC[+−-]0(:00)?$/,'UTC').replace('-','−')
  }catch{}
  // No shortOffset: work it out from the wall clock.
  try{
   const p=parts(t,zone),m=Math.round((Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-Math.floor(t/60000)*60000)/60000),n=Math.abs(m);
   return 'UTC'+(m?(m<0?'−':'+')+Math.floor(n/60)+(n%60?':'+two(n%60):''):'')
  }catch{return ''}
 }
 // "2026-12-21 04:00 UTC · local 2026-12-20 23:00 UTC−5 (America/New_York)". UTC always; local only if the zone is usable.
 function stamp(t,zone){
  const utc=new Date(t).toISOString().slice(0,16).replace('T',' ')+' UTC';
  try{const p=parts(t,zone);return utc+' · local '+localDate(t,zone)+' '+two(p.hour)+':'+two(p.minute)+' '+offset(t,zone)+' ('+zone+')'}catch{return utc}
 }
 // The first window after `after` (a cycle number) that clears the limits and has not started, within `span` days.
 function nextWindow(e,first,s,now,event,span=365){
  if(!(e?.p?.period>0))return null;
  for(let n=Math.max(e.n+1,first);;n++){
   const v=event(e.p,n,s);
   if(!(v.mid<=now+span*day))return null;
   if(v.ok&&v.start>=now)return v
  }
 }
 // Why a window cannot be used. Mirrors the conditions that already decide `ok` in science.js; the model is untouched.
 function why(e,limit){
  if(!e||e.practice)return [];
  const out=[];
  if(e.alt===-90&&e.sun===90)out.push('the session window is too long to check against the horizon');
  else{
   if(e.sun>-12)out.push('the Sun is above −12° ('+Math.round(e.sun)+'° at the brightest point), so it is daylight or twilight');
   if(e.alt<limit)out.push('it falls to '+Math.round(e.alt)+'°, below your '+limit+'° altitude limit')
  }
  return out
 }
 const moonNote=e=>e&&!e.practice&&e.moon<30?'The Moon is only '+Math.round(e.moon)+'° away at midpoint.':'';
 // Observable windows first, in the order already given. A window that fails the limits never ranks above one that clears them;
 // the pinned target stays in the list, after the observable ones, where it is badged by the caller.
 function arrange(events,pinned){
  let all=events.slice();
  if(pinned){
   const at=all.findIndex(v=>v.p.name===pinned.p.name&&v.n===pinned.n);
   if(at>=0)all[at]=pinned;else all.push(pinned)
  }
  const practice=all.filter(v=>v.practice),real=all.filter(v=>!v.practice);
  return [...practice,...real.filter(v=>v.ok),...real.filter(v=>!v.ok)]
 }
 return {places,parsePlace,format,parts,localDate,tonight,offset,stamp,nextWindow,why,moonNote,arrange}
})();
if(typeof module!=='undefined')module.exports=Site;

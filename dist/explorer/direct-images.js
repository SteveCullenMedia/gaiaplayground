'use strict';
// Published direct images of exoplanets on the Object details card (task 062). Data and pictures are packed by
// scripts/pack-direct-images.py into explorer/direct-images/ and fetched only when a card that has one is opened.
// The picture is an observation; the scale bar and AU distances are derived, and say so. Nothing here feeds the
// models: no catalog radius, orbit, position or light curve reads these numbers.
const DirectImages=(()=>{
 // Hosts with a packed image and the planet letters visible in it, so a card can decide without a request.
 const HOSTS={'HR 8799':'bcde','51 Eri':'b','bet Pic':'bd','HD 95086':'b','TYC 8998-760-1':'bc','PDS 70':'b','AF Lep':'b',
  '2MASS J12073346-3932539':'b','TWA 7':'b','eps Ind A':'b'};
 let pending;
 const load=()=>pending??=fetch('/explorer/direct-images/index.json').then(r=>{if(!r.ok)throw Error();return r.json()}).catch(e=>{pending=null;throw e});
 const make=(tag,c,t)=>{const e=document.createElement(tag);if(c)e.className=c;if(t!=null)e.textContent=t;return e};
 const link=(c,text,url,label)=>{const a=make('a',c,text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';if(label)a.setAttribute('aria-label',label);return a};
 const BADGE={observed:['Measured','Observed: published picture or measurement.'],derived:['Derived','Calculated from measured quantities.']};
 const badge=kind=>{const b=make('i','hp-badge hp-'+kind,BADGE[kind][0]);b.title=BADGE[kind][1];return b};
 const arcsec=mas=>(mas/1000).toFixed(3)+'″';
 const au=(mas,pc)=>{const v=mas/1000*pc;return Math.round(v)>=10?Math.round(v)+' AU':v.toFixed(1)+' AU'};
 // A round angle whose bar covers 12-35 % of the picture. perArcsec is a fraction of the picture width.
 const bar=perArcsec=>[5,2,1,.5,.2,.1,.05].find(a=>a*perArcsec<=.35)??.05;
 function render(card,host,s,pc){
  const body=make('div','hp-body'),head=make('p','di-head');
  head.append(make('b',null,'Direct image'),badge('observed'));
  const figure=make('figure','di-figure'),img=make('img');
  img.src='/explorer/direct-images/'+s.file;img.width=s.width;img.height=s.height;img.loading='lazy';img.decoding='async';
  img.alt='Telescope image of '+host+' showing planet'+(s.planets.length>1?'s ':' ')+s.planets.map(p=>p.name).join(', ')+'. '+s.colour;
  img.onerror=()=>img.replaceWith(make('p','hp-note','Image unavailable. Reconnect to load it.'));
  const size=bar(s.scale),rule=make('div','di-scale'),line=make('span','di-bar'),text=make('span','di-bar-text');
  line.style.width=(size*s.scale*100).toFixed(2)+'%';
  text.textContent=size+'″'+(pc?' ≈ '+au(size*1000,pc)+' at '+pc.toFixed(pc<20?1:0)+' pc':'')+' · ±'+Math.round(s.spread*100)+'%';
  rule.append(line,text,badge('derived'));
  figure.append(img,rule);
  body.append(head,figure,make('p','hp-note','Scale derived from '+s.scaleFrom+'; the picture was not published with this bar.'));
  body.append(make('p','hp-note',s.instrument+' · observed '+s.epoch+'. '+s.colour+(s.orient?' '+s.orient:' The release does not state which way is north.')));
  body.append(make('p','hp-group','Separation from the star on the sky'));
  for(const p of s.planets){
   const row=make('div','hp-row'),v=make('span','hp-v'),tags=make('span','hp-tags'),mas=p.mas??p.picture;
   row.append(make('span','hp-k','Planet '+p.name+(p.date?' · '+p.date:p.picture!=null?' · read from this picture':'')),v);
   v.append(make('b',null,arcsec(mas)+(p.err?' ± '+arcsec(p.err):'')));
   tags.append(badge(p.mas!=null?'observed':'derived'));
   if(p.source&&p.mas!=null)tags.append(link('hp-ref','↗',p.source,'Source paper for planet '+p.name));
   v.append(tags);
   if(pc){const w=make('span','di-au');w.append(make('span',null,'≈ '+au(mas,pc)+' across the sky'),badge('derived'));v.append(w)}
   body.append(row)
  }
  body.append(make('p','hp-note',(s.offsets?'Separations are computed from the paper’s measured east and north offsets. ':'')+'Across the sky means the distance as we see it, not the size of the orbit.'));
  const unmeasured=s.planets.find(p=>p.mas==null&&p.source);
  if(unmeasured){const p=make('p','hp-note','A measured separation for this date is not included here. Discovery paper: ');p.append(link('di-link','↗ DOI',unmeasured.source));body.append(p)}
  const credit=make('p','hp-credit');
  credit.append('Credit: ',link('di-link',s.credit,s.page),' · ',link('di-link',s.licence,s.licenceUrl),' · '+s.changes);
  body.append(credit);card.replaceChildren(body)
 }
 // The card for a host; `planet` (a full planet name) limits it to pictures that show that planet.
 function panel(host,ly,planet){
  if(!Object.hasOwn(HOSTS,host)||planet&&!HOSTS[host].includes(planet.slice(host.length).trim()||'?'))return [];
  const card=make('article','hp-panel di-card');card.append(make('p','hp-note di-wait','Loading direct image…'));
  load().then(d=>render(card,host,d.systems[host],ly>0?ly/3.26156:null)).catch(()=>card.replaceChildren(make('p','hp-note di-wait','Direct image unavailable. Reconnect and open this card again.')));
  return [card]
 }
 return Object.freeze({panel,hosts:HOSTS,bar})
})();
if(typeof module!=='undefined')module.exports=DirectImages;

// A common plane makes the measured semimajor axes directly comparable.
// Distances in AU, Julian years of 365.25 days, masses in solar units.
const Orbits=(()=>{
 const tau=Math.PI*2,earth=6371/149597870.7,solar=695700/149597870.7;
 function system(h,catalog){
  const planets=h.planets.map(name=>({name,...catalog[name]}));
  const first=k=>planets.find(p=>p[k]>0)?.[k];
  const star={name:h.name,star:true,rs:first('rs'),ms:first('ms'),temp:h.temp||first('ts')};
  star.radius=star.rs?star.rs*solar:0;
  const luminosity=star.radius&&star.temp?star.rs**2*(star.temp/5772)**4:0;
  for(const p of planets){
   p.radius=p.r?p.r*earth:0;
   const m=p.ms||star.ms;
   if(!(p.a>0)&&m&&p.period>0){p.a=Math.cbrt(m*(p.period/365.25)**2);p.derived=true}
   if(!(p.period>0)&&m&&p.a>0){p.period=365.25*Math.sqrt(p.a**3/m);p.periodDerived=true}
   p.ecc=p.e>=0&&p.e<1?p.e:0;
   if(!p.flux&&p.a>0&&luminosity){p.flux=luminosity/(p.a*p.a);p.fluxDerived=true}
  }
  planets.sort((a,b)=>(a.a||Infinity)-(b.a||Infinity));
  planets.forEach((p,i)=>{p.angle=i*2.4;p.phase=(i*1.93+.61)%tau});
  const plotted=planets.filter(p=>p.a>0);
  const extent=Math.max(star.radius*3,...plotted.map(p=>p.a*(1+p.ecc)))||1;
  const periods=plotted.filter(p=>p.period>0).map(p=>p.period);
  return {star,planets,plotted,extent,cycle:periods.length?Math.max(...periods):0,band:luminosity?[Math.sqrt(luminosity/1.1),Math.sqrt(luminosity/.35)]:null}
 }
 function ellipse(p,E){
  const x=p.a*(Math.cos(E)-p.ecc),y=p.a*Math.sqrt(1-p.ecc**2)*Math.sin(E),a=p.angle;
  return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]
 }
 function position(p,day){
  if(!p.a)return [0,0];
  const M=(p.phase+(p.period>0?(day%p.period)*tau/p.period:0))%tau;
  let E=p.ecc<.8?M:Math.PI;
  for(let i=0;i<18;i++){
   const delta=(E-p.ecc*Math.sin(E)-M)/(1-p.ecc*Math.cos(E));
   E-=delta;if(Math.abs(delta)<1e-10)break
  }
  return ellipse(p,E)
 }
 return {system,position,ellipse,solar,earth,tau}
})();

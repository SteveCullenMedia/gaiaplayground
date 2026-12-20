// Explorer samples past dates when drawing a trail or scrubbing backwards.
// Put the day on the forward cycle before solving Kepler's equation. JS %
// preserves a negative sign, which otherwise puts high-eccentricity orbits
// on the opposite branch from the solver's initial eccentric anomaly of π.
(()=>{
 const position=Orbits.position;
 Orbits.position=(planet,day)=>{
  if(day<0&&planet.period>0)day=(day%planet.period)+planet.period;
  return position(planet,day)
 }
})();

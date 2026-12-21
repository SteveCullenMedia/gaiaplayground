// Explorer ring drawing (task 034). A ring system lies in the planet's
// equatorial plane, which Explorer takes to be the orbital plane (spin axis on
// the orbit normal, zero obliquity assumed, as for the planet's surface in task
// 032). Tours.planetFrame(view) gives that plane for every camera. Systems draws it
// here; Space (space-orbits.js ringLayer, also used by films) uses the same plane
// as a world plane, perpendicular to world +Y. The ring SIZE (inner and outer radius in
// planet radii) still comes from the published or illustrative hypothesis in
// Sight.ringFor; its fitted sky tilt and angle belong to the Earth transit
// view only (Sight.rings, unchanged, shared with Playground). Every use stays
// labelled as a hypothesis; the opacity, bands and near side are artistic.
const Rings=(()=>{
 const {hypot,acos,atan2,min,max,PI}=Math,deg=180/PI;
 // Unit normal of the ring plane in view coordinates (x right, y down, z to
 // the viewer), column 1 of the planet frame, with the sign chosen so that
 // z >= 0. A plane has no preferred side; the near half is decided by the
 // camera. No frame: the edge-on screen-pole view.
 function normal(frame){
  const n=frame?[frame[1],frame[4],frame[7]]:[0,1,0],s=n[2]<0?-1:1,l=hypot(...n)||1;
  return n.map(v=>s*v/l)
 }
 // Sight.rings(c,x,y,r,model,front) draws an annulus rotated by model.angle and
 // squashed by cos(model.tilt). For plane normal (px, py, pz) the major axis
 // is perpendicular to (px, py) and the minor axis ratio is pz. The result is
 // that function's own model with the planet-plane angle and tilt.
 function systems(model,frame){
  const [px,py,pz]=normal(frame),f=max(.015,pz);
  return {...model,tilt:acos(min(1,f))*deg,angle:atan2(px,-py)*deg}
 }
 return {normal,systems}
})();

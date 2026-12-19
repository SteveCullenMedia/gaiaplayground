// Equatorial unit vectors use J2000 axes. East-positive longitude in degrees.
// UTC approximates UT1. Mean sidereal time and solar longitude follow USNO.
const Horizon=(()=>{
 const D=Math.PI/180,DAY=86400000,j2000=Date.UTC(2000,0,1,12);
 const wrap=x=>(x%360+360)%360;
 const mul=(m,[x,y,z])=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];
 const inv=m=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]];
 function compose(m,n){
  const [a,b,c]=[0,1,2].map(i=>mul(m,[n[i],n[i+3],n[i+6]]));
  return inv([...a,...b,...c])
 }
 const spin=t=>[Math.cos(t),-Math.sin(t),0,Math.sin(t),Math.cos(t),0,0,0,1];
 const gal=[-.0548755604,-.8734370902,-.4838350155,.4941094279,-.44482963,.7469822445,-.867666149,-.1980763734,.4559837762];
 function observer(date,lat,lon){
  const days=(date-j2000)/DAY,T=days/36525;
  const sidereal=wrap(280.46061837+360.98564736629*days+.000387933*T*T-T*T*T/38710000+lon);
  const s=sidereal*D,p=lat*D,a=Math.cos(s),b=Math.sin(s),u=Math.cos(p),v=Math.sin(p);
  const horizon=[-b,a,0,-v*a,-v*b,u,u*a,u*b,v];
  // Mean precession of the equinox and pole for the observation date.
  const zeta=T*(2306.2181+T*(.30188+T*.017998))*D/3600;
  const z=T*(2306.2181+T*(1.09468+T*.018203))*D/3600;
  const th=T*(2004.3109-T*(.42665+T*.041833))*D/3600;
  const C=Math.cos(th),S=Math.sin(th);
  const prec=compose(spin(z),compose([C,0,-S,0,1,0,S,0,C],spin(zeta)));
  const eq=compose(horizon,prec);
  const g=(357.529+.98560028*days)*D;
  const L=(280.459+.98564736*days+1.915*Math.sin(g)+.020*Math.sin(2*g))*D;
  const eps=(23.439-.00000036*days)*D;
  const sun=mul(horizon,[Math.cos(L),Math.sin(L)*Math.cos(eps),Math.sin(L)*Math.sin(eps)]);
  return {eq,local:compose(eq,inv(gal)),sidereal,sun,years:days/365.25}
 }
 function camera(az,alt,w,h,fov){
  const a=az*D,b=alt*D,x=Math.cos(a),y=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
  const rot=[x,-y,0,-v*y,-v*x,u,u*y,u*x,v];
  const scale=.5*Math.min(w,h)/Math.tan(fov*D/4);
  return {rot,scale}
 }
 function altaz([e,n,u]){
  return [wrap(Math.atan2(e,n)/D),Math.atan2(u,Math.hypot(e,n))/D]
 }
 return {observer,camera,compose,mul,inv,altaz,DAY,wrap,D}
})();

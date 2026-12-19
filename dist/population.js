// Colors in millimagnitudes, squared parsecs and squared km/s.
// 'time' is measured in parsec / (km/s). One Myr is 1.022712 in these units.
const Population=(()=>{
 function accept(id,c,m,d,v,t,near,box){
  switch(id){
   case 1:return c>=850&&m<1.5;
   case 2:return c>=-500&&c<1000&&m>9;
   case 3:return c>=2000&&m>8;
   case 4:return c<250&&c>=-500&&m<2;
   case 5:return v>=22500;
   case 6:return v>0&&Math.abs(t)<=1.022712&&near<(10/3.26156)**2;
   case 7:return d<(25/3.26156)**2;
   case 8:return c>=box[0]&&c<box[1]&&m>=box[2]&&m<box[3];
   default:return true
  }
 }
 function test(id,s,v,i,box){
  const j=i*14,k=i*7,x=v[k],y=v[k+1],z=v[k+2],q=s[j+13]*.01;
  const u=s[j+6]*q,b=s[j+7]*q,w=s[j+8]*q,d=x*x+y*y+z*z,V=u*u+b*b+w*w;
  const t=-(x*u+y*b+z*w)/(V||1);
  return accept(id,s[j+11],s[j+10]*.001+5-2.5*Math.log10(d),d,V,t,(x+u*t)**2+(y+b*t)**2+(z+w*t)**2,box)
 }
 return {accept,test}
})();

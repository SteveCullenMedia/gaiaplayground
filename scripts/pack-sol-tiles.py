#!/usr/bin/env python3
"""Earth and Moon maps and zoom tiles for dist/explorer/sol (task 048). Needs numpy, scipy, Pillow.

  python3 scripts/pack-sol-tiles.py SRC OUT earth|moon|clouds [level ...]

SRC holds the downloads named in docs/design/SOL-MAPS.md ("Earth and Moon up close"). Tiles are a cube sphere with equal-angle
faces: face pixels are even in angle, so there is no pole pinch. Level L has 2^L x 2^L tiles of 512 px (plus a 4 px
gutter for filtering) on each face; level 2 matches an 8192 px wide map, level 3 a 16384 px one. Relief images are grey:
the top half is the slope toward the east, the bottom half toward the north, 128 + 127*sign(s)*sqrt(|s|).
"""
import os,sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,uniform_filter1d
Image.MAX_IMAGE_PIXELS=None
SRC,OUT,WHAT=sys.argv[1:4];LEVELS=[int(a) for a in sys.argv[4:]] or [2,3]
FACES=[((1,0,0),(0,1,0),(0,0,-1)),((-1,0,0),(0,-1,0),(0,0,-1)),((0,1,0),(-1,0,0),(0,0,-1)),((0,-1,0),(1,0,0),(0,0,-1)),((0,0,1),(0,1,0),(1,0,0)),((0,0,-1),(0,1,0),(-1,0,0))]
T,G=512,4
src=lambda n:os.path.join(SRC,n)
def save(a,name,q):
    p=os.path.join(OUT,name);os.makedirs(os.path.dirname(p),exist_ok=True)
    Image.fromarray(a).save(p,'WEBP',quality=q,method=5)
def soften(a):
    """Average along each parallel over 1/cos(latitude) samples, so the crowded polar rows do not alias."""
    H=a.shape[0];out=np.array(a,dtype=np.float32)
    for j in range(H):
        n=min(a.shape[1]//4,int(round(1/max(1e-4,np.cos((.5-(j+.5)/H)*np.pi)))))
        if n>1:out[j]=uniform_filter1d(out[j],n,axis=0,mode='wrap')
    return out
def slopes(h,R):
    H,W=h.shape;lat=(.5-(np.arange(H)+.5)/H)*np.pi;d=2*np.pi*R/W
    e=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*d*np.maximum(np.cos(lat),np.pi/H)[:,None]);n=-np.gradient(h,axis=0)/d
    return e.astype(np.float32),n.astype(np.float32)
code=lambda s:np.clip(128+127*np.sign(s)*np.sqrt(np.minimum(1,np.abs(s))),0,255).round().astype(np.uint8)
half=lambda a:a.reshape(a.shape[0]//2,2,a.shape[1]//2,2,-1).mean((1,3),dtype=np.float32).squeeze()
def tile(job):
    kind,name,L,f,x,y,q=job;n=2**L;k=(np.arange(-G,T+G)+.5)/T
    a=((x+k)/n*2-1)*np.pi/4;b=((y+k)/n*2-1)*np.pi/4;B,A=np.meshgrid(np.tan(b),np.tan(a),indexing='ij');N,U,V=[np.array(v,float) for v in FACES[f]]
    d=N+A[...,None]*U+B[...,None]*V;d/=np.linalg.norm(d,axis=-1,keepdims=True)
    lon=np.arctan2(d[...,1],d[...,0]);lat=np.arcsin(np.clip(d[...,2],-1,1));out=[]
    for m in DATA[(kind,L)]:
        H,W=m.shape[:2];v=np.clip((.5-lat/np.pi)*H-.5,0,H-1.001);u=(lon/(2*np.pi)+.5)*W-.5
        j=np.floor(v).astype(int);i=np.floor(u).astype(int);fy=(v-j).astype(np.float32);fx=(u-i).astype(np.float32)
        if m.ndim==3:fy=fy[...,None];fx=fx[...,None]
        i0=i%W;i1=(i+1)%W;out.append((m[j,i0]*(1-fx)+m[j,i1]*fx)*(1-fy)+(m[j+1,i0]*(1-fx)+m[j+1,i1]*fx)*fy)
    img=np.clip(out[0],0,255).round().astype(np.uint8) if kind=='color' else np.vstack([code(s) for s in out])
    save(img,'tiles/%s-%s/%d/%d-%d-%d.webp'%(name,kind,L,f,x,y),q);return 1
def tiles(name,kind,quality):
    jobs=[(kind,name,L,f,x,y,quality) for (k,L) in DATA if k==kind for f in range(6) for x in range(2**L) for y in range(2**L)]
    with Pool(os.cpu_count()) as p:print(name,kind,sum(p.imap_unordered(tile,jobs,4)),'tiles')
def equirect(a,name,tiers,q):
    im=Image.fromarray(a)
    for t in tiers:save(np.asarray(im.resize((t,t//2),Image.LANCZOS)),'%s-%d.webp'%(name,t),q)
def relief(e,n,name,tiers,q):
    for t in tiers:
        E,N=[np.asarray(Image.fromarray(s).resize((t,t//2),Image.BOX)) for s in(e,n)];save(np.vstack([code(E),code(N)]),'%s-%d.webp'%(name,t),q)
DATA={}
def color(a,levels):
    f=soften(a);
    if 3 in levels:DATA[('color',3)]=[f]
    if 2 in levels:DATA[('color',2)]=[half(f)]
if WHAT=='moon':
    a=np.asarray(Image.open(src('moon16k.tif')).convert('RGB'));h=np.asarray(Image.open(src('ldem64.tif'))).astype(np.float32)*.5
    h=np.asarray(Image.fromarray(h).resize((8192,4096),Image.BOX));e,n=slopes(h,1737400.)
    relief(e,n,'moon-relief',[1024,2048],88);DATA[('relief',2)]=[soften(e),soften(n)];color(a,LEVELS);tiles('moon','relief',80);tiles('moon','color',74)
if WHAT=='earth':
    a=np.asarray(Image.open(src('bm.jpg')).convert('RGB').resize((16384,8192),Image.LANCZOS));equirect(a,'earth-color',[1024,2048,4096],86)
    w=np.vstack([np.hstack([np.asarray(Image.open(src('wm_%s.png'%k)).convert('RGBA'))[...,3] for k in r]) for r in(('01','11'),('00','10'))])
    equirect(w,'earth-water',[1024,2048,4096],90)
    h=np.vstack([np.hstack([np.asarray(Image.open(src('dem_%s.tif'%k))) for k in r]) for r in(('01','11'),('00','10'))]).astype(np.float32)
    h=np.where(w>127,0,np.maximum(h,0));e,n=slopes(h,6371000.);relief(e,n,'earth-relief',[1024,2048],88)
    DATA[('relief',2)]=[soften(e),soften(n)];color(a,LEVELS);tiles('earth','relief',80);tiles('earth','color',80)
if WHAT=='clouds':
    # One day of VIIRS true colour from two satellites; the clear view is the second darkest of seven other days.
    W,H=4096,2048;grey=lambda im:gaussian_filter(np.asarray(im).astype(np.float32).min(-1)/255,.3)
    obs=[np.hstack([grey(Image.open(src('v_%s_2026-09-22_%d.jpg'%(s,i)))) for i in(0,1)]) for s in('NOAA20','SNPP')]
    ref=np.stack([np.asarray(Image.open(src('r_%s.jpg'%d))).astype(np.float32).min(-1)/255 for d in('08','11','14','17','20','25','28')])
    ref[ref<.004]=1;ref=np.sort(ref,0)[1];ref=np.asarray(Image.fromarray(ref).resize((W,H),Image.BICUBIC))
    w=np.asarray(Image.open(os.path.join(OUT,'earth-water-4096.webp')).convert('L'))/255.;lat=np.abs(90-(np.arange(H)+.5)/H*180)[:,None]
    cap=np.clip((lat-46)/18,0,1);ref=np.where(w>.5,np.minimum(ref,.12)*(1-cap)+ref*cap,ref)
    # Sun glint: broad stripes that only one of the two satellites sees. Take the darker one, chosen on a 60 km scale.
    a,b=obs;gone=a<.004;a=np.where(gone,b,a);b=np.where(b<.004,a,b);k=gaussian_filter(a-b,6,mode=['nearest','wrap']);m=np.clip((k-.015)/.05,0,1)*(w>.5);o=a*(1-m)+b*m
    lin=lambda v:np.maximum(v,0)**2.2;c=np.clip((lin(o)-lin(ref)*1.05)/np.maximum(.12,.88-lin(ref)),0,1)*np.clip((.8-ref)/.25,0,1)
    a=np.clip(np.sqrt(c)*255,0,255).round().astype(np.uint8);equirect(a,'earth-cloudday',[1024,2048,4096],82)

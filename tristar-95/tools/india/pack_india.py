"""India and Kashmir world packs, from the arrays the scratch fetchers wrote (Sentinel-2 autumn composites, Copernicus / terrarium elevation, ESA WorldCover).
pack_india.py SRC what...   what = kash | city | india | index
data/india/k/{x}_{y}.pack.json  one z10 cell: colour z11..13, elevation z11..12, land cover z11..12
data/india/i/{x}_{y}.pack.json  one z7 cell: colour z8..10, elevation z9..10, land cover z9
data/india/p/{x}_{y}.pack.json  one z6 cell of the wide-area world (z6..8)
each file is a JSON string: base64 of  u32 headerlen, JSON {"d":[[z,x,y,off,len]..],"c":..,"v":..}, blobs"""
import sys,os,io,json,struct,math,zlib,base64,glob,numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
from scipy.fft import dctn
from scipy.ndimage import uniform_filter,gaussian_filter,zoom
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..','..','data','india'); OLD=os.path.join(HERE,'..','..','data','world'); SRC=sys.argv[1]
ZZ=sorted(range(64),key=lambda i:(i//8+i%8,(i//8 if (i//8+i%8)%2 else i%8)))
def dct_enc(a,q):
    h,w=a.shape; C=dctn(a.reshape(h//8,8,w//8,8).swapaxes(1,2).astype(np.float64),axes=(2,3),norm='ortho'); fy,fx=np.mgrid[0:8,0:8]; T=q*(1+.10*(fx+fy)); T[0,0]=q*.5
    K=C/T; K=(np.sign(K)*np.floor(np.abs(K)+np.where(fx+fy>0,.38,.5))).astype(np.int32).reshape(h//8,w//8,64)[...,ZZ]; d=K[...,0].copy(); d[:,1:]-=K[:,:-1,0]; d[1:,0]-=K[:-1,0,0]; K[...,0]=d
    v=np.moveaxis(K,-1,0).ravel(); z=np.where(v>=0,2*v,-2*v-1); big=z>=255; return np.where(big,255,z).astype(np.uint8).tobytes(),z[big].astype('<u4').tobytes()
def enc_dem(t,dq=.015,lo=1.2,hi=90):
    t=t.astype(np.float32); mn=int(math.floor(t.min())); mx=int(math.ceil(t.max())); q=float(np.clip((mx-mn)*dq,lo,hi)); b,e=dct_enc(t-mn,q); return struct.pack('<hhfI',mn,mx,q,len(e)//4)+zlib.compress(b+e,9)
CQ=[125,125,72,84,64]
def enc_cov(p):
    o=[];E=[];n=[]
    for k in range(5): b,e=dct_enc(p[k].astype(np.float32),CQ[k]); o.append(b); E.append(e); n.append(len(e)//4)
    return struct.pack('<5I',*n)+zlib.compress(b''.join(o)+b''.join(E),9)
def webp(a,q): b=io.BytesIO(); Image.fromarray(np.moveaxis(a,0,-1)).save(b,'WEBP',quality=q,method=6); return b.getvalue()
def write(f,ent):
    os.makedirs(os.path.dirname(f),exist_ok=True); hd={'d':[],'c':[],'v':[]}; bl=[]; o=0
    for k,z,x,y,b in ent: hd[k].append([z,x,y,o,len(b)]); bl.append(b); o+=len(b)
    h=json.dumps(hd,separators=(',',':')).encode(); h+=b' '*(-len(h)%4)
    with open(f,'w') as w: json.dump(base64.b64encode(struct.pack('<I',len(h))+h+b''.join(bl)).decode(),w)
    return {k:sum(e[4] for e in v) for k,v in hd.items()}
def down(a):
    a=a[...,:a.shape[-2]//2*2,:a.shape[-1]//2*2]; t=np.float32 if a.dtype.kind=='f' else np.int32; o=np.empty(a.shape[:-2]+(a.shape[-2]//2,a.shape[-1]//2),a.dtype)
    for y in range(0,o.shape[-2],512): b=a[...,2*y:2*y+1024,:].astype(t); s=b[...,::2,::2]+b[...,1::2,::2]+b[...,::2,1::2]+b[...,1::2,1::2]; o[...,y:y+512,:]=s/4 if t is np.float32 else (s+2)>>2
    return o
def cut(a,bx,x,y,g,px=256):
    "tile x,y with gutter g from array a whose origin is tile (bx[0],bx[1]) of the same level"
    H,W=a.shape[-2:]; iy=np.clip(np.arange((y-bx[1])*px-g,(y-bx[1]+1)*px+g),0,H-1); ix=np.clip(np.arange((x-bx[0])*px-g,(x-bx[0]+1)*px+g),0,W-1); return a[...,iy[:,None],ix[None]]
latp=lambda v: np.degrees(np.arctan(np.sinh(np.pi*(1-2*v))))
# ---------------------------------------------------------------- colour: Sentinel-2 true colour -> sqrt(reflectance), snow opened up, relief shading taken out
def grade(tci,dem=None,mpp=30.,sun=(158,46)):
    """tci uint8 (3,h,w) -> uint8 sqrt-encoded. dem on the same grid divides the baked-in hillside shading away; hazy or over-corrected shade goes back to a neutral dark green"""
    v=tci.astype(np.float32)/255; r=v*.3558; hot=np.clip((v.min(0)-.62)/.38,0,1); r*=1+hot*.95; r=np.clip(r-np.array([.004,.008,.016],np.float32)[:,None,None],.002,1)
    if dem is not None:
        gy,gx=np.gradient(gaussian_filter(dem.astype(np.float32),1.0),mpp); n=1/np.sqrt(1+gx*gx+gy*gy); a,e=math.radians(sun[0]),math.radians(sun[1]); L=(math.sin(a)*math.cos(e),math.cos(a)*math.cos(e),math.sin(e)); ci=np.clip((-gx*L[0]+gy*L[1]+L[2])*n,0,1); l0=r.mean(0); k=.42; gain=np.clip((L[2]+k)/(ci+k),.62,1.9); r*=np.where(gain>1,1+(gain-1)*np.clip((.075-l0)/.05,0,1),gain)
        sh=np.clip((.58-ci)/.32,0,1)*np.clip((.30-l0)/.08,0,1); lum=np.minimum(r.mean(0),.075+.25*np.clip(r.mean(0)-.075,0,1)); r=r*(1-sh*.85)+np.array([.80,1.12,.62],np.float32)[:,None,None]*lum*sh*.85
    l=r@np.array([.3,.6,.1],np.float32) if 0 else .3*r[0]+.6*r[1]+.1*r[2]; veg=np.clip((r[1]-r[0]*.92)/(r[1]+.01)*5,0,1)*(1-hot); r=l+(r-l)*1.45; r*=np.array([1.0,1.03,.93],np.float32)[:,None,None]**(1-hot); r=r*(1-.10*veg)
    return np.clip(np.sqrt(np.clip(r*.88,.001,1))*255+.5,0,255).astype(np.uint8)
def built95(b,s=9): # today's built-up map thinned back towards the mid 1990s: scattered edges go, cores stay
    f=b.astype(np.float32)/255; d=uniform_filter(f,s); k=np.clip((d-.07)/.30,0,1); return np.clip(f*(k*k*(3-2*k))*.92*255,0,255).astype(np.uint8)
def lakes(V,b): # weed and floating gardens hide much of Dal, Nigeen and Wular in the land cover: close the open water over them
    from scipy.ndimage import binary_closing,binary_opening,gaussian_filter as gf
    P=lambda la,lo: (int(((lo+180)/360*4096-b[0])*256),int(((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*4096-b[1])*256))
    for la0,la1,lo0,lo1,r,k in [(34.072,34.160,74.835,74.888,5,.55),(34.29,34.42,74.50,74.63,7,.5),(34.24,34.26,74.655,74.69,3,.5)]:
        x0,y1=P(la0,lo0); x1,y0=P(la1,lo1); q=V[:,y0:y1,x0:x1]; w=(q[5].astype(int)+q[6]*1.0)>90; yy,xx=np.mgrid[-r:r+1,-r:r+1]; c=binary_opening(binary_closing(w,xx*xx+yy*yy<=r*r,border_value=0),np.ones((3,3))); m=np.clip(gf(c.astype(np.float32),.8)*1.15,0,1); q[5]=np.maximum(q[5],(m*255*(1 if k else 1)).astype(np.uint8))
        for i in (0,1,2,3,4,6): q[i]=(q[i]*(1-m)).astype(np.uint8)
    return V
def cover(v,ntl): # 7 WorldCover planes -> tree crop water built*2 lights
    t,g,c,b,s,w,wl=[k.astype(np.int32) for k in v]; b=built95(v[3]).astype(np.int32); lost=v[3].astype(np.int32)-b
    return np.stack([np.minimum(t,255),np.minimum(c+lost*3//4,255),np.minimum(w+wl//2,255),np.minimum(b*2,255),ntl]).astype(np.uint8)
def old_v(n=8): # 1995 night lights (plane 5) of the wide-area packs, by z8 tile
    return None
def bil(a,H,W): return np.asarray(Image.fromarray(a).resize((W,H),Image.BILINEAR))
# ---------------------------------------------------------------- deep cells
def deep(job):
    x,y,src=job; b=np.load(src+'_box.npy'); C=np.load(src+'_g.npy',mmap_mode='r'); D=np.load(src+'_dem.npy',mmap_mode='r'); V=np.load(src+'_v.npy',mmap_mode='r'); zc=13 if C.shape[-1]==(b[2]-b[0])*512 else 12; ent=[]
    m=16; X0=max(b[0],x*4-1); X1=min(b[2],x*4+5); Y0=max(b[1],y*4-1); Y1=min(b[3],y*4+5); cp=512 if zc==13 else 256; q={'c':np.array(C[:,(Y0-b[1])*cp:(Y1-b[1])*cp,(X0-b[0])*cp:(X1-b[0])*cp]),'d':np.array(D[(Y0-b[1])*256:(Y1-b[1])*256,(X0-b[0])*256:(X1-b[0])*256]),'v':np.array(V[:,(Y0-b[1])*256:(Y1-b[1])*256,(X0-b[0])*256:(X1-b[0])*256])}
    lv={}; lv[('c',zc)]=q['c']; 
    for z in range(zc-1,10,-1): lv[('c',z)]=down(lv[('c',z+1)])
    lv[('d',12)]=q['d']; lv[('d',11)]=down(q['d']); lv[('v',12)]=q['v']; lv[('v',11)]=down(q['v'])
    for (k,z),a in lv.items():
        s=2.0**(z-12); o=(X0*s,Y0*s); n=2**(z-10)
        for ty in range(y*n,(y+1)*n):
            for tx in range(x*n,(x+1)*n):
                px=(tx-o[0])*256; py=(ty-o[1])*256; H,W=a.shape[-2:]
                if px<0 or py<0 or px+256>W or py+256>H: continue
                g={'c':1,'d':0,'v':4}[k]; iy=np.clip(np.arange(int(py)-g,int(py)+256+g),0,H-1); ix=np.clip(np.arange(int(px)-g,int(px)+256+g),0,W-1); t=a[...,iy[:,None],ix[None]]
                ent.append((k,z,tx,ty,webp(t,{13:46,12:52,11:58}[z]) if k=='c' else enc_dem(t,.006,.8,14) if k=='d' else enc_cov(t)))
    if not ent: return None
    return (x,y),write(f'{OUT}/k/{x}_{y}.pack.json',ent)
def ntl_for(b,z,H,W): # night lights resampled from the wide-area cover packs
    L=np.load(os.path.join(SRC,'old8.npz')); o=L['o']; N=L['n']; s=2.0**(z-8); x0=(b[0]/s-o[0])*256; x1=(b[2]/s-o[0])*256; y0=(b[1]/s-o[1])*256; y1=(b[3]/s-o[1])*256; return np.asarray(Image.fromarray(N).resize((W,H),Image.BICUBIC,box=(x0,y0,x1,y1)))
def prep(src,col,sun):
    b=np.load(src+'_box.npy'); D=np.load(src+'_dem.npy',mmap_mode='r'); C=np.load(col,mmap_mode='r'); H,W=C.shape[-2:]; k=W//((b[2]-b[0])*256); G=np.lib.format.open_memmap(src+'_g.npy','w+',np.uint8,C.shape); la=latp((b[1]+b[3])/2/4096); mpp=40075016/4096/256*math.cos(math.radians(la))/k
    for y in range(0,H,1024):
        a=max(0,y-32); e=min(H,y+1056); d=np.array(D[a//k:math.ceil(e/k)]); d=bil(d.astype(np.float32),d.shape[0]*k,d.shape[1]*k)[:e-a]; G[:,y:y+1024]=grade(np.array(C[:,a:e]),d,mpp,sun)[:,y-a:y-a+1024]
    G.flush(); V=np.load(src+'_cov.npy',mmap_mode='r'); V=np.array(V); V=lakes(V,b) if src.endswith('kash') else V; np.save(src+'_v.npy',cover(V,ntl_for(b,12,V.shape[1],V.shape[2]))); print('prep',src,C.shape,round(mpp,1),flush=True)
def deepset(src):
    b=np.load(src+'_box.npy'); J=[(x,y,src) for x in range(b[0]//4,math.ceil(b[2]/4)) for y in range(b[1]//4,math.ceil(b[3]/4))]; T={}
    with ProcessPoolExecutor(3) as p:
        for r in p.map(deep,J):
            if r:
                for k,v in r[1].items(): T[k]=T.get(k,0)+v
    print(os.path.basename(src),len(J),{k:round(v/1e6,2) for k,v in T.items()},flush=True)
# ---------------------------------------------------------------- old wide-area packs
def oldpack(f):
    b=open(f,'rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); return h,b[4+n:]
COS=np.array([[math.cos((2*x+1)*u*math.pi/16)*(.5 if u else math.sqrt(.5)*.5) for u in range(8)] for x in range(8)])
def dct_dec(d,E,n,q):
    m=n//8; v=np.frombuffer(d,np.uint8).astype(np.int64).copy(); big=np.nonzero(v==255)[0]; v[big]=E[:len(big)]; r=np.where(v&1,-(v+1)//2,v//2).reshape(64,m,m); dc=r[0].copy(); dc[1:,0]=np.cumsum(dc[:,0])[1:]; dc=np.cumsum(dc,1); r[0]=dc; K=np.zeros((m,m,64)); 
    for k in range(64): z=ZZ[k]; K[:,:,z]=r[k]*(q*(1+.1*(z//8+z%8)) if k else q*.5)
    K=K.reshape(m,m,8,8); return np.einsum('yv,abvu,xu->aybx',COS,K,COS).reshape(n,n),len(big)
R6=(38,22,52,33)  # z6 cells the page carries: x0,y0,x1,y1. India, and west to Nairobi, east to Singapore
def wide():
    o=(R6[0]*4,R6[1]*4); W=(R6[2]-R6[0])*1024; H=(R6[3]-R6[1])*1024; N=np.zeros((H,W),np.uint8); C=np.zeros((3,H,W),np.uint8); n=0
    for x in range(R6[0],R6[2]):
        for y in range(R6[1],R6[3]):
            f=f'{OLD}/p/{x}_{y}.bin'
            if not os.path.exists(f): continue
            h,b=oldpack(f); n+=1
            for z,tx,ty,q,l in h['v']:
                if z!=8: continue
                u=b[q:q+l]; ne=struct.unpack('<5I',u[:20]); r=zlib.decompress(u[20:]); P=264*264; E=np.frombuffer(r[P*5:],'<u4'); e=sum(ne[:4]); a,_=dct_dec(r[4*P:5*P],E[e:],264,64); N[(ty-o[1])*256:(ty-o[1]+1)*256,(tx-o[0])*256:(tx-o[0]+1)*256]=np.clip(a[4:260,4:260],0,255)
            for z,tx,ty,q,l in h['c']:
                if z==8: a=np.asarray(Image.open(io.BytesIO(b[q:q+l])).convert('RGB')); C[:,(ty-o[1])*256:(ty-o[1]+1)*256,(tx-o[0])*256:(tx-o[0]+1)*256]=np.moveaxis(a[1:257,1:257],-1,0)
    np.savez(os.path.join(SRC,'old8.npz'),o=o,n=np.where(N<9,0,N),c=C); print('wide',n,N.max(),C.mean())
if __name__=='__main__':
    for w in sys.argv[2:]:
        if w=='wide': wide()
        if w.startswith('kash'): s=os.path.join(SRC,'kash'); prep(s,s+('_col2.npy' if w=='kash2' else '_col.npy'),(158,46) if w=='kash2' else (160,40)); deepset(s)
        if w=='base':
            h,b=oldpack(f'{OLD}/base.bin'); e=[(k,t[0],t[1],t[2],b[t[3]:t[3]+t[4]]) for k in 'dcv' for t in h[k] if t[0]<5 or (R6[0]/2-1<=t[1]<R6[2]/2+1 and R6[1]/2-1<=t[2]<R6[3]/2+1)]; print('base',len(e),write(f'{OUT}/base.pack.json',e)); n=0
            for x in range(R6[0],R6[2]):
                for y in range(R6[1],R6[3]):
                    f=f'{OLD}/p/{x}_{y}.bin'
                    if os.path.exists(f): h,b=oldpack(f); n+=1; write(f'{OUT}/p/{x}_{y}.pack.json',[(k,t[0],t[1],t[2],b[t[3]:t[3]+t[4]]) for k in 'dcv' for t in h[k]])
            print('p',n)
        if w=='index':
            I={k:sorted([int(v) for v in os.path.basename(f).split('.')[0].split('_')] for f in glob.glob(f'{OUT}/{k}/*.pack.json')) for k in 'pik'}; I.update(x0=R6[0]*4,x1=R6[2]*4,y0=R6[1]*4,y1=R6[3]*4); json.dump(I,open(f'{OUT}/index.json','w'),separators=(',',':')); print({k:len(I[k]) for k in 'pik'})
        if w.startswith('deep:'): s=os.path.join(SRC,w[5:]); prep(s,s+'_col.npy',(160,40)); deepset(s)

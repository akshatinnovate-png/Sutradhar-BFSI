"""Build the streaming world packs (elevation / colour / land cover / 1995 night lights).
base.bin        levels 2..5
p/{x}_{y}.bin   per z6 cell: levels 6,7,8
h/{x}_{y}.bin   per z7 cell: elevation 9,10 insets
file = u32 headerlen, JSON {"d":[[z,x,y,off,len]..],"c":..,"v":..}, blobs"""
import numpy as np,json,struct,zlib,io,os,sys,math,rasterio
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0,os.path.dirname(__file__))
from mosaic import X0,X1,Y0,Y1,dempng
from color import nat
OUT=sys.argv[1] if len(sys.argv)>1 and __name__=='__main__' else '/home/user/Sutradhar-BFSI/tristar-95/data/world'
G=1
def down(a): 
    a=a[:a.shape[0]//2*2,:a.shape[1]//2*2]; o=np.empty((a.shape[0]//2,a.shape[1]//2),a.dtype)
    for y in range(0,o.shape[0],512):
        b=a[2*y:2*y+1024].astype(np.int32); o[y:y+512]=(b[::2,::2]+b[1::2,::2]+b[::2,1::2]+b[1::2,1::2]+2)>>2
    return o
from scipy.fft import dctn,idctn
ZZ=sorted(range(64),key=lambda i:(i//8+i%8,(i//8 if (i//8+i%8)%2 else i%8)))
def dct_enc(a,q):
    "8x8 DCT, flat quantiser with mild high-frequency widening, coefficient planes, zig-zag bytes with escape, deflate"
    h,w=a.shape; B=a.reshape(h//8,8,w//8,8).swapaxes(1,2).astype(np.float64); C=dctn(B,axes=(2,3),norm='ortho')
    fy,fx=np.mgrid[0:8,0:8]; T=q*(1+.10*(fx+fy)); T[0,0]=q*.5
    K=C/T; K=np.sign(K)*np.floor(np.abs(K)+np.where(fx+fy>0,.38,.5)); K=K.astype(np.int32).reshape(h//8,w//8,64)[...,ZZ]
    d=K[...,0].copy(); d[:,1:]-=K[:,:-1,0]; d[1:,0]-=K[:-1,0,0]; K[...,0]=d
    v=np.moveaxis(K,-1,0).ravel(); z=np.where(v>=0,2*v,-2*v-1); big=z>=255
    return np.where(big,255,z).astype(np.uint8).tobytes(), z[big].astype('<u4').tobytes()
def enc_dem(t):
    t=t.astype(np.float32); mn=int(t.min()); mx=int(t.max()); rel=mx-mn; q=float(np.clip(rel*DQ,1.2,90))
    b,e=dct_enc(t-mn,q); return struct.pack('<hhfI',mn,mx,q,len(e)//4)+zlib.compress(b+e,9)
def enc_cov(p):
    o=[];E=[];ne=[]
    for k in range(5):
        b,e=dct_enc(p[k].astype(np.float32),CQ[k]); o.append(b); E.append(e); ne.append(len(e)//4)
    return struct.pack('<5I',*ne)+zlib.compress(b''.join(o)+b''.join(E),9)
DQ=.015; CQ=[125,125,72,84,64]
def write(f,ent):
    os.makedirs(os.path.dirname(f),exist_ok=True)
    hd={'d':[],'c':[],'v':[]}; bl=[]; o=0
    for k,z,x,y,b in ent: hd[k].append([z,x,y,o,len(b)]); bl.append(b); o+=len(b)
    h=json.dumps(hd,separators=(',',':')).encode(); h+=b' '*(-len(h)%4)
    open(f,'wb').write(struct.pack('<I',len(h))+h+b''.join(bl))
    return {k:sum(e[4] for e in v) for k,v in hd.items()}
class Lv: pass
def tile(a,z,x,y,g):
    "crop tile with gutter g from mosaic level array a (…,H,W) for zoom z"
    s=2.0**(z-8); ox=X0*s*256; oy=Y0*s*256
    px=int(round(x*256-ox)); py=int(round(y*256-oy)); H,W=a.shape[-2:]
    iy=np.clip(np.arange(py-g,py+256+g),0,H-1); ix=np.clip(np.arange(px-g,px+256+g),0,W-1)
    return a[...,iy[:,None],ix[None]]
def levels():
    cov=np.load('cov9.npy',mmap_mode='r'); L={}
    dem=np.load('dem8.npy',mmap_mode='r')
    ls=np.load('ls8.npy',mmap_mode='r')
    return dem,cov,ls
def build_levels():
    H=(Y1-Y0)*256; W=(X1-X0)*256
    # ---- dem8
    D=np.zeros((H,W),np.float32)
    def rd(t):
        x,y=t; 
        try: D[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=dempng(f'dem/8/{x}_{y}.png')
        except Exception as e: print('bad',t,e)
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(4) as p: list(p.map(rd,[(x,y) for x in range(X0,X1) for y in range(Y0,Y1)]))
    c8=np.load('c8.npy',mmap_mode='r')
    lon=(np.arange(W)+.5+X0*256)/65536*360-180; lat=np.degrees(np.arctan(np.sinh(math.pi*(1-2*(np.arange(H)+.5+Y0*256)/65536))))
    LO=lon[None]; O=np.empty((H,W),np.int16)
    for y in range(0,H,1024):
        k=slice(y,y+1024); d=D[k]; LA=lat[k][:,None]; wat=c8[3][k]>100
        casp=(LO>46.3)&(LO<55.2)&(LA>36)&(LA<47.6); dead=(LO>35.2)&(LO<35.8)&(LA>30.5)&(LA<33); lnd=c8[4][k].astype(int)+c8[1][k]+c8[0][k]
        d=np.where(casp,np.maximum(d,-28),np.where(dead,np.maximum(d,-412),np.where(d<0,np.where(wat|(d<-160)|(lnd<20),0,d),d))); O[k]=np.clip(np.rint(d),-450,8900)
    np.save('dem8.npy',O)
    # ---- ntl on z8 grid
    with rasterio.open('raw/ntl/Harmonized_DN_NTL_1995_calDMSP.tif') as d:
        A=d.read(1); T=d.transform
    r=np.clip(((lat-T.f)/T.e).astype(int),0,A.shape[0]-1); c=np.clip(((lon-T.c)/T.a).astype(int),0,A.shape[1]-1)
    N=A[r[:,None],c[None]]; N[lat>74.9]=0; np.save('ntl8.npy',N)
def pyr():
    dem=np.load('dem8.npy'); c8=np.load('c8.npy'); c8[4]=np.load('ntl8.npy'); ls=np.load('ls8.npy',mmap_mode='r')
    P={8:dict(d=dem,v=c8,c=None)}
    H,W=dem.shape; col=np.zeros((3,H,W),np.uint8)
    for y in range(0,H,1024):
        s=slice(y,y+1024); rgb=nat(ls[s]); none=(ls[s].max(-1)==0); w=np.maximum(c8[3][s].astype(np.float32)/255,none)[...,None]
        deep=np.array([.012,.030,.042],np.float32); far=np.clip((w-.6)/.4,0,1)
        rgb=rgb*(1-far*.75)+deep*far*.75; rgb[none]=deep
        col[:,s]=np.moveaxis(np.clip(np.sqrt(np.clip(rgb,0,1))*255,0,255),-1,0)   # gamma 2.0
    P[8]['c']=col
    for z in range(7,1,-1):
        q=P[z+1]; P[z]=dict(d=down(q['d']),v=np.stack([down(k) for k in q['v']]),c=np.stack([down(k) for k in q['c']]))
    return P
def q_cov(v):
    tree,crop,built,wat,ntl=[k.astype(np.int32) for k in v]
    w=(wat*15+127)//255
    b=((np.minimum(built*2,255)*15+127)//255); n=np.minimum(15,(np.sqrt(ntl/63.)*15.4).astype(int))
    return np.stack([tree,crop,wat,np.minimum(built*2,255),np.minimum(255,(np.sqrt(ntl/63.)*255).astype(int))])
def lat_of(z,y): return math.degrees(math.atan(math.sinh(math.pi*(1-2*y/2**z))))
def entries(P,z,x,y):
    L=P[z]; d=tile(L['d'],z,x,y,0); v=tile(L['v'],z,x,y,4); e=[]
    if v[3].min()>=250 and d.max()<=2: return e
    la=lat_of(z,y+.5); rel=int(d.max())-int(d.min()); lo=(x+.5)/2**z*360-180
    if z<=6 or (z==7 and (la<58 or rel>300)) or (z==8 and rel>300 and la<44 and 60<lo<106): e.append(('d',z,x,y,enc_dem(d)))
    if z<=7 or la<50:
        im=Image.fromarray(np.moveaxis(tile(L['c'],z,x,y,G),0,-1)); b=io.BytesIO(); im.save(b,'WEBP',quality=58 if z>=7 else 70,method=6); e.append(('c',z,x,y,b.getvalue()))
        if z<=7 or la<40: e.append(('v',z,x,y,enc_cov(q_cov(v))))
    return e
P=None
def cell(a):
    x,y=a; ent=[]
    for z in (6,7,8):
        k=2**(z-6)
        for yy in range(y*k,(y+1)*k):
            for xx in range(x*k,(x+1)*k): ent+=entries(P,z,xx,yy)
    if not ent: return None
    return (x,y),write(f'{OUT}/p/{x}_{y}.bin',ent)
if __name__=='__main__':
    if not os.path.exists('dem8.npy') or '--re' in sys.argv: build_levels()
    P=pyr(); os.system(f'rm -rf {OUT}/p')
    s=2**2
    base=[]
    for z in range(3,6):
        k=2.0**(z-8)
        for yy in range(int(Y0*k),math.ceil(Y1*k)):
            for xx in range(int(X0*k),math.ceil(X1*k)): base+=entries(P,z,xx,yy)
    print('base',write(f'{OUT}/base.bin',base))
    cells=[(x,y) for x in range(X0//4,math.ceil(X1/4)) for y in range(Y0//4,math.ceil(Y1/4))]
    tot={}; idx=[]
    with ProcessPoolExecutor(4) as p:
        for r in p.map(cell,cells):
            if r: idx.append(r[0]); [tot.__setitem__(k,tot.get(k,0)+v) for k,v in r[1].items()]
    json.dump({'p':idx,'x0':X0,'x1':X1,'y0':Y0,'y1':Y1},open(f'{OUT}/index.json','w'),separators=(',',':'))
    print(len(idx),{k:round(v/1e6,1) for k,v in tot.items()})

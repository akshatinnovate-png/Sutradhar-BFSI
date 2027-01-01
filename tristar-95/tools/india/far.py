"""far.py SRC : the land outside India, from the wide-area packs: data/india/relief2.json (highest ground, about 9 km squares) and chart2.webp, drawn under the finer ones of India"""
import sys,os,json,base64,struct,zlib,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
H0=os.path.dirname(os.path.abspath(__file__)); g={'__name__':'pk','__file__':H0+'/pack_india.py'}; sys.argv=['pack_india.py',sys.argv[1]]; exec(compile(open(H0+'/pack_india.py').read(),'pk','exec'),g)
R6,OLD,OUT,oldpack,dct=g['R6'],g['OLD'],g['OUT'],g['oldpack'],g['dct_dec']
from concurrent.futures import ProcessPoolExecutor
def dem(u):
    mn,mx,q,ne=struct.unpack('<hhfI',u[:12]); r=zlib.decompress(u[12:]); E=np.frombuffer(r[65536:],'<u4'); return dct(r[:65536],E,256,q)[0]+mn
def one(c):
    x,y=c; f=f'{OLD}/p/{x}_{y}.bin'; D=np.zeros((512,512),np.float32); V=np.zeros((2,512,512),np.float32); V[1]=255
    if not os.path.exists(f): return c,D,V
    h,b=oldpack(f); got=0
    for z,tx,ty,o,l in h['d']:
        if z==7: D[(ty-y*2)*256:(ty-y*2+1)*256,(tx-x*2)*256:(tx-x*2+1)*256]=dem(b[o:o+l]); got=1
        elif z==6 and not got: D[:]=np.kron(dem(b[o:o+l]),np.ones((2,2)))
    for z,tx,ty,o,l in h['v']:
        if z!=7: continue
        u=b[o:o+l]; ne=struct.unpack('<5I',u[:20]); r=zlib.decompress(u[20:]); P=264*264; E=np.frombuffer(r[P*5:],'<u4')
        for i,k in enumerate((0,2)): a,_=dct(r[k*P:(k+1)*P],E[sum(ne[:k]):],264,g['CQ'][k]); V[i,(ty-y*2)*256:(ty-y*2+1)*256,(tx-x*2)*256:(tx-x*2+1)*256]=np.clip(a[4:260,4:260],0,255)
    return c,D,V
if __name__=='__main__':
    nx,ny=R6[2]-R6[0],R6[3]-R6[1]; D=np.zeros((ny*512,nx*512),np.float32); V=np.zeros((2,ny*512,nx*512),np.float32)
    with ProcessPoolExecutor(3) as p:
        for (x,y),d,v in p.map(one,[(x,y) for x in range(R6[0],R6[2]) for y in range(R6[1],R6[3])]): i,j=(y-R6[1])*512,(x-R6[0])*512; D[i:i+512,j:j+512]=d; V[:,i:i+512,j:j+512]=v
    H,W=D.shape; n=8; m=D.reshape(H//n,n,W//n,n).max((1,3)); q=np.clip(np.ceil(m/36),0,255).astype(np.uint8); json.dump({'box':[R6[0],R6[1],R6[2],R6[3]],'z':6,'w':W//n,'h':H//n,'k':36,'d':base64.b64encode(q.tobytes()).decode()},open(OUT+'/relief2.json','w'),separators=(',',':'))
    n=4; B=lambda a: a.reshape(H//n,n,W//n,n).mean((1,3)); h=B(D); t=B(V[0])/255; w=B(V[1])/255
    stops=[(-50,(214,206,164)),(0,(206,204,158)),(150,(218,210,168)),(500,(224,204,152)),(1100,(212,180,124)),(2200,(190,150,104)),(3600,(176,142,112)),(4600,(202,190,176)),(5600,(244,240,232)),(8900,(255,255,255))]; x=np.array([s[0] for s in stops]); rgb=np.stack([np.interp(h,x,[s[1][i] for s in stops]) for i in range(3)],-1); f=np.clip(t*1.2,0,1)[...,None]*np.clip(1-(h-3600)/800,0,1)[...,None]; rgb=rgb*(1-f*.62)+np.array([128,146,96])*f*.62
    gy,gx=np.gradient(gaussian_filter(h,.7),4600.); z=12; k=1/np.sqrt(1+(gx*z)**2+(gy*z)**2); sh=np.clip((gx*z*.55+gy*z*.55+.62)*k/.62,.45,1.4); rgb*=(.35+.65*sh)[...,None]
    sea=np.clip((w-.35)/.3,0,1)[...,None]; rgb=rgb*(1-sea)+np.array([126,160,166])*sea; ed=np.clip(gaussian_filter(sea[...,0],1.6)-sea[...,0],0,1)[...,None]; rgb=rgb*(1-ed*.5)+np.array([84,112,120])*ed*.5
    im=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)); im.save(OUT+'/chart2.webp',quality=78,method=6); print(im.size,q.max()*36,os.path.getsize(OUT+'/chart2.webp'),os.path.getsize(OUT+'/relief2.json'))

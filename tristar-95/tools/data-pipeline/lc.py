# aggregate GLAD GLCLU (year 2000, 30 m) to web-mercator z9 fractions + z11 water/built bitmasks
import sys,os,subprocess,numpy as np,math,tifffile
from concurrent.futures import ProcessPoolExecutor
B='https://storage.googleapis.com/earthenginepartners-hansen/GLCLU2000-2020/v2/2000/'
def name(la,lo): return f"{abs(la):02d}{'N' if la>=0 else 'S'}_{abs(lo):03d}{'E' if lo>=0 else 'W'}"
def my(lat): return (1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2
def job(a):
    la,lo=a; n=name(la,lo); out=f'lc/{n}.npz'
    if os.path.exists(out) or os.path.exists(out+'.none'): return n,'skip'
    f=f'raw/lc_{n}.tif'
    r=subprocess.run(['curl','-sf','--retry','4','-o',f,B+n+'.tif']).returncode
    if r==22: open(out+'.none','w'); return n,'none'
    if r: return n,'ERR%d'%r
    N=512*256; M=2048*256
    px9=lambda lon:(lon+180)/360*N
    x0=int(px9(lo)); X=np.floor(px9(lo+(np.arange(40000)+.5)*.00025)).astype(int)-x0; W=X[-1]+1
    xs=np.unique(X,return_index=True)[1]
    y=my(np.clip(la-(np.arange(40000)+.5)*.00025,-85,85))
    y0=int(np.floor(y[0]*N)); Y=np.floor(y*N).astype(int)-y0; Hh=Y[-1]+1
    acc=np.zeros((6,Hh,W),np.float32); cnt=np.zeros(Hh)
    np.add.at(cnt,Y,1)
    # luts : tree crop built water bare snow
    L=np.zeros((6,256),np.float32)
    for v in range(25,49): L[0,v]=.4+.6*min(1,(v-24)/12)
    for v in range(125,149): L[0,v]=.4+.6*min(1,(v-124)/12)
    L[1,244]=1; L[2,250]=1; L[3,200:208]=np.linspace(.3,1,8); L[3,254]=1; L[3,255]=1
    L[4,0:19]=1-np.arange(19)/19; L[5,241]=1
    X11=np.floor((lo+(np.arange(40000)+.5)*.00025+180)/360*M).astype(int); x110=X11[0]; X11-=x110
    Y11=np.floor(y*M).astype(int); y110=Y11[0]; Y11-=y110
    wm=np.zeros((Y11[-1]+1,X11[-1]+1),np.uint8)
    xf=np.unique(X11,return_index=True)[1]; 
    cw=np.diff(np.append(xs,40000))
    with tifffile.TiffFile(f) as t:
        fh=t.pages[0]; of=fh.dataoffsets; bc=fh.databytecounts
        import imagecodecs
        g=open(f,'rb')
        for i in range(40000):
            g.seek(of[i]); row=np.frombuffer(imagecodecs.lzw_decode(g.read(bc[i]),out=40000),np.uint8)
            if i%2==0:
                for k in range(6): acc[k,Y[i]]+=np.add.reduceat(L[k][row],xs)/cw*2
            if i==0 or Y11[i]!=Y11[i-1] : 
                s=row[np.minimum(xf+1,39999)]; wm[Y11[i],:len(s)]=((s>=203)&(s<=207))|(s>=254)|((s==250)*2)
    acc/=np.maximum(cnt,1)[None,:,None]
    os.remove(f)
    np.savez_compressed(out,f=np.clip(acc*255,0,255).astype(np.uint8),x0=x0,y0=y0,wm=wm,x110=x110,y110=y110)
    return n,'ok'
if __name__=='__main__':
    T=[(la,lo) for lo in range(20,180,10) for la in range(80,-31,-10) if not (lo>=110 and la<-0) and not (lo>=60 and la<=-10 and lo<90)]
    # India + route core first
    T.sort(key=lambda t:abs(t[0]-25)+abs(t[1]-75)*.8)
    with ProcessPoolExecutor(4) as p:
        for r in p.map(job,T): print(*r,flush=True)

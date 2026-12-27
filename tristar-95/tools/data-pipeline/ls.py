# sample circa-2000 Landsat composite (GFC first-year) one row per mercator z8 pixel row -> red,nir,swir1,swir2 means at z8
import sys,os,numpy as np,math,requests,imagecodecs
from concurrent.futures import ProcessPoolExecutor,ThreadPoolExecutor
sys.path.insert(0,os.path.dirname(__file__))
from tifhdr import hdr
from lc import name,my
B='https://storage.googleapis.com/earthenginepartners-hansen/GFC-2023-v1.11/Hansen_GFC-2023-v1.11_first_'
def job(a):
    la,lo=a; n=name(la,lo); out=f'ls/{n}.npz'
    if os.path.exists(out): return n,'skip'
    if os.path.exists(f'lc/{n}.npz.none'): return n,'none'
    s=requests.Session(); s.verify='/root/.ccr/ca-bundle.crt'
    ad=requests.adapters.HTTPAdapter(pool_maxsize=24,max_retries=4); s.mount('https://',ad)
    try: t,of,bc=hdr(s,B+n+'.tif')
    except Exception as e: return n,'ERR '+repr(e)[:80]
    N=256*256
    lonp=lo+(np.arange(40000)+.5)*.00025; X=np.floor((lonp+180)/360*N).astype(int); x0=X[0]; X-=x0
    xs=np.unique(X,return_index=True)[1]
    y0=int(my(la)*N); y1=int(math.ceil(my(la-10)*N))
    ys=np.arange(y0,y1); lat=np.degrees(np.arctan(np.sinh(math.pi*(1-2*(ys+.5)/N))))
    rows=np.clip(((la-lat)/.00025).astype(int),0,39999)
    res=np.zeros((len(ys),len(xs),4),np.uint8)
    def one(i):
        r=rows[i]
        for k in range(4):
            try:
                q=s.get(B+n+'.tif',headers={'Range':f'bytes={of[r]}-{of[r]+bc[r]-1}'},timeout=30)
                d=np.frombuffer(imagecodecs.lzw_decode(q.content,out=160000),np.uint8).reshape(40000,4); break
            except Exception as e: err=e
        else: return
        v=(d[:,0]>0).astype(np.float32); c=np.add.reduceat(v,xs)
        res[i]=np.add.reduceat(d*v[:,None],xs,axis=0)/np.maximum(c,1)[:,None]
    with ThreadPoolExecutor(20) as p: list(p.map(one,range(len(ys))))
    np.savez_compressed(out,a=res,x0=x0,y0=y0)
    return n,'ok'
if __name__=='__main__':
    T=[(la,lo) for lo in range(20,180,10) for la in range(80,-31,-10) if not (lo>=110 and la<-0) and not (lo>=60 and la<=-10 and lo<90)]
    T.sort(key=lambda t:abs(t[0]-25)+abs(t[1]-75)*.8)
    with ProcessPoolExecutor(4) as p:
        for r in p.map(job,T): print(*r,flush=True)

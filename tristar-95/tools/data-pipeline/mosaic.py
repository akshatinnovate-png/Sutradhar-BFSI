# mosaics: cov (z9, 6ch), landsat (z8 4ch), dem (z8), ntl
import numpy as np,glob,os
from functools import lru_cache
from PIL import Image
import sys; sys.path.insert(0,os.path.dirname(__file__))
from lc import name
X0,X1,Y0,Y1=142,256,34,156   # z8 tile bounds
def assemble():
    from concurrent.futures import ThreadPoolExecutor
    H=(Y1-Y0)*256; W=(X1-X0)*256
    c8=np.zeros((5,H,W),np.uint8); c8[3]=255
    def one(f):
        d=np.load(f); a=d['f'][:4]; bare=d['f'][4:5]; a=np.concatenate([a,bare]); x=int(d['x0'])-X0*512; y=int(d['y0'])-Y0*512
        ys=max(0,-y); a=a[:,ys:]; y+=ys
        if x&1: a=np.concatenate([a[:,:,:1],a],2); x-=1
        if y&1: a=np.concatenate([a[:,:1],a],1); y-=1
        if a.shape[2]&1: a=np.concatenate([a,a[:,:,-1:]],2)
        if a.shape[1]&1: a=np.concatenate([a,a[:,-1:]],1)
        b=((a[:,::2,::2].astype(np.uint16)+a[:,1::2,::2]+a[:,::2,1::2]+a[:,1::2,1::2]+2)>>2).astype(np.uint8)
        x//=2; y//=2; h=min(b.shape[1],H-y); w=min(b.shape[2],W-x)
        if h>0: c8[:,y:y+h,x:x+w]=b[:,:h,:w]
    with ThreadPoolExecutor(4) as p: list(p.map(one,glob.glob('lc/*.npz')))
    np.save('c8.npy',c8); del c8
    ls=np.zeros((H,W,4),np.uint8)
    def two(f):
        d=np.load(f); a=d['a']; x=int(d['x0'])-X0*256; y=int(d['y0'])-Y0*256
        ys=max(0,-y); a=a[ys:]; y+=ys; h=min(a.shape[0],H-y); w=min(a.shape[1],W-x)
        if h>0: ls[y:y+h,x:x+w]=a[:h,:w]
    with ThreadPoolExecutor(4) as p: list(p.map(two,glob.glob('ls/*.npz')))
    np.save('ls8.npy',ls)
def dempng(p):
    a=np.asarray(Image.open(p).convert('RGB')).astype(np.float32); return a[...,0]*256+a[...,1]+a[...,2]/256-32768
if __name__=='__main__':
    assemble()

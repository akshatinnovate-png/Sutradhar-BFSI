import sys,numpy as np; sys.argv=['x']; sys.path.insert(0,'tools')
import pack as PK
from pack import *
dem=np.load('dem8.npy',mmap_mode='r'); c8=np.load('c8.npy',mmap_mode='r'); ntl=np.load('ntl8.npy',mmap_mode='r')
def tst(z8x,z8y,nm):
    k=8; y=(z8y-Y0)*256; x=(z8x-X0)*256; d=np.array(dem[y:y+512,x:x+512]); d7=down(d); v=np.array([c8[i][y:y+264,x:x+264] for i in(0,1,2,3)]+[ntl[y:y+264,x:x+264]])
    r=[]
    for DQ in(.006,.012,.02): PK.DQ=DQ; r.append((DQ,len(enc_dem(d[:256,:256])),len(enc_dem(d7))))
    q=q_cov(v); c=[]
    for s in(.6,1,1.6): PK.CQ=[int(a*s) for a in[70,70,48,52,40]]; c.append((s,len(enc_cov(q))))
    print(nm,int(d7.max()-d7.min()),r,c)
for la,lo,n in((28,84,'nepal'),(35.5,75,'karakoram'),(19,73,'bombay'),(27,79,'gangetic'),(62,110,'siberia'),(-3,37,'kili'),(23.8,90,'dhaka')):
    tst(int((lo+180)/360*256),int((1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*256),n)

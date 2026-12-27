import numpy as np,sys
from PIL import Image
d=np.load(sys.argv[1]); a=d['a'].astype(np.float32); R=(a[...,0])/508;N=a[...,1]/254;S=a[...,2]/363;T=a[...,3]/423
def nat(R,N,S,T):
    nd=(N-R)/(N+R+1e-3); v=np.clip((nd-.15)/.55,0,1)
    snow=np.clip((R-.35)/.2,0,1)*np.clip((R-S)/.15,0,1)
    G=R*(.80+.0*v)+.045*N*v+.012; B=R*.55+.015+.01*v
    wat=np.clip((.09-N)/.05,0,1)*np.clip((.06-S)/.04,0,1)
    G=G*(1-wat)+(R*1.05+.012)*wat; B=B*(1-wat)+(R*.95+.018)*wat
    G=G*(1-snow)+R*1.0*snow; B=B*(1-snow)+R*1.03*snow
    return np.stack([R,G,B],-1)
c=nat(R,N,S,T); 
im=np.clip(c*2.6,0,1)**(1/2.2)
Image.fromarray((im*255).astype(np.uint8)).resize((900,900)).save(sys.argv[2])

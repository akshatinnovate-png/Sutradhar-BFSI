import numpy as np
def nat(a,tree=None):
    "Landsat red/nir/swir1/swir2 DN -> linear natural-colour reflectance RGB"
    a=a.astype(np.float32); R=a[...,0]/508;N=a[...,1]/254;S=a[...,2]/363;T=a[...,3]/423
    nd=(N-R)/(N+R+1e-3); v=np.clip((nd-.12)/.6,0,1)
    snow=np.clip((R-.30)/.2,0,1)*np.clip((R-S-.05)/.15,0,1)
    R0=np.maximum(R-.012,.004)
    r=R0*(1.06-.30*v); g=R0*(.76-.05*v)+.085*N*v; b=R0*(.50-.17*v)+.007*v
    # iron-rich / arid soils (high swir relative to red) are warmer
    w=np.clip((S/(R+.02)-1.1)/1.2,0,1)*(1-v); r=r*(1+.10*w); b=b*(1-.12*w)
    wat=np.clip((.10-N)/.05,0,1)*np.clip((.07-S)/.04,0,1)
    r=r*(1-wat)+(R0*.55)*wat; g=g*(1-wat)+(R0*.95+.012)*wat; b=b*(1-wat)+(R0*.75+.020)*wat
    sn=np.maximum(R,.55)
    r=r*(1-snow)+sn*snow; g=g*(1-snow)+sn*1.0*snow; b=b*(1-snow)+sn*1.04*snow
    return np.stack([r,g,b],-1)
if __name__=='__main__':
    import sys; from PIL import Image
    ims=[]
    for f in sys.argv[2:]:
        c=nat(np.load(f)['a']); im=np.clip(c*2.2,0,1)**(1/2.2); ims.append(np.asarray(Image.fromarray((im*255).astype(np.uint8)).resize((600,600))))
    Image.fromarray(np.concatenate(ims,1)).save(sys.argv[1])

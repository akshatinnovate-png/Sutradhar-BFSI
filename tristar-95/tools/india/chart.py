"""chart.py SRC : from the all-India elevation and cover mosaics (web-mercator, 512 px per z9 tile)
data/india/relief.json  highest ground in 1.7..2.4 km squares, for the other pilot's route planning
data/india/chart.webp   a printed-looking relief map for the flight map"""
import sys,os,json,base64,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
S=sys.argv[1]; O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','data','india')
D=np.load(S+'/india_dem.npy',mmap_mode='r'); C=np.load(S+'/india_cov.npy',mmap_mode='r'); H,W=D.shape; n=32
m=np.stack([np.asarray(D[y*n:y*n+n]).reshape(n,W//n,n).max((0,2)) for y in range(H//n)]); g=np.clip(np.ceil(m/36),0,255).astype(np.uint8)
json.dump({'box':[352,200,395,247],'z':9,'w':W//n,'h':H//n,'k':36,'d':base64.b64encode(g.tobytes()).decode()},open(O+'/relief.json','w'),separators=(',',':'))
n=8; B=lambda a: np.concatenate([np.asarray(a[y:y+1024]).astype(np.float32).reshape(-1,n,W//n,n).mean((1,3)) for y in range(0,H,1024)])
h=B(D); w=B(C[5])/255; t=B(C[0])/255
stops=[(-50,(214,206,164)),(0,(206,204,158)),(150,(218,210,168)),(500,(224,204,152)),(1100,(212,180,124)),(2200,(190,150,104)),(3600,(176,142,112)),(4600,(202,190,176)),(5600,(244,240,232)),(8900,(255,255,255))]
x=np.array([s[0] for s in stops]); rgb=np.stack([np.interp(h,x,[s[1][i] for s in stops]) for i in range(3)],-1); f=np.clip(t*1.2,0,1)[...,None]*np.clip(1-(h-3600)/800,0,1)[...,None]; rgb=rgb*(1-f*.62)+np.array([128,146,96])*f*.62
lat=np.linspace(0,1,h.shape[0]); mpp=9.55*4*n/8*8/2*1.0; gy,gx=np.gradient(gaussian_filter(h,.7),260.); z=2.2; k=1/np.sqrt(1+(gx*z)**2+(gy*z)**2); sh=(( gx*z*.55+gy*z*.55)+.62)*k; sh=np.clip(sh/.62,.45,1.4); rgb*=(.35+.65*sh)[...,None]
sea=np.clip((w-.35)/.3,0,1)[...,None]; deep=np.array([126,160,166]); rgb=rgb*(1-sea)+deep*sea; ed=np.clip(gaussian_filter(sea[...,0],2.2)-sea[...,0]*1,0,1)[...,None]; rgb=rgb*(1-ed*.5)+np.array([84,112,120])*ed*.5
im=Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)); im.save(O+'/chart.webp',quality=80,method=6); print(im.size,os.path.getsize(O+'/chart.webp'),os.path.getsize(O+'/relief.json'),g.max()*36)
if len(sys.argv)>2: im.crop((400,250,1500,900)).save(''+sys.argv[2]+'/chart_n.png')

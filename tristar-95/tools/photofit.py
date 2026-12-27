"""Recover the camera of a reference photograph from landmarks on the 3-D model, then report how far each landmark misses.
Usage: python3 tools/photofit.py  -> prints JSON cameras and a residual table (used for docs/AIRCRAFT.md)."""
import numpy as np, json
from scipy.optimize import least_squares
# landmark: name, model position (s aft of nose, y above fuselage axis, z starboard), pixel
A=lambda s,y,z:(26.95-s,y+.13,z)
V2LEK=dict(size=(640,414),pts=[  # V2-LEK, Lisbon, port side (tristar500.net), 640x414
 ('nose tip',A(.2,-.87,0),(31.2,239.5)),('door 1 fwd top',A(5.5,1.27,-2.6),(104.3,214.9)),('door 1 aft bottom',A(6.62,-.69,-2.7),(119.0,239.0)),
 ('door 2 fwd top',A(17.60,1.27,-2.70),(245.3,216.4)),('door 2 aft bottom',A(18.67,-.69,-2.90),(258.0,239.3)),('door 4 fwd top',A(38.15,1.27,-2.5),(472.6,217.7)),
 ('first window fwd group',A(8.56,.48,-2.88),(142.2,226.5)),('last window fwd group',A(17.2,.48,-2.94),(240.5,226.7)),('last window aft group',A(37.40,.48,-2.8),(464.8,227.0)),
 ('No.2 intake top',A(35.45,6.01,0),(429.0,160.8)),('No.2 intake bottom',A(35.35,3.36,0),(424.0,190.2)),('fin tip LE',A(47.60,11.62,0),(557.5,92.8)),('fin tip TE',A(49.93,11.3,0),(582.2,95.8)),
 ('fin beam end top',A(49.8,2.80,0),(582.4,200.8)),('No.2 nozzle cowl end',A(48.52,2.2,-.0),(570.8,211.6)),('nose wheel axle',A(9.31,-4.68,-.4),(139.0,292.3)),
 ('near engine lip top',A(21.4,-1.70,-10.0),(328.0,254.0)),('near engine lip bottom',A(21.4,-4.1,-10.0),(331.0,286.0)),('VHF aerial tip',A(10.8,3.40,0),(152.8,189.8))])
BWIA=dict(size=(1024,748),pts=[  # 9Y-TGJ, Frankfurt, starboard side (Wikimedia Commons AN0846880)
 ('nose tip',A(.2,-.87,0),(1002.5,434)),('door 1 fwd top',A(6.45,1.27,2.75),(880.5,399.5)),('door 1 aft bottom',A(7.52,-.69,2.78),(860.5,431.5)),('door 2 aft bottom',A(18.67,-.69,2.90),(648.7,429.5)),
 ('door 4 aft bottom',A(39.89,-.69,2.35),(247.0,427.5)),('first window',A(8.15,.48,2.86),(848.5,410)),('last window',A(37.98,.48,2.76),(281.5,409)),('No.2 intake top',A(35.45,6.01,0),(328,304.5)),('No.2 intake bottom',A(35.35,3.36,0),(324,355)),
 ('fin tip LE',A(47.60,11.62,0),(102,198.5)),('fin tip TE',A(49.93,11.3,0),(55.5,203)),('fin beam end top',A(49.8,2.80,0),(60,368)),('nose wheel axle',A(9.31,-4.68,.4),(826.5,507.5)),('main wheel front axle',A(27.21,-4.55,6.4),(471,511.5)),('main wheel rear axle',A(28.99,-4.55,6.4),(436,511.5)),
 ('engine lip top',A(21.4,-1.70,10.0),(595,461)),('engine lip bottom',A(21.4,-4.1,10.0),(593,511)),('wing root LE',A(19.9,-1.25,3.0),(628,442)),('tailplane root LE',A(40.35,.30,1.9),(236.5,412)),('No.2 nozzle cowl end',A(48.52,.51,0),(85,409))])
def proj(q,P,wh):
    ex,ey,ez,yaw,pit,rol,f=q; d=np.array(P)-[ex,ey,ez]; cy,sy=np.cos(yaw),np.sin(yaw); F=np.array([cy*np.cos(pit),np.sin(pit),sy*np.cos(pit)]); R0=np.cross(F,[0,1,0]); R0/=np.linalg.norm(R0); U0=np.cross(R0,F); R=R0*np.cos(rol)+U0*np.sin(rol); U=U0*np.cos(rol)-R0*np.sin(rol)
    z=d@F; return np.c_[wh[0]/2+f*(d@R)/z,wh[1]/2-f*(d@U)/z]
out={}
for nm,S,z0 in (('V2-LEK',V2LEK,-180),('9Y-TGJ',BWIA,150)):
    P=np.array([p[1] for p in S['pts']]); Q=np.array([p[2] for p in S['pts']],float); best=None
    for dx in (-60,0,60):
        for dist in (.7,1,1.6):
            q0=[dx,3,z0*dist,(np.pi/2 if z0<0 else -np.pi/2),0,0,S['size'][0]*3*dist]
            r=least_squares(lambda q:(proj(q,P,S['size'])-Q).ravel(),q0,x_scale=[10,5,30,.1,.1,.02,500],loss='soft_l1',f_scale=2,max_nfev=400)
            if best is None or r.cost<best.cost: best=r
    e=proj(best.x,P,S['size'])-Q; f=best.x[6]; dep=np.linalg.norm(P-best.x[:3],axis=1); m=np.hypot(*e.T)/f*dep
    print('\n',nm,'camera',np.round(best.x,3),' rms px %.2f  rms m %.2f'%(np.sqrt((e**2).sum(1).mean()),np.sqrt((m**2).mean())))
    for (n,_,_),a,b in zip(S['pts'],e,m): print('  %-26s dx %+6.1f  dy %+6.1f px   %.2f m'%(n,a[0],a[1],b))
    x=best.x; F=[np.cos(x[3])*np.cos(x[4]),np.sin(x[4]),np.sin(x[3])*np.cos(x[4])]; out[nm]=dict(p=x[:3].tolist(),t=(x[:3]+np.array(F)*100).tolist(),roll=x[5],fov=float(np.degrees(2*np.arctan(S['size'][1]/2/f))),size=S['size'],rms=float(np.sqrt((m**2).mean())))
if __name__=='__main__': print(json.dumps(out))
def unproj(nm,px,z):
    c=out[nm]; p=np.array(c['p']); F=np.array(c['t'])-p; F/=np.linalg.norm(F); R0=np.cross(F,[0,1,0]); R0/=np.linalg.norm(R0); U0=np.cross(R0,F); r=c['roll']; R=R0*np.cos(r)+U0*np.sin(r); U=U0*np.cos(r)-R0*np.sin(r); W,H=c['size']; f=H/2/np.tan(np.radians(c['fov']/2)); d=F*f+R*(px[0]-W/2)-U*(px[1]-H/2); k=(z-p[2])/d[2]; q=p+d*k; return 26.95-q[0],q[1]-.13

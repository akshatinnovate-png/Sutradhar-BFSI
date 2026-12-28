"""Builds data/people.bin + people.json + people_mask.png from the CC0 MakeHuman base mesh.
Faces and bodies come from MakeHuman targets; uniforms, saris, hair, shoes and insignia are built here on top of the body surface."""
import sys, json, struct, numpy as np
from scipy.spatial import cKDTree
from PIL import Image, ImageFilter
from mh import *
V0,U,F,FT,G=load(); OUT=sys.argv[1]
BODY=G=='body'; TG=G=='helper-tights'; SK=G=='helper-skirt'
rig=json.load(open(MH+'rigs/default.mhskel')); wj=json.load(open(MH+'rigs/default_weights.mhw'))['weights']
# ---- reduced skeleton
B=['root','spA','spB','chest','neck','head','jaw','eyeL','eyeR','lidL','lidR']; PAR={'root':None,'spA':'root','spB':'spA','chest':'spB','neck':'chest','head':'neck','jaw':'head','eyeL':'head','eyeR':'head','lidL':'head','lidR':'head'}
SRC={'root':'spine05','spA':'spine04','spB':'spine03','chest':'spine01','neck':'neck01','head':'head','jaw':'jaw','eyeL':'eye.L','eyeR':'eye.R','lidL':'eye.L','lidR':'eye.R'}
for s in 'LR':
    for n,p,q in [('clav','chest','clavicle'),('uarm','clav'+s,'upperarm01'),('farm','uarm'+s,'lowerarm01'),('ftw','farm'+s,'lowerarm02'),('hand','ftw'+s,'wrist'),('th1','hand'+s,'finger1-1'),('th2','th1'+s,'finger1-2'),('in1','hand'+s,'finger2-1'),('in2','in1'+s,'finger2-2'),('fi1','hand'+s,'finger4-1'),('fi2','fi1'+s,'finger4-2'),('thigh','root','upperleg01'),('shin','thigh'+s,'lowerleg01'),('foot','shin'+s,'foot'),('toe','foot'+s,'toe3-1')]:
        B.append(n+s); PAR[n+s]=p; SRC[n+s]=q+'.'+s
BI={b:i for i,b in enumerate(B)}
def reduce(n):
    s=n[-1] if n.endswith(('.L','.R')) else ''; b=n[:-2] if s else n
    if b in('root','spine05'): return 'root'
    if b=='pelvis': return 'root'
    if b=='spine04': return 'spA'
    if b in('spine03','spine02','breast'): return 'spB' if b!='breast' else 'chest'
    if b=='spine01': return 'chest'
    if b.startswith('neck'): return 'neck'
    if b in('clavicle','shoulder01'): return 'clav'+s
    if b.startswith('upperarm'): return 'uarm'+s
    if b=='lowerarm01': return 'farm'+s
    if b=='lowerarm02': return 'ftw'+s
    if b=='wrist' or b.startswith('metacarpal'): return 'hand'+s
    if b=='finger1-1': return 'th1'+s
    if b.startswith('finger1'): return 'th2'+s
    if b=='finger2-1': return 'in1'+s
    if b.startswith('finger2'): return 'in2'+s
    if b in('finger3-1','finger4-1','finger5-1'): return 'fi1'+s
    if b.startswith('finger'): return 'fi2'+s
    if b.startswith('upperleg'): return 'thigh'+s
    if b.startswith('lowerleg'): return 'shin'+s
    if b=='foot': return 'foot'+s
    if b.startswith('toe'): return 'toe'+s
    if b=='eye': return 'eye'+s
    if b=='orbicularis03': return 'lid'+s
    if b in('jaw','special04','oris01','oris02','oris06.L','oris06.R') or b.startswith('tongue') or (b in('oris06','oris07') and s): return 'jaw'
    return 'head'
W=np.zeros((len(V0),len(B)))
for n,L in wj.items():
    for i,w in L: W[i,BI[reduce(n)]]+=w
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
def nrm(a): return a/(np.linalg.norm(a,axis=-1,keepdims=True)+1e-12)
def vnorm(P,Q):
    n=np.zeros_like(P); c=np.cross(P[Q[:,2]]-P[Q[:,0]],P[Q[:,3]]-P[Q[:,1]])
    for k in range(4): np.add.at(n,Q[:,k],c)
    return nrm(n)
def compact(Q):
    u,i=np.unique(Q,return_inverse=True); return u,i.reshape(Q.shape)
def subdiv(P,Q,A,smooth=True):
    """one Catmull-Clark step; A: per vertex attributes interpolated linearly"""
    n=len(P); fp=P[Q].mean(1); fa=A[Q].mean(1); E=np.stack([Q,np.roll(Q,-1,1)],2).reshape(-1,2); Es=np.sort(E,1); u,ix,cn=np.unique(Es,axis=0,return_inverse=True,return_counts=True); ix=ix.reshape(-1); fe=np.zeros((len(u),3)); np.add.at(fe,ix,np.repeat(fp,4,0)); mid=(P[u[:,0]]+P[u[:,1]])/2; inner=cn==2; ep=mid.copy()
    if smooth: ep[inner]=(P[u[inner,0]]+P[u[inner,1]]+fe[inner])/4
    ea=(A[u[:,0]]+A[u[:,1]])/2; vp=P.copy()
    if smooth:
        val=np.zeros(n); R=np.zeros((n,3)); FS=np.zeros((n,3)); nf=np.zeros(n); bd=np.zeros(n,bool); BS=np.zeros((n,3)); bc=np.zeros(n)
        for k in range(2): np.add.at(val,u[:,k],1); np.add.at(R,u[:,k],mid)
        for k in range(4): np.add.at(FS,Q[:,k],fp); np.add.at(nf,Q[:,k],1)
        b=~inner
        for k in range(2): bd[u[b,k]]=True; np.add.at(BS,u[b,k],P[u[b,1-k]]); np.add.at(bc,u[b,k],1)
        i=~bd&(val>2); vp[i]=(FS[i]/nf[i,None]+2*R[i]/val[i,None]+(val[i,None]-3)*P[i])/val[i,None]; j=bd&(bc==2); vp[j]=.75*P[j]+.125*BS[j]
    eo=n+ix.reshape(-1,4); fo=n+len(u)+np.arange(len(Q)); q=np.concatenate([np.stack([Q[:,k],eo[:,k],fo,eo[:,(k+3)%4]],1) for k in range(4)]); return np.concatenate([vp,ep,fp]),q,np.concatenate([A,ea,fa])
def laplace(P,Q,it,l=.5,pin=None):
    E=np.concatenate([np.stack([Q[:,k],Q[:,(k+1)%4]],1) for k in range(4)]); E=np.concatenate([E,E[:,::-1]]); c=np.bincount(E[:,0],minlength=len(P))[:,None]
    for _ in range(it):
        s=np.zeros_like(P); np.add.at(s,E[:,0],P[E[:,1]]); d=(s/np.maximum(c,1)-P)*l
        if pin is not None: d*=(1-pin)[:,None]
        P=P+d
    return P
def noise(P,f,seed=0):
    r=np.random.RandomState(seed); o=0
    for k in range(7): d=nrm(r.randn(3)); o=o+np.sin(P@d*f*(.6+.9*r.rand())+r.rand()*6.28+1.3*np.sin(P@nrm(r.randn(3))*f*.6+r.rand()*6))
    return o/4
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def border(Q,n):
    E=np.sort(np.concatenate([np.stack([Q[:,k],Q[:,(k+1)%4]],1) for k in range(4)]),1); E=E[E[:,0]!=E[:,1]]; u,c=np.unique(E,axis=0,return_counts=True); b=np.zeros(n); b[u[c==1].reshape(-1)]=1; return b
class Mesh:
    def __init__(s): s.P=[];s.Q=[];s.W=[];s.U=[];s.S=[];s.n=0
    def add(s,P,Q,W,U,slot):
        P=np.asarray(P,float); s.P.append(P); s.Q.append(np.asarray(Q,int)+s.n); s.W.append(W); s.U.append(U if U is not None else np.stack([P[:,0]+P[:,2],P[:,1]],1)*.5); s.S.append(np.full(len(P),slot) if np.isscalar(slot) else np.asarray(slot)); s.n+=len(P)
def ray(P,Q,o,d,far=True):
    """outermost (or nearest) hit of one ray against quads"""
    T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); a=P[T[:,0]]; e1=P[T[:,1]]-a; e2=P[T[:,2]]-a; h=np.cross(d,e2); det=(e1*h).sum(1); ok=abs(det)>1e-12; f=np.where(ok,1/np.where(ok,det,1),0); s=o-a; u=f*(s*h).sum(1); q=np.cross(s,e1); v=f*(q@d); t=f*(e2*q).sum(1); m=ok&(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(t>1e-6)
    if not m.any(): return None
    k=np.where(m)[0]; k=k[np.argmax(t[k]) if far else np.argmin(t[k])]; return o+d*t[k],nrm(np.cross(e1[k],e2[k]))
def grid(P):
    a,b=P.shape[:2]; i=np.arange(a*b).reshape(a,b); return P.reshape(-1,3),np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
def ring(c,r,ax,n=16,e=1.):
    ax=nrm(np.array(ax,float)); t=np.array([0,1,0.]) if abs(ax[1])<.9 else np.array([1.,0,0]); u=nrm(np.cross(t,ax)); v=np.cross(ax,u); a=np.linspace(0,2*np.pi,n+1); r=np.broadcast_to(r,(2,)); return np.array(c)+np.outer(np.cos(a)*r[0],u)+np.outer(np.sin(a)*r[1],v)
def skinw(P,tree,src,k=4):
    d,i=tree.query(P,k=k); w=1/(d+.02); w/=w.sum(1,keepdims=True); return (src[i]*w[...,None]).sum(1)
def one(n,b): w=np.zeros((n,len(B))); w[:,BI[b]]=1; return w
SLOT={n:i for i,n in enumerate(['shirt','trouser','shoe','tie','gold','belt','collar','jacket','vest','sari','blouse','lace','button','badge','white','metal','flower','sole','mark','specs'])}
# ---------------------------------------------------------------- one person
def relax(V):
    "fingers at rest lie together and a little bent, not spread like a star"
    V=V.copy(); jt=lambda n: V0J(V,n)
    for s in 'LR':
        hd={j:[jt(f'finger{j}-{k}.{s}') for k in(1,2,3)] for j in(2,3,4,5)}; tip={j:hd[j][2]+(hd[j][2]-hd[j][1]) for j in hd}; dm=nrm(tip[3]-hd[3][0]); pal=nrm(np.cross(dm,hd[2][0]-hd[5][0])); lat=np.cross(pal,dm)
        for j in(2,3,4,5):
            w=np.zeros(len(V)); 
            for n,L in wj.items():
                if n.startswith(f'finger{j}-') and n.endswith('.'+s):
                    for i,q in L: w[i]+=q
            d=nrm(tip[j]-hd[j][0]); a=np.arctan2(d@lat,d@dm); t=-a*.80; o=hd[j][0]; r=V-o; c,si=np.cos(t),np.sin(t); x,y_,z_=r@dm,r@lat,r@pal; Rr=(c*x-si*y_)[:,None]*dm+(si*x+c*y_)[:,None]*lat+z_[:,None]*pal; V=V+(Rr-r)*np.clip(w,0,1)[:,None]
            # the joint helpers move with their finger, so that the bones stay inside it
            for k in(1,2,3):
                ids=rig['joints'][rig['bones'][f'finger{j}-{k}.{s}']['head']]; 
                if k>1: V[ids]=V[ids].mean(0)+(rot1(V[ids].mean(0)-o,dm,lat,pal,t)+o-V[ids].mean(0))*1.
    return V
def rot1(r,dm,lat,pal,t): c,si=np.cos(t),np.sin(t); x,y_,z_=r@dm,r@lat,r@pal; return (c*x-si*y_)*dm+(si*x+c*y_)*lat+z_*pal
def V0J(V,n): return V[rig['joints'][rig['bones'][n]['head']]].mean(0)
def person(name,sex,mix,outfit,hair,scale=1.):
    V=relax(morph(V0,mix)); lo=V[:13380,1].min(); J={b:V[rig['joints'][rig['bones'][SRC[b]]['head']]].mean(0) for b in B}; body=np.arange(13380); bq=F[BODY]; bn=vnorm(V,F[BODY]); tree=cKDTree(V[:13380]); btree=tree
    parts={'skin':Mesh(),'cloth':Mesh(),'sari':Mesh()}; C=parts['cloth']; neckY=J['neck'][1]; female=sex=='female'
    dom=W.argmax(1); inb=lambda *n: np.isin(dom,[BI[x] for x in n]); LR=lambda *n:[x+s for x in n for s in 'LR']
    armw=W[:,[BI[x] for x in LR('uarm','farm','ftw','hand','th1','th2','in1','in2','fi1','fi2')]].sum(1); legw=W[:,[BI[x] for x in LR('thigh','shin','foot','toe')]].sum(1); head=inb('head','jaw','eyeL','eyeR','lidL','lidR','neck'); hands=inb(*LR('hand','th1','th2','in1','in2','fi1','fi2'))
    # visible skin only: head and neck to below the collar, hands to under the cuff (forearms for short sleeves)
    fore=np.zeros(len(V),bool)
    for s in 'LR':
        a,b=J['farm'+s],J['hand'+s]; t=((V-a)@(b-a))/((b-a)@(b-a)); fore|=inb('ftw'+s,'farm'+s)&(t>(-9 if female or outfit=='casual' else .80))
        if female or outfit=='casual': a,b=J['uarm'+s],J['farm'+s]; t=((V-a)@(b-a))/((b-a)@(b-a)); fore|=inb('uarm'+s)&(t>.42)
    keep=head|hands|fore|((V[:,1]>neckY-(1.15 if female or outfit=='casual' else .55)-(1.0 if outfit=='sari' else .35)*(V[:,2]-J['neck'][2]))&(np.abs(V[:,0])<(9 if outfit=='sari' else 1.0))&(armw<.3)&(np.arange(len(V))<13380)); m=BODY&keep[F].any(1)&~(G!='body'); hf=F[m]; hft=FT[m]
    key=hf.reshape(-1).astype(np.int64)*100000+hft.reshape(-1); u,ix=np.unique(key,return_inverse=True); vi=u//100000; ti=u%100000; parts['skin'].add(V[vi],ix.reshape(-1,4),W[vi],U[ti],0); parts['skin'].norm=bn[vi]
    # ---- cloth shells
    tq=F[TG]; tv,tq=compact(tq); TP=V[tv]; TW=W[tv]; tleg=legw[tv]; tarm=armw[tv]
    def shell(sel,gap,it):
        q=tq[sel[tq].all(1)]; ui,qq=compact(q); P=laplace(TP[ui],qq,it,pin=border(qq,len(ui))*.97); d,i=btree.query(P); n=bn[i]; e=((P-V[i])*n).sum(1); P=P+n*np.maximum(0,gap-e)[:,None]; return P,qq,TW[ui]
    def radial(P,a,b,grow,add,rmin,sel):
        ax=b-a; L=ax@ax; t=np.clip(((P-a)@ax)/L,0,1.3); c=a+t[:,None]*ax; r=P-c; l=np.linalg.norm(r,axis=1); nl=np.maximum(l*grow+add,rmin(t)); return np.where(sel[:,None],c+r/np.maximum(l,1e-6)[:,None]*nl[:,None],P)
    waist=J['spA'][1]-(-.10 if female else .20); hipY=J['thighL'][1]; ank=J['footL'][1]
    def trousers(slot,loose=0.):
        sel=(TP[:,1]<waist+.5)&(TP[:,1]>ank-.35)&(tarm<.3); P,q,w=shell(sel,.10,6)
        for s in 'LR':
            g=P[:,0]>0 if s=='L' else P[:,0]<=0; h,k,f=J['thigh'+s],J['shin'+s],J['foot'+s]; low=P[:,1]<k[1]; P=radial(P,h,k,1.02,.05,lambda t:.40+.26*np.clip(t*1.4,0,1)+loose,g&~low&(P[:,1]<hipY-.9)); P=radial(P,k,f,1.02,.03,lambda t:.68-.04*t+loose,g&low)
        P=laplace(P,q,5,.5,pin=border(q,len(P))); P[:,1]=np.where(P[:,1]<ank+.25,P[:,1]-.42*ss(ank+.25,ank-.35,P[:,1]),P[:,1]); P,q,w=subdiv(P,q,w); n=vnorm(P,q); kn=np.exp(-((P[:,1]-J['shinL'][1])/.55)**2)+.8*np.exp(-((P[:,1]-hipY+.3)/.5)**2)+1.1*np.exp(-((P[:,1]-ank-.35)/.5)**2); P=P+n*(noise(P*[1,2.2,1],5.2,3)*.030*kn+noise(P*[1,.6,1],3,4)*.012)[:,None]
        bo=(border(q,len(P))>.5)&(P[:,1]<ank+.8)
        for g in (P[:,0]>0,P[:,0]<=0): e=bo&g; P[e,1]=np.median(P[e,1])+.05*(P[e,2]-P[e,2].mean())
        for s in 'LR': # pressed crease down the front
            k=J['shin'+s]; g=(P[:,0]>0) if s=='L' else (P[:,0]<=0); cx=np.interp(P[:,1],[ank,k[1],hipY],[J['foot'+s][0],k[0],J['thigh'+s][0]]); P[:,2]+=np.where(g&(n[:,2]>.2),.055*np.exp(-((P[:,0]-cx)/.075)**2)*ss(hipY,hipY-1.2,P[:,1]),0)
        C.add(P,q,w,None,SLOT[slot]); return P,q
    def top(slot,bottom,gap=.10,it=10,sleeve=1.,fold=1.,neck=.16,open_v=None,puff=0.,cuffs=True):
        ncz=J['neck'][2]+.35; nr=np.hypot(TP[:,0]/1.0,(TP[:,2]-ncz)/1.15); sel=(TP[:,1]>bottom-.45)&~((nr<(.62 if neck>-.1 else 1.02 if female else .8)+(.10 if neck>-.1 else 0))&(TP[:,1]>neckY+neck-1.05*(TP[:,2]-ncz)*(.5 if neck>-.1 else .62)))
        for s in 'LR':
            a,b=(J['farm'+s],J['hand'+s]) if sleeve>1 else (J['uarm'+s],J['farm'+s]); t=((TP-a)@(b-a))/((b-a)@(b-a)); on=(TP[:,0]>0)==(s=='L'); lim=sleeve-1 if sleeve>1 else sleeve; near=(tarm>.5)&on; sel&=~(near&(t>lim)&((TP-a)@(b-a)>0))
        P,q,w=shell(sel,gap,it); am=w[:,[BI[x] for x in LR('uarm','farm','ftw','hand')]].sum(1)
        for s in 'LR':
            on=(P[:,0]>0)==(s=='L'); u,f,h=J['uarm'+s],J['farm'+s],J['hand'+s]; t=((P-u)@(f-u))/((f-u)@(f-u)); P=radial(P,u,f,1.06,.07,lambda t:.50+.04*t,on&(am>.8)&(t<=1)&(t>.4)); P=radial(P,f,h,1.05,.07,lambda t:.54-.13*t,on&(am>.8)&(t>1))
        P=laplace(P,q,4,.5,pin=border(q,len(P))*.9); tor=am<.4; z0=np.interp(P[:,1],[J['root'][1],J['chest'][1]],[J['root'][2],J['chest'][2]]); r=np.stack([P[:,0],P[:,2]-z0],1); P[:,[0,2]]+=np.where(tor[:,None],r*(.03+puff*np.exp(-((P[:,1]-bottom-.5)/.6)**2))[:,None],0); P,q,w=subdiv(P,q,w); n=vnorm(P,q); am=w[:,[BI[x] for x in LR('uarm','farm','ftw','hand')]].sum(1); k=np.zeros(len(P))
        for s in 'LR': k+=np.exp(-(np.linalg.norm(P-J['farm'+s],axis=1)/.85)**2)*1.2+np.exp(-(np.linalg.norm(P-(J['uarm'+s]+[-.35 if s=='L' else .35,-.6,0]),axis=1)/.8)**2)
        k+=.8*np.exp(-((P[:,1]-bottom)/.7)**2)*(am<.4)+.18; P=P+n*(noise(P*[1.3,1.9,1.3],4.6,9)*.034*k*fold)[:,None]
        if open_v is not None: c=P[q].mean(1); q=q[~((np.abs(c[:,0])<open_v(c[:,1]))&(c[:,2]>0))]; ui,q=compact(q); P=P[ui]; w=w[ui]
        bo=border(q,len(P))>.5; e=bo&(am2(w)<.3)&(P[:,1]<bottom+.7); P[e,1]=np.median(P[e,1]) if e.any() else 0
        if sleeve>1:
            for s in 'LR': a,b=J['farm'+s],J['hand'+s]; t=((P-a)@(b-a))/((b-a)@(b-a)); e=bo&(am2(w)>.6)&((P[:,0]>0)==(s=='L'))&(t>.3); P[e]+=(np.median(t[e])-t[e])[:,None]*(b-a) if e.any() else 0
        if open_v is not None: x0=open_v(P[:,1]); e=bo&(P[:,2]>.2)&(np.abs(P[:,0])<x0+.30)&(am2(w)<.3)&(P[:,1]>bottom+.75)&(x0>.0); P[e,0]=np.where(P[e,0]>=0,1,-1)*x0[e]
        C.add(P,q,w,None,SLOT[slot]); return P,q,w
    am2=lambda w:w[:,[BI[x] for x in LR('uarm','farm','ftw','hand')]].sum(1)
    ctree=lambda P,w: (cKDTree(P),w)
    def on_front(P,q,y,x=0.,off=.03,sg=1):
        h=ray(P,q,np.array([x,y,J['chest'][2]]),np.array([0,0,1.*sg])); return (h[0]+[0,0,off*sg]) if h else np.array([x,y,1.2*sg])
    def strip(P,q,ys,xw,off,slot,tw,xc=lambda y:0.,sg=1,nx=5,curve=.0):
        L=[]
        for y in ys:
            hw=xw(y); L.append([on_front(P,q,y,xc(y)+hw*t,off+curve*(1-t*t),sg)+[0,0,0] for t in np.linspace(-1,1,nx)])
        L=np.array(L); L[:,:,2]=np.where(True,sg*np.maximum(sg*L[:,:,2],(sg*L[:,:,2]).mean(1,keepdims=True)-.03),0); gP,gq=grid(L); C.add(gP,gq if sg>0 else gq[:,::-1],skinw(gP,*tw),None,SLOT[slot])
    def shoes(slot='shoe',heel=0.):
        for s,sg in (('L',1),('R',-1)):
            f=J['foot'+s]; sel=((TP[:,0]>0)==(sg>0))&(TP[:,1]<ank+(.45 if not heel else -.05)); q=tq[sel[tq].all(1)]; ui,q=compact(q); P=laplace(TP[ui],q,8,.5); c=P.mean(0); fl=lo+.02; P[:,0]=c[0]+(P[:,0]-c[0])*1.10; P[:,2]=c[2]+(P[:,2]-c[2])*1.09+.05; P[:,1]=fl+.16+np.maximum(P[:,1]-fl,0)*.97; toe=ss(c[2]+.4,c[2]+1.4,P[:,2]); P[:,1]=np.minimum(P[:,1],fl+3-toe*2.28+.0); P[:,0]=c[0]+(P[:,0]-c[0])*(1-.16*toe); w=TW[ui]; C.add(*subdiv(P,q,w),None,SLOT[slot]) if False else None; P2,q2,w2=subdiv(P,q,w); C.add(P2,q2,w2,None,SLOT[slot]); a=np.linspace(0,2*np.pi,33); L=[]
            zmin,zmax=P[:,2].min(),P[:,2].max()
            for y,k in ((fl-.02,.97),(fl-.02,1.03),(fl+.17,1.04),(fl+.19,.98)):
                o=[]
                for t in a:
                    z=np.cos(t); band=np.abs(P[:,2]-(zmin+zmax)/2-z*(zmax-zmin)/2*.96)<.22; lowb=band&(P[:,1]<fl+.7); xs=P[lowb,0] if lowb.any() else np.array([c[0]]); cx=(xs.max()+xs.min())/2; hw=(xs.max()-xs.min())/2; o.append([cx+np.sign(np.sin(t))*hw*min(1,abs(np.sin(t))*2.2)**.7*k,y,(zmin+zmax)/2+z*(zmax-zmin)/2*k])
                L.append(o)
            gP,gq=grid(np.array(L)); C.add(gP,gq,skinw(gP,cKDTree(P),w),None,SLOT['sole']); cap=np.array(L[0]); cc=cap.mean(0); m=len(cap); C.add(np.concatenate([cap,[cc]]),np.array([[i,m,m,(i+1)%m] for i in range(m-1)]),skinw(np.concatenate([cap,[cc]]),cKDTree(P),w),None,SLOT['sole'])
    def collar(slot,h=.36,fall=.42,point=.42,gap=.18,stand=.05,openn=0.):
        """shirt collar: stand hugging the neck, fall turned down with two points at the front"""
        nb=J['neck']; ys=nb[1]-.02; base=V[:13380][(np.abs(V[:13380,1]-ys-.30)<.14)&(np.abs(V[:13380,0])<.95)]; cz=(base[:,2].max()+base[:,2].min())/2; rx=np.abs(base[:,0]).max()+stand+.02; rz=(base[:,2].max()-base[:,2].min())/2+stand+.02; a=np.linspace(gap,2*np.pi-gap,49); L=[]; tilt=lambda A:-.30*np.cos(A)-.10
        fr=np.exp(-((np.minimum(a,2*np.pi-a)-gap)/.42)**2)
        for dy,dr,kf in ((-.16,.06,0),(0,.03,0),(h*.6,.0,0),(h,.03,0),(h+.03,.08,0),(h-.02,.14,0),(h-fall*.5,.19,.5),(h-fall,.25,1)): 
            y=ys+dy+tilt(a)*(1-.12*0)-kf*point*fr; r=dr+kf*fr*(.10-openn); L.append(np.stack([np.sin(a)*(rx+r),y,cz+np.cos(a)*(rz+r)],1))
        gP,gq=grid(np.array(L)); wv=skinw(gP,btree,W[:13380]); C.add(gP,gq,wv,None,SLOT[slot]); return cz+rz,ys-.12
    def tie(P,q,tw,zf,ys,bottom):
        kn=np.array([0,ys-.30,zf+.13]); L=[]
        for y,wd,th in ((.13,.11,.05),(.10,.14,.09),(-.08,.12,.11),(-.18,.085,.07)): L.append(ring(kn+[0,y,-.02],(wd,th),[0,1,0],14))
        gP,gq=grid(np.array(L)); C.add(gP,gq[:,::-1],skinw(gP,btree,W[:13380]),None,SLOT['tie']); y1=kn[1]-.16; ys2=np.linspace(y1,bottom-.05,22); strip(P,q,ys2,lambda y:np.interp(y,[bottom,bottom+.4,y1],[.40,.43,.13]),.055,'tie',tw,curve=.05)
    def epaulettes(P,q,tw,bars):
        for s,sg in (('L',1),('R',-1)):
            a=J['neck']+[sg*.78,0,0]; b=J['uarm'+s]+[sg*.10,0,0]; L=[]; t=np.linspace(0,1,14); base=[]
            for k in t:
                o=[]
                for e in np.linspace(-1,1,5):
                    x=a[0]+(b[0]-a[0])*k; z=J['uarm'+s][2]*.6+e*(.30-.06*(1-k)-.10*max(0,.12-k)/.12*2); h=ray(P,q,np.array([x,J['chest'][1]+.2,z]),np.array([0,1.,0])); o.append((h[0] if h else np.array([x,b[1],z]))+[0,.045,0])
                base.append(o)
            base=np.array(base); base[:,:,1]=np.maximum(base[:,:,1],base[:,:,1].mean(1,keepdims=True)); under=base-[0,.06,0]; gP,gq=grid(base); C.add(gP,gq if sg<0 else gq[:,::-1],skinw(gP,*tw),None,SLOT['tie']); edge=np.concatenate([base[:,0],base[-1],base[::-1,-1],base[0,::-1]]); gP,gq=grid(np.stack([edge,edge-[0,.07,0]])); C.add(np.concatenate([gP,gP]),np.concatenate([gq,gq[:,::-1]+len(gP)]),np.concatenate([skinw(gP,*tw)]*2),None,SLOT['tie'])
            for i in range(bars):
                k=.90-i*.135; L=[]
                for dk in (0,.075): 
                    f=(k-dk)*13; j=int(min(12,f)); r=f-j; L.append((base[j]*(1-r)+base[j+1]*r)+[0,.018,0])
                gP,gq=grid(np.array(L)); C.add(gP,gq[:,::-1] if sg<0 else gq,skinw(gP,*tw),None,SLOT['gold'])
            c=base[1,2]+[0,.03,0]; gP,gq=grid(np.stack([ring(c,.055,[0,1,0],10),ring(c+[0,.02,0],.05,[0,1,0],10),ring(c+[0,.026,0],.002,[0,1,0],10)])); C.add(gP,gq[:,::-1],skinw(gP,*tw),None,SLOT['gold'])
    def button(P,q,tw,x,y,r=.055,slot='button',off=.05):
        c=on_front(P,q,y,x,off); gP,gq=grid(np.stack([ring(c-[0,0,.03],r,[0,0,1],12),ring(c,r,[0,0,1],12),ring(c+[0,0,.012],r*.8,[0,0,1],12),ring(c+[0,0,.004],r*.02,[0,0,1],12)])); C.add(gP,gq[:,::-1],skinw(gP,*tw),None,SLOT[slot])
    def pocket(P,q,tw,x,y,hw=.42,h=.46,slot='shirt',flap=True):
        strip(P,q,np.linspace(y,y-h,5),lambda t:hw,.030,slot,tw,lambda t:x,nx=6); 
        if flap: strip(P,q,np.linspace(y+.05,y-.13,3),lambda t:hw*1.03,.048,slot,tw,lambda t:x,nx=6); button(P,q,tw,x,y-.07,.04)
    def cuffs(P,q,w,slot):
        for s in 'LR':
            f,h=J['farm'+s],J['hand'+s]; ax=nrm(h-f); L=[]
            for d,r in ((-.62,.42),(-.60,.455),(-.12,.44),(-.10,.42),(-.12,.36)): L.append(ring(h+ax*d,r,ax,20))
            gP,gq=grid(np.array(L)); C.add(gP,gq[:,::-1],skinw(gP,btree,W[:13380]),None,SLOT[slot])
    def belt(P,q,tw,y):
        z0=J['root'][2]; a=np.linspace(0,2*np.pi,49); rr=[]
        for t in a:
            h=ray(P,q,np.array([0,y,z0]),np.array([np.sin(t),0,np.cos(t)])); rr.append(np.linalg.norm(h[0]-[0,y,z0]) if h else 1.5)
        rr=np.array(rr); rr[-1]=rr[0]; rr=np.maximum(rr,(np.roll(rr[:-1],1)[np.arange(49)%48]+np.roll(rr[:-1],-1)[np.arange(49)%48])/2); L=[np.stack([np.sin(a)*(rr+d),np.full(49,y+dy),z0+np.cos(a)*(rr+d)],1) for dy,d in ((-.19,.0),(-.18,.05),(.18,.05),(.19,.0))]; gP,gq=grid(np.array(L)); C.add(gP,gq,skinw(gP,*tw),None,SLOT['belt']); zf=z0+rr[0]+.055
        for x0,x1,y0,y1 in ((-.26,.26,.15,.21),(-.26,.26,-.21,-.15),(-.26,-.20,-.15,.15),(.20,.26,-.15,.15),(-.02,.02,-.15,.15)): g=np.array([[[x0,y+y0,zf],[x1,y+y0,zf]],[[x0,y+y1,zf],[x1,y+y1,zf]]])+[0,0,.03]; gP,gq=grid(g); C.add(gP,gq[:,::-1],skinw(gP,*tw),None,SLOT['metal'])
    def wrapR(y0,y1,ny,na):
        z0=J['root'][2]-.05; a=np.linspace(0,2*np.pi,na+1); bqv=F[BODY][(legw[F[BODY]]<2).all(1)&(armw[F[BODY]].max(1)<.05)&(V[F[BODY]][:,:,1].max(1)<y0+1.5)]; ysk=np.linspace(y0,y1,ny); R=np.zeros((ny,na+1))
        for i,y in enumerate(ysk):
            yy=max(y,J['shinL'][1]+.3)
            for j,t in enumerate(a[:-1]):
                h=ray(V,bqv,np.array([0,yy,z0]),np.array([np.sin(t),0,np.cos(t)])); R[i,j]=np.linalg.norm(h[0]-[0,yy,z0]) if h else 0
            R[i,-1]=R[i,0]
        for i in range(ny): # convex-ish wrap: nothing dips between the legs
            c=np.stack([np.sin(a[:-1])*R[i,:-1],np.cos(a[:-1])*R[i,:-1]],1); d=np.stack([np.sin(a[:-1]),np.cos(a[:-1])],1); sup=(c@d.T).max(0); dm=d@d.T; R[i,:-1]=np.where(dm>.25,sup[None]/np.maximum(dm,.25),1e9).min(1); R[i,-1]=R[i,0]
        return R,ysk,a,z0,bqv
    # ---- outfits
    if outfit in('captain','officer','engineer','casual'):
        tp,tqd=trousers('trouser'); tt=ctree(tp,skinw(tp,btree,W[:13380])); P,q,w=top('shirt',waist,sleeve=.55 if outfit=='casual' else 1.99,puff=.03); tw=ctree(P,w); belt(P,q,tw,waist-.02); zf,ys=collar('collar') if outfit!='casual' else collar('collar',h=.28,fall=.34,point=.20,gap=.34,openn=-.05); shoes()
        strip(P,q,np.linspace(ys-.25,waist+.1,16),lambda y:.13,.022,'shirt',tw,nx=4)
        for k in range(6): button(P,q,tw,0,ys-.62-k*(ys-waist-.7)/6.2,.05)
        if outfit!='casual': cuffs(P,q,w,'collar'); tie(P,q,tw,zf,ys,waist); epaulettes(P,q,tw,{'captain':4,'officer':2,'engineer':3}[outfit]); [pocket(P,q,tw,sg*.78,J['chest'][1]+.10) for sg in(-1,1)]
        else: pocket(P,q,tw,.78,J['chest'][1]+.10,flap=False)
        if outfit!='casual': # wings over the left pocket and a name bar on the right
            y=J['chest'][1]+.34; strip(P,q,np.array([y-.05,y,y+.05]),lambda t:.36*(1-.3*abs(t-y)/.05),.045,'gold',tw,lambda t:.78,nx=9); button(P,q,tw,.78,y,.09,'badge',.075); strip(P,q,np.array([y-.06,y+.05]),lambda t:.30,.040,'belt',tw,lambda t:-.78)
    elif outfit=='suit':
        trousers('trouser'); P,q,w=top('shirt',waist,gap=.07,sleeve=2.0); tw=ctree(P,w); zf,ys=collar('collar'); tie(P,q,tw,zf,ys,waist); cuffs(P,q,w,'collar'); shoes(); v0,v1=waist+.55,neckY+.3
        P2,q2,w2=top('jacket',waist+.35,gap=.24,it=12,sleeve=1.95,neck=.02,open_v=lambda y:np.where(y>v0,.02+.62*np.clip((y-v0)/(v1-v0),0,1)**.8,.0),fold=.9); tw2=ctree(P2,w2); hem=border(q2,len(P2))>.5; hem=np.median(P2[hem&(P2[:,1]<waist+.9)&(am2(w2)<.3)][:,1])
        ja,jb=hem+.02,waist-1.50; JR,jy,aa,jz,_=wrapR(ja,jb,12,64); t=(ja-jy)/(ja-jb); JR=np.maximum(JR,np.maximum.accumulate(JR,0)*.985)+np.interp(t,[0,.3,1],[.16,.27,.34])[:,None]+(.03*t[:,None])*np.sin(aa*7+1)[None]; o2=lambda a: ray(P2,q2,np.array([0,hem+.06,jz[0,0] if np.ndim(jz) else jz]),np.array([np.sin(a),0,np.cos(a)])); R0=np.array([(lambda h: np.hypot(h[0][0],h[0][2]-(jz[0,0] if np.ndim(jz) else jz)) if h else JR[0].mean())(o2(a)) for a in np.ravel(aa)]); R0=np.convolve(np.r_[R0[-4:-1],R0,R0[1:4]],[.1,.2,.4,.2,.1],'same')[3:-3]+.012; JR=R0[None]+(np.maximum(JR,R0[None])-R0[None])*ss(0,.30,t)[:,None]
        gP,gq=grid(np.stack([np.sin(aa)[None]*JR,np.repeat(jy[:,None],65,1),jz+np.cos(aa)[None]*JR],2)); op=lambda y:.02+.32*np.clip((v0-.75-y)/1.2,0,1); gq=gq[~((np.abs(gP[gq].mean(1)[:,0])<.02+.32*np.clip((v0-.75-gP[gq].mean(1)[:,1])/1.2,0,1))&(gP[gq].mean(1)[:,2]>0))]; w=np.zeros((len(gP),len(B))); tt=np.repeat(t,65); lw=.62*ss(.35,1,tt); rs=ss(-.9,.9,gP[:,0]); w[:,BI['thighL']]=lw*rs; w[:,BI['thighR']]=lw*(1-rs); fr=(border(gq,len(gP))>.5)&(gP[:,2]>.2)&(np.abs(gP[:,0])<op(gP[:,1])+.35); gP[fr,0]=np.where(gP[fr,0]>=0,1,-1)*op(gP[fr,1]); tw3=(cKDTree(gP),w); J3=(gP,gq); up=ss(.35,0,tt); w[:,BI['spA']]=(1-lw)*up; w[:,BI['root']]=(1-lw)*(1-up); C.add(gP,gq,w,None,SLOT['jacket'])
        for sg in(-1,1):
            ys2=np.linspace(neckY-.05,v0-.02,16); edge=lambda y:.02+.62*np.clip((y-v0)/(v1-v0),0,1)**.8; L=[]
            for y in ys2:
                t=(ys2[0]-y)/(ys2[0]-ys2[-1]); wd=.52*np.interp(t,[0,.24,.26,.34,1],[.62,.86,.60,1,.05]); L.append([on_front(P2,q2,y,sg*(edge(y)+wd*k),.045+.03*(1-k)) for k in np.linspace(0,1,5)])
            L=np.array(L)
            for _ in range(4): L[1:-1,:,2]=np.maximum(L[1:-1,:,2]*.4+.3*(L[:-2,:,2]+L[2:,:,2]),L[1:-1,:,2]-.01)
            L[:,:,2]+=.03; gP,gq=grid(L); C.add(gP,gq if sg>0 else gq[:,::-1],skinw(gP,*tw2),None,SLOT['vest'])
        for k in range(2): button(P2,q2,tw2,.03,v0-.10-k*.36,.075,'gold')
        for sg in(-1,1): strip(*J3,np.linspace(waist-.62,waist-.80,3),lambda t:.46,.05,'jacket',tw3,lambda t:sg*.92)
        strip(P2,q2,np.linspace(J['chest'][1]+.12,J['chest'][1]+.02,3),lambda t:.30,.05,'jacket',tw2,lambda t:.86); button(P2,q2,tw2,-.70,J['chest'][1]+.22,.085,'badge')
    if outfit in('sari','kurta'):
        sq=F[SK]; sv,sq=compact(sq); P=laplace(V[sv],sq,4); w=W[sv].copy()
        if outfit=='sari':
            P,q,bw=top('blouse',J['spB'][1]+.35,gap=.07,it=5,sleeve=.52,neck=-.30,fold=.45); shoes(heel=.3); ytop=P[:,1].max()
        else: trousers('trouser',.03); shoes(); P0,q,bw=top('shirt',J['root'][1]+.2,gap=.16,it=12,sleeve=1.93,fold=1.1,neck=.12); collar('collar',h=.26,fall=.05,point=0,gap=.10,stand=.02); strip(P0,q,np.linspace(neckY+.1,J['spB'][1]+.6,9),lambda y:.13,.03,'collar',ctree(P0,bw),nx=4); [button(P0,q,ctree(P0,bw),0,neckY-.25-k*.5,.05,'gold') for k in range(4)]
        # full skirt as a clean cylinder of revolution fitted around hips and legs
        SP=V[sv]; ny=34 if outfit=='sari' else 20; na=96; y0=J['spA'][1]+.42 if outfit=='sari' else J['root'][1]+.9; y1=lo+.12 if outfit=='sari' else J['shinL'][1]-.2; R,ysk,a,z0,bqv=wrapR(y0,y1,ny,na)
        hip=R.max(0); s=(y0-ysk)/(y0-y1); R=np.maximum(R,np.maximum.accumulate(R,0)*np.where(s>.0,.97,1)[:,None])+.14+(.10*s[:,None] if outfit=='sari' else .25*s[:,None]); th=np.minimum(a,2*np.pi-a)
        if outfit=='sari':
            c0=.16; pl=np.exp(-((np.angle(np.exp(1j*(a-c0))))/.30)**6); R=R+pl[None]*(.05+.10*ss(0,.25,s)[:,None])*(np.sin((a-c0)*46)*.75+.55)[None]*ss(0,.08,s)[:,None]; R=R+(.05*ss(.1,1,s)[:,None])*np.sin(a*9+1.1*np.sin(a*4))[None]
        else: R=R+(.09*ss(.1,1,s)[:,None])*np.sin(a*11+1.6*np.sin(a*3))[None]
        g=np.stack([np.sin(a)[None]*R,np.repeat(ysk[:,None],na+1,1),z0+np.cos(a)[None]*R],2); gP,gq=grid(g); wv=np.zeros((len(gP),len(B))); sy=np.repeat(s,na+1); sx=np.tile(np.sin(a),ny); lw=ss(.10,.40,sy); lf=.5+.5*np.clip(sx*1.7,-1,1); kn=ss(J['shinL'][1]+.8,J['shinL'][1]-.8,gP[:,1])
        for sd,f in (('L',lf),('R',1-lf)): wv[:,BI['thigh'+sd]]+=lw*f*(1-kn); wv[:,BI['shin'+sd]]+=lw*f*kn
        wv[:,BI['root']]+=(1-lw)*ss(0,.12,sy+.02); wv[:,BI['spA']]+=(1-lw)*(1-ss(0,.12,sy+.02)); tgt='sari' if outfit=='sari' else 'cloth'; uvs=np.stack([np.tile(a/(2*np.pi)*3.2,ny),np.repeat((ysk-y1)/11.,na+1)],1); parts[tgt].add(gP,gq,wv,uvs,SLOT['sari' if outfit=='sari' else 'shirt'])
        if outfit=='sari': # pallu: from the right hip across the bust, over the left shoulder and down the back
            allP=np.concatenate([P,gP,V[bqv].reshape(-1,3)]); allQ=np.concatenate([q[(bw[:,[BI[x] for x in LR('uarm','farm')]].sum(1)[q].max(1)<.62)],gq+len(P),np.arange(len(bqv)*4).reshape(-1,4)+len(P)+len(gP)]); bust=J['chest'][1]-.25; sh=J['uarmL'][1]; Yc=J['chest'][1]-.3; key=[(-150,y0-.35,.95),(-95,y0-.10,.98),(-45,y0+.42,1.02),(-5,bust-.30,.98),(28,bust+.45,.80),(45,sh-.12,.62)]; n1=46; nv=15; k=np.array(key,float); tt=np.linspace(0,len(key)-1,n1); th2=np.interp(tt,range(len(key)),k[:,0]); yc=np.interp(tt,range(len(key)),k[:,1]); wd=np.interp(tt,range(len(key)),k[:,2])
            sm=lambda x:np.convolve(np.pad(x,3,'edge'),np.ones(7)/7,'valid'); th2,yc,wd=sm(th2),sm(yc),sm(wd); L=[]
            def hit(o,d):
                h=ray(allP,allQ,o,d); return h[0] if h else o+d*1.2
            for i in range(n1):
                o=[]; T=np.radians(th2[i]); 
                for vv in np.linspace(-1,1,nv): # v runs from the lower to the upper edge
                    y=yc[i]+vv*wd[i]*(.80 if i<30 else .62); t=T-(.35*vv if i>26 else 0)*ss(26,44,i); d=np.array([np.sin(t),0,np.cos(t)]); yy=min(y,sh-.05); h=hit(np.array([0,yy,z0+.05]),d); o.append(h+d*(.10+.030*np.sin(vv*13+i*.05)*ss(4,20,i))+[0,(y-yy),0])
                L.append(o)
            sx=J['uarmL'][0]*.70; zz=J['uarmL'][2]; front=np.array(L[-1]); arc=[]
            for i,phi in enumerate(np.linspace(35,165,12)): # over the shoulder
                o=[]
                for vv in np.linspace(-1,1,nv): x=sx+(-vv)*.40; d=np.array([0,np.sin(np.radians(phi)),np.cos(np.radians(phi))]); h=hit(np.array([x,sh-.75,zz]),d); o.append(h+d*(.10+.030*np.sin(vv*13+2)))
                arc.append(o)
            back=[]
            for i,y in enumerate(np.linspace(sh-1.0,J['shinL'][1]+.3,30)):
                o=[]; f=i/29
                for vv in np.linspace(-1,1,nv): x=sx*(1-.25*f)+(-vv)*(.42+.30*f); h=hit(np.array([x*.6,y,z0]),nrm(np.array([x*.4,0,-1.]))) ; o.append(np.array([x,y,min(h[2],-.2)-.12-.045*np.sin(vv*12+f*3)-.05*f]))
                back.append(o)
            back=np.array(back); back[:,:,2]=np.minimum.accumulate(back[:,:,2],0)*.5+back[:,:,2]*.5; X=np.concatenate([np.array(L),np.array(arc),back]); Xs=X.copy()
            for _ in range(5): Xs[1:-1]=.5*Xs[1:-1]+.25*(Xs[:-2]+Xs[2:])
            for _ in range(1): Xs[:,1:-1]=.6*Xs[:,1:-1]+.2*(Xs[:,:-2]+Xs[:,2:])
            d2,i2=cKDTree(allP).query(Xs.reshape(-1,3)); gP2,gq2=grid(Xs); seg=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(Xs.mean(1),axis=0),axis=1))]); uv=np.stack([np.repeat(seg/3.2,nv),np.tile(np.linspace(0,1,nv),len(X))],1); src=np.concatenate([bw,wv,np.repeat(np.eye(len(B))[[BI['root']]],len(bqv)*4,0)]); wp=skinw(gP2,cKDTree(np.concatenate([P,gP])),np.concatenate([bw,wv]),6)
            for sd in 'LR': m=wp[:,BI['uarm'+sd]]*.75; wp[:,BI['uarm'+sd]]-=m; wp[:,BI['clav'+sd]]+=m*.5; wp[:,BI['chest']]+=m*.5
            hang=np.repeat(np.clip((np.arange(len(X))-n1-12)/30,0,1),nv); wb=np.zeros_like(wp); yb=gP2[:,1]; tq1=ss(J['spB'][1],J['root'][1]-.5,yb); wb[:,BI['chest']]=(1-tq1)*.6; wb[:,BI['spB']]=(1-tq1)*.4; lw=ss(J['root'][1]-.5,J['shinL'][1],yb); wb[:,BI['root']]=tq1*(1-.7*lw); wb[:,BI['thighL']]=tq1*.7*lw; m=(hang>0)[:,None]; wp=np.where(m,wb,wp); wp/=wp.sum(1,keepdims=True); parts['sari'].add(gP2,gq2[:,::-1],wp,uv,SLOT['lace'])
    # ---- hair: scalp patch extracted once per person, thickened in the shader as shells
    H=Mesh(); hv=hairmask(hair); q=F[BODY]; hq=q[hv[q].max(1)>.02]; ui,hq=compact(hq); HP=laplace(V[ui],hq,2 if hair!='bald' else 0); HP=HP*1; A=np.concatenate([W[ui],hv[ui][:,None]],1); P2,q2,A2=subdiv(HP,hq,A); w2=A2[:,:-1]; dens=A2[:,-1]; cr=J['head']+[0,1.25,-.35]; d=P2-cr; tied=hair in('bun','plait'); bc=J['head']+[0,.72,-1.3]; e=P2-bc; flow=np.stack([np.arctan2(e[:,0],e[:,1])/6.283,np.linalg.norm(e,axis=1)*.3],1) if tied else np.stack([np.arctan2(d[:,0],d[:,2])/6.283,np.linalg.norm(d,axis=1)*.3],1); H.add(P2,q2,w2,flow,0); H.dens=dens; parts['hair']=H
    facial=Mesh(); fm=facemask(hair); fq=q[fm[q].max(1)>.03]
    if len(fq): ui,fq=compact(fq); P2,q2,A2=subdiv(V[ui],fq,np.concatenate([W[ui],fm[ui][:,None]],1)); facial.add(P2,q2,A2[:,:-1],np.stack([P2[:,0],P2[:,1]],1)*.4,0); facial.dens=A2[:,-1]; parts['beard']=facial
    X=Mesh()
    if hair in('bun','plait'):
        c=J['head']+[0,.72,-1.12]; L=[]
        for t in np.linspace(0,np.pi,15): r=np.sin(t); L.append([[c[0]+.62*r*np.cos(b)*(1+.05*np.sin(b*3+t*7)),c[1]+.60*r*np.sin(b)*(1+.05*np.sin(b*3+t*7)),c[2]-.05-.40*np.cos(t)] for b in np.linspace(0,2*np.pi,29)])
        gP,gq=grid(np.array(L)); X.add(gP,gq,one(len(gP),'head'),np.stack([np.tile(np.linspace(0,1,29),15),np.repeat(np.linspace(0,2,15),29)],1),0)
        if hair=='plait': X.P.clear();X.Q.clear();X.W.clear();X.U.clear();X.S.clear();X.n=0
        if hair=='plait':
            for ph in (0,1): pts=[c+[(.13 if ph else -.13)*np.sin(k*1.05),.1-k*.24,-.02-.10*np.cos(k*1.05)*(1 if ph else -1)-.05*min(k,4)] for k in range(20)]; L=[ring(p,(.20*(1-.03*k)*(1 if k<19 else .2),.15*(1-.03*k)*(1 if k<19 else .2)),[0,1,0],12) for k,p in enumerate(pts)]; gP,gq=grid(np.array(L)); kk=np.repeat(np.arange(20),13); w=one(len(gP),'head'); f=ss(2,8,kk); w[:,BI['head']]=1-f; w[:,BI['chest']]=f; X.add(gP,gq,w,None,0)
        for k in range(26): # jasmine
            b=k/26*2*np.pi; p=c+[.60*np.cos(b),.58*np.sin(b),.16]; L=[ring(p+[0,0,-.0],.001,[np.cos(b),np.sin(b),-.3],7),ring(p+np.array([np.cos(b),np.sin(b),-.3])*.03,.085,[np.cos(b),np.sin(b),-.3],7),ring(p+np.array([np.cos(b),np.sin(b),-.3])*.09,.03,[np.cos(b),np.sin(b),-.3],7)]; gP,gq=grid(np.array(L)); C.add(gP,gq[:,::-1],one(len(gP),'head'),None,SLOT['flower'])
        parts['bun']=X
        h=ray(V,F[BODY],np.array([0,J['eyeL'][1]+.36,J['head'][2]]),np.array([0,0,1.])); gP,gq=grid(np.stack([ring(h[0]+[0,0,.012],.055,[0,0,1],12),ring(h[0]+[0,0,.02],.001,[0,0,1],12)])); C.add(gP,gq[:,::-1],one(len(gP),'head'),None,SLOT['mark'])
        for s,sg in (('L',1),('R',-1)): # small gold ear studs and bangles
            e=V[:13380][(np.abs(V[:13380,1]-J['jaw'][1]+.02)<.2)&head[:13380]]; e=e[np.argmax(e[:,0]*sg)]; gP,gq=grid(np.stack([ring(e+[sg*.0,0,.02],.07,[sg,0,.4],10),ring(e+[sg*.05,0,.03],.05,[sg,0,.4],10),ring(e+[sg*.07,0,.03],.001,[sg,0,.4],10)])); C.add(gP,gq[:,::-1],one(len(gP),'head'),None,SLOT['gold']); f,hh=J['farm'+s],J['hand'+s]; ax=nrm(hh-f)
            for k in range(3): c2=hh-ax*(.30+k*.11); L=[ring(c2+ax*.03*np.sin(p),.335+.028*np.cos(p),ax,24) for p in np.linspace(0,2*np.pi,7)]; gP,gq=grid(np.array(L)); C.add(gP,gq,skinw(gP,btree,W[:13380]),None,SLOT['gold' if k!=1 else 'mark'])
    if outfit in('captain','officer','engineer'):
        K=Mesh(); hv2=V[:13380][(hb[:13380]>.8)&(V[:13380,1]>J['eyeL'][1]+.45)]; cx,cz=0.,(hv2[:,2].max()+hv2[:,2].min())/2; rx=np.abs(hv2[:,0]).max()+.10; rz=(hv2[:,2].max()-hv2[:,2].min())/2+.10; yb=J['eyeL'][1]+.62; a=np.linspace(0,2*np.pi,65)
        def rg(y,k,add=0,tilt=.0,fr=0.): return np.stack([cx+np.sin(a)*(rx*k+add),y+tilt*np.cos(a),cz+np.cos(a)*(rz*k+add)],1)
        def ks(L,slot,flip=False): gP,gq=grid(np.array(L)); K.add(gP,gq[:,::-1] if flip else gq,one(len(gP),'head'),None,SLOT[slot])
        ks([rg(yb-.02,.97),rg(yb-.03,1.),rg(yb+.0,1.01),rg(yb+.36,1.01,0,.03)],'tie',True); ks([rg(yb+.36,1.01,0,.03),rg(yb+.44,1.04,.02,.05),rg(yb+.62,1.10,.10,.13),rg(yb+.72,1.14,.16,.19),rg(yb+.755,1.145,.17,.21),rg(yb+.79,1.13,.15,.22),rg(yb+.80,1.05,.05,.22),rg(yb+.74,.7,0,.18),rg(yb+.70,.3,0,.10),rg(yb+.69,.001,0,0)],'trouser',True)
        ks([rg(yb+.735,1.145,.165,.205),rg(yb+.755,1.15,.19,.21),rg(yb+.775,1.145,.165,.22)],'tie',True)
        b=np.linspace(-1.05,1.05,25); L=[]
        for t in np.linspace(0,1,7): o=[]; [o.append([np.sin(q)*(rx+.02+.52*t*np.cos(q*1.35)**.8 if abs(q)<1.04 else rx+.02),yb+.04-.34*t**1.2*max(0,np.cos(q*1.35))**.7,cz+np.cos(q)*(rz+.02)+.78*t*max(0,np.cos(q*1.4))**.8]) for q in b]; L.append(o)
        L=np.array(L); ks(L,'shoe'); ks(L-[0,.03,0],'shoe',True); ks([L[-1],L[-1]-[0,.03,0]],'shoe'); 
        if outfit=='captain': ks([l+[0,.012,0] for l in L[4:7]],'gold')
        for j in range(3): ks([np.stack([np.sin(b)*(rx*1.01+.03),yb+.035+j*.03+.02*np.cos(b*1.5)+0*b,cz+np.cos(b)*(rz*1.01+.03)],1)+[0,dy,0] for dy in (-.012,.012)],'gold',True)
        bz=cz+rz*1.01+.03; c=np.array([0,yb+.24,bz])
        for r0,h,sl in ((.17,.02,'gold'),(.12,.045,'badge'),(.05,.06,'gold')): ks([ring(c,(r0,r0*1.05),[0,0,1],18),ring(c+[0,0,h],(r0*.95,r0),[0,0,1],18),ring(c+[0,0,h],.001,[0,0,1],18)],sl,True)
        for sg in(-1,1):
            for j in range(5): k=j/4; ks([[c+[sg*(.17+.20*q),-.02-.035*j+.10*q*(1-k),-.02*q] for q in np.linspace(0,1,5)],[c+[sg*(.17+.20*q),.012-.035*j+.10*q*(1-k),.02-.02*q] for q in np.linspace(0,1,5)]],'gold',sg<0)
        parts['cap']=K
    # ---- eyes, lashes, teeth
    E=Mesh()
    for s,g in (('L','helper-l-eye'),('R','helper-r-eye')):
        ev=V[np.unique(F[G==g])]; c=(ev.max(0)+ev.min(0))/2; r=(ev.max(0)-ev.min(0)).mean()/2*1.0; c=np.array([c[0],c[1],ev[:,2].max()-r]); L=[]; T=np.concatenate([np.linspace(0,.55,9),np.linspace(.7,np.pi,9)])
        for t in T: bul=.055*r*max(0,1-(t/.50)**2); L.append([[c[0]+(r+bul)*np.sin(t)*np.sin(b),c[1]+(r+bul)*np.sin(t)*np.cos(b),c[2]+(r+bul)*np.cos(t)] for b in np.linspace(0,2*np.pi,25)])
        gP,gq=grid(np.array(L)); uv=np.stack([np.tile(np.linspace(0,1,25),len(T)),np.repeat(T/np.pi,25)],1); E.add(gP,gq[:,::-1],one(len(gP),'eye'+s),uv,0); J['eye'+s]=c; J['lid'+s]=c
    parts['eye']=E; LA=Mesh()
    for s in 'lr':
        m=(G==f'helper-{s}-eyelashes-1')|(G==f'helper-{s}-eyelashes-2'); q=F[m]; ui,q2=compact(q); uvm=np.zeros((len(ui),2)); uvm[q2.reshape(-1)]=U[FT[m].reshape(-1)]; LA.add(V[ui],q2,W[ui],uvm,0)
    parts['lash']=LA; TE=Mesh()
    for g,bn2 in (('helper-upper-teeth','head'),('helper-lower-teeth','jaw')): q=F[G==g]; ui,q2=compact(q); TE.add(V[ui]-[0,0,.05],q2,one(len(ui),bn2),None,0)
    parts['teeth']=TE
    return dict(name=name,parts=parts,J=J,lo=lo,scale=scale,female=female)
# ---------------------------------------------------------------- masks in base-mesh coordinates (identical for every face)
hb=W[:,[BI[x] for x in('head','jaw','eyeL','eyeR','lidL','lidR')]].sum(1); hb[13380:]=0; x,y,z=V0.T; ax_=np.abs(x)
ear=np.zeros(len(V0)); 
for sd in 'lr':
    for n in ('scale-incr','rot-backward'): i,d=target(f'ears/{sd}-ear-{n}'); ear[i]=np.maximum(ear[i],np.linalg.norm(d,axis=1))
ear=(ear>.01)
def hairmask(kind):
    if kind=='bald': front=9.0
    # hairline height as a function of azimuth: forehead -> temple -> in front of the ear -> nape
    az=np.degrees(np.arctan2(ax_,z-.15)); K={'short':([0,20,38,52,66,84,95,110,140,180],[7.90,7.92,7.86,7.66,7.42,7.05,7.16,6.95,6.35,6.22]),'thin':([0,14,30,44,60,84,95,110,140,180],[8.22,8.20,7.98,7.78,7.44,7.05,7.16,6.95,6.38,6.25]),'bun':([0,20,38,52,66,84,95,110,140,180],[7.86,7.84,7.76,7.60,7.38,7.12,7.18,6.95,6.40,6.28])}; k=K.get({'plait':'bun','moustache':'short','grey':'thin','side':'short'}.get(kind,kind),K['short']); hl=np.interp(az,*k); m=ss(-.12,.14,y-hl)*(hb>.6); m[ear&(ax_>.74)&(y<7.5)]=0; return m
def facemask(kind):
    m=np.zeros(len(V0))
    if kind in('moustache','grey'): m=np.maximum(m,ss(.0,.07,y-(6.70-.10*ss(.12,.5,ax_)))*ss(.0,.07,(6.885-.13*ss(.12,.55,ax_))-y)*ss(.58,.44,ax_)*(z>1.0))
    br=brow(); return np.maximum(m,br)*(hb>.6)
def brow():
    t=np.clip((ax_-.12)/.48,0,1); c=7.452+.085*np.sin(np.clip(t,0,1)*2.3)-.045*t; h=.034*(1-.55*t)+.006; return ss(1.7,.4,np.abs(y-c)/h)*ss(.08,.14,ax_)*ss(.64,.56,ax_)*(z>.75)
def bake(path,N=2048,X0=.635,Y0=.14,S=.69):
    """R lips, G stubble / beard area, B brow+lash line + creases, A cheek flush"""
    lip=np.zeros(len(V0))
    for n in ('upperlip-volume-incr','lowerlip-volume-incr'): i,d=target('mouth/mouth-'+n); l=np.linalg.norm(d,axis=1); lip[i]=np.maximum(lip[i],l/l.max())
    lip=lip*ss(.62,.50,ax_); st=ss(7.02,6.80,y)*(z>.0)*ss(5.75,6.15,y)*ss(-.1,.35,z)*(1-ss(6.98,7.05,y)*0); st=np.maximum(st*ss(.30,.60,np.hypot((ax_)/1.05,(y-6.60)*1.9)+.02),0); st=np.maximum(st,.9*ss(6.62,6.74,y)*ss(6.92,6.82,y)*(ax_<.45)*(z>1.)) ; side=ss(.55,.75,ax_); st*=1-side*ss(6.62,6.82,y)*ss(.9,.5,z+.0)*0
    ey=np.minimum(np.hypot((ax_-.31)/.24,(y-7.28)/.13),3); lid=ss(1.55,.95,ey)*(z>.8); ch=np.exp(-(((ax_-.52)/.30)**2+((y-6.98)/.26)**2))*(z>.6)+.8*np.exp(-((ax_/.20)**2+((y-6.98)/.15)**2))*(z>1.2)+.6*ear
    A=np.stack([lip,st,lid,ch],1)*(hb>.4)[:,None]; img=np.zeros((N,N,4)); cov=np.zeros((N,N),bool); sel=BODY&(hb[F]>.3).any(1); q=F[sel]; t=FT[sel]
    for a in ((0,1,2),(0,2,3)):
        for f,ft in zip(q[:,a],t[:,a]):
            p=(U[ft]-[X0,Y0])/S*N; lo_=np.floor(p.min(0)).astype(int)-1; hi=np.ceil(p.max(0)).astype(int)+2
            if lo_.min()<0 or hi.max()>N: continue
            gx,gy=np.meshgrid(np.arange(lo_[0],hi[0])+.5,np.arange(lo_[1],hi[1])+.5); d=(p[1,0]-p[0,0])*(p[2,1]-p[0,1])-(p[2,0]-p[0,0])*(p[1,1]-p[0,1])
            if abs(d)<1e-9: continue
            b=((gx-p[0,0])*(p[2,1]-p[0,1])-(p[2,0]-p[0,0])*(gy-p[0,1]))/d; c=((p[1,0]-p[0,0])*(gy-p[0,1])-(gx-p[0,0])*(p[1,1]-p[0,1]))/d; m=(b>-.05)&(c>-.05)&(b+c<1.05); yy,xx=np.where(m); bb=b[m][:,None];cc=c[m][:,None]; img[lo_[1]+yy,lo_[0]+xx]=A[f[0]]*(1-bb-cc)+A[f[1]]*bb+A[f[2]]*cc
    im=Image.fromarray((np.clip(img[::-1],0,1)*255).astype(np.uint8),'RGBA'); ch=[c.resize((1024,1024),Image.LANCZOS) for c in im.split()]; Image.merge('RGB',ch[:3]).save(path+'_a.png',optimize=True); return ch[3]
LODS={'man','elder','woman','steward','youth','girl','suit'}
def occlude(parts,R=56):
    import trimesh; PP=[];TT=[];n=0;D={}
    for k,m in parts.items():
        P=np.concatenate(m.P);Q=np.concatenate(m.Q); D[k]=(P,getattr(m,'norm',None) if getattr(m,'norm',None) is not None else vnorm(P,Q))
        if k in('lash','teeth','cap','bun'): continue
        PP.append(P);TT.append(np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]])+n);n+=len(P)
    M=trimesh.Trimesh(np.concatenate(PP),np.concatenate(TT),process=False); ray_=trimesh.ray.ray_pyembree.RayMeshIntersector(M); i=np.arange(R)+.5; y=1-2*i/R; r=np.sqrt(1-y*y); f=i*2.399963; dirs=np.stack([r*np.cos(f),y,r*np.sin(f)],1); out={}
    for k,(P,N) in D.items():
        c=N@dirs.T; vi,di=np.where(c>.05); o=P[vi]+N[vi]*.035; loc,ri,_=ray_.intersects_location(o,dirs[di],multiple_hits=False); d=np.full(len(vi),1e3); d[ri]=np.linalg.norm(loc-o[ri],axis=1); v=np.clip(d/4.,0,1)**.7; w=c[vi,di]; a=np.bincount(vi,w*v,len(P))/np.maximum(np.bincount(vi,w,len(P)),1e-6); wu=np.clip(dirs[di,1]*.75+.35,0,1)*w; u=np.bincount(vi,wu*(d>8),len(P))/np.maximum(np.bincount(vi,w,len(P)),1e-6)/.62; out[k]=np.stack([a,u],1)
    return out
def lod(parts,occ,budget={'skin':1500,'cloth':1700,'sari':1500,'hair':420,'bun':140,'beard':160,'eye':120}):
    import fast_simplification as fs; L=Mesh(); O=[]; DN=[]
    for k,b in budget.items():
        if k not in parts or not parts[k].n: continue
        m=parts[k];P=np.concatenate(m.P);Q=np.concatenate(m.Q);w=np.concatenate(m.W);uv=np.concatenate(m.U);S=np.concatenate(m.S);N=getattr(m,'norm',None);N=vnorm(P,Q) if N is None else N; dn=getattr(m,'dens0',getattr(m,'dens',np.ones(len(P))))
        if k in('hair','beard'): Q=Q[dn[Q].max(1)>.45]; P=P+N*(.085 if k=='hair' else .025)
        T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); 
        if k=='cloth': T=T[~np.isin(S[T[:,0]],[SLOT[x] for x in('button','badge','sole','metal','gold')])]
        q=np.round(P,3); _,fi,iv=np.unique(q,axis=0,return_index=True,return_inverse=True); PW=P[fi]; TW=iv.reshape(-1)[T]; TW=TW[(TW[:,0]!=TW[:,1])&(TW[:,1]!=TW[:,2])&(TW[:,0]!=TW[:,2])]; r=1-b/len(TW)
        if r>0: PW,TW=fs.simplify(PW.astype('f4'),TW.astype('i4'),target_reduction=float(r),agg=4)
        us,TW=np.unique(TW,return_inverse=True); PW=PW[us]; TW=TW.reshape(-1,3)
        ok=np.where(~np.isin(S,[SLOT[x] for x in('button','badge','sole','metal','gold','specs')]))[0] if k=='cloth' else np.where(occ[k][:,0]>.24)[0] if k=='skin' else np.arange(len(P)); i=ok[cKDTree(P[ok]).query(PW)[1]]; nn=np.zeros_like(PW,float); fn=np.cross(PW[TW[:,1]]-PW[TW[:,0]],PW[TW[:,2]]-PW[TW[:,0]]); [np.add.at(nn,TW[:,j],fn) for j in range(3)]; g={'skin':40,'hair':41,'bun':41,'beard':42,'eye':43}.get(k); L.norms=getattr(L,'norms',[])+[N[i]]; L.add(PW,np.stack([TW[:,0],TW[:,1],TW[:,2],TW[:,2]],1),w[i],uv[i],S[i] if g is None else g); O.append(np.maximum(occ[k][i],.6 if k=='cloth' else 0)); DN.append(dn[i])
    L.norm=np.concatenate(L.norms); L.occ=np.concatenate(O); L.dens=np.concatenate(DN); return L
IND={'caucasian':.60,'asian':.18,'african':.22}; IN2={'caucasian':.72,'asian':.12,'african':.16}; IN3={'caucasian':.50,'asian':.32,'african':.18}
def det(**k): return [(n.replace('__','/').replace('_','-'),w) for n,w in k.items()]
nose=lambda n,w:('nose/nose-'+n,w); PEOPLE=[
 ('captain','male',macro('male',.52,IN2,weight=.30,muscle=.05,height=.08)+[nose('hump-incr',.35),nose('scale-horiz-incr',.2),('chin/chin-prominent-incr',.25),('head/head-square',.35),('neck/neck-double-incr',.25),('eyes/l-eye-bag-incr',.4),('eyes/r-eye-bag-incr',.4),('chin/chin-cleft-incr',.0)],'captain','grey'),
 ('officer','male',macro('male',.10,IND,weight=-.15,muscle=.15,height=.15)+[nose('point-width-decr',.3),('head/head-oval',.5),('chin/chin-width-decr',.2),('cheek/l-cheek-bones-incr',.3),('cheek/r-cheek-bones-incr',.3)],'officer','short'),
 ('engineer','male',macro('male',.42,IN3,weight=.45,muscle=-.1,height=-.1)+[('head/head-round',.6),nose('width1-incr' if False else 'flaring-incr',.4),('chin/chin-height-decr',.3)],'engineer','moustache'),
 ('loader','male',macro('male',.25,IN3,weight=.05,muscle=.45,height=-.05)+[('head/head-square',.4),nose('flaring-incr',.4),('chin/chin-prominent-incr',.2)],'casual','moustache'),
 ('loader2','male',macro('male',.62,IND,weight=-.45,muscle=.2,height=-.15)+[('head/head-triangular',.3),nose('hump-incr',.3),('cheek/l-cheek-volume-decr',.4),('cheek/r-cheek-volume-decr',.4)],'casual','thin'),
 ('steward','male',macro('male',.06,IND,weight=-.2,muscle=.1,height=.05)+[('head/head-rectangular',.4),nose('curve-convex',.3),('mouth/mouth-lowerlip-volume-incr',.3)],'suit','short'),
 ('hostess','female',macro('female',.02,IN2,weight=-.15,height=.25,prop=.6)+[('head/head-oval',.6),nose('scale-horiz-decr',.3),('mouth/mouth-upperlip-volume-incr',.35),('mouth/mouth-lowerlip-volume-incr',.35),('eyes/l-eye-scale-incr',.35),('eyes/r-eye-scale-incr',.35)],'sari','bun'),
 ('hostess2','female',macro('female',.12,IN3,weight=.05,height=.1,prop=.4)+[('head/head-round',.4),('mouth/mouth-scale-horiz-incr',.3),('eyes/l-eye-scale-incr',.25),('eyes/r-eye-scale-incr',.25),nose('point-up',.2)],'sari','bun'),
 ('man','male',macro('male',.12,IND,weight=.05,muscle=0)+[('head/head-diamond',.35),nose('hump-incr',.2),('mouth/mouth-scale-horiz-incr',.2)],'casual','short'),
 ('elder','male',macro('male',.85,IN2,weight=.1,muscle=-.35,height=-.2)+[nose('hump-incr',.5),('ears/l-ear-scale-incr',.3),('ears/r-ear-scale-incr',.3)],'kurta','grey'),
 ('youth','male',macro('male',.0,IN2,weight=-.35,muscle=-.1)+[('head/head-oval',.4),nose('scale-horiz-decr',.2)],'casual','side'),
 ('suit','male',macro('male',.45,IND,weight=.55,muscle=-.1,height=-.05)+[('head/head-round',.4),nose('flaring-incr',.3)],'suit','thin'),
 ('girl','female',macro('female',.0,IN2,weight=-.2,prop=.3)+[('head/head-invertedtriangular',.3),('eyes/l-eye-scale-incr',.3),('eyes/r-eye-scale-incr',.3)],'kurta','plait'),
 ('woman','female',macro('female',.18,IND,weight=.2,height=0,prop=.1)+[('head/head-oval',.3),('mouth/mouth-lowerlip-volume-incr',.3),('eyes/l-eye-scale-incr',.2),('eyes/r-eye-scale-incr',.2)],'sari','plait'),
]
if __name__=='__main__':
    only=sys.argv[2].split(',') if len(sys.argv)>2 else None; blob=bytearray(); meta={'bones':B,'parents':[(-1 if PAR[b] is None else BI[PAR[b]]) for b in B],'slots':list(SLOT),'people':[]}
    def put(a): 
        while len(blob)%4: blob.append(0)
        o=len(blob); blob.extend(a.tobytes()); return o
    for name,sex,mix,outfit,hair in PEOPLE:
        if only and name not in only: continue
        c=person(name,sex,mix,outfit,hair); conv=lambda P:np.stack([P[:,2]*.1,(P[:,1]-c['lo'])*.1,-P[:,0]*.1],1); e={'name':name,'female':c['female'],'outfit':outfit,'hair':hair,'joints':[[round(float(v),4) for v in conv(c['J'][b][None])[0]] for b in B],'parts':{}}
        c['parts']={k:m for k,m in c['parts'].items() if m.n}; occ=occlude(c['parts'])
        if name in LODS: c['parts']['lod']=lod(c['parts'],occ); occ['lod']=c['parts']['lod'].occ
        for k,m in c['parts'].items():
            if not m.n: continue
            P=np.concatenate(m.P);Q=np.concatenate(m.Q);w=np.concatenate(m.W);uv=np.concatenate(m.U);S=np.concatenate(m.S); n=getattr(m,'norm',None); n=vnorm(P,Q) if n is None else n; T=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]; assert len(P)<65536,(k,len(P)); i4=np.argsort(-w,1)[:,:4]; w4=np.take_along_axis(w,i4,1); w4/=np.maximum(w4.sum(1,keepdims=True),1e-9); wq=np.round(w4*255).astype(int); wq[:,0]+=255-wq.sum(1); pp=conv(P); nn=np.stack([n[:,2],n[:,1],-n[:,0]],1)
            if k=='skin': uv=uv
            e['parts'][k]=dict(n=len(P),i=len(T)*3,p=put(np.round(pp*8000).astype('<i2')),nr=put(np.concatenate([np.round(nn*127),np.zeros((len(nn),1))],1).astype('i1')),uv=put(uv.astype('<f4')),si=put(i4.astype('u1')),sw=put(wq.astype('u1')),a=put(np.stack([S,*(np.clip(occ[k],0,1).T*255),np.clip(m.dens,0,1)*255 if hasattr(m,'dens') else S*0],1).astype('u1')),x=put(T.astype('<u2')))
        meta['people'].append(e); print(name,{k:(v['n'],v['i']//3) for k,v in e['parts'].items()})
    open(OUT+'/people.bin','wb').write(blob); json.dump(meta,open(OUT+'/people.json','w'),separators=(',',':')); a=bake(OUT+'/people'); print(len(blob))

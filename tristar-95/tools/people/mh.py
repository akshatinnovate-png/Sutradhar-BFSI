"""MakeHuman base mesh (CC0) loader and morph mixer. MH points at a checkout of makehumancommunity/makehuman."""
import json, os, numpy as np
MH = os.environ['MH'] + '/makehuman/data/'
def load():
    V=[];U=[];F=[];FT=[];G=[];cur=None
    for l in open(MH+'3dobjs/base.obj'):
        t=l.split()
        if not t: continue
        if t[0]=='g': cur=t[1]
        elif t[0]=='v': V.append([float(x) for x in t[1:4]])
        elif t[0]=='vt': U.append([float(x) for x in t[1:3]])
        elif t[0]=='f':
            q=[x.split('/') for x in t[1:5]]
            if len(q)==3: q.append(q[0])
            F.append([int(x[0])-1 for x in q]);FT.append([int(x[1])-1 for x in q]);G.append(cur)
    return np.array(V),np.array(U),np.array(F),np.array(FT),np.array(G)
_c={}
def target(n):
    if n not in _c:
        i=[];d=[]
        for l in open(MH+'targets/'+n+'.target'):
            if l[0]=='#' or not l.strip(): continue
            t=l.split(); i.append(int(t[0])); d.append([float(x) for x in t[1:4]])
        _c[n]=(np.array(i,int),np.array(d).reshape(-1,3))
    return _c[n]
def morph(V,mix):
    V=V.copy()
    for n,w in mix:
        if abs(w)<1e-6: continue
        i,d=target(n); V[i]+=d*w
    return V
def macro(sex,old,race,weight=0.,muscle=0.,height=0.,prop=0.):
    """old 0..1 ; race dict ; weight, muscle, height, prop in -1..1"""
    m=[]; ages=[('young',1-old),('old',old)]
    def split(v,lo,mid,hi): return [(hi if v>0 else lo,abs(v)),(mid,1-abs(v))]
    for a,wa in ages:
        for r,wr in race.items(): m.append((f'macrodetails/{r}-{sex}-{a}',wa*wr))
        for mu,wm in split(muscle,'minmuscle','averagemuscle','maxmuscle'):
            for we,ww in split(weight,'minweight','averageweight','maxweight'):
                b=f'{sex}-{a}-{mu}-{we}'; w=wa*wm*ww
                m.append((f'macrodetails/universal-{b}',w))
                if height: m.append((f'macrodetails/height/{b}-{"max" if height>0 else "min"}height',w*abs(height)))
                if prop: m.append((f'macrodetails/proportions/{b}-{"ideal" if prop>0 else "uncommon"}proportions',w*abs(prop)))
    return m

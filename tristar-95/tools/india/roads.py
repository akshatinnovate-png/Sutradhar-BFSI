"""merges the drives fetched for each airport city into one road graph: data/india/roads_<city>.json
{o:[lat,lon], n:[names], r:[[class,name,x0,y0,dx,dy,...],...]}  metres east / north of o. class 0 highway, 1 main road, 2 street; +4 one-way, points in the direction of travel. Road geometry (c) OpenStreetMap contributors, ODbL."""
import sys,os,json,glob,math
from collections import defaultdict
SRC,OUT,C=sys.argv[1],sys.argv[2],json.loads(sys.argv[3]); R=6371000
def simp(P,t=1.2):
    if len(P)<3: return P
    k=[0,len(P)-1]; S=[(0,len(P)-1)]
    while S:
        a,b=S.pop(); (x0,y0),(x1,y1)=P[a],P[b]; dx,dy=x1-x0,y1-y0; l=math.hypot(dx,dy) or 1; m=t; j=-1
        for i in range(a+1,b):
            x,y=P[i]; q=max(0,min(1,((x-x0)*dx+(y-y0)*dy)/l/l)); d=math.hypot(x-x0-q*dx,y-y0-q*dy)
            if d>m: m=d; j=i
        if j>0: k.append(j); S+=[(a,j),(j,b)]
    return [P[i] for i in sorted(k)]
for n,(la,lo) in C.items():
    E={}; cl=math.cos(math.radians(la)); xy=lambda c: ((c[0]-lo)*math.pi/180*R*cl,(c[1]-la)*math.pi/180*R)
    for f in glob.glob(f'{SRC}/{n}_[ab]*.json'):
        for ref,nm,G,v in json.load(open(f)):
            k=0 if 'NH' in ref or 'NE' in ref or 'SH' in ref or 'AH' in ref else 1 if v>8.6 or (nm and v>7.2) else 2
            for a,b in zip(G,G[1:]):
                a,b=tuple(a),tuple(b)
                if a==b: continue
                e=E.setdefault((min(a,b),max(a,b)),[k,nm,0]); e[0]=min(e[0],k); e[1]=e[1] or nm; e[2]|=1 if a<b else 2
    # dual carriageways: an edge only ever driven one way, with an opposite one 6 to 42 m to its side
    G=defaultdict(list); one={}
    for (a,b),e in E.items():
        if e[2]!=3 and e[0]<2:
            p,q=(xy(a),xy(b)) if e[2]==1 else (xy(b),xy(a)); l=math.hypot(q[0]-p[0],q[1]-p[1]) or 1; d=((q[0]-p[0])/l,(q[1]-p[1])/l); m=max(1,int(l/30))
            for i in range(m): t=(i+.5)/m; x,y=p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t; G[(int(x//45),int(y//45))].append((x,y,*d))
            one[(a,b)]=((p[0]+q[0])/2,(p[1]+q[1])/2,*d)
    for k,(x,y,dx,dy) in one.items():
        for i in (-1,0,1):
            for j in (-1,0,1):
                for (u,v,ex,ey) in G.get((int(x//45)+i,int(y//45)+j),()):
                    s=(u-x)*dy-(v-y)*dx
                    if dx*ex+dy*ey<-.9 and 5<s<42 and abs((u-x)*dx+(v-y)*dy)<30: E[k].append(1); break
    for e in E.values(): e[3:]=[1 if len(e)>3 else 0]
    adj=defaultdict(list)
    for (a,b),e in E.items(): adj[a].append((b,e)); adj[b].append((a,e))
    end=lambda p: len(adj[p])!=2 or adj[p][0][1][0]!=adj[p][1][1][0] or adj[p][0][1][1]!=adj[p][1][1][1] or adj[p][0][1][3]!=adj[p][1][1][3]
    used=set(); L=[]
    def walk(p,q,e):
        P=[p,q]; used.add((min(p,q),max(p,q)))
        while not end(q):
            z=[w for w in adj[q] if (min(q,w[0]),max(q,w[0])) not in used]
            if not z: break
            p,q=q,z[0][0]; used.add((min(p,q),max(p,q))); P.append(q)
        return e,P
    for pas in (0,1):
        for p in list(adj):
            if pas or end(p):
                for q,e in adj[p]:
                    if (min(p,q),max(p,q)) not in used: L.append(walk(p,q,e))
    N=['']; ix={'':0}; o=[]; tot=0
    for e,P in L:
        if e[3] and not (min(P[0],P[1])==P[0])==(e[2]==1): P=P[::-1]
        P=[tuple(round(v) for v in p) for p in simp([xy(p) for p in P])]; P=[p for i,p in enumerate(P) if not i or p!=P[i-1]]
        if len(P)<2: continue
        nm=e[1]; ix.setdefault(nm,len(N)); 
        if ix[nm]==len(N): N.append(nm)
        r=[e[0]+4*e[3],ix[nm],*P[0]]
        for a,b in zip(P,P[1:]): r+=[b[0]-a[0],b[1]-a[1]]; tot+=math.hypot(b[0]-a[0],b[1]-a[1])
        o.append(r)
    o.sort(key=lambda r:r[0]&3); json.dump({'o':[la,lo],'n':N,'r':o},open(f'{OUT}/roads_{n}.json','w'),separators=(',',':'),ensure_ascii=False); print(n,len(o),round(tot/1000),'km',[sum(r[0]&3==k for r in o) for k in range(3)],sum(r[0]>3 for r in o),os.path.getsize(f'{OUT}/roads_{n}.json')//1024,'KB')

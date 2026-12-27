import sys,os,requests
from concurrent.futures import ThreadPoolExecutor
def fetch(tiles,nt=48):
    s=requests.Session(); s.verify='/root/.ccr/ca-bundle.crt'
    s.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=nt,max_retries=5))
    def one(t):
        z,x,y=t; f=f'dem/{z}/{x}_{y}.png'
        if os.path.exists(f): return 0
        os.makedirs(f'dem/{z}',exist_ok=True)
        r=s.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',timeout=40)
        if r.status_code!=200: return 1
        open(f+'.t','wb').write(r.content); os.replace(f+'.t',f); return 0
    with ThreadPoolExecutor(nt) as p: return sum(p.map(one,tiles))
if __name__=='__main__':
    print(fetch([(8,x,y) for x in range(142,256) for y in range(34,156)]))

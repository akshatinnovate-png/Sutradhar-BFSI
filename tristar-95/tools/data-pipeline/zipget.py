import requests,io,zipfile,sys,shutil
class H(io.RawIOBase):
    def __init__(s,u):
        s.s=requests.Session(); s.s.verify='/root/.ccr/ca-bundle.crt'; s.u=u; s.p=0
        s.n=int(s.s.get(u,headers={'Range':'bytes=0-1'}).headers['Content-Range'].split('/')[1])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=[0,s.p,s.n][w]+o; return s.p
    def readinto(s,b):
        if s.p>=s.n: return 0
        e=min(s.n,s.p+len(b))-1; d=s.s.get(s.u,headers={'Range':f'bytes={s.p}-{e}'}).content; b[:len(d)]=d; s.p+=len(d); return len(d)
f=io.BufferedReader(H('https://ndownloader.figshare.com/articles/9828827/versions/2'),4<<20)
z=zipfile.ZipFile(f)
for i in z.infolist(): 
    if '1995' in i.filename: print(i.filename,i.file_size); shutil.copyfileobj(z.open(i),open('raw/ntl1995.tif','wb'),1<<20)
print(len(z.infolist()))

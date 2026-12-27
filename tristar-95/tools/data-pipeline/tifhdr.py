import requests,struct,numpy as np
def hdr(s,u):
    b=s.get(u,headers={'Range':'bytes=0-1023'}).content
    e='<' if b[:2]==b'II' else '>'
    big=struct.unpack(e+'H',b[2:4])[0]==43
    if big:
        off=struct.unpack(e+'Q',b[8:16])[0]
    else: off=struct.unpack(e+'I',b[4:8])[0]
    d=s.get(u,headers={'Range':f'bytes={off}-{off+4095}'}).content
    n=struct.unpack(e+('Q' if big else 'H'),d[:8 if big else 2])[0]; p=8 if big else 2
    tags={}
    T={1:'B',2:'s',3:'H',4:'I',5:'2I',12:'d',16:'Q'}
    for i in range(n):
        if big: t,ty,c,v=struct.unpack(e+'HHQQ',d[p:p+20]); raw=d[p+12:p+20]; p+=20
        else: t,ty,c,v=struct.unpack(e+'HHII',d[p:p+12]); raw=d[p+8:p+12]; p+=12
        if c==1 and ty==3: v=struct.unpack(e+'H',raw[:2])[0]
        tags[t]=(ty,c,v)
    def arr(t):
        ty,c,v=tags[t]; dt=np.dtype({3:'u2',4:'u4',16:'u8'}[ty]).newbyteorder(e)
        return np.frombuffer(s.get(u,headers={'Range':f'bytes={v}-{v+c*dt.itemsize-1}'}).content,dt).astype(np.int64)
    return tags,arr(273),arr(279)
if __name__=='__main__':
    s=requests.Session(); s.verify='/root/.ccr/ca-bundle.crt'
    for u in ['GFC-2023-v1.11/Hansen_GFC-2023-v1.11_first_30N_080E.tif','GLCLU2000-2020/v2/2000/30N_080E.tif']:
        t,o,c=hdr(s,'https://storage.googleapis.com/earthenginepartners-hansen/'+u); print({k:v for k,v in t.items()},len(o),o[:3],c[:3],c.mean())

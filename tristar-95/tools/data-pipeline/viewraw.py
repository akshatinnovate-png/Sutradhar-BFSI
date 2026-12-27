import numpy as np; from PIL import Image
t=[]
for k,n in(('city',1024),('field',1024),('canopy',512),('ocean0',128),('ocean1',128)):
    a=np.fromfile(k+'.raw',np.uint8).reshape(n,n,4)[...,:3]; t.append(np.asarray(Image.fromarray(a).resize((420,420))))
Image.fromarray(np.concatenate(t,1)).save('a.png')

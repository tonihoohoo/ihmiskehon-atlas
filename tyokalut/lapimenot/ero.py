import sys,numpy as np
from luok import *
a=dict(np.load(sys.argv[1]));b=dict(np.load(sys.argv[2]))
for i in b:
    V,_=weld(i);u=a.get(i,V*0);l=np.linalg.norm(b[i]-u,axis=1);j=l.argmax()
    if l[j]>4:print(i,L(i)[:34],'muutos',l[j].round(1),(l>4).sum(),V[j].astype(int).tolist(),'siirto',np.linalg.norm(u,axis=1)[j].round(1),'->',np.linalg.norm(b[i],axis=1)[j].round(1))

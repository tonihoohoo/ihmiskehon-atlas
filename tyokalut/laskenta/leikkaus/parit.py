# overlap pairs of parts (mm2 summed over the levels) -> parit.json ; every 5 mm, 1 px/mm
from r import *
import time,sys
SK=idx['FMA7163'];Zs=[z for z in range(3,1700,5)];acc={};t=time.time()
st='parit_%s.json'
for k,z in enumerate(Zs):
    y=BB[SK];r=cut(z+.3,y[0][0]-5,y[1][0]+5,y[0][1]-5,y[1][1]+5,s=1,hide=(SK,))
    N=r['N'];m=N[...,1]>=0
    if m.any():
        q=N[m].astype(int)
        for a in range(4):
            for b in range(a+1,4):
                ok=q[:,b]>=0
                if ok.any():
                    c=q[ok,a]*10000+q[ok,b];u,n=np.unique(c,return_counts=True)
                    for x,w in zip(u,n):acc[int(x)]=acc.get(int(x),0)+int(w)
    if k%20==0:print(z,len(acc),round(time.time()-t),flush=True)
json.dump(acc,open('parit.json','w'));print('valmis',len(acc))

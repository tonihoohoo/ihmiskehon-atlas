# places that are worse than at the beginning, whatever their size: python3 uudet.py siirto.npz
import sys
from luok import *
M,tub,sol=prepare();tip,comp=tips(M,tub);f=dict(np.load(sys.argv[1]));N={i:(M[i][0]+f[i],M[i][1]) if i in f else M[i] for i in M}
def tab(Q):
    r={}
    for o in Q:
        k=(o['v'],o['q']);a=r.get(k,(0,0,None,0));r[k]=(max(a[0],o['d']),a[1]+o['len'],o['p'] if o['d']>a[0] else a[2],a[3]+len(o['k']))
    return r
a,b=tab(find(M,tub,sol,tip,comp)),tab(find(N,tub,sol,tip,comp));r=[]
for k,(d,l,p,n) in b.items():
    d0,l0,_,n0=a.get(k,(0,0,None,0))
    if d>d0+.5 and d>.7:r.append((d,d0,l,l0,k,p))
print(len(r))
for d,d0,l,l0,k,p in sorted(r,key=lambda x:x[1]-x[0])[:45]:print(round(d0,1),'->',round(d,1),'pituus',round(l0),'->',round(l),L(k[0])[:32],k[0][-5:],'|',L(k[1])[:36],p.astype(int).tolist())

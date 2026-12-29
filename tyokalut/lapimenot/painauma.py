"""Where a vessel or nerve has no room beside a muscle or lung, the muscle gets a shallow dent for it. python3 painauma.py siirto.npz lopullinen.npz [syvyys, mm]"""
import sys
from luok import *
t=time.time() if 'time' in globals() else 0
M,tub,sol=prepare();tip,comp=tips(M,tub);f=dict(np.load(sys.argv[1]));LIM=float(sys.argv[3]) if len(sys.argv)>3 else 1.8
N={i:(M[i][0]+f[i],M[i][1]) if i in f else M[i] for i in M};A0=find(N,tub,sol,tip,comp);near=lambda o:bool(re.search('saphena magna',L(o['v'])) and re.search('gracilis',L(o['q'])) and o['d']>.3);F0=[o for o in A0 if fault(o) or near(o)];T=sorted({(o['v'],o['q']) for o in F0 if (o['d']>LIM or near(o)) and S(o['q']) not in('bone','cart') and not re.search('urethrae|temporopar',L(o['q']))});K0={}
for o in F0:K0.setdefault((o['v'],o['q']),[]).append(o['k'])
print('alussa',len(F0),'yli 3',sum(o['d']>3 for o in F0),'painettavia pareja',len(T))
by={};[by.setdefault(q,[]).append(v) for v,q in T];P0={q:N[q][0].copy() for q in by}
def dent(q):
    V,F=N[q];V=V.copy()
    for it in range(10):
        X=np.concatenate([N[v][0][np.unique(np.concatenate(K0[v,q]))] for v in by[q]]);X=np.ascontiguousarray(X);X=X[igl.fast_winding_number(V,F,X)>.5]
        if not len(X):break
        d2,_,c=igl.point_mesh_squared_distance(X,V,F);d=np.sqrt(d2)
        if d.max()<.1:break
        e=(X-c)/np.maximum(d,.05)[:,None];kt=cKDTree(c);dd,j=kt.query(V,k=min(24,len(c)),distance_upper_bound=16);dd=dd.reshape(len(V),-1);j=j.reshape(len(V),-1);ok=np.isfinite(dd);j=np.where(ok,j,0);w=np.where(ok,np.exp(-(np.where(ok,dd,0)/5.)**2/2),0);a=w*(d[j]+.4);u=(e[j]*a[:,:,None]).sum(1)/np.maximum(w.sum(1),1e-9)[:,None]*w.max(1)[:,None]
        V=V+u*.7;l=np.linalg.norm(V-P0[q],axis=1);V=P0[q]+(V-P0[q])*np.minimum(1,8/np.maximum(l,1e-9))[:,None]
    return q,V
with ThreadPoolExecutor(4) as ex:
    for q,V in ex.map(dent,by):N[q]=(V,N[q][1]);f[q]=f.get(q,0)+(V-P0[q])
B=find(N,tub,sol,tip,comp);F=[o for o in B if fault(o)];print('lopussa',len(F),'yli 3',sum(o['d']>3 for o in F),'yli 2',sum(o['d']>2 for o in F),'painettu',len(by),'enint.',max(np.linalg.norm(N[q][0]-P0[q],axis=1).max() for q in by).round(1))
for q in sorted(by,key=lambda q:-np.linalg.norm(N[q][0]-P0[q],axis=1).max())[:12]:print('  painauma',L(q),np.linalg.norm(N[q][0]-P0[q],axis=1).max().round(1))
for o in sorted(F,key=lambda o:-o['d'])[:16]:print('  ',L(o['v'])[:32],o['v'][-5:],'|',L(o['q'])[:36],'|',round(o['d'],1),round(o['len']),o['p'].astype(int).tolist())
np.savez(sys.argv[2],**f)

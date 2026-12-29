"""The omohyoid muscle crosses in front of the internal jugular vein: lifted there over the vein. python3 lihas.py siirto.npz lopullinen.npz"""
import sys,trimesh
from luok import *
f=dict(np.load(sys.argv[1]));W={i:weld(i) for i in K.P if re.search('omohyoid|jugularis interna|sternocleido',L(i))};N={i:(V+f[i] if i in f else V.copy(),F) for i,(V,F) in W.items()}
hit=lambda V,F,o,n:trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(V,F,process=False)).intersects_location(o,n,multiple_hits=True)
def depth(a,b):
    X=np.ascontiguousarray(N[a][0]);k=np.flatnonzero(igl.fast_winding_number(*N[b],X)>.5);return (0,0) if not len(k) else (len(k),round(float(np.sqrt(igl.point_mesh_squared_distance(np.ascontiguousarray(X[k]),*N[b])[0]).max()),1))
for s in(1,-1):
    side=lambda pat:[i for i in W if re.search(pat,L(i)) and np.sign(W[i][0][:,0].mean())==s]
    ij=side('jugularis')[0]
    for o in side('omohyoid'):
        V,F=N[o];J,JF=N[ij];d,_=cKDTree(J).query(V);m=d<8
        if not m.any():continue
        X0=V.copy();print(L(o),o,'suoni lihaksessa',depth(ij,o),'lihas päännyökkääjässä',[depth(o,q) for q in side('sternocl')])
        n=J[cKDTree(J).query(V[m])[1]].mean(0)*0+[.62*s,-.78,0];n=n/np.linalg.norm(n)
        for it in range(12):
            P=V[m]-n*60;q=np.zeros(m.sum());N_=np.repeat(n[None],m.sum(),0)
            hv=np.full(m.sum(),-1e9);p,r,_=hit(J,JF,P,N_);np.maximum.at(hv,r,((p-P[r])*n).sum(1))
            ho=np.full(m.sum(),1e9);p,r,_=hit(V,F,P,N_);np.minimum.at(ho,r,((p-P[r])*n).sum(1));ho=np.where(ho>1e8,60,ho)
            need=np.where(hv>-1e8,np.clip(hv-ho+.4,0,9),0)
            if need.max()<.15:break
            T=cKDTree(X0[m]);dd,j=T.query(X0,k=16);w=np.exp(-(dd/6)**2/2);up=(need[j]*w).sum(1)/np.maximum(w.sum(1),1e-9)*np.exp(-(dd[:,0]/9)**2/2);V=V+n*(np.minimum(up,2)*.7)[:,None];lift=np.linalg.norm(V-X0,axis=1);V=X0+(V-X0)*np.minimum(1,6/np.maximum(lift,1e-9))[:,None]
        N[o]=(V,F);u=V-W[o][0];print('  nousi',np.linalg.norm(u,axis=1).max().round(1),'suoni lihaksessa',depth(ij,o),'lihas päännyökkääjässä',[depth(o,q) for q in side('sternocl')])
        if np.abs(u).max()>.1:f[o]=u
np.savez(sys.argv[2],**f)

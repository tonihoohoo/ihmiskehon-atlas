"""Face vessels under the platysma (issue 48): the muscle is lifted a little towards the skin and the vessels sink the rest of the way. Adds to the moves in siirto.npz."""
import sys,trimesh
from ratk import *
def run(M,N,log=True):
    sk=weld('FMA7163');N=dict(N);solid=[q for q in M if S(q) in('muscle','bone','cart') and L(q)!='Platysma' and M[q][0][:,2].max()>1400]
    for pid,l,car in(('FMA45740','L','Zab983'),('FMA45739','R','Z584e0')):
        T=['kasvot_a_facialis_'+l,'kasvot_v_facialis_'+l,'kasvot_n_facialis_'+l,car];PV,PF=N[pid];PV=PV.copy();P0=PV.copy();X=np.concatenate([N[i][0] for i in T]);X0=X.copy();cut=np.cumsum([0]+[len(N[i][0]) for i in T]);own=np.repeat(np.arange(len(T)),np.diff(cut))
        cen=[]
        for i in T:ring(N,i);cen.append(CEN[i])
        C0=np.concatenate(cen);rad=np.concatenate([RAD[i] for i in T]);ok=(X0[:,2]>1395)
        tr=cKDTree(X0);D=tr.sparse_distance_matrix(tr,9.,output_type='coo_matrix');Sm=coo_matrix((np.exp(-(D.data/3.2)**2/2),(D.row,D.col)),shape=D.shape).tocsr();W=np.asarray(Sm.sum(1)).ravel()
        def inw(X):d,_,c=igl.point_mesh_squared_distance(np.ascontiguousarray(X),*sk);d=np.sqrt(d);return (X-c)/np.maximum(d,1e-6)[:,None],d
        def over(X,gap=.5):
            n,_=inw(X);ray=trimesh.ray.ray_pyembree.RayMeshIntersector(trimesh.Trimesh(PV,PF,process=False));o=X-n*gap;p,r,_=ray.intersects_location(o,n,multiple_hits=True);t=np.zeros(len(X))
            if len(r):s=((p-o[r])*n[r]).sum(1);k=s<10;np.maximum.at(t,r[k],s[k])
            return t,n
        def depth(X):
            w=np.zeros(len(X));g=np.zeros_like(X)
            for q in solid:
                V,F=N[q];k=np.flatnonzero(((X>V.min(0))&(X<V.max(0))).all(1)&ok)
                if not len(k):continue
                k=k[igl.fast_winding_number(V,F,np.ascontiguousarray(X[k]))>.5]
                if len(k):d2,_,c=igl.point_mesh_squared_distance(np.ascontiguousarray(X[k]),V,F);d=np.sqrt(d2);g[k]+=(c-X[k])*(1+.2/np.maximum(d,.1))[:,None];w[k]=np.maximum(w[k],d)
            return w,g
        w0=depth(X0)[0];t0=over(X0,0)[0]
        for it in range(40):
            t,n=over(X);t[~ok]=0;w,g=depth(X);g[w0>1]=0
            # half of the way for the muscle, but never nearer to the skin than 2.6 mm (or where it was)
            k=t>.05
            if k.any():
                d,j=cKDTree(X[k]).query(PV,k=min(20,k.sum()));gw=np.exp(-(d/4)**2/2);need=(t[k][j]*gw).sum(1)/np.maximum(gw.sum(1),1e-9)*np.exp(-(d[:,0]/7)**2/2);nn,ds=inw(PV);room=np.maximum(ds-2.6,0);step=np.minimum(need*.35,room*.5);tp=cKDTree(P0);q=tp.query(P0,k=24,distance_upper_bound=7);ww=np.where(np.isfinite(q[0]),np.exp(-(np.minimum(q[0],99)/2.5)**2/2),0);qq=np.where(q[1]==len(P0),0,q[1]);step=(step[qq]*ww).sum(1)/ww.sum(1);lift=np.linalg.norm(PV-P0,axis=1);cap=4.5-2.4*np.exp(-(np.linalg.norm(P0-[37 if l=='L' else -37,-132,1448],axis=1)/11)**2)-1.5*np.exp(-(np.linalg.norm(P0-[24 if l=='L' else -24,-166,1441],axis=1)/9)**2);step*=np.clip((cap-lift)/1.5,0,1);PV=PV-nn*step[:,None]
            G=n*(t*.5)[:,None]*np.where(w>1.2,.2,1)[:,None]+g*.6;act=(np.abs(G).sum(1)>0).astype(float);u=np.asarray(Sm@G)/(W*.35+np.asarray(Sm@act).ravel()*.65)[:,None];X=X+np.clip(u,-1,1)
            U=X-X0
            for a,i in enumerate(T):s=slice(cut[a],cut[a+1]);U[s]=along(N,i,RING[i]@U[s],.35)
            X=X0+U
        t1=over(X,0)[0];w1=depth(X)[0]
        if log:
            for a,i in enumerate(T):s=slice(cut[a],cut[a+1]);print(i,'päällä',(t0[s]>.3).sum(),'->',(t1[s]>.3).sum(),'enint',t1[s].max().round(1),'| siirtyi',np.linalg.norm((X-X0)[s],axis=1).max().round(1),'| muun sisällä >1.5:',(w0[s]>1.5).sum(),'->',(w1[s]>1.5).sum(),w1[s].max().round(1))
            print('platysma nousi',np.linalg.norm(PV-P0,axis=1).max().round(1),'ihosta',inw(PV)[1].min().round(1),'ennen',inw(P0)[1].min().round(1))
        for a,i in enumerate(T):N[i]=(X[cut[a]:cut[a+1]],N[i][1])
        N[pid]=(PV,PF)
    return N
if __name__=='__main__':
    M,tub,sol=prepare();N=dict(M)
    for i,u in np.load(sys.argv[1]).items():N[i]=(M[i][0]+u,M[i][1])
    N=run(M,N);np.savez(sys.argv[2],**{i:N[i][0]-M[i][0] for i in M if np.abs(N[i][0]-M[i][0]).max()>.1})

"""1: an even nose, alike on both sides, with the nostrils filled. The skin stays outside the bones and cartilages. Run through iho.py."""
from lue import *
import scipy.sparse as sp, scipy.sparse.linalg as sl, igl
x,f=lue('FMA7163')
u,iv=np.unique(np.round(x,2),axis=0,return_inverse=True);iv=iv.ravel() # welded
W=np.zeros_like(u);cn=np.bincount(iv)
for j in range(3):W[:,j]=np.bincount(iv,x[:,j])/cn
box=lambda p,m=0:(abs(p[:,0])<34+m)&(p[:,1]<-160+m)&(p[:,2]>1466-m)&(p[:,2]<1556+m)
G=iv[f];G=G[(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,0]!=G[:,2])];G=G[box(W)[G].all(1)]
k=np.unique(G);mp=np.full(len(W),-1);mp[k]=range(len(k));F=mp[G];X0=W[k];N=len(k);print(N,len(F))
def sm(a,b,t):t=np.clip((t-a)/(b-a),0,1);return t*t*(3-2*t)
def lap(X):
    C=igl.cotmatrix(X,F);C.data=np.nan_to_num(C.data);C=C.tolil();C.setdiag(0);C=C.tocsr();C.data=np.clip(C.data,.05,3);d=np.asarray(C.sum(1)).ravel();return sp.diags(1/d)@C-sp.eye(N)
# free region: ear of the nose; 0 outside
def maski(X):
    ax=abs(X[:,0]+.5);y,z=X[:,1],X[:,2]
    r=17+0*z;r=np.where(z>1500,17-(z-1500)*.30,17) # half width of the nose
    m=1-sm(r-1.5,r+3.5,ax);m*=sm(1481.5,1485,z)*(1-sm(1536,1546,z));m*=1-sm(-179,-172,y)*(z<1515);return m*(1-sm(8.5,11,ax)*sm(1516,1521,z))
m=maski(X0)
# best plane of symmetry
nose=m>.95
def mirr(X,xm):Y=X.copy();Y[:,0]=2*xm-Y[:,0];return Y
Fm=F[:,::-1]
best=min((np.sqrt(np.mean(igl.point_mesh_squared_distance(X0[nose],mirr(X0,xm),Fm.astype(np.int64))[0])),xm) for xm in np.arange(-1.4,.6,.1));print('peilitaso',best);xm=best[1]
S=igl.point_mesh_squared_distance(X0,mirr(X0,xm),Fm.astype(np.int64))[2]
T=X0+(S-X0)*.5*m[:,None]
# hard parts under it
V=[];FF=[];o=0
for q in M:
    if q['s'] in('cart','bone') and q['lo'][1]<-165 and q['lo'][2]<1540 and q['hi'][2]>1486 and q['lo'][0]<15 and q['hi'][0]>-16 and q['s'] !='tooth':
        a,b=lue(q['k']);V.append(a);FF.append(b+o);o+=len(a)
V=np.concatenate(V);FF=np.concatenate(FF).astype(np.int64);print('kovat',len(V))
nost=((abs(abs(X0[:,0]-xm)-6.8)/5)**2+((X0[:,1]+197.3)/6.5)**2<1)&(X0[:,2]<1491)&(X0[:,2]>1483.5)
LAM=6
w=np.where(nost,.004,1)*(.02+200*(1-m)**2);X=T.copy();tgt=T.copy();wt=w.copy()
for it in range(8):
    L=lap(X);A=LAM*(L.T@L)*1.0+sp.diags(wt+1e-9);X=np.stack([sl.spsolve(A.tocsc(),wt*tgt[:,c]) for c in range(3)],1)
    X=np.where((m<1e-3)[:,None],X0,X)
    d,_,c,_n=igl.signed_distance(X,V,FF,sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[:4];bad=(d<1.05)&(m>.5);n=igl.per_vertex_normals(X,F.astype(np.int64))
    print(it,'liian lähellä',bad.sum(),d[m>.5].min().round(2),'siirtymä',np.abs(X-X0).max().round(2))
    if it<7:tgt[bad]=X[bad]+n[bad]*(1.15-d[bad])[:,None];wt[bad]=np.maximum(wt[bad],.6)

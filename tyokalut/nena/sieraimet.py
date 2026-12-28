"""2: nostrils that go in, sewn into the even skin with ommel.py. Run through iho.py."""
from pinta import *
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sukuelimet', 'ommel.py')).read().replace('(n > 0) & (m > z0)', '((n > 0) | (V[B][:, :, 2].max(1) < 1491.5)) & (m > z0)')) # folds of the light mesh under the nose leave too
xm=float(xm)
def crease(X):
    n=igl.per_vertex_normals(X,F.astype(np.int64));p=X.copy();p[:,0]=abs(p[:,0]-xm)
    C=np.array([[14.6,-184.5,1487.5],[15.0,-186,1492],[14.0,-188.5,1497],[11.5,-192.5,1500.6],[8.6,-198,1502]]);a=np.array([.3,.6,.6,.4,.0])
    t=np.linspace(0,4,200);C=np.stack([np.interp(t,range(5),C[:,j]) for j in range(3)],1);a=np.interp(t,range(5),a)
    from scipy.spatial import cKDTree
    d,j=cKDTree(C).query(p);X=X+n*(1.15*np.exp(-(((p-[13.2,-192.5,1491.5])/[4,5.5,4.5])**2).sum(1)))[:,None];return X-n*(a[j]*np.exp(-(d/2.3)**2))[:,None]
X=crease(X);base=X;FB=F
def height(xy):
    o=np.c_[xy,np.full(len(xy),1475.)];tr=base[FB];tr=tr[(tr[:,:,2].max(1)<1494)&(tr[:,:,2].min(1)>1484.3)];nz=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0])[:,2];tr=tr[nz<0];out=[]
    for p in xy:
        a,b,c=tr[:,0,:2],tr[:,1,:2],tr[:,2,:2];v0,v1,v2=b-a,c-a,p-a;dd=v0[:,0]*v1[:,1]-v1[:,0]*v0[:,1];w1=(v2[:,0]*v1[:,1]-v1[:,0]*v2[:,1])/dd;w2=(v0[:,0]*v2[:,1]-v2[:,0]*v0[:,1])/dd;i=np.flatnonzero((w1>-.01)&(w2>-.01)&(w1+w2<1.01));out.append(min((1-w1[i]-w2[i])*tr[i,0,2]+w1[i]*tr[i,1,2]+w2[i]*tr[i,2,2]) if len(i) else np.nan)
    return np.array(out)
EL=np.array([5.5,3.2]);ROLL=.9;NT=26;SYV=9.
def frame(s):
    a=np.radians(24);return np.array([xm+s*6.1,-200.3]),np.array([s*np.sin(a),np.cos(a)]),np.array([s*np.cos(a),-np.sin(a)])
def piece(s):
    o,e1,e2=frame(s);t=np.arange(NT)*2*np.pi/NT;c,sn=np.cos(t),np.sin(t)
    E=lambda d:o+np.c_[(EL[0]+d)*c]*e1+np.c_[(EL[1]+d)*sn*(1-.10*c*-1)]*e2 # a little wider at the back
    h=height(E(0));co=np.linalg.lstsq(np.c_[np.ones(NT),E(0)-o],h,rcond=None)[0];rs=h-np.c_[np.ones(NT),E(0)-o]@co;R=[];dp=[]
    for d in(.9,.4):q=E(d);R.append(np.c_[q,height(q)]);dp.append(np.zeros(NT))
    def ring(inw,dep,sc=1):
        f=min(1,dep/SYV);q=o+((E(-inw)-o)*[1,1])*sc*(1-.12*f);zz=co[0]+(q-o)@co[1:]*(1-.75*f)+rs*(1-f)**2+dep;q=q+np.array([-s*1.3*f**1.5,2.6*f**1.7]);R.append(np.c_[q,zz]);dp.append(np.full(NT,dep))
    for f in np.radians([20,50,80]):ring(ROLL*np.sin(f),ROLL*(1-np.cos(f)))
    for d in np.linspace(ROLL+1.0,SYV,6):ring(ROLL,d)
    nw=len(R);ring(ROLL,SYV+.7,.6);mid=R[-1].mean(0)+[0,0,.2]
    V=np.r_[np.concatenate(R),[mid]];n=len(R);f=[]
    for i in range(n-1):
        for j in range(NT):a,b,c_,d=i*NT+j,i*NT+(j+1)%NT,(i+1)*NT+j,(i+1)*NT+(j+1)%NT;f+=[[a,b,d],[a,d,c_]]
    f+=[[(n-1)*NT+j,(n-1)*NT+(j+1)%NT,n*NT] for j in range(NT)];f=np.array(f)
    nn=np.cross(V[f[0,1]]-V[f[0,0]],V[f[0,2]]-V[f[0,0]])
    if nn[2]>0:f=f[:,::-1]
    return V,f,np.r_[np.concatenate(dp),SYV+1],(nw-1)*NT # from this index on: the closed end
def liita(V,A,B):
    c=V[B];q=(c[:,:,2].min(1)>(1482.5 if len(B)>1e5 else 1480))&(c[:,:,2].max(1)<1515)&(abs(c[:,:,0]).max(1)<25)&(c[:,:,1].max(1)<-183);print('ehdokkaita',q.sum())
    a,b,cc=ompele(V,A,B[q],(0,0,-1),vara=.1);return np.r_[B[~q],a,b,cc]
x,f0=lue('FMA7163');J=K.j('FMA7163')
g=np.full(iv.max()+1,-1);g[k]=range(len(k));own=g[iv];V=x.copy();h=own>=0;V[h]=x[h]+(base-X0)[own[h]];V[h&(np.abs((base-X0)[own]).max(1)<1e-3)]=x[h&(np.abs((base-X0)[own]).max(1)<1e-3)]
FN,JN=f0,J;N0=len(V);dep=np.zeros(N0);loppu=[]
for s in(1,-1):
    P,f,d,e=piece(s);o=len(V);V=np.r_[V,P];dep=np.r_[dep,d];loppu.append([o+e,len(V)])
    FN=liita(V,f+o,FN);JN=liita(V,f+o,JN)
import scipy.sparse as sp # the small pit where the wing meets the lip is evened out
q=np.minimum(*[np.linalg.norm((V-[xm+s*8.3,-192.0,1486.3])/[1.5,1,1],axis=1) for s in(1,-1)]);w=.5*np.clip((4.6-q)/2.5,0,1);w[N0:]=0;e=np.concatenate([FN[:,[0,1]],FN[:,[1,2]],FN[:,[2,0]]]);e=np.r_[e,e[:,::-1]];w[np.setdiff1d(np.arange(len(V)),FN)]=0;i=np.flatnonzero(w>0);G=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(len(V),)*2).tocsr()[i];G.data[:]=1;dg=np.asarray(G.sum(1)).ravel()
for _ in range(60):V[i]+=w[i][:,None]*((G@V)/np.maximum(dg,1)[:,None]-V[i])

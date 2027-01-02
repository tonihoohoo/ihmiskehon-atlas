# The superficial epigastric vessels are drawn again in front of the inguinal ligament and the muscles of the belly: RAW=raw/ python3 tyokalut/luut/vatsa_etu.py ulos/
# The course, the girth and the branches come from the old surface above the ligament; the new root goes from the femoral vessel up in front of the ligament. Under the skin the vessels follow the skin in the movements.
# CFG: the ways of suoni.read that are the stem and the branches (they are printed), the height of the fork, the places of the new root, its radius and the femoral vessel. It fits the model as it was before this repair.
# The course follows general anatomy (the artery leaves the femoral artery about 1 cm below the ligament and turns up in front of it); nothing is measured from people.
import sys,os,json,numpy as np,trimesh,igl
from scipy.ndimage import gaussian_filter1d as G1, maximum_filter1d as MX
from scipy.interpolate import PchipInterpolator,CubicSpline
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components as cc
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector as R
from vaista import K,mesh
from suoni import read
import pyorista as PY, manifold3d as m3
PY.SIDES=12;out=sys.argv[1];os.makedirs(out,exist_ok=True);GAP=.6
NAP={'muscle','lig'};T=[]
for i,p in K.P.items():
    V=K.v(i)
    if len(V) and ((p['s'] in NAP and V[:,1].min()<-140 and V[:,2].max()>790 and V[:,2].min()<980 and abs(V[:,0]).min()<75) or 'nivus' in i and i.startswith('imu')): T.append(trimesh.Trimesh(V,K.f(i),process=False))
rt=R(trimesh.util.concatenate(T))
def front(x,z):
    o=np.column_stack([x,np.full(len(x),-400.),z]);h,r,_=rt.intersects_location(o,np.tile([0,1.,0],(len(o),1)),multiple_hits=False);f=np.full(len(x),np.nan);f[r]=h[:,1];return f
def need(P,r): # the place of the middle so that the whole width is in front of everything
    c=[]
    for a in np.linspace(-1,1,5):
        f=front(P[:,0]+a*r,P[:,2]);c.append(np.where(np.isnan(f),1e3,f+r*(1-np.sqrt(1-min(a*a,.999)))))
    return np.min(c,0)-r-GAP
def even(P,r,h=1.):
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))];k=np.r_[True,np.diff(l)>1e-6];P,r,l=P[k],r[k],l[k];s=np.linspace(0,l[-1],max(4,int(l[-1]/h)+1));return np.column_stack([np.interp(s,l,P[:,c]) for c in range(3)]),np.interp(s,l,r)
def lift(P,r,fix=0): # forward only where the muscle asks for it, smoothly
    n=need(P,r);y=P[:,1].copy();d=np.maximum(y-n,0);d[:fix]=0
    d=np.maximum(G1(MX(d,13),6,mode='nearest'),d);d=G1(d,2.5,mode='nearest');u=np.ones(len(d))
    if fix:u=np.clip(np.arange(len(d))/fix,0,1)
    P=P.copy();P[:,1]-=d*u;return P
def soft(P,s):
    Q=G1(P,s,axis=0,mode='nearest');a=np.clip(np.minimum(np.arange(len(P)),np.arange(len(P))[::-1])/(2*s),0,1)[:,None];return P+(Q-P)*a
def other(i,Y): # the weights of another part at its nearest place, as shares of the bones
    V=K.v(i).astype(float);F=K.f(i).astype(np.int64);_,t,c=igl.point_mesh_squared_distance(Y,V,F);A=V[F[t]];b=np.zeros((len(Y),3))
    M=np.stack([A[:,1]-A[:,0],A[:,2]-A[:,0]],2);uv=np.stack([np.linalg.lstsq(m,d,rcond=None)[0] for m,d in zip(M,c-A[:,0])]);b=np.clip(np.column_stack([1-uv.sum(1),uv]),0,1);b/=b.sum(1)[:,None];O=K.w(i).astype(float);J=np.zeros((len(Y),256));r=np.arange(len(Y))
    for e in range(3):
        for k in range(4):np.add.at(J,(r,O[F[t,e],k].astype(int)),b[:,e]*O[F[t,e],4+k]/255)
    return J
def paino(A,n,W,c): # under the skin the vessels follow the skin, at the root the femoral vessel
    W=np.array(W,np.uint8).reshape(-1,8);Y=A[n:];a=np.clip((Y[:,2]-800)/22,0,1);a=(a*a*(3-2*a))[:,None];J=other('FMA7163',Y)*a+other(c['reisi'],Y)*(1-a);top=np.argsort(-J,1)[:,:4];m=np.take_along_axis(J,top,1);m=m/m.sum(1,keepdims=True)*255;z=np.floor(m);z[:,0]+=255-z.sum(1);W[n:]=np.hstack([np.where(z>0,top,0),z]).astype(np.uint8);return W.ravel().tolist()
CFG={"Zbb30e": {"runko": 2, "haarat": [2, 0], "haara": 911, "r": 2.0, "tyvi": [[39, -155, 796], [39.3, -161, 802], [39.7, -164, 811], [40, -166, 824]], "reisi": "Zd120c", "katko": [929, None]},
  "Z48e6d": {"runko": 0, "haarat": [0, 2], "haara": 911, "r": 2.0, "tyvi": [[-38, -154.8, 796], [-38.3, -160, 802], [-38.7, -164, 811], [-39, -166, 824]], "reisi": "Z22f6f"},
  "Zec4dd": {"runko": 1, "haarat": [0, 2], "haara": 926, "r": 2.2, "tyvi": [[49, -149, 800], [49, -157, 805], [48.5, -162, 813], [47.5, -166, 826]], "reisi": "Zbeeae"},
  "Z1f9be": {"runko": 2, "haarat": [0, 1], "haara": 923, "r": 2.3, "tyvi": [[-51, -149.3, 800], [-51, -156, 805], [-51.5, -162, 813], [-52, -168, 827]], "reisi": "Z4d3cd"}}
for i,c in CFG.items():
    X,F,_=mesh(i);X=X.astype(float);F=F.astype(np.int64);n,lab=cc(coo_matrix((np.ones(2*len(F)),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(X),)*2),directed=False)
    gone=[k for k in range(n) if (lambda q:q[:,1].min()<-188 and q[:,2].max()<980 and q[:,2].min()>805)(X[lab==k])];print(i,'poistuu',[int((lab==k).sum()) for k in gone]);kf=~np.isin(lab[F[:,0]],gone);F0=F[kf];u,q=np.unique(F0,return_inverse=True);X0=X[u];F0=q.reshape(F0.shape)
    W=[(p.astype(float),q.astype(float)) for p,q in read(i) if p[:,1].min()<-188 and p[:,2].max()<980 and p[:,2].min()>805]
    for a,b in enumerate(W): print('  tie',a,len(b[0]),b[0][0].round(),b[0][-1].round(),round(b[0][:,2].max()))
    if 'tyvi' not in c: continue
    def way(a,lo=None,hi=None):
        p,q=W[a];t=int(p[:,2].argmax())
        if 0<t<len(p)-1 and abs(p[t,2]-max(p[0,2],p[-1,2]))>5:p,q=p[:t+1],q[:t+1]
        if p[0,2]>p[-1,2]:p,q=p[::-1],q[::-1]
        k=(p[:,2]>=(lo or -1e9))&(p[:,2]<=(hi or 1e9));return p[k],q[k]
    zf=c['haara'];st,sr=way(c['runko'],845,zf);B=[way(a,zf,h) for a,h in zip(c['haarat'],c.get('katko',[None,None]))]
    st=soft(st,5);root=np.array(c['tyvi'],float);rr=float(c['r']) # the root: a smooth way from the femoral vessel up to the old course
    top=st[:1];k=need(st[:1],sr[:1]);top=top.copy();top[0,1]=min(top[0,1],k[0]);C=np.vstack([root,top]);l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))];s=np.arange(0,l[-1],1.);A=np.column_stack([PchipInterpolator(l,C[:,a])(s) for a in range(3)])
    P=np.vstack([A,st]);r=np.r_[np.linspace(rr,sr[:5].mean(),len(A)),sr];P,r=even(P,r);P=soft(P,8);P=lift(P,r,c.get("fix",8));P,r=even(P,G1(r,4,mode='nearest'));P=soft(P,5)
    ms=[PY.tube(P,np.maximum(r,.3))];J=P[-1];allP=[P]
    for b,(p,q) in enumerate(B):
        q=np.minimum(G1(q,2,mode='nearest'),r[-1]);p=p.copy();d=J-p[0];l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];p+=d*(np.clip(1-l/14,0,1)**2)[:,None]
        q=q+(r[-1]-q[0])*np.clip(1-np.arange(len(q))/10,0,1)**2;p,q=even(np.vstack([P[-4:-1],p]),np.r_[r[-4:-1],q],.8);p=soft(p,2.5);p=lift(p,q,0);e=np.clip(1-np.arange(len(p))[::-1]/18,0,1);e=e*e*(3-2*e);p[:,1]=p[:,1]*(1-e)+(need(p,q)+GAP+.15)*e;g=np.clip(np.arange(len(p))/12,0,1);p[:,1]=p[:,1]*g+np.interp(np.arange(len(p)),[0,12],[P[-4,1],p[min(12,len(p)-1),1]])*(1-g);q[-16:]=np.minimum(q[-16:],np.linspace(max(q[-16],.35),.35,16));g=np.maximum(q,.3);ms[:1]=[PY.tube(*even(np.vstack([P[:-4],p]),np.r_[np.maximum(r[:-4],.3),g]))] if b==0 else ms[:1];ms+=[] if b==0 else [PY.tube(p,g)];allP.append(p)
    M=ms[0]
    for m in ms[1:]:M=M+m
    M=M.to_mesh();Y=np.asarray(M.vert_properties)[:,:3].astype(float);H=np.asarray(M.tri_verts).astype(np.int64)
    if trimesh.Trimesh(Y,H,process=False).volume<0:H=H[:,::-1]
    PY.save(out,i,np.vstack([X0,Y]),np.vstack([F0,H+len(X0)]));f=f'{out}/{i}.json';j=json.load(open(f));j['virhe']=[0,.4];j['W']=paino(np.vstack([X0,Y]),len(X0),j['W'],c);json.dump(j,open(f,'w'))
    for p in allP:
        t=np.diff(p,axis=0);t/=np.linalg.norm(t,axis=1)[:,None];a=np.degrees(np.arccos(np.clip((t[4:]*t[:-4]).sum(1),-1,1)));print('   pituus',len(p),'suurin kulma 4 mm',a.max().round(),p[a.argmax()+2].round(),' matka lihakseen min',np.nanmin(front(p[6:,0],p[6:,2])-p[6:,1]).round(1))

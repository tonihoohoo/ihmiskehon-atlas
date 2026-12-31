"""The shape test of the atlas (testit/muoto.mjs) in numpy: folds and sharp edges of one part."""
import numpy as np
from scipy.spatial import cKDTree as KD
def weld(x0,t):
    _,i1,bk=np.unique(np.round(x0,3),axis=0,return_index=True,return_inverse=True);bk=bk.reshape(-1);f=bk[t];f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])];return i1,bk,f
def pierce(A,B): # edges of A through triangle B, strictly inside
    e=B[:,1]-B[:,0];f=B[:,2]-B[:,0];r=np.zeros(len(A),bool)
    for i in range(3):
        d=A[:,(i+1)%3]-A[:,i];h=np.cross(d,f);q=(e*h).sum(1);ok=abs(q)>1e-12;qq=np.where(ok,q,1);s=A[:,i]-B[:,0];c=np.cross(s,e);u=(s*h).sum(1)/qq;v=(d*c).sum(1)/qq;w=(f*c).sum(1)/qq;E=1e-6;r|=ok&(u>E)&(v>E)&(u+v<1-E)&(w>E)&(w<1-E)
    return r
def folds(v,f):
    q=v[f];n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);k=np.linalg.norm(n,axis=1)>1e-6;f=f[k];q=q[k]
    c=q.mean(1);r=np.linalg.norm(q-c[:,None],axis=2).max(1);out=[]
    o=np.argsort(r);big=np.quantile(r,.98);T=KD(c)
    P=T.query_pairs(2*big,output_type='ndarray');L=np.where(r>big)[0]
    if len(L):
        nb=T.query_ball_point(c[L],r[L]+r.max());P=np.concatenate([P]+[np.stack([np.full(len(j),i),j],1) for i,j in zip(L,nb)]);P=np.unique(np.sort(P,1),axis=0);P=P[P[:,0]!=P[:,1]]
    a,b=P.T;k=np.linalg.norm(c[a]-c[b],axis=1)<r[a]+r[b];a,b=a[k],b[k];lo,hi=q.min(1),q.max(1);k=((lo[a]<=hi[b])&(lo[b]<=hi[a])).all(1);a,b=a[k],b[k]
    sh=(f[a][:,:,None]==f[b][:,None,:]).any((1,2));a,b=a[~sh],b[~sh]
    k=pierce(q[a],q[b])|pierce(q[b],q[a]);return int(k.sum()),np.unique(np.concatenate([f[a[k]].ravel(),f[b[k]].ravel()]))
def edges(f):
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);t=np.tile(np.arange(len(f)),3);s=np.sort(e,1);_,i,n=np.unique(s,axis=0,return_inverse=True,return_counts=True);i=i.reshape(-1);o=np.argsort(i,kind='stable');st=np.cumsum(n)-n;k=n==2;return s[o[st[k]]],t[o[st[k]]],t[o[st[k]+1]]
def sharp(v,f,E=None,cos=np.cos(np.radians(100))):
    e,a,b=E or edges(f);q=v[f];n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None];k=(n[a]*n[b]).sum(1)<cos;e=e[k]
    if not len(e): return 0.,e
    p,r=v[e[:,0]],v[e[:,1]];l=np.linalg.norm(p-r,axis=1);m=np.maximum(1,np.ceil(l/3)).astype(int);i=np.repeat(np.arange(len(e)),m);h=(np.arange(m.sum())-np.repeat(np.cumsum(m)-m,m)+.5)/m[i];z=p[i]+(r-p)[i]*h[:,None];w=(l/m)[i];top=0
    for s in range(8):
        g=np.floor(z/10+np.array([s&1,s>>1&1,s>>2&1])/2).astype(int);_,j=np.unique(g,axis=0,return_inverse=True);top=max(top,np.bincount(j.reshape(-1),w).max())
    return float(top),e
def vol(v,f): q=v[f]-v[0];return abs(np.einsum('ij,ij->i',q[:,0],np.cross(q[:,1],q[:,2])).sum())/6000

# A part made with peilaa.py is lifted softly out of the bones it presses into: RAW=raw/ python3 tyokalut/luut/ulos.py from/ to/ id limit radius bone_id …
# Only places deeper than LIMIT mm move, out along the bone's surface, and the part around them comes along within RADIUS mm, so no dents appear. A coarse part is divided finer first.
# The bones are from the model, nothing is measured from people. Look at the part afterwards alone and beside its bones.
import sys,json,os,numpy as np,igl
from vaista import K,mesh,name
from scipy.spatial import cKDTree
def sd(P,b):
  X,T=mesh(b)[:2];return igl.signed_distance(np.ascontiguousarray(P,float),X.astype(float),T.astype(np.int64),sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0]
def dense(V,F):
  a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]];return np.vstack([V]+[x*a+y*b+(1-x-y)*c for x in(0,.25,.5,.75) for y in(0,.25,.5,.75) if x+y<=1])
src,dst,i,lim,rad=sys.argv[1:6];lim,rad=float(lim),float(rad);bones=sys.argv[6:]
o=json.load(open(f'{src}/{i}.json'));V=np.array(o['V'],float).reshape(-1,3);F=np.array(o['F'],np.int64).reshape(-1,3);r=np.array(o['raw'],np.uint8).reshape(len(V),-1);W=np.array(o['W']).reshape(len(V),-1)
if len(V)<1500:
  n=len(V);E=np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),axis=1);U,q=np.unique(E,axis=0,return_inverse=True);q=q.reshape(3,-1)+n
  F=np.vstack([np.c_[F[:,0],q[0],q[2]],np.c_[F[:,1],q[1],q[0]],np.c_[F[:,2],q[2],q[1]],q.T]);V=np.vstack([V,V[U].mean(1)]);r=np.vstack([r,r[U[:,0]]]);W=np.vstack([W,W[U[:,0]]])
V0=V.copy()
for k in range(12):
  P=dense(V,F);T=np.zeros_like(P);m=0
  for b in bones:
    s=sd(P,b);d=np.maximum(-s-lim,0);m=max(m,d.max());e=.2
    a=np.where(d>0)[0]
    if len(a):
      g=np.stack([sd(P[a]+np.eye(3)[c]*e,b)-sd(P[a]-np.eye(3)[c]*e,b) for c in range(3)],1)/(2*e);g/=np.maximum(np.linalg.norm(g,axis=1),.3)[:,None];T[a]+=g*d[a,None]
  print(k,'yli rajan %.2f'%m)
  if m<.25:break
  a=np.where((T**2).sum(1)>0)[0];t=cKDTree(P[a]);N=t.query_ball_point(V,rad);D=np.zeros_like(V)
  for j,l in enumerate(N):
    if l:
      l=np.array(l);h=(1-(np.linalg.norm(P[a[l]]-V[j],axis=1)/rad)**2)**2;mag=np.linalg.norm(T[a[l]],axis=1);D[j]=((h*mag)[:,None]*T[a[l]]).sum(0)/max((h*mag).sum(),1e-9)*h.max()
  V+=D
G=np.ascontiguousarray(F)
r[:,:6]=np.round((V-K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1,6);r[:,8:11]=np.round(np.nan_to_num(np.array(igl.per_vertex_normals(V,G)))*127).astype(np.int8).view(np.uint8)
o.update(V=V.round(4).ravel().tolist(),F=G.ravel().tolist(),raw=r.ravel().tolist(),W=W.ravel().tolist());os.makedirs(dst,exist_ok=True);json.dump(o,open(f'{dst}/{i}.json','w'));print(name(i),'siirto enintään %.1f mm'%np.linalg.norm(V-V0,axis=1).max())

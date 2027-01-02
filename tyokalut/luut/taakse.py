# A thin sheet gives way backwards, smoothly, so that the vessels and nerves that belong in front of it lie on it (issue 189): RAW=raw/ python3 tyokalut/luut/taakse.py ulos/ side luut putket [mm at most, 6]
# luut and putket are ids with commas: the bones the sheet rests on, and the vessels and nerves in front of it. The move is one smooth field over the sheet, so its thickness stays and no creases come.
# UPPO (1) is how many mm its back may sink into the bone it is fastened to. PIDA="x,y,z:mm:share;…" lets only that share of the move happen near a place.
# Which is in front of which follows general anatomy; nothing is measured from people.
import os,sys,numpy as np,trimesh
from scipy.ndimage import gaussian_filter as G, map_coordinates as MC
from trimesh.ray.ray_pyembree import RayMeshIntersector as R
from vaista import K
import pyorista as PY
out,i,bones,tubes=sys.argv[1:5];MOST=float(sys.argv[5]) if len(sys.argv)>5 else 6
V=K.v(i).astype(float);F=K.f(i).astype(np.int64);m=trimesh.Trimesh(V,F,process=False)
A=m.face_normals*m.area_faces[:,None];n=A[m.face_normals[:,1]<0].sum(0);n/=np.linalg.norm(n)
u=np.cross([0,0,1.],n);u/=np.linalg.norm(u);v=np.cross(n,u);M=np.array([u,v,n]);P=V@M.T;H=.5
lo=P[:,:2].min(0)-6;N=np.ceil((P[:,:2].max(0)+6-lo)/H).astype(int);gx,gy=np.meshgrid(np.arange(N[0]),np.arange(N[1]),indexing='ij');g=np.column_stack([lo[0]+gx.ravel()*H,lo[1]+gy.ravel()*H]);top=P[:,2].max()+60;O=np.column_stack([g,np.full(len(g),top)])@M
def allhits(ids):
    T=trimesh.util.concatenate([trimesh.Trimesh(K.v(x),K.f(x),process=False) for x in ids]);h,r,t=R(T).intersects_location(O,np.tile(-n,(len(O),1)),multiple_hits=True);return h@n,r,T.face_normals[t]@n
hs,rs,ns=allhits([i]);front=np.full(len(g),np.nan);back=front.copy()
for z,r in zip(hs,rs):
    front[r]=np.nanmax([front[r],z]);back[r]=np.nanmin([back[r],z])
ok=np.isfinite(front);hb,rb,nb=allhits(bones.split(','));bone=np.full(len(g),-1e9)
for z,r,q in zip(hb,rb,nb):
    if ok[r] and q>0 and z<front[r]+.5:bone[r]=max(bone[r],z)
need=np.zeros(len(g))
for t in tubes.split(','):
    h,r,q=allhits([t])
    for z,k,w in zip(h,r,q):          # the back side of the tube under the front of the sheet
        if ok[k] and w<0 and front[k]-7<z<front[k]+.2:need[k]=max(need[k],front[k]-z+.25)
from scipy.ndimage import maximum_filter as MF, distance_transform_edt as DT
UPPO=float(os.environ.get('UPPO','1')) # how far the back of the sheet may sink into the bone it is fastened to
S=lambda a:a.reshape(N)
fill=lambda a:(lambda q:a[tuple(q)])(DT(~S(ok),return_distances=False,return_indices=True)) # the values of the rim go on outside
fg,bg=fill(S(np.nan_to_num(front))),fill(S(np.nan_to_num(back)));bo=np.where(S(ok),S(bone),-1e9);bo=fill(MF(bo,size=7))
lim=np.clip(np.minimum(fg-bo-.5,bg-bo+UPPO),0,MOST);need=np.where(S(ok),np.minimum(S(need),lim),0)
print(i,'tarve',np.percentile(need[need>0],[50,90]).round(1))
d=need.copy()
for s_ in(5,4,3.5,3,3,2.5,2.5,2,2,2):
    for _ in range(6):d=np.minimum(np.maximum(G(d,s_/H*.6),need),lim)
for _ in range(12):d=np.minimum(G(d,1.6/H),lim+.35)  # no edges where a limit begins
d=G(d,1.4/H)
at=((P[:,:2]-lo)/H).T;Dv=MC(d,at,order=1,mode='nearest')
import os
for q in filter(None,os.environ.get('PIDA','').split(';')): # "x,y,z:mm:share" there the sheet moves only that share
    c,r,a=q.split(':');h=np.clip(1-np.linalg.norm(V-np.array([float(t) for t in c.split(',')]),axis=1)/float(r),0,1);h=h*h*(3-2*h);Dv=Dv*(1-(1-float(a))*np.minimum(h*1.6,1))
X=V-n*Dv[:,None];print(' siirto',Dv.max().round(1),'keski',Dv.mean().round(2),'taitteita',int((trimesh.Trimesh(X,F,process=False).face_adjacency_angles>1.05).sum()),'ennen',int((m.face_adjacency_angles>1.05).sum()));PY.save(out,i,X,F)

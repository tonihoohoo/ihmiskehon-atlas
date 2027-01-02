# A mostly upright vessel that was drawn with corners gets a smooth course (issue 189): RAW=raw/ python3 tyokalut/luut/oikaise.py ulos/ id z0 z1 sigma ["x,y,z>dx,dy:matka;…"]
# z0 and z1 are the heights between which the course may move, sigma (4-6) how many mm it is smoothed over. The last argument pushes it sideways by (dx, dy) near a height, when the smooth course would press into a neighbour.
# The middle of each level slice is smoothed along the height and the surface follows: the radius, the ends and everything outside the stretch stay. Keep z0 and z1 clear of the joints with other vessels. Not for stretches that lie nearly level.
import sys,os,json,numpy as np,trimesh
from vaista import K
import pyorista as PY
from scipy.ndimage import gaussian_filter1d as G
out,i,z0,z1,s=sys.argv[1:6];z0,z1,s=map(float,(z0,z1,s));os.makedirs(out,exist_ok=True)
V,F=K.v(i).astype(float),K.f(i).astype(np.int64)
for _ in range(60): # only long edges within the stretch are cut in two, on both sides at once: the rest keeps its corners
    e=np.sort(np.stack([F,np.roll(F,-1,1)],2),2);E,k=np.unique(e.reshape(-1,2),axis=0,return_inverse=True);k=k.reshape(-1,3);M=(V[E[:,0]]+V[E[:,1]])/2
    L=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1)
    l=L[k];t=np.zeros(len(E),bool);a=l.argmax(1);c=k[np.arange(len(F)),a];ok=(L>2)&(M[:,2]>z0)&(M[:,2]<z1)
    cnt=np.bincount(c,minlength=len(E));use=np.bincount(k.ravel(),minlength=len(E));t=ok&(cnt==use) # the longest edge of every triangle it belongs to
    if not t.any(): break
    n=np.full(len(E),-1);n[t]=np.arange(t.sum())+len(V);V=np.vstack([V,M[t]]);h=t[c];Y=F[h];a=a[h];r=np.arange(len(Y));A,B,Q=Y[r,a],Y[r,(a+1)%3],Y[r,(a+2)%3];m_=n[c[h]]
    F=np.vstack([F[~h],np.stack([A,m_,Q],1),np.stack([m_,B,Q],1)])
m=trimesh.Trimesh(V,F,process=True);Z=np.arange(z0,z1+.1,1.);C=[]
for z in Z:
    q=m.section([0,0,1],[0,0,z+.013]);P=max(q.discrete,key=lambda a:np.ptp(a,0).sum()) if not C else min((a for a in q.discrete if np.ptp(a,0).sum()>2),key=lambda a:np.linalg.norm(a[:,:2].mean(0)-C[-1]));d=np.linalg.norm(np.diff(P,axis=0),axis=1);C.append(((P[1:]+P[:-1])/2*d[:,None]).sum(0)[:2]/d.sum())
C=np.array(C);S=C
# ends stay: smoothed against the straight line between them
L=C[0]+(C[-1]-C[0])*((Z-z0)/(z1-z0))[:,None];S=L+G(C-L,s,axis=0,mode='constant')
f=np.clip(np.minimum(Z-z0,z1-Z)/12,0,1);f=f*f*(3-2*f);D=(S-C)*f[:,None]
for q in filter(None,(sys.argv[6] if len(sys.argv)>6 else '').split(';')):
    a,b=q.split('>');d,w=b.split(':');c=float(a.split(',')[2]);D+=np.exp(-((Z-c)/float(w))**2)[:,None]*np.array([float(t) for t in d.split(',')])*f[:,None]
X=V.copy()
for k in(0,1):X[:,k]+=np.interp(V[:,2],Z,D[:,k],left=0,right=0)
print('siirto',np.linalg.norm(D,axis=1).max().round(1));PY.save(out,i,X,F);p=f'{out}/{i}.json';j=json.load(open(p));j['virhe']=[0,.4];j['W']=PY.weights(i,V).ravel().tolist();json.dump(j,open(p,'w'))

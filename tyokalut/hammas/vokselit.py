"""The enamel, the dentine and the pulp as voxels of 0.1 mm, upright: x mesial, y towards the crown, z to the cheek. python3 vokselit.py <working folder>/"""
import json,sys,numpy as np
from scipy import ndimage as nd
from skimage import measure
J=sys.argv[1]
o={k:(np.array(v['x']).reshape(-1,3),np.array(v['t']).reshape(-1,3)) for k,v in json.load(open(J+'hampaat.json')).items()}
D_,E_,P_=[o[f'hammas_first_molar_lower_{k}_L'][0] for k in('hammasluu','kiille','ydin')]
A=np.vstack([D_,E_]);c=A.mean(0);up=np.linalg.svd(A-c)[2][0];up*=np.sign(up[2])      # the long axis of the tooth
h=(P_-c)@up;q=P_[h<np.percentile(h,30)];q=q-np.outer((q-c)@up,up);md=np.linalg.svd(q-q.mean(0))[2][0];md*=-np.sign(md[1]) # from one root to the other, forward
B=np.stack([md,up,np.cross(up,md)])
H=.1; lo=np.array([-9,-21,-9.]); N=np.array([181,300,181])
def fill(k):
    x,t=o[f'hammas_first_molar_lower_{k}_L'];y=((x-c)@B.T-lo)/H+1e-4*np.pi
    cnt=np.zeros(tuple(N),np.int32)
    for q in y[t]:
        a,b,d=q[:,:2];D=(b[0]-a[0])*(d[1]-a[1])-(d[0]-a[0])*(b[1]-a[1])
        if abs(D)<1e-12:continue
        i0,j0=np.maximum(np.ceil(q[:,:2].min(0)),0).astype(int);i1,j1=np.floor(q[:,:2].max(0)).astype(int)
        if i1<i0 or j1<j0:continue
        I,J=np.meshgrid(np.arange(i0,i1+1),np.arange(j0,j1+1),indexing='ij');X=I-a[0];Y=J-a[1]
        u=(X*(d[1]-a[1])-Y*(d[0]-a[0]))/D;v=(Y*(b[0]-a[0])-X*(b[1]-a[1]))/D;m=(u>=0)&(v>=0)&(u+v<=1)
        z=q[0,2]+u*(q[1,2]-q[0,2])+v*(q[2,2]-q[0,2]);kk=np.ceil(z[m]).astype(int).clip(0,N[2]-1)
        np.add.at(cnt,(I[m],J[m],kk),1)
    return np.cumsum(cnt,2)%2==1
R={k:fill(k) for k in('kiille','hammasluu','ydin')}
for k,v in R.items():print(k,v.sum()*H**3,'mm3',measure.label(v).max(), v[:,:,-1].sum())
pulp=R['ydin'];R['hammasluu']|=nd.binary_fill_holes(R['hammasluu']|pulp)
np.savez_compressed(J+'vokselit.npz',**R)

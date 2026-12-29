import sys
from korjaa import *
import korjaa
ids=[i for i in K.P if S(i) in TUBE or S(i) in('muscle','bone','cart','endo')];M={i:weld(i) for i in ids if weld(i)[0][:,2].max()>1380 and weld(i)[0][:,2].min()<1450 or i in('Z52c8b','Zedd50')}
f=dict(np.load(sys.argv[1]));N={i:(M[i][0]+f[i],M[i][1]) if i in f else M[i] for i in M}
for i,p,r,k in LESS:
    if k==0:f[i]=f[i]*(1-np.exp(-(np.linalg.norm(M[i][0]-p,axis=1)/r)**2))[:,None]
sk=weld('FMA7163') # a little deeper than at the beginning
for i,p,r,a in [('Zedd50',(-59,-141,551),25,1.),('Zedd50',(-86,-152,587),25,1.),('Zedd50',(-38,-129,650),22,1.)]:
    X=np.ascontiguousarray(M[i][0]+f[i]);d2,_,c=igl.point_mesh_squared_distance(X,*sk);w=np.exp(-(np.linalg.norm(M[i][0]-p,axis=1)/r)**2);n=((X-c)/np.sqrt(d2)[:,None]*w[:,None]).sum(0);n/=np.linalg.norm(n);print(i,n.round(2),np.sqrt(d2[w>.5]).min().round(1));f[i]=f[i]+n*(a*w)[:,None]
K.P={i:p for i,p in K.P.items() if i=='imu_kaula_R' or not i.startswith('imu_')}
for l,(V,F,u) in nodes(M,N,weld('FMA7163')).items():print(l);f[l]=u
np.savez(sys.argv[2],**f)

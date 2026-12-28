# volumes at 2.5 mm: part in each voxel (-1 none), inside skin
from r import *
SK=idx['FMA7163'];FA=[i for i,p in enumerate(P) if p['s']=='fat'];h=2.5;lo=np.floor(BB[SK][0]/h-2)*h;hi=np.ceil(BB[SK][1]/h+2)*h;n=((hi-lo)/h).astype(int)
part=np.full((n[2],n[1],n[0]),-1,'i2');sk=np.zeros((n[2],n[1],n[0]),bool)
for k in range(n[2]):
    z=lo[2]+(k+.5)*h+.013
    r=cut(z,lo[0],hi[0],lo[1],hi[1],s=1/h);N=r['N']
    s=(N==SK).any(-1);N=np.where((N==SK)|np.isin(N,FA),-1,N);part[k]=N.max(-1)[::-1];sk[k]=s[::-1]
np.savez_compressed('tila3d.npz',part=part,sk=sk,lo=lo,h=h);print(n,sk.sum()*h**3/1e6,'l',(sk&(part<0)).sum()*h**3/1e6)

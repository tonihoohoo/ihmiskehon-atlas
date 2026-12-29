import sys
from ratk import *
import korjaa
M,tub,sol=prepare();tip,comp=tips(M,tub);N=dict(M)
for i,u in np.load('/tmp/ty/vali.npz').items():N[i]=(M[i][0]+u,M[i][1])
print('luettu',flush=True)
N=korjaa.run(M,N,tub,tip,comp)
np.savez(sys.argv[1],**{i:N[i][0]-M[i][0] for i in N if np.abs(N[i][0]-M[i][0]).max()>.1})
B=find({k:N[k] for k in M if not k.startswith('imu_')},tub,sol,tip,comp);f=[o for o in B if fault(o)];print('jälkeen',len(f),'yli 3 mm',sum(o['d']>3 for o in f),'pituus',round(sum(o['len'] for o in f)))
for o in sorted(f,key=lambda o:-o['d'])[:30]:print('  ',L(o['v'])[:34],o['v'][-5:],'|',L(o['q'])[:36],'|',round(o['d'],1),round(o['len']),o['p'].astype(int).tolist())

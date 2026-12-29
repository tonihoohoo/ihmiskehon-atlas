"""The last smoothing along the tubes, then the face: python3 valivaihe.py siirto.npz lopullinen.npz"""
import sys
from ratk import *
import kasvot,korjaa
M,tub,sol=prepare();tip,comp=tips(M,tub);N=dict(M)
for i,u in np.load(sys.argv[1]).items():
    if i in M and np.abs(u).max()>.15:
        N[i]=(M[i][0]+u,M[i][1])
        if not re.search(STAY,L(i)):
            ring(M,i);v=u
            for f in([1.6,1.2] if re.search('N. medianus',L(i)) else [.45]):v=along(M,i,v,f)
            N[i]=(M[i][0]+v,M[i][1])
N=join(M,N,tub);N=kasvot.run(M,N);np.savez('/tmp/ty/vali.npz',**{i:N[i][0]-M[i][0] for i in M if N[i][0] is not M[i][0]});
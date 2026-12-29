import sys
from luok import *
M,tub,sol=prepare();tip,comp=tips(M,tub);R=[('main',{})]+[(p,dict(np.load(p))) for p in sys.argv[1:]]
for nm,f in R:
    N={i:(M[i][0]+f[i],M[i][1]) if i in f else M[i] for i in M};B=find(N,tub,sol,tip,comp);F=[o for o in B if fault(o)];print('##',nm,len(F),'yli 3 mm',sum(o['d']>3 for o in F),'pituus',round(sum(o['len'] for o in F)))
    for o in B:
        if 'jugularis interna' in L(o['v']) and o['d']>.8 and o['p'][2]<1450:print('   ijv',o['v'],L(o['q'])[:30],round(o['d'],1),round(o['len']),o['p'].astype(int).tolist())
    if nm!='main':
        for o in sorted(F,key=lambda o:-o['d'])[:32]:print('  ',L(o['v'])[:34],o['v'][-5:],'|',L(o['q'])[:36],'|',round(o['d'],1),round(o['len']),o['p'].astype(int).tolist())

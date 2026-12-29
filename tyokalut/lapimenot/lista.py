from luok import *
M,tub,sol=prepare();tip,comp=tips(M,tub);F=[o for o in find(M,tub,sol,tip,comp) if fault(o)];print(len(F),sum(o['d']>3 for o in F));sk=weld('FMA7163')
for o in sorted(F,key=lambda o:-o['d'])[:45]:
    s=np.sqrt(igl.point_mesh_squared_distance(o['p'][None],*sk)[0][0]);print(o['v'][-5:],L(o['v'])[:32],'|',L(o['q'])[:34],'|',round(o['d'],1),round(o['len']),o['p'].astype(int).tolist(),'iho',round(s))

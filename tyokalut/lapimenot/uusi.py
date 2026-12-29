"""Takes away the faults that the moves themselves made: a tube that went into a part where it was not at the beginning is pushed out again; what does not come out goes back towards its old place. python3 uusi.py siirto.npz lopullinen.npz
With the word syvat after them the deepest old faults are pushed out in the same way."""
import sys
from korjaa import *
import korjaa
TARGET=set()
def table(M,U,tub,sol,D0=None):
    """depth of every point of the moved tubes in the parts around: {(tube, part): (points, depth)}"""
    B={q:(M[q][0].min(0),M[q][0].max(0)) for q in sol}
    def one(i):
        X=M[i][0]+U[i];r={};lo,hi=X.min(0),X.max(0)
        for q in sol:
            if (B[q][0]>hi).any() or (B[q][1]<lo).any():continue
            k=np.flatnonzero(((X>B[q][0])&(X<B[q][1])).all(1))
            if not len(k):continue
            k=k[igl.fast_winding_number(*M[q],np.ascontiguousarray(X[k]))>.5]
            if len(k):d2,_,c=igl.point_mesh_squared_distance(np.ascontiguousarray(X[k]),*M[q]);r[i,q]=(k,np.sqrt(d2),c-X[k])
        return r
    out={}
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(one,tub):out.update(r)
    return out
def worse(T,T0,n,lim=.6):
    """points that are deeper than at the beginning"""
    r={}
    for (i,q),(k,d,g) in T.items():
        if re.search('articulare genus',L(i)) and re.search('adductor magnus',L(q)) or re.search('jugularis interna',L(i)) and re.search('omohyoid',L(q)):continue # the way of the descending genicular artery; the omohyoid is lifted by lihas.py
        z=np.zeros(n[i])
        if (i,q) in T0:z[T0[i,q][0]]=T0[i,q][1]
        # against the deepest old place nearby, not only the same point
        m=d-z[k]
        if len(k) and (m>lim).any() and d.max()>(z.max()+.4 if z.any() and (i,q) not in TARGET else lim):r[i,q]=(k,np.clip(m,0,None),d,g)
    return r
def calm(V,u,v):
    """a place where the push ran away (over 3 mm further than the first move) gets the first move back"""
    k=np.flatnonzero(np.linalg.norm(v,axis=1)>np.linalg.norm(u,axis=1)+3)
    if not len(k):return v
    d,_=cKDTree(V[k]).query(V);w=np.clip((d-6)/18,0,1);w=w*w*(3-2*w);return u+(v-u)*w[:,None]
if __name__=='__main__':
    t=time.time();M,tub,sol=prepare();f=dict(np.load(sys.argv[1]));Z={i:np.zeros_like(M[i][0]) for i in tub};U={i:f[i].copy() if i in f else Z[i].copy() for i in tub};mvd=[i for i in tub if np.abs(U[i]).max()>.15];n={i:len(M[i][0]) for i in tub}
    for q in sol:
        if q in f:M[q]=(M[q][0]+f[q],M[q][1])
    T0=table(M,Z,mvd,sol);TARGET=set()
    if 'syvat' in sys.argv:
        tip,cp=tips(M,tub);F=[o for o in find(M,tub,sol,tip,cp) if fault(o) and o['d']>1.8];TARGET={(o['v'],o['q']) for o in F};mvd=sorted({o['v'] for o in F});T0=table(M,Z,mvd,sol)
        for i,q in TARGET: # only the wrong place itself has to become free, not the ends and known ways of the same part
            bad=np.unique(np.concatenate([o['k'] for o in F if (o['v'],o['q'])==(i,q)]));k,d,g=T0[i,q];T0[i,q]=(k,np.where(np.isin(k,bad),0,d),g)
        print('kohteita',len(F))
    print('alku',round(time.time()-t));act=mvd;comp=None
    for i in mvd:ring(M,i)
    hard=lambda q:S(q) in('bone','cart') or S(q) not in('muscle',)
    A={i:coo_matrix((np.ones(len(M[i][1])*2),(np.r_[M[i][1][:,0],M[i][1][:,1]],np.r_[M[i][1][:,1],M[i][1][:,2]])),shape=(n[i],)*2) for i in tub}
    comp={i:(None,*connected_components(A[i],directed=False)[::-1]) for i in tub};un=units(M,tub,comp);con=contacts(M,un);print('liitokset',round(time.time()-t),flush=True)
    SK=weld('FMA7163');T=table(M,U,mvd,sol)
    for r in range(9):
        W=worse(T,T0,n);bad=sorted({i for i,_ in W});print(r,'uusia kohtia',len(W),'syvin',round(max([w[2].max() for w in W.values()],default=0),1),round(time.time()-t),flush=True)
        if not W:break
        for i in bad:
            g=np.zeros_like(U[i]);w=np.zeros(n[i])
            for (a,q),(k,m,d,e) in W.items():
                if a!=i:continue
                h=1. if hard(q) else .8;s=np.clip(m/np.maximum(d,1e-6),0,1)*(d+.3)/np.maximum(d,.05)*h;b=s>w[k]*0;g[k]+=e*s[:,None];w[k]+=1
            if r<5:
                k=np.flatnonzero(w);g[k]/=np.maximum(w[k],1)[:,None];v=along(M,i,ring(M,i)@g,.45);num=(g[k]**2).sum();den=max((v[k]*g[k]).sum(),1e-9);U[i]=U[i]+v*min(num/den,2.2)*.9
            else: # back towards the old place
                k=np.concatenate([w_[0][w_[1]>.4] for (a,q),w_ in W.items() if a==i]) if any(a==i for a,_ in W) else []
                if len(k):d,_=cKDTree(M[i][0][k]).query(M[i][0],distance_upper_bound=40);U[i]=U[i]*(1-.55*np.where(np.isfinite(d),np.exp(-(np.minimum(d,99)/11)**2),0))[:,None]
        b4={i:U[i].copy() for i in tub}
        if TARGET:korjaa.DEP.clear();korjaa.skinkeep(M,U,mvd,SK)
        stick(M,U,un,con)
        ch=[i for i in tub if i in bad or np.abs(U[i]-b4[i]).max()>.05];mvd=sorted(set(mvd)|set(ch))
        for i in ch:
            if i not in RING:ring(M,i)
        T0.update(table(M,Z,[i for i in ch if not any(a==i for a,_ in T0)],sol));T={k:v for k,v in T.items() if k[0] not in ch};T.update(table(M,U,ch,sol))
    W=worse(T,T0,n);print('jäi',len(W))
    for (i,q),(k,m,d,e) in sorted(W.items(),key=lambda w:-w[1][2].max())[:40]:j=d.argmax();print('  ',L(i)[:30],i[-5:],'|',L(q)[:36],round(d.max(),1),(M[i][0]+U[i])[k[j]].astype(int).tolist())
    for i in tub:
        U[i]=calm(M[i][0],f.get(i,Z[i]),U[i])
        if np.abs(U[i]).max()>.1:f[i]=U[i]
        elif i in f:del f[i]
    np.savez(sys.argv[2],**f)

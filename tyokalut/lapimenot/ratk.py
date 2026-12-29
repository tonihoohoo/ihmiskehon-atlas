import sys,json,time,numpy as np,igl
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from concurrent.futures import ThreadPoolExecutor
from luok import *
GAP=.6;SOFT=1.6
def solve(zlo,zhi,xmin,xmax,start=None,iters=45,sig=3.5,verbose=1,base=None,tubes=False):
    """moves the tubes of one region: every point that lies in a part it has no business in is pushed out, and the push is smoothed in space, so that neighbours, branches and joints follow and nothing folds"""
    M,tub,sol=prepare();M=start or M;skip={i for i in tub if re.search(STAY,L(i))};tip,comp=tips(M,tub);O=find(M,tub,sol,tip,comp);w=0
    # points: tube points thinned to 2 mm
    inr=lambda X:(X[:,2]>zlo-25)&(X[:,2]<zhi+25)&(np.abs(X[:,0])>=xmin)&(np.abs(X[:,0])<=xmax)
    P=[];own=[]
    for j,i in enumerate(tub):
        if i in skip:continue
        V=M[i][0];V=V[inr(V)]
        if len(V):
            _,a=np.unique(np.floor(V/2).astype(int),axis=0,return_index=True);P.append(V[a]);own.append(np.full(len(a),j))
    P=np.concatenate(P);own=np.concatenate(own);n=len(P);T=cKDTree(P);print('pisteitä',n)
    D=T.sparse_distance_matrix(T,sig*2.5,output_type='coo_matrix');g=np.exp(-(D.data/sig)**2/2);A=coo_matrix((g,(D.row,D.col)),shape=(n,n)).tocsr()
    W=np.asarray(A.sum(1)).ravel();fade=np.clip(np.minimum(P[:,2]-(zlo-20),zhi+20-P[:,2])/20,0,1)
    # which part pushes which point: not where the tube ends in it, nor where it passes for a reason
    ex={}
    for o in O:
        if o['end']:ex.setdefault((o['v'],o['q']),[]).append(M[o['v']][0][o['k']])
    solid=[q for q in sol if (M[q][0][:,2].max()>zlo-20) and (M[q][0][:,2].min()<zhi+20)];mask={};ok={(i,q):allowed(i,q) for i in tub for q in solid}
    skin=weld('FMA7163')
    for q in solid:
        lo,hi=M[q][0].min(0)-20,M[q][0].max(0)+20;k=np.flatnonzero(((P>lo)&(P<hi)).all(1)&(fade>0));use=np.ones(len(k),bool)
        for j in np.unique(own[k]):
            i=tub[j];m=own[k]==j
            if ok[i,q]:use[m]=False
            elif np.any(hiatus(i,q,P[k[m],2])):use[np.flatnonzero(m)[P[k[m],2]<576]]=False
            elif (i,q) in ex:d,_=cKDTree(np.concatenate(ex[i,q])).query(P[k[m]]);use[np.flatnonzero(m)[d<5]]=False
        if use.any():mask[q]=k[use]
    half=set()
    P0=P
    if base:
        P0=np.concatenate([base[i][0][inr(M[i][0])][np.unique(np.floor(M[i][0][inr(M[i][0])]/2).astype(int),axis=0,return_index=True)[1]] for i in tub if i not in skip and inr(M[i][0]).any()])
    if tubes: # tubes keep out of each other too, where they were apart at the beginning
        for q in tub:
            V,F=M[q]
            if q in skip or np.linalg.norm(V-base[q][0],axis=1).max()<1.5:continue
            lo,hi=V.min(0)-6,V.max(0)+6;k=np.flatnonzero(((P>lo)&(P<hi)).all(1)&(fade>0)&(own!=tub.index(q)))
            if not len(k):continue
            V0,F0=base[q];X=np.ascontiguousarray(P0[k]);d=np.sqrt(np.maximum(igl.point_mesh_squared_distance(X,V0,F0)[0],0));ins=igl.fast_winding_number(V0,F0,X)>.5;k=k[~ins&(d>.4)]
            if len(k):mask[q]=k;half.add(q)
    d,_,c=igl.point_mesh_squared_distance(np.ascontiguousarray(P),*skin);INW=(P-c)/np.maximum(np.sqrt(d),1e-6)[:,None];deep=np.array([not re.search(SKINNY,L(i)) for i in tub])[own]
    U=np.zeros_like(P);last={q:(np.zeros((len(k),3)),np.full(len(k),9.)) for q,k in mask.items()}
    def push(q):
        k=mask[q];X=P[k]+U[k];V,F=M[q];u0,s0=last[q];b=(s0+np.linalg.norm(U[k]-u0,axis=1)>-GAP)&((X>V.min(0)-GAP)&(X<V.max(0)+GAP)).all(1);kb=np.flatnonzero(b);k=k[b];X=np.ascontiguousarray(X[b])
        if not len(k):return None
        d,_,c=igl.point_mesh_squared_distance(X,V,F);d=np.sqrt(np.maximum(d,0));ins=igl.fast_winding_number(V,F,X)>.5;s=np.where(ins,d,-d);u0[kb]=U[k];s0[kb]=s;m=s>-GAP
        if not m.any():return None
        k,X,c,d,s,ins=k[m],X[m],c[m],d[m],s[m],ins[m];r=(c-X)/np.maximum(d,.05)[:,None]*np.where(ins,1,-1)[:,None];
        if q not in half and re.search(SHEET,L(q)):
            j=ins&deep[k];r[j]=INW[k[j]]
        return k,r*(s+(.2 if q in half else GAP)).clip(0)[:,None]*(.6 if q in half else 1),(s if q not in half else s*0)
    t=time.time()
    for it in range(iters):
        G=np.zeros_like(P);big=np.zeros(n);worst=np.zeros(n)
        with ThreadPoolExecutor(4) as pool:R=list(pool.map(push,mask))
        for r in R:
            if r:np.add.at(G,r[0],r[1]);np.maximum.at(worst,r[0],r[2])
        if it%3==0 or it>iters-4: # stay under the skin, as deep as at the beginning or 2 mm
            X=np.ascontiguousarray(P+U);d,_,c=igl.point_mesh_squared_distance(X,*skin);d=np.sqrt(d);near=np.flatnonzero(d<2.5)
            if len(near):
                out=igl.fast_winding_number(*skin,X[near])<.5;sd=np.where(out,-d[near],d[near]);d0=np.sqrt(igl.point_mesh_squared_distance(np.ascontiguousarray(P0[near]),*skin)[0]);lack=np.clip(np.minimum(d0*.8,2.)-sd,0,4);n0=(X[near]-c[near])/np.maximum(d[near],.05)[:,None]*np.where(out,-1,1)[:,None];G[near]=np.where((lack>0)[:,None],n0*lack[:,None]*1.5+G[near]*.3,G[near])
        far=np.linalg.norm(P+U-P0,axis=1);G-=(P+U-P0)*(np.clip(far-11,0,4)/12)[:,None] # nothing wanders far from its place
        mv=(np.abs(G).sum(1)>0).astype(float);pushw=np.asarray(A@mv).ravel()
        g=np.asarray(A@G)/(W*.35+pushw*.65+1e-9)[:,None]*fade[:,None];l=np.linalg.norm(g,axis=1);U+=g*np.minimum(1,1.5/np.maximum(l,1e-9))[:,None]*.8
        near=np.asarray(A@U)/W[:,None];dev=np.linalg.norm(near-U,axis=1);U+=np.clip(dev/SOFT,.06,.7)[:,None]*(near-U)
        if verbose and it%10==9:print(it,'sisällä >1.5:',int((worst>1.5).sum()),'>4:',int((worst>4).sum()),'siirto max',round(np.linalg.norm(U,axis=1).max(),1),round(time.time()-t),flush=True)
    return M,tub,sol,tip,O,P,own,U,A,W
RING={};RAD={};CEN={}
def ring(M,i):
    """for each point of a tube the points of the same ring, so that a ring moves as one piece and the tube keeps its thickness"""
    if i in RING:return RING[i]
    import trimesh
    V,F=M[i];m=trimesh.Trimesh(V,F,process=False);n=np.asarray(m.vertex_normals);ray=trimesh.ray.ray_pyembree.RayMeshIntersector(m);r=np.full(len(V),1.)
    p,a,_=ray.intersects_location(V-n*.05,-n,multiple_hits=False)
    if len(a):r[a]=np.clip(np.linalg.norm(p-V[a],axis=1)/2,.4,8)
    T=cKDTree(V);near=T.query_ball_point(V,3*np.maximum(r,1));r=np.array([np.median(r[k]) for k in near]);c=V-n*r[:,None];RAD[i]=r;CEN[i]=c;q=T.query_ball_point(c,1.35*r+.3)
    row=np.repeat(np.arange(len(V)),[len(x) for x in q]);col=np.concatenate([np.asarray(x,int) for x in q]);A=coo_matrix((np.ones(len(row)),(row,col)),shape=(len(V),)*2).tocsr()+coo_matrix((np.ones(len(V)),(np.arange(len(V)),)*2),shape=(len(V),)*2).tocsr()
    RING[i]=A.multiply(1/np.asarray(A.sum(1))).tocsr();return RING[i]
def apply(M,tub,P,own,U,sig=2.5):
    T=cKDTree(P);N={i:M[i] for i in M};mvd={}
    for i in tub:
        if re.search(STAY,L(i)):continue
        V,F=M[i];d,k=T.query(V,k=12,distance_upper_bound=9);w=np.where(np.isfinite(d),np.exp(-(np.minimum(d,99)/sig)**2/2),0);s=w.sum(1);k=np.where(k==len(P),0,k);u=(U[k]*w[:,:,None]).sum(1)/np.maximum(s,1e-9)[:,None];u[s<1e-6]=0
        if np.linalg.norm(u,axis=1).max()>.15:R=ring(M,i);u=along(M,i,R@u)
        if np.linalg.norm(u,axis=1).max()>.15:N[i]=(V+u,F);mvd[i]=u
    for i in mvd:N[i]=(M[i][0]+mvd[i],M[i][1])
    return join(M,N,tub),mvd
def join(M,N,tub):
    N=dict(N);mvd={i:N[i][0]-M[i][0] for i in tub if N[i][0] is not M[i][0] and i in RAD};big=sorted(mvd,key=lambda i:-np.median(RAD[i])) # a branch stays on its trunk
    for a,i in enumerate(big):
        V=M[i][0];u=mvd[i];num=np.zeros_like(u);den=np.zeros(len(V))
        for j in big[:a]:
            if S(j)!=S(i) or (M[j][0].min(0)>V.max(0)+1).any() or (M[j][0].max(0)<V.min(0)-1).any():continue
            TJ=cKDTree(M[j][0]);d,k=TJ.query(V,distance_upper_bound=1.5);t=np.flatnonzero(np.isfinite(d))
            if not len(t):continue
            e,h=cKDTree(V[t]).query(V,distance_upper_bound=24);m=np.isfinite(e);w=np.exp(-(e[m]/9)**2/2);num[m]+=w[:,None]*(mvd[j][k[t[h[m]]]]-u[t[h[m]]]);den[m]+=w*0+1
        m=den>0;u[m]+=num[m]/den[m][:,None];N[i]=(V+u,M[i][1])
    return N
def along(M,i,u,f=1.):
    """smooths the move along the tube, the more the thicker the tube is: a big vessel bends gently"""
    from scipy.sparse.csgraph import dijkstra
    if (i,f) not in WIDE:
        V,F=M[i];n=len(V);_,k=np.unique(np.floor(CEN[i]/1.6).astype(int),axis=0,return_index=True);T=cKDTree(CEN[i][k]);sg=f*(2.2*RAD[i]+2.5);row=[];col=[];val=[]
        E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]];_,c=connected_components(coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n)),directed=False)
        for a,q in enumerate(T.query_ball_point(CEN[i],2.5*sg)):
            q=k[np.asarray(q,int)];q=q[c[q]==c[a]];q=q if len(q) else np.array([a]);w=np.exp(-(np.linalg.norm(CEN[i][q]-CEN[i][a],axis=1)/sg[a])**2/2)+1e-9;row.append(np.full(len(q),a));col.append(q);val.append(w/w.sum())
        WIDE[i,f]=coo_matrix((np.concatenate(val),(np.concatenate(row),np.concatenate(col))),shape=(n,n)).tocsr()
    return WIDE[i,f]@u
WIDE={}
if __name__=='__main__':
    R={'saari':(100,400,0,400),'polvi':(380,530,0,400),'kaikki':(-100,1440,0,900),'reisi':(500,800,0,400)}[sys.argv[1]]
    M,tub,sol=prepare();tip,comp=tips(M,tub);O=find(M,tub,sol,tip,comp)
    if 'jatka' in sys.argv:
        N=dict(M)
        for i,u in np.load('/tmp/ty/kaikki.npz').items():N[i]=(M[i][0]+u,M[i][1])
    else:
        P,own,U=solve(*R,iters=18)[5:8];N,_=apply(M,tub,P,own,U);P,own,U=solve(*R,start=N,iters=18,base=M)[5:8];N,_=apply(N,tub,P,own,U)
    for t in range(4):
        P,own,U=solve(*R,start=N,iters=9 if t<3 else 6,sig=3.,base=M,tubes=True)[5:8];N,_=apply(N,tub,P,own,U,2.2)
        for i in tub:
            u=N[i][0]-M[i][0]
            if t<3 and np.abs(u).max()>.15 and not re.search(STAY,L(i)):
                if i not in CEN:ring(M,i)
                N[i]=(M[i][0]+along(M,i,u,.6),M[i][1])
        N=join(M,N,tub)
    mv={i:N[i][0]-M[i][0] for i in tub if np.abs(N[i][0]-M[i][0]).max()>.15}
    print('ratkaistu');np.savez('/tmp/ty/%s.npz'%(sys.argv[1]+('_j' if 'jatka' in sys.argv else '')),**mv)
    _,comp=tips(M,tub);O2=find(N,tub,sol,tip,comp);inz=lambda o:R[0]<=o['p'][2]<R[1]
    for nm,Q in(('ennen',O),('jälkeen',O2)):
        f=[o for o in Q if fault(o) and inz(o)];print(nm,len(f),'yli 3 mm',sum(o['d']>3 for o in f),'pituus',round(sum(o['len'] for o in f)))
    for o in sorted(f,key=lambda o:-o['d'])[:70]:print('  ',L(o['v'])[:34],o['v'][-5:],'|',L(o['q'])[:36],'|',round(o['d'],1),round(o['len']),o['p'].astype(int).tolist())

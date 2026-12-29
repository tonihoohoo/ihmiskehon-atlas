"""After the moves: loose ends back on their trunks, skin kept over the tubes, lymph nodes out of the moved vessels"""
from ratk import *
def units(M,tub,comp):
    r=[]
    for i in tub:
        A,c,n=comp[i];F=M[i][1]
        for k in range(n):
            v=np.flatnonzero(c==k);m=np.full(len(c),-1);m[v]=np.arange(len(v));f=m[F[c[F[:,0]]==k]]
            if len(f):r.append((i,v,f,size(M[i][0][v],f)))
    return sorted(r,key=lambda x:-x[3])
def size(X,f):
    """thickness of a piece: the thinner one follows the thicker one"""
    a,b,c=(X[f[:,e]] for e in range(3));ar=np.linalg.norm(np.cross(b-a,c-a),axis=1).sum()/2;vo=abs(np.einsum('ij,ij->i',a-X.mean(0),np.cross(b-X.mean(0),c-X.mean(0))).sum())/6
    return 2*vo/max(ar,1e-9)*min(1,np.linalg.norm(np.ptp(X,axis=0))/30)
def contacts(M,un,tol=1.45):
    """for every piece the places where it touches a bigger piece of the same kind: own point, triangle and weights there"""
    B=[(M[i][0][v].min(0)-2,M[i][0][v].max(0)+2) for i,v,_,_ in un]
    def one(a):
        i,v,f,_=un[a];X=M[i][0][v];r=[]
        for b in range(a):
            j,w,g,_=un[b]
            if S(j)!=S(i) or (B[b][0]>B[a][1]).any() or (B[b][1]<B[a][0]).any():continue
            k=np.flatnonzero(((X>B[b][0])&(X<B[b][1])).all(1))
            if len(k):
                Y=M[j][0][w];d,t,c=igl.point_mesh_squared_distance(np.ascontiguousarray(X[k]),Y,g);m=d<tol*tol
                if m.any():
                    q=[np.ascontiguousarray(Y[g[t[m],e]]) for e in range(3)];bc=igl.barycentric_coordinates(np.ascontiguousarray(c[m]),*q);r.append((k[m],b,g[t[m]],bc));continue
            k=np.flatnonzero(((M[j][0][w]>B[a][0])&(M[j][0][w]<B[a][1])).all(1)) # a long triangle of this piece may be what touches
            if len(k):
                d,t,_=igl.point_mesh_squared_distance(np.ascontiguousarray(M[j][0][w][k]),X,f);m=d<tol*tol
                if m.any():r.append((f[t[m],0],b,np.repeat(k[m][:,None],3,1),np.full((m.sum(),3),1/3)))
        return r
    with ThreadPoolExecutor(4) as ex:return list(ex.map(one,range(len(un))))
def stick(M,U,un,con):
    n=0
    for a,(i,v,f,_) in enumerate(un):
        X=M[i][0][v];u=U[i][v];num=np.zeros_like(u);den=np.zeros(len(v))
        for k,b,t,bc in con[a]:
            j,w,_,_=un[b];want=(U[j][w][t]*bc[:,:,None]).sum(1);e=want-u[k]
            if np.linalg.norm(e,axis=1).max()<.25:continue
            d,h=cKDTree(X[k]).query(X,k=min(6,len(k)),distance_upper_bound=30,workers=4);d=d.reshape(len(X),-1);h=h.reshape(len(X),-1);fin=np.isfinite(d);g=np.where(fin,np.exp(-(np.where(fin,d,0)/9)**2/2),0);h=np.where(fin,h,0);g1=g/np.maximum(g.sum(1),1e-12)[:,None];s=g.max(1);num+=(e[h]*g1[:,:,None]).sum(1)*(s*s)[:,None];den+=s;n+=1
        U[i][v]=u+num/np.maximum(den,1e-9)[:,None]
    return n
DEP={}
def skinkeep(M,U,tub,sk,lim=4.5):
    """no tube comes nearer to the skin than 4.5 mm, or than it was"""
    if not DEP: # depth at the beginning, only where the skin is near
        T=cKDTree(sk[0]);al=[i for i in tub if np.abs(U[i]).max()>.15];X=np.concatenate([M[i][0] for i in al]);d,_=T.query(X,workers=4);e=np.full(len(X),99.);k=np.flatnonzero(d<26);Y=np.ascontiguousarray(X[k]);q=np.sqrt(igl.point_mesh_squared_distance(Y,*sk)[0]);e[k]=np.where(igl.fast_winding_number(*sk,Y)<.5,-q,q);o=0
        for i in al:n=len(M[i][0]);DEP[i]=e[o:o+n];o+=n
    S1=[];kk={}
    for i in DEP:
        l=np.linalg.norm(U[i],axis=1);k=np.flatnonzero((l>.1)&(M[i][0][:,2]<1400)&(DEP[i]-l<lim))
        if len(k):kk[i]=k;S1.append(M[i][0][k]+U[i][k])
    if not S1:return 0
    Z=np.ascontiguousarray(np.concatenate(S1));d,_,c=igl.point_mesh_squared_distance(Z,*sk);d=np.sqrt(d);out=igl.fast_winding_number(*sk,Z)<.5;n=(Z-c)/np.maximum(d,.05)[:,None]*np.where(out,-1,1)[:,None];sd=np.where(out,-d,d);o=0;c0=0
    for i,k in kk.items():
        s=slice(o,o+len(k));o+=len(k);lack=np.clip(np.minimum(DEP[i][k],lim)-sd[s],0,6)
        if lack.max()<.15:continue
        g=np.zeros_like(U[i]);g[k]=n[s]*lack[:,None];g=along(M,i,ring(M,i)@g,.45);p=(lack**2).sum()/max(((g[k]*n[s]).sum(1)*lack).sum(),1e-9);U[i]=U[i]+g*min(p,2.);c0+=1
    return c0
def nodes(M,N,sk):
    """a lymph node that ended up in a moved vessel or muscle is moved out of it as one piece"""
    R={};mv=[i for i in N if N[i][0] is not M[i][0] and np.abs(N[i][0]-M[i][0]).max()>.1];oth=[i for i in M]
    for l in (i for i in K.P if i.startswith('imu_') and K.P[i]['v']):
        V,F=weld(l);A=coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(V),)*2);n,c=connected_components(A,directed=False);u=np.zeros_like(V)
        for k in range(n):
            q=np.flatnonzero(c==k);X=np.r_[V[q],V[q].mean(0)[None]]
            def inside(P,D,tol=.0):
                r=[]
                for i in D:
                    Y=N[i][0]
                    if (Y.min(0)>P.max(0)).any() or (Y.max(0)<P.min(0)).any():continue
                    w=igl.fast_winding_number(Y,N[i][1],np.ascontiguousarray(P))>.5
                    if w.mean()>tol:r.append((i,w))
                return r
            near=[i for i in oth if not((N[i][0].min(0)>X.max(0)+9).any() or (N[i][0].max(0)<X.min(0)-9).any())]
            if not [1 for i,w in inside(X,[i for i in near if i in mv]) if w.mean()>.04 or w[-1]]:continue
            t=np.zeros(3);best=None
            for it in range(160):
                r=inside(X+t,near);bad=sum(w.mean()**2*10+w[-1] for _,w in r);d,_,cs=igl.point_mesh_squared_distance(np.ascontiguousarray(X+t),*sk);bad+=(np.sqrt(d).min()<.8)
                if best is None or bad+np.linalg.norm(t)*.01<best[0]:best=(bad+np.linalg.norm(t)*.01,t.copy())
                if not r and np.sqrt(d).min()>=.8:break
                g=np.zeros(3)
                for i,w in r:
                    P=np.ascontiguousarray((X+t)[w]);d2,_,cc=igl.point_mesh_squared_distance(P,*N[i]);e=cc-P;j=np.sqrt(d2).argmax();g+=e[j] if w.mean()<.6 else e.mean(0)
                t=t+g*.5+np.random.default_rng(it).normal(0,.12,3) if it<30 else best[1]+np.random.default_rng(it).normal(0,.8,3)
            u[q]+=best[1];print('solmuke',l,V[q].mean(0).astype(int).tolist(),'siirtyi',np.round(best[1],1).tolist(),'jäi',round(best[0],2))
        if np.abs(u).max()>.05:R[l]=(V,F,u)
    return R
# places where the whole move would come through the skin in a movement: (part, place, radius, how much of the move is kept)
LESS=[('Z52c8b',(147,-98,1265),48,.0),('Zedd50',(-38,-129,650),35,.0),('Zedd50',(-59,-141,551),40,.0),('Zedd50',(-86,-152,587),40,.0),('Zd8e79',(-15,-106,718),32,.2),('Zf00f3',(-143,-89,1287),32,.4)]
def run(M,N,tub,tip,comp):
    t=time.time();un=units(M,tub,comp);con=contacts(M,un);sk=weld('FMA7163');U={i:N[i][0]-M[i][0] for i in tub};print('paloja',len(un),'kosketuksia',sum(map(len,con)),round(time.time()-t))
    for i,p,r,f in LESS:U[i]=U[i]*(1-(1-f)*np.exp(-(np.linalg.norm(M[i][0]-p,axis=1)/r)**2))[:,None]
    for i in tub:
        if i in RING:continue
        if np.abs(U[i]).max()>.15:ring(M,i)
    for r in range(5):
        a=skinkeep(M,U,tub,sk) if r<4 else 0;b=stick(M,U,un,con);print('kierros',r,'ihon alle',a,'liitoksia',b,round(time.time()-t),flush=True)
    N=dict(N)
    for i in tub:
        if np.abs(U[i]).max()>.02:N[i]=(M[i][0]+U[i],M[i][1])
    R=nodes(M,N,sk)
    for l,(V,F,u) in R.items():M[l]=(V,F);N[l]=(V+u,F)
    return N

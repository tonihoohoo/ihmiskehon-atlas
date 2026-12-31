"""Smooths the surfaces of the muscles again in their new place and size (testit/muoto.mjs: folds and tears).
OMP_NUM_THREADS=1 python3 suorista.py <work folder> <from> <to> <taso/muoto.json> [id,id...]
The work folder holds x (the original), t, osat.json and omat.json (lihakset = names of the muscles to treat). The original whole surface is bent onto the wanted shape in one smooth movement; where it would crease, the movement stops only there.
About a minute for a muscle, four at a time. Fit the neighbours and the attachments once more after this."""
import sys,json,os,numpy as np,scipy.sparse as sp;from scipy.sparse.linalg import splu;from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from mitta import *
W=sys.argv[1]+'/';M=json.load(open(W+'osat.json'));T=np.fromfile(W+'t','<u4').reshape(-1,3).astype(int);X0=np.fromfile(W+'x').reshape(-1,3);X=np.fromfile(W+sys.argv[2]).reshape(-1,3)
G=set(json.load(open(W+'omat.json'))['lihakset']);LIM=json.load(open(sys.argv[4]))
STEP=float(os.environ.get('STEP','1.5'));TURNS=int(os.environ.get('TURNS','40'));EVEN=float(os.environ.get('EVEN','.02'))
def normals(v,f):
    c=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);n=np.zeros_like(v)
    for j in range(3): np.add.at(n,f[:,j],c)
    return n/np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None],c
def sample(v,f,h=.8):
    q=v[f];a=np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)/2;k=np.ceil(np.sqrt(2*a)/h).astype(int).clip(1,12);n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None];P,N=[],[]
    for c in np.unique(k):
        u=np.array([[(i+1/3)/c,(j+1/3)/c] for i in range(c) for j in range(c-i)]);B=q[k==c];P.append((B[:,None,0]+u[None,:,:1]*(B[:,None,1]-B[:,None,0])+u[None,:,1:]*(B[:,None,2]-B[:,None,0])).reshape(-1,3));N.append(np.repeat(n[k==c],len(u),0))
    return np.concatenate(P),np.concatenate(N)
def solid(v,f,h=.5): # the outer surface of what the wanted, folded surface holds
    from skimage.measure import marching_cubes
    from scipy.ndimage import gaussian_filter
    lo=v.min(0)-3*h+1e-4;S=np.ceil((v.max(0)-lo)/h).astype(int)+3;q=(v[f]-lo)/h;D=np.zeros(S,np.int16);n=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]);sg=np.sign(np.einsum('ij,ij->',q[:,0]-q.mean((0,1)),n))
    a=np.ceil(q[:,:,:2].min(1)).astype(int);b=np.floor(q[:,:,:2].max(1)).astype(int);c=np.maximum(b-a+1,0);k=np.repeat(np.arange(len(q)),c[:,0]*c[:,1]);cnt=c[:,0]*c[:,1];r=np.arange(cnt.sum())-np.repeat(np.cumsum(cnt)-cnt,cnt);i=a[k,0]+r//np.maximum(c[k,1],1);j=a[k,1]+r%np.maximum(c[k,1],1)
    A,B,C=q[k,0],q[k,1],q[k,2];den=(B[:,0]-A[:,0])*(C[:,1]-A[:,1])-(C[:,0]-A[:,0])*(B[:,1]-A[:,1]);ok=abs(den)>1e-12;dd=np.where(ok,den,1);u=((i-A[:,0])*(C[:,1]-A[:,1])-(C[:,0]-A[:,0])*(j-A[:,1]))/dd;w=((B[:,0]-A[:,0])*(j-A[:,1])-(i-A[:,0])*(B[:,1]-A[:,1]))/dd;ok&=(u>=0)&(w>=0)&(u+w<=1)
    z=A[:,2]+u*(B[:,2]-A[:,2])+w*(C[:,2]-A[:,2]);z=np.ceil(z[ok]).astype(int);np.add.at(D,(i[ok],j[ok],z),(-np.sign(den[ok])*sg).astype(np.int16));D=np.cumsum(D,2)
    F=gaussian_filter((D>0).astype(np.float32),.8);p,g,_,_=marching_cubes(F,.5);p=p*h+lo;c=np.cross(p[g[:,1]]-p[g[:,0]],p[g[:,2]]-p[g[:,0]])
    if np.einsum('ij,ij->',p[g[:,0]]-p.mean(0),c)<0: g=g[:,::-1]
    return p,g.astype(int),(D>0).sum()*h**3/1000
def one(m,log=False):
    s=slice(m['v0'],m['v0']+m['v']);i1,bk,f=weld(X0[s],T[m['f0']:m['f0']+m['f']]);v0,v1=X0[s][i1],X[s][i1].copy();n=len(v0);a=LIM.get(m['id'],{});lt=a.get('taite',0)+3;lr=(a['repeama']+7 if 'repeama' in a else 55);E=edges(f)
    # corners of loose bits not in any triangle stay
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]);w=1/np.maximum(np.linalg.norm(v0[e[:,0]]-v0[e[:,1]],axis=1),.3);A=sp.coo_matrix((np.r_[w,w],(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr();deg=np.asarray(A.sum(1)).ravel();deg[deg==0]=1;L=sp.identity(n)-sp.diags(1/deg)@A
    area=np.zeros(n);c=np.linalg.norm(np.cross(v0[f[:,1]]-v0[f[:,0]],v0[f[:,2]]-v0[f[:,0]]),axis=1)/6;[np.add.at(area,f[:,j],c) for j in range(3)];ma=area/area.mean()+.05
    g1,gf,V1=solid(v1,f);P,N=sample(g1,gf);sg=np.sign(np.einsum('ij,ij->',v1[f[:,0]]-v1.mean(0),np.cross(v1[f[:,1]]-v1.mean(0),v1[f[:,2]]-v1.mean(0))));KP=KD(P);PB,NB=P[::4],N[::4]
    LL=lambda lam:(lambda S:S.T@sp.diags(ma)@S)(sp.diags(np.sqrt(lam))@L)
    def score(x): nf,bf=folds(x,f);rr,es=sharp(x,f,E);return max(nf-lt,0)+max(rr-lr,0)*2,nf,rr,bf,es
    U=v1-v0;x=None
    tr=KD(v0);sub=np.random.default_rng(0).choice(n,min(n,900),replace=False)
    def bend(sg): # every place turns, stretches and moves as its neighbourhood does on the average
        d=np.linalg.norm(v0[:,None]-v0[None,sub],axis=2);w=np.exp(-.5*(d/sg)**2)*ma[sub]+1e-9;w/=w.sum(1)[:,None];c0=w@v0[sub];c1=w@v1[sub];A=v0[None,sub]-c0[:,None];B=v1[None,sub]-c1[:,None]
        H=np.einsum('nk,nki,nkj->nij',w,A,A);J=np.einsum('nk,nki,nkj->nij',w,A,B);r=.02*np.trace(H,axis1=1,axis2=2)[:,None,None]*np.eye(3)*.3;F=np.linalg.solve(H+r,J+r);return c1+np.einsum('ni,nij->nj',v0-c0,F)
    for l0 in (6,9,13,18,25,35,50,80):
        y=bend(l0);q=score(y)
        if x is None or q[0]<cur[0]: x,cur,start=y,q,l0
        if q[0]==0: break
    s0='alku ero %.2f läpi %d särmä %.0f'%(np.quantile(KP.query(x)[0],.95),cur[1],cur[2])
    lam=np.full(n,1.);I=np.arange(n);r=I
    dist=lambda x:np.quantile(KP.query(x)[0],.95);b0=(cur,x);hist=[]
    for turn in range(TURNS):
        l=max(30*.8**turn,.3);nx,_=normals(x,f);d,j=KP.query(x,k=16);good=np.einsum('ikl,il->ik',N[j],nx)>.3;d=np.where(good,d,1e9);b=d.argmin(1);ok=d[r,b]<12;jj=j[r,b];p,q=P[jj].copy(),N[jj].copy();wt=ma*ok
        e2,k2=KD(x).query(PB,k=6);g2=np.einsum('ikl,il->ik',nx[k2],NB)>.2;e2=np.where(g2,e2,1e9);b2=e2.argmin(1);e2=e2[np.arange(len(PB)),b2];k2=k2[np.arange(len(PB)),b2];far=(e2<14)&(e2>1.5) # and what the surface has not reached yet pulls it
        if far.any():
            w2=e2[far]-1.;c2=np.bincount(k2[far],w2,n);z2=np.stack([np.bincount(k2[far],w2*PB[far,u],n) for u in range(3)],1);h2=np.stack([np.bincount(k2[far],w2*NB[far,u],n) for u in range(3)],1);kk=(c2>0);kk[kk]&=np.linalg.norm(z2[kk]/c2[kk,None]-x[kk],axis=1)>d[r,b][kk]+.7;p[kk]=z2[kk]/c2[kk,None];q[kk]=h2[kk]/np.maximum(np.linalg.norm(h2[kk],axis=1),1e-9)[:,None];wt[kk]=ma[kk]
        tan=.03*ma;R=[];C=[];D=[];rhs=np.zeros((n,3))
        for u in range(3):
            for z in range(3): R.append(3*I+u);C.append(3*I+z);D.append(wt*q[:,u]*q[:,z]+(tan if u==z else 0))
            rhs[:,u]=wt*q[:,u]*((p-x)*q).sum(1)
        # new movement smooth, and the whole surface a little as even as the original was
        K=sp.coo_matrix((np.concatenate(D),(np.concatenate(R),np.concatenate(C))),(3*n,3*n))+sp.kron(l*LL(lam)+EVEN*LL(np.ones(n)),sp.identity(3));y=x+splu(K.tocsc()).solve((rhs-EVEN*(LL(np.ones(n))@(x-v0))).ravel()).reshape(n,3);st=np.linalg.norm(y-x,axis=1).max();y=x+(y-x)*min(1,STEP/max(st,1e-9))
        q=score(y)
        if q[0]<=max(cur[0],0) or q[0]==0: x,cur=y,q;lam=np.maximum(lam*.8,1)
        else:
            H=[z for z,k in((q[3],q[1]>lt),(np.unique(q[4]),q[2]>lr)) if k and len(z)];h=KD(y[np.concatenate(H)]).query(y)[0];lam=np.minimum(lam*(1+2*np.exp(-(h/5)**2)),1e4)
            for rad in (3.,6.,12.): # the rest goes on, only the place that would fold waits
                w=np.clip((h-rad)/rad,0,1);w=(w*w*(3-2*w))[:,None];z=x+w*(y-x);qz=score(z)
                if qz[0]<=cur[0]: x,cur=z,qz;break
                h=np.minimum(h,KD(z[np.concatenate([k for k in (qz[3],np.unique(qz[4])) if len(k)])]).query(z)[0])
    d=KP.query(x)[0];_,nf,rr=cur[:3];return m['id'],(x-v1)[bk],'%-9s %-40s %s läpi %4d särmä %5.1f/%5.1f alku %d (%s) tila %.2f->%.2f ero 95%% %.2f max %.2f %s'%(m['id'],m['n'][:40],m['e'],nf,rr,lr+3,start,s0,V1,vol(x,f),np.quantile(d,.95),d.max(),'*' if cur[0] else '')
if __name__=='__main__':
    os.environ['OMP_NUM_THREADS']='1';sel=[m for m in M if m['s']=='muscle' and m['n'] in G and (len(sys.argv)<6 or m['id'] in sys.argv[5].split(','))];by={m['id']:m for m in M}
    with Pool(4) as p:
        for id,u,t in p.imap(one,sel): print(t,flush=True);m=by[id];X[m['v0']:m['v0']+m['v']]+=u
    X.tofile(W+sys.argv[3])

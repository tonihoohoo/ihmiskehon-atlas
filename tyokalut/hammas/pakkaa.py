"""Surfaces, the fields of the cut face, the ways of tubules and prisms, vessels and nerves into one file. python3 pakkaa.py <working folder>/ site/data/hammas.muoto.json"""
import numpy as np,json,struct,gzip,base64,sys
from scipy import ndimage as nd, sparse as sp
from scipy.sparse.linalg import spsolve
from scipy.sparse.csgraph import dijkstra
from skimage import measure
J,OUT=sys.argv[1:3]
H=.1;PZ=-.4;F_=np.load(J+'kentat.npz');W,T,Dn,Pu,Bn,G,L,Ca,ce=[F_[k] for k in('W','T','D','P','B','G','L','Ca','ce')];lo2,co,dt,mt=[F_[k] for k in('lo','co','dt','mt')];x0,x1,y0,y1,k1=[int(a) for a in F_['box']]
X,Y,Z=np.meshgrid(*[lo2[i]+H*np.arange(n) for i,n in enumerate(W.shape)],indexing='ij');st=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
sl=(slice(x0,x1+1),slice(y0,y1+1),slice(None,k1+1)); fx=X[x0,0,0];fy=Y[0,y0,0]
V={k:F[sl].astype(np.float32) for k,F in dict(W=W,T=T,D=Dn,P=Pu,B=Bn,G=G,L=L,Ca=Ca,ce=ce,Y=Y,Z=Z).items()}
org=np.array([fx,fy,Z[0,0,0]])
def sheet(F,keep,step,flip=False):
    # step must land on the last layer of each axis: resample
    ax=[np.linspace(0,s-1,int(round((s-1)/step))+1) for s in F.shape]
    g=nd.map_coordinates(F,np.meshgrid(*ax,indexing='ij'),order=1)
    v,t,_,_=measure.marching_cubes(g,0.,allow_degenerate=False); sc=np.array([a[1]-a[0] for a in ax]);v=v*sc
    smp=lambda A,p:nd.map_coordinates(A,p.T,order=1,mode='nearest')
    for K in keep:                       # cut away where K<0
        c=smp(K,v); V2=list(v);nt=[];edge={}
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k not in edge: q=c[a]/(c[a]-c[b]);edge[k]=len(V2);V2.append(v[a]+(v[b]-v[a])*q)
            return edge[k]
        s=c[t]>=0;al=s.all(1);nt=[*map(tuple,t[al])]
        for tri,sg in zip(t[~al&s.any(1)],s[~al&s.any(1)]):
            r=[]
            for i in range(3):
                a,b=tri[i],tri[(i+1)%3]
                if sg[i]:r.append(a)
                if sg[i]!=sg[(i+1)%3]:r.append(mid(a,b))
            for i in range(1,len(r)-1):nt.append((r[0],r[i],r[i+1]))
        v=np.array(V2);t=np.array(nt); u,inv=np.unique(t,return_inverse=True);v=v[u];t=inv.reshape(-1,3)
    gr=[nd.gaussian_filter(a,.6) for a in np.gradient(F)]; nn=np.stack([smp(a,v) for a in gr],1);nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9
    p=v*H+org; fn=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); 
    if ((fn*nn[t[:,0]]).sum(1)>0).mean()<.5: t=t[:,::-1]
    if flip: t=t[:,::-1]; nn=-nn
    return p,nn,t
v=V; I=np.minimum(np.minimum(v['B'],v['W']),np.where(v['Y']<v['ce']-1.7,v['L'],9)); crest=v['ce']-1.55-v['Y']
M=[('kiille',sheet(v['W'],[v['T']-.012],1.5)),('kiille',sheet(v['T'],[-v['W']-.012],2,True)),
 ('hammasluu',sheet(v['D'],[],2)),('hammasluu',sheet(v['P'],[.01-v['D']],1.5,True)),('ydin',sheet(v['P'],[.06-v['T']],1.5)),
 ('sementti',sheet(v['T'],[v['ce']-v['Y']+.05],2)),('sementti',sheet(v['D'],[v['ce']-v['Y']+.05],2.5,True)),
 ('juurikalvo',sheet(v['L'],[crest],2)),('juurikalvo',sheet(v['T'],[crest],2.5,True)),
 ('luu',sheet(v['B'],[v['L'],v['Ca']],2.5)),('luu',sheet(v['L'],[-v['B']],2,True)),('luu',sheet(v['Ca'],[-v['B'],v['L']],1.5,True)),
 ('ien',sheet(v['G'],[I+.004],1.6)),('ien',sheet(I,[.06-v['G']],2,True))]
for n,(p,_,t) in M:print(n,len(p),len(t))
# ---- the cut: fields on the plane
C={k:a[:,:,-1] for k,a in V.items()}; nx,ny=C['W'].shape
def contour(F):
    cs=measure.find_contours(F,0);c=max(cs,key=len);k=np.linspace(0,len(c)-1,len(c)*20);c=np.stack([nd.gaussian_filter1d(np.interp(k,range(len(c)),c[:,i]),20,mode='wrap') for i in(0,1)],1);d=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]*H;return c,d*round(d[-1])/d[-1] # a whole number of millimetres, so that the lines go on over the start
def laplace(reg,u0,u1): # reg: solve here; u=0 at u0, u=1 at u1
    id=-np.ones(reg.shape,int);id[reg]=np.arange(reg.sum());r,cc,dv=[],[],[];b=np.zeros(reg.sum());I_,J_=np.where(reg);dg=np.zeros(len(b))
    for di,dj in((1,0),(-1,0),(0,1),(0,-1)):
        a=np.clip(I_+di,0,nx-1);q=np.clip(J_+dj,0,ny-1);n=id[a,q];m=n>=0;r+=[*id[I_,J_][m]];cc+=[*n[m]];dv+=[-1]*m.sum();dg+=m
        o=u1[a,q]&~m;b+=o;dg+=o|(u0[a,q]&~m)
    dg[dg==0]=1;A=sp.csr_matrix((dv,(r,cc)),(len(b),)*2)+sp.diags(dg);u=np.zeros(reg.shape);u[u1]=1;u[reg]=spsolve(A.tocsc(),b);return u
def extend(a,m): i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True);return a[tuple(i)]
def foot(u,reg,sign,cont): # follow the slope to the end, then the nearest point of the outline
    uu=extend(u,nd.binary_dilation(reg,iterations=1));g=np.gradient(nd.gaussian_filter(uu,.7));p=np.array(np.where(reg)).T.astype(float);act=np.ones(len(p),bool)
    for _ in range(260):
        G_=np.stack([nd.map_coordinates(a,p.T,order=1,mode='nearest') for a in g],1);G_/=np.linalg.norm(G_,axis=1,keepdims=True)+1e-9
        q=p+sign*.4*G_*act[:,None]; f=nd.map_coordinates(reg.astype(float),q.T,order=1);act&=f>.3;p=np.where(act[:,None],q,p)
        if not act.any():break
    c,d=cont;from scipy.spatial import cKDTree;_,j=cKDTree(c).query(p);o=np.zeros(reg.shape);o[reg]=d[j];oy=np.zeros(reg.shape);oy[reg]=c[j][:,1]*H+fy;return o,oy
w_,t_,d_,p_=[C[k] for k in 'WTDP']
rd=(d_<0)&(p_>0);ud=laplace(rd,p_<=0,d_>=0);cd=contour(d_);sd_,_=foot(ud,rd,1,cd)
re=(w_<0)&(t_>0);ue=laplace(re,t_<=0,(w_>=0)&(t_>0));ct=contour(t_);se,fy_=foot(ue,re,-1,ct)
from scipy.spatial import cKDTree
g2=np.array(np.meshgrid(range(nx),range(ny),indexing='ij')).reshape(2,-1).T;so=ct[1][cKDTree(ct[0]).query(g2)[1]].reshape(nx,ny)
tau=np.where(re,t_+.62*(7-fy_),0);tau=extend(tau,re)

def soft(a,reg,n=10,per=1e9):
    a=a.copy()
    for _ in range(n):
        q=a*2;w=np.full(a.shape,2.)
        for ax,d in((0,1),(0,-1),(1,1),(1,-1)):
            b=np.roll(a,d,ax);b=a+(b-a+per/2)%per-per/2;m=np.roll(reg,d,ax)&reg&(np.abs(b-a)<.6);q+=b*m;w+=m
        a=np.where(reg,q/w,a)
    return a
Ld,Lt=cd[1][-1],ct[1][-1];sd_=soft(sd_,rd,10,Ld)%Ld;se=soft(se,re,10,Lt)%Lt;tau=np.where(re,soft(tau,re,6),tau)
sd_=extend(sd_,rd);ud=np.where(p_<=0,0,np.where(d_>=0,1,ud)); S1=np.where(re,se,so)
fields=[C[k] for k in('W','T','D','P','B','G','L','Ca')]+[sd_,ud,S1,tau]
print('s',sd_.max(),S1.max(),tau.min(),tau.max())
# ---- vessels and nerves of the pulp, in the plane
rng=np.random.default_rng(5);ins=p_<-.07;id=-np.ones(p_.shape,int);id[ins]=np.arange(ins.sum());q=np.array(np.where(ins)).T;pos=q*H+[fx,fy];clear=-p_[ins]
def graph(seed):
    n=nd.gaussian_filter(np.random.default_rng(seed).normal(size=p_.shape),2);n/=n.std();c=1/(np.minimum(-p_,.55)+.06)*np.exp(.35*n);r,cc,dv=[],[],[]
    for di,dj in((1,0),(0,1),(1,1),(1,-1),(2,1),(1,2),(2,-1),(1,-2)):
        a,b=q[:,0]+di,q[:,1]+dj;m=(a>=0)&(a<nx)&(b>=0)&(b<ny);k=np.where(m)[0];z=id[a[k],b[k]];k=k[z>=0];z=z[z>=0];l=np.hypot(di,dj)*(c[q[k,0],q[k,1]]+c[q[z,0],q[z,1]])/2;r+=[*k];cc+=[*z];dv+=[*l]
    return sp.csr_matrix((dv,(r,cc)),(len(q),)*2)
near=lambda x,y:np.argmin((pos[:,0]-x)**2+(pos[:,1]-y)**2)
roots=[near(dt[0],dt[1]+.1),near(mt[0],mt[1]+.1)];tubes=[]
def smooth(p,n=3):
    for _ in range(n):p=np.r_[p[:1],(p[:-2]+2*p[1:-1]+p[2:])/4,p[-1:]]
    return p
for sid,(name,z,rt,cnt,side) in enumerate([('valtimo',-.06,.02,34,-1),('laskimo',-.2,.023,30,1),('hermo',-.33,.019,40,0)]):
    d,pr=dijkstra(graph(sid+1),directed=False,indices=roots,return_predecessors=True);own=d.argmin(0)
    cand=np.where((clear<.2)&(clear>.08)&(pos[:,1]>-6))[0];rng.shuffle(cand);T_=[]
    for c in cand:
        if all(np.hypot(*(pos[c]-pos[o]))>.42 for o in T_):T_.append(c)
        if len(T_)>=cnt:break
    load=np.zeros(len(q));par=-np.ones(len(q),int)
    for c in T_:
        k=c;first=True
        while k>=0:
            load[k]+=1;n=pr[own[c],k];
            if n<0:break
            if par[k]<0:par[k]=n
            k=par[k]
    kids=[[] for _ in q]
    for k in np.where(par>=0)[0]:kids[par[k]].append(k)
    stack=[(roots[0],None),(roots[1],None)]
    while stack:
        a,_=stack.pop()
        for b in kids[a]:
            ch=[a,b]
            while len(kids[ch[-1]])==1:ch.append(kids[ch[-1]][0])
            stack.append((ch[-1],None));pp=pos[ch].copy();r=rt*load[ch[1]]**.42;off=side*np.minimum(np.array(clear[ch])*.45,.17)*np.clip((-2.2-pp[:,1])/1.5,0,1)
            pp[:,0]+=off;pp=smooth(pp,4);end=not kids[ch[-1]]
            n=max(3,min(len(pp),int(len(pp)/2.2)+2));pp=pp[np.linspace(0,len(pp)-1,n).round().astype(int)]
            tubes.append((sid,r,r*(.6 if end else 1),[(x,y,z) for x,y in pp]))
    # from the canal of the jaw to the tips of the roots
    dz=[-.5,-.95,-.75][sid];dy=[.75,.47,-.42][sid];R_=[.2,.27,.55][sid]
    tubes.append((sid,R_,R_,[(x,-17.6+.05*x+dy+.05*np.sin(x*1.3+sid),dz-.35) for x in np.linspace(-7.8,7.4,26)]))
    for (tx,ty),sh,ex in((dt,.3,.0),(mt,-.5,.0)):
        rr=rt*load[roots[0 if tx==dt[0] else 1]]**.42;o=side*.17;base=-17.6+.05*(tx+sh);y0_=base+[.75,.47,-.05][sid]
        yy=np.r_[y0_+np.arange(0,1.7,.15),np.linspace(y0_+1.8,ty+.12,9)];f=((yy-base)/(yy[-1]-base)).clip(0,1);xs=tx+sh*(1-f)+o*np.where(f<.95,1,.6);u=yy-base
        zz=[np.interp(u,[.75,1.9],[-.85,z]),np.interp(u,[.45,1.2,2.2],[-1.28,-1.25,z]),np.interp(u,[-.05,.3,1.15,2.2],[-.75,-.42,-.42,z])][sid]
        tubes.append((sid,rr*1.15,rr,[*zip(xs,yy,zz)]))
# ---- along the periodontal ligament up to the gum
cy=measure.find_contours(C['L']+.09,0);cl=max(cy,key=len)*H+[fx,fy]
bot=[np.argmin(np.hypot(cl[:,0]-t0[0],cl[:,1]-t0[1])) for t0 in(dt,mt)]
def walk(s,dr,top):
    out=[];k=s
    for _ in range(len(cl)):
        k=(k+dr)%len(cl);out.append(cl[k])
        if cl[k][1]>top or len(out)>5 and np.hypot(*(cl[k]-cl[bot[0] if s==bot[1] else bot[1]]))<.5:break
    return np.array(out)
for s,tp in((bot[0],-.7),(bot[1],.1)):
    for dr in(1,-1):
        w=walk(s,dr,tp);w=smooth(w[3::4],2)
        if len(w)>6:tubes.append((3,.05,.012,[(a,b,-.42) for a,b in w[:: 1 if len(w)<45 else 2]]))
print('tubes',len(tubes),sum(len(t[3]) for t in tubes))
# ---- file: int16 fields (delta along y), meshes, tubes
out=[];head={'nx':nx,'ny':ny,'x':float(fx),'y':float(fy),'h':H,'z':float(PZ),'nz':int(V['W'].shape[2]),'z0':float(org[2]),'cej':[float(a) for a in(co[0],co[1]*.6,co[2])],'ymp':[round(float(cd[1][-1])),round(float(ct[1][-1]))],'mesh':[],'tubes':[]}
def put(a): b=a.tobytes();b+=b'\0'*(-len(b)%4);o=sum(map(len,out));out.append(b);return o
def dl(a,ax): return np.diff(a,axis=ax,prepend=np.zeros_like(a.take([0],ax))).astype(np.int16)
def q16(a,s): return np.round(np.clip(a*s,-32000,32000)).astype(np.int32)
sc=[500]*8+[400,30000,400,2000]; head['sc']=sc;head['f']=put(np.stack([dl(q16(np.clip(f,-4,4) if i<8 else f,s),1).astype(np.int16) for i,(f,s) in enumerate(zip(fields,sc))]))
sides=[np.clip(V[k][i],-4,4) for i in(0,-1) for k in('B','G','Ca')];head['s']=put(np.stack([dl(q16(a,500),1) for a in sides]))
for n,(p,nn,t) in M:
    o=np.lexsort((p[:,0].round(0),p[:,2].round(0),p[:,1].round(1)));inv=np.empty(len(o),int);inv[o]=range(len(o));p=p[o];nn=nn[o];t=inv[t];t=np.array([np.roll(a,-a.argmin()) for a in t]);t=t[np.argsort(t[:,0],kind='stable')]
    assert len(p)<65536;head['mesh'].append([n,len(p),len(t)*3,put(dl(q16(p,1000),0).T.copy()),put(np.round(nn*127).astype(np.int8).T.copy()),put(np.diff(t.T.astype(np.int32),axis=1,prepend=0).astype(np.int16).copy())])
head['tubes']=[[s,round(float(a),4),round(float(b),4),[round(float(c),3) for q_ in P_ for c in q_]] for s,a,b,P_ in tubes]
h=json.dumps(head,separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4);raw=struct.pack('<I',len(h))+h+b''.join(out);z=gzip.compress(raw,9,mtime=0);print('bytes',len(raw),len(z))
json.dump({"selite":"Hampaan rakenne -näkymän muodot: alaleuan 1. poskihampaan pinnat, leikkauspinnan etäisyyskentät sekä ytimen suonet ja hermot","koodaus":"gzip+base64","tavut":len(raw),"data":base64.b64encode(z).decode()},open(OUT,'w'),ensure_ascii=False,separators=(',',':'))

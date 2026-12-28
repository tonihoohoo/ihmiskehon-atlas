"""3: writes the skin, the nasal cartilages and the fat of the head for ../sukuelimet/asenna.mjs: python iho.py"""
import json
from sieraimet import *
import trimesh,manifold3d as m3
from scipy.spatial import cKDTree
LO,SC,PP=K.lo,K.sc,K.P
def norm(v,f):
    n=np.zeros_like(v);c=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for j in range(3):np.add.at(n,f[:,j],c)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def pos(raw,v):raw[:,:6]=np.clip(np.round((v-LO)/SC*65535),0,65535).astype('<u2').view(np.uint8).reshape(-1,6)
OUT=TYO+'ulos/';os.makedirs(OUT,exist_ok=True)
def kirjoita(id,V,raw,W,F,F1=None,virhe=(.03,.3),t={}):
    d=dict(id=id,V=V.round(4).ravel().tolist(),raw=raw.ravel().tolist(),W=W.ravel().tolist(),F=F.ravel().tolist(),virhe=list(virhe),t=t)
    if F1 is not None:d.update(F1=F1.ravel().tolist(),jarj=1,virhe=[0,0])
    json.dump(d,open(OUT+id+'.json','w'),ensure_ascii=False)
# ---- skin
r0=R('FMA7163','u');w0=R('FMA7163','w')
sel=np.flatnonzero((np.abs(V[:N0]-x).max(1)>.004));print('siirtyi',len(sel),'enintään',np.abs(V[:N0]-x).max().round(2))
new=np.arange(N0,len(V));used=np.zeros(len(V),bool);used[FN]=1;used[JN]=1
near=np.flatnonzero(used&(V[:,2]>1478)&(V[:,2]<1548)&(abs(V[:,0])<30)&(V[:,1]<-160));old=near[near<N0]
def ao(P,Nn,vv,ff):
    T=trimesh.Trimesh(vv,ff,process=False);T=trimesh.ray.ray_pyembree.RayMeshIntersector(T);C=vv[ff].mean(1);rs=np.random.default_rng(1);K=64;h=rs.normal(size=(K,3));h/=np.linalg.norm(h,axis=1)[:,None];D=Nn[:,None]+h[None]*.98;D/=np.linalg.norm(D,axis=2)[:,:,None];O=np.repeat(P+Nn*.35,K,0);q=T.intersects_first(O,D.reshape(-1,3));l=np.where(q>=0,np.linalg.norm(C[q]-O,axis=1),1e9);return 1-((l<45)*np.clip(1-l/45,0,1)).reshape(-1,K).mean(1)
n0=norm(x,f0);n1=norm(V,FN);kk=lambda v,f:f[(v[f][:,:,2].min(1)>1380)]
a0=ao(x[old],n0[old],x,kk(x,f0));a1=ao(V[near],n1[near],V,kk(V,FN))
ok=~((abs(abs(x[old][:,0]+.5)-6.5)<5)&(x[old][:,1]<-190)&(x[old][:,2]<1492));t=cKDTree(x[old][ok]);j=t.query(V[near],k=24)[1];ra=np.median(r0[old][ok][:,6:8]/(255*np.maximum(a0[ok],.05))[:,None][:, :],axis=0);loc=np.median((r0[old][ok][:,6:8]/(255*np.maximum(a0[ok],.05))[:,None])[j],axis=1);print('ao-suhde',ra)
raw=np.zeros((len(V),16),np.uint8);raw[:N0]=r0;W=np.zeros((len(V),8),np.uint8);W[:N0]=w0
jn=cKDTree(x[old][ok]).query(V[new])[1];raw[new]=r0[old[ok][jn]];W[new]=w0[old[ok][jn]]
aa=np.clip(a1[:,None]*np.clip(loc,.7,1.3)*255*(1-.88*np.clip(dep[near]/4,0,1)**.8)[:,None],8,255)
moved=np.zeros(len(V));moved[:N0]=np.linalg.norm(V[:N0]-x,axis=1);moved[new]=9;blend=np.zeros(len(V));tn=cKDTree(V[moved>.05]);dd=tn.query(V[near])[0];b=np.clip(1-dd/5,0,1)[:,None]
raw[near,6:8]=np.round(raw[near,6:8]*(1-b)+aa*b)
nn=raw[near,8:11].view(np.int8)/127.;nn=nn*(1-b)+n1[near]*b;nn/=np.linalg.norm(nn,axis=1)[:,None];raw[near,8:11]=np.round(nn*127).astype(np.int8).view(np.uint8)
ch=np.r_[sel,new];q=np.zeros((len(ch),16),np.uint8);pos(q,V[ch]);raw[ch,:6]=q[:,:6]
mi=PP['FMA7163']['mi']+' Nenän iho on tasoitettu ja sieraimet on mallinnettu yleisen anatomisen tiedon mukaan, niitä ei ole mitattu.'
if 'sieraimet' in PP['FMA7163']['mi']:sys.exit('jo tehty')
kirjoita('FMA7163',V,raw,W,FN,JN,t={'mi':mi})
# ---- cartilage and fat leave room for the way of the air
def solid(s,extra):
    o,e1,e2=frame(s);t=np.arange(40)*2*np.pi/40;c,sn=np.cos(t),np.sin(t);inw=ROLL-extra;E0=o+np.c_[EL[0]*c]*e1+np.c_[EL[1]*sn*(1+.10*c)]*e2;h=height(E0);co=np.linalg.lstsq(np.c_[np.ones(40),E0-o],h,rcond=None)[0];Ei=o+np.c_[(EL[0]-inw)*c]*e1+np.c_[(EL[1]-inw)*sn*(1+.10*c)]*e2;R_=[]
    for d,sc in[(-4,1),(0,1),(1.5,1),(3,1),(4.5,1),(6,1),(7.5,1),(SYV,1),(SYV+.75*extra+.3,.8),(SYV+extra+.7,.35)]:
        f=np.clip(d/SYV,0,1);q=o+(Ei-o)*sc*(1-.12*f);R_.append(np.c_[q+np.array([-s*1.3*f**1.5,2.6*f**1.7]),co[0]+(q-o)@co[1:]*(1-.75*f)+d])
    P=np.concatenate(R_);n=len(R_);P=np.r_[P,[R_[0].mean(0)],[R_[-1].mean(0)]];f=[]
    for i in range(n-1):
        for j in range(40):a,b_,c_,d=i*40+j,i*40+(j+1)%40,(i+1)*40+j,(i+1)*40+(j+1)%40;f+=[[a,b_,d],[a,d,c_]]
    f+=[[(j+1)%40,j,n*40] for j in range(40)]+[[(n-1)*40+j,(n-1)*40+(j+1)%40,n*40+1] for j in range(40)];m=trimesh.Trimesh(P,np.array(f),process=False)
    if m.volume<0:m.invert()
    return m
def man(m):return m3.Manifold(m3.Mesh(np.asarray(m.vertices,np.float32),np.asarray(m.faces,np.uint32)))
T0=cKDTree(x[near[near<N0]]);DX=(V[:N0]-x)[near[near<N0]]
def leikkaa(id,extra,siirto,virhe,tied):
    v,f=lue(id);r=R(id,'u');w=R(id,'w');v1=v.copy()
    if siirto:d,j=T0.query(v,k=12);g=1/(d+.5)**2;g/=g.sum(1,keepdims=True);v1=v+(DX[j]*g[:,:,None]).sum(1)*np.clip(1-(d[:,:1]-3)/5,0,1)
    m=trimesh.Trimesh(v1,f,process=False);m.merge_vertices(digits_vertex=3);m.update_faces(m.nondegenerate_faces());a=man(m);print(id,a.status(),a.volume(),end=' ')
    for s in(1,-1):a=a-man(solid(s,extra))
    g=a.to_mesh();v2,f2=np.array(g.vert_properties[:,:3],float),np.array(g.tri_verts,int);mm=trimesh.Trimesh(v2,f2,process=True);L=[q for q in mm.split() if q.volume>1.5];mm=trimesh.util.concatenate(L);v2,f2=np.array(mm.vertices),np.array(mm.faces);print(a.volume(),len(f),'->',len(f2),'paloja',len(L))
    # corners on sharp edges get their own normals where the cut is
    d,j=cKDTree(v1).query(v2);rr=r[j].copy();n=norm(v2,f2);o=(rr[:,8:11].view(np.int8)/127.);uus=d>.02;nn=np.where(uus[:,None],n,o);rr[:,8:11]=np.round(nn*127).astype(np.int8).view(np.uint8);pos(rr,v2);kirjoita(id,v2,rr,w[j],f2,virhe=virhe,t=tied)
leikkaa('FMA71704',.8,False,(.03,.3),{'mi':((PP['FMA71704'].get('mi') or '')+' Sieraimen kohta on avarrettu mallinnetun hengitystien mukaan.').strip()})
leikkaa('ihorasva_paa',.5,True,(0,.35),{})

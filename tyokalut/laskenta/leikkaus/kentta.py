# field of the space that no part fills: bit 1 open (air, liquor, blood, vitreous, joint film), bit 2 fat among the muscles and organs; else fat under the skin. tila3d.npz -> kentta.npz (5 mm)
from kat import *
import re,itertools
from scipy import ndimage as nd
E=(pt<0)&sk;kind=np.array(S);has=lambda k:np.isin(pt,np.where(k)[0]);en=[p.get('en') or '' for p in P]
bone=has(np.isin(kind[:-1],['bone','cart','tooth']))
def seen(M,dirs,R,z0,z1): # number of directions in which M is met within R voxels
    M=M[z0:z1];n=np.zeros(M.shape,'u1')
    for d in dirs:
        hit=np.zeros(M.shape,bool);cur=M
        for _ in range(R):
            nx=np.zeros_like(M);s=[slice(None)]*3;t=[slice(None)]*3
            for a in range(3):
                if d[a]>0:s[a]=slice(0,-1);t[a]=slice(1,None)
                elif d[a]<0:s[a]=slice(1,None);t[a]=slice(0,-1)
            nx[tuple(s)]=cur[tuple(t)];hit|=nx;cur=nx
        n+=hit
    return n
D3=[d for d in itertools.product((-1,0,1),repeat=3) if sum(map(abs,d)) in(1,3)];D2=[(0,a,b) for a in(-1,0,1) for b in(-1,0,1) if (a,b)!=(0,0)]
o=np.zeros(pt.shape,bool);a,b=zi(1485),pt.shape[0];n=seen(bone,D3,80,a,b);cns=has(np.array([k=='nerve' and not re.search('nerve|tract|chiasm',e) for k,e in zip(kind[:-1],en)]));o[a:b]|=nd.binary_dilation(cns[a:b],iterations=12,mask=(E|cns)[a:b])&(n>=9) # skull
a,b=zi(1470),zi(1580);n=seen(bone,D3,18,a,b);o[a:b]|=nd.uniform_filter(n.astype('f4'),3)>=11.5 # sinuses
a,b=zi(1180),zi(1330);H=has(np.array([k=='heart' or bool(re.search('coronary',e)) for k,e in zip(kind[:-1],en)]));big=has(kind[:-1]=='heart')
ves=has(np.array([k in('artery','vein') and bool(re.search('aort|cava|pulmonary',e)) for k,e in zip(kind[:-1],en)]));lung=has(kind[:-1]=='resp');zs,ys,xs=np.where(big);bx=tuple(slice(q.min()-6,q.max()+7) for q in(zs,ys,xs));w0=(H|ves)[bx];sh=[(0,1),(1,2),(2,3)]
ch=np.zeros(w0.shape,'u1')
for it in(1,3,5):
    w=nd.binary_closing(np.pad(w0,8),iterations=it)[8:-8,8:-8,8:-8]
    for ax_ in range(3):
        f=np.stack([nd.binary_fill_holes(q) for q in np.moveaxis(w,ax_,0)]);ch+=np.moveaxis(f,0,ax_)&~w0
ch=nd.uniform_filter((ch>=2).astype('f4'),3)>=.5
import sys;hull=nd.binary_erosion(nd.binary_closing(np.pad(w0,20),iterations=12)[20:-20,20:-20,20:-20],iterations=2);hull&=~lung[bx];hull=nd.binary_opening(hull&E[bx],iterations=1);o[bx]|=nd.binary_dilation(nd.binary_propagation(ch&hull,mask=hull),iterations=1,mask=E[bx]) # chambers of the heart
hw=has(np.array([k=='heart' or k in('artery','vein') and bool(re.search('aort|onttolaski|keuhkovaltimo|keuhkolaski|cava|pulmonary',(p.get('n') or '')+(p.get('en') or ''),re.I)) for k,p in zip(kind[:-1],P)]))[bx];n=np.zeros(hw.shape,'u1')
for ax_ in range(3):
    n+=np.moveaxis(np.stack([nd.binary_fill_holes(nd.binary_closing(np.pad(q,2))[2:-2,2:-2]) for q in np.moveaxis(hw,ax_,0)]),0,ax_)&~hw
rv=nd.binary_opening((n>=2)&E[bx]);new=rv&~o[bx];o[bx]|=nd.binary_dilation(rv,mask=E[bx]&nd.binary_closing(hw,iterations=2)|rv);print('sydämen ontelot lisää %.1f ml'%(new.sum()*h**3/1e3)) # the outflow tracts, closed by the wall in at least two directions
a,b=zi(1500),zi(1550);n=seen(has(kind[:-1]=='sense'),D3,12,a,b);o[a:b]|=nd.binary_closing(n>=11,iterations=2) # eye
a,b=zi(880),zi(1500);cord=nd.binary_dilation(has(np.array([bool(re.search('spinal cord|medulla|cauda|spinal nerve|dura',e)) for e in en]))[a:b],iterations=5);n=seen(bone,D2,10,a,b);nb=[((n>=6)&cord)];o[a:b]|=nb[0]
Z,Y,X=np.meshgrid(*[lo[k]+(np.arange(pt.shape[j])+.5)*h for j,k in enumerate((2,1,0))],indexing='ij',sparse=True);ax=np.abs(X)
from matplotlib.path import Path
def slab(poly,w):
    q=Path(poly);yy,zz=np.meshgrid(Y.ravel(),Z.ravel());m=q.contains_points(np.c_[yy.ravel(),zz.ravel()]).reshape(yy.shape);return m[:,:,None]&(ax<w)
air=slab([(-183,1492),(-183,1524),(-150,1528),(-120,1512),(-108,1505),(-106,1488),(-130,1488)],17)|slab([(-174,1462),(-174,1491),(-122,1491),(-108,1500),(-104,1470),(-104,1446),(-122,1440),(-128,1462)],26)|slab([(-124,1448),(-104,1448),(-104,1402),(-119,1402),(-128,1428)],11)
o|=air
cart=has(np.array([bool(re.search('articular cartilage',e)) for e in en]));film=nd.binary_closing(cart,iterations=2)&~cart
# where two hollow organs meet end to end (colon and rectum), the short gap between their ends is open too
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import k as K_
G=[]
for id,(nv,nf,_,l0,_) in json.load(open('ontelot.json')).items():
    if not l0:continue
    v=K_.raw(id)[0].round(2);f=np.array(l0).reshape(-1,3);u,w=np.unique(v[f.ravel()],axis=0,return_inverse=True);w=w.reshape(-1,3);c=connected_components(coo_matrix((np.ones(len(w)*2),(np.r_[w[:,0],w[:,1]],np.r_[w[:,1],w[:,2]])),shape=(len(u),)*2),directed=False)[1]
    for j in range(c.max()+1):G.append((id,u[c==j]))
for (a,p),(b,q) in itertools.combinations(G,2):
    if a!=b and np.linalg.norm(p.mean(0)-q.mean(0))<15 and min(np.ptp(p,axis=0).max(),np.ptp(q,axis=0).max())>8:
        w=np.r_[p,q];s=tuple(slice(max(0,int((w[:,d].min()-lo[d])/h)),int((w[:,d].max()-lo[d])/h)+1) for d in(2,1,0));zz,yy,xx=np.meshgrid(*[lo[d]+(np.arange(s[2-d].start,s[2-d].stop)+.5)*h for d in(2,1,0)],indexing='ij');m=Delaunay(w).find_simplex(np.c_[xx.ravel(),yy.ravel(),zz.ravel()])>=0;o[s]|=m.reshape(xx.shape);print('liitos',P[K_.idx[a]]['n'],P[K_.idx[b]]['n'],'%.1f ml'%(m.sum()*h**3/1e3))
o&=E;solid=has(np.isin(kind[:-1],['bone','muscle','cart']));inn=(seen(solid,D2,60,0,pt.shape[0])>=7)&E&~o
np.savez_compressed('kentta.npz',o=o,i=inn,film=film&E);print('avoin l',o.sum()*h**3/1e6,'sisärasva l',inn.sum()*h**3/1e6,'ihonalainen l',(E&~o&~inn).sum()*h**3/1e6)

q=o|(film&E);e=E;Q=[]
c=[n//2*2 for n in pt.shape];blk=lambda a:a[:c[0],:c[1],:c[2]].reshape(c[0]//2,2,c[1]//2,2,c[2]//2,2).sum((1,3,5)).astype(float)
ne=blk(e);ok=ne>0;ii=nd.distance_transform_edt(~ok,return_distances=False,return_indices=True)
for a in(q,inn):r=np.where(ok,blk(a&e)/np.maximum(ne,1),0)>=.5;r=r[tuple(ii)];Q.append(r)
np.savez_compressed('kentta5.npz',f=(Q[0]*1+Q[1]*2).astype('u1'),lo=lo,h=h*2)

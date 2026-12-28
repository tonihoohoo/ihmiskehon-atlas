# lumens of the hollow organs: which vertices belong to the inner side of the wall, and lids over the ends of that inner sheet. -> ontelot.json {id:[v,f,base64 of bits,[fine lids],[light lids]]}
# A point of the inner side sees its own organ in nearly every direction. The border is drawn where the surface turns round the rim (minimum cut), so single faces do not flicker.
from k import *
from kannet import lids
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import maximum_flow,breadth_first_order,connected_components
import base64,re
from trimesh.ray.ray_pyembree import RayMeshIntersector
HOLLOW=lambda p:p['s'] in('artery','vein') and p['b'][0]>4000 or p['s'] in('digest','resp','uro') and re.search('trachea|bronch|pharynx|laryngeal mucosa|stomach|colon$|rectum|esophag|appendix|duoden|jejun|ileum|^anal canal$|bladder|urethra|ureter',p.get('en') or '')
rng=np.random.default_rng(1);K=96;r=np.sqrt((np.arange(K)+.5)/K);a=np.arange(K)*2.39996;DIR=np.c_[r*np.cos(a),r*np.sin(a),np.sqrt(1-r*r)]
def inner(t):
    n=t.face_normals;c=t.triangles_center;h=np.where(abs(n[:,:1])<.8,[[1.,0,0]],[[0,1.,0]]);e1=np.cross(n,h);e1/=np.linalg.norm(e1,axis=1)[:,None]+1e-12;e2=np.cross(n,e1);R=RayMeshIntersector(t);m=len(c);s=np.zeros(m)
    for d in DIR:
        w=e1*d[0]+e2*d[1]+n*d[2];s+=R.intersects_first(c+n*.03,w)>=0
    s/=K;A=t.area_faces;adj=t.face_adjacency;L=np.linalg.norm(t.vertices[t.face_adjacency_edges[:,0]]-t.vertices[t.face_adjacency_edges[:,1]],axis=1);ang=t.face_adjacency_angles;conv=t.face_adjacency_convex
    w=L*np.where(conv,np.exp(-ang/.5),1.)*8+1e-3;u=(s-.8)*A*np.where(s>.8,4,1) # cheap to cut along a sharp outward edge, as at a rim
    q=lambda x:np.maximum(0,np.round(x*200)).astype('i8');S,T=m,m+1;f=np.arange(m)
    i=np.r_[adj[:,0],adj[:,1],np.full(m,S),f];j=np.r_[adj[:,1],adj[:,0],f,np.full(m,T)];v=np.r_[q(w),q(w),q(u),q(-u)];g=coo_matrix((v,(i,j)),shape=(m+2,m+2)).tocsr().astype('i4')
    fl=maximum_flow(g,S,T).flow;rest=(g-fl);rest.data[rest.data<0]=0;rest.eliminate_zeros();o=breadth_first_order(rest,S,return_predecessors=False);z=np.zeros(m+2,bool);z[o]=1;return z[:m],s
def flags(i,light=0):
    v,f=raw(i,light);u,w=np.unique(v.round(2),axis=0,return_inverse=True);w=w.ravel();g=w[f];ok=(g[:,0]!=g[:,1])&(g[:,1]!=g[:,2])&(g[:,0]!=g[:,2]);t=trimesh.Trimesh(u,g[ok],process=False);z,s=inner(t)
    # pieces of the inner sheet that are too small to be a lumen go back
    adj=t.face_adjacency;k=z[adj[:,0]]&z[adj[:,1]];lab=connected_components(coo_matrix((np.ones(k.sum()),(adj[k,0],adj[k,1])),shape=(len(z),)*2),directed=False)[1];ar=np.bincount(lab,t.area_faces*z);z&=ar[lab]>max(150,.02*t.area_faces.sum())
    good=np.ones(len(u),bool);good[t.faces[~z]]=False;used=np.zeros(len(u),bool);used[t.faces[z]]=True;return v,(good&used)[w],s
def vol(v,f):a,b,c=v[f[:,0]],v[f[:,1]],v[f[:,2]];return -np.einsum('ij,ij->i',a,np.cross(b,c)).sum()/6000
if __name__=='__main__':
    R={}
    for i,p in enumerate(P):
        if ix[i][3]==0 or not HOLLOW(p):continue
        v,b,s=flags(i);b1=flags(i,1)[1];own=np.ones(len(v),bool);own[raw(i)[1]]=False;b|=b1&own;out=[];ml=[]
        for light in(0,1):
            f=raw(i,light)[1];f=f[b[f].all(1)];l=lids(v,f) if len(f) else [];out.append(l);g=np.concatenate([f,np.array(l,int).reshape(-1,3)]);ml.append(vol(v,g) if len(g) else 0)
        print(p['id'],p['n'],'ontelo ml %.1f karkea %.1f, seinä ml %.1f'%(ml[0],ml[1],-vol(*raw(i))),'kannet',len(out[0])//3,'sisäpisteitä %.2f'%b.mean(),flush=True)
        if ml[0]>.05 and ml[1]>.05 and (p['s'] not in('artery','vein') or ml[0]>-.3*vol(*raw(i))):R[p['id']]=[p['v'],p['f'],base64.b64encode(np.packbits(b,bitorder='little').tobytes()).decode(),*out]
    json.dump(R,open('ontelot.json','w'))

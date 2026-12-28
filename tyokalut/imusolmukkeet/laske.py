# Places and shapes of the lymph nodes: out come centre, axes, side of the hilum and weights of each node.
# ATLAS_TYO = work folder with the output of pura.mjs
import json,os,time,numpy as np
TYO=os.environ['ATLAS_TYO'].rstrip('/')+'/'

M=json.load(open(TYO+'p.json'));B=open(TYO+'p.bin','rb').read()
def g(m,k,d): o,n=m[k];return np.frombuffer(B,d,n,o)
for m in M:
    if 'x' in m: m['X']=g(m,'x','<f4').reshape(-1,3).astype(float);m['T']=g(m,'t','<i4').reshape(-1,3)
    if m.get('w'): m['W']=g(m,'w','<i4').reshape(-1,8);m['AO']=g(m,'ao','<i4').reshape(-1,2) if m['ao'] else None

import igl;from scipy.spatial import cKDTree
rng=np.random.default_rng(22);t0=time.time()
P=[m for m in M if 'X' in m];BY={m['id']:m for m in P}
NO={'fat','skin','lymf'};block=[m for m in P if (m['s'] not in NO or m['id']=='ductus_thoracicus') and m['n']!='Korvasylkirauhanen']
skin=BY['FMA7163'];nodes=[]
for m in P:
    if m['id'].startswith('imu_'):
        for i,X in enumerate(m['X'].reshape(-1,62,3)):
            d=np.linalg.norm(X[:,None]-X[None],axis=2);p,q=np.unravel_index(d.argmax(),d.shape);L=d[p,q];u=(X[p]-X[q])/L;c=(X[p]+X[q])/2;e=np.cross(u,[0,0,1] if abs(u[2])<.9 else [1,0,0]);e/=np.linalg.norm(e);r=np.array([np.ptp((X-c)@(np.cos(t)*e+np.sin(t)*np.cross(u,e))) for t in np.arange(0,np.pi,.1)]);W=min(r.mean(),L)
            nodes.append(dict(id=m['id'],i=i,c=c,u=u,L=L,W=W,X=X,w=m['W'][i*62:i*62+62],ao=m['AO'][i*62:i*62+62]))
C=np.array([n['c'] for n in nodes]);KT=cKDTree(C)
S=[];SP=[]
for j,m in enumerate(block+[skin]):
    V=m['X'][m['T']];cen=V.mean(1);rad=np.linalg.norm(V-cen[:,None],axis=2).max(1);k=KT.query(cen)[0]-rad<32
    # the mesentery is searched more widely
    k|=((np.abs(cen[:,0])<85)&(cen[:,2]>850)&(cen[:,2]<1095)&(cen[:,1]<-90));V=V[k]
    if not len(V): continue
    A=np.linalg.norm(np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0]),axis=1)/2;n=np.ceil(A*2.5).astype(int);r=np.repeat(np.arange(len(V)),n);b=rng.random((len(r),2));f=b.sum(1)>1;b[f]=1-b[f]
    q=V[r,0]+b[:,:1]*(V[r,1]-V[r,0])+b[:,1:]*(V[r,2]-V[r,0]);q=np.concatenate([q,V.reshape(-1,3)]);S.append(q);SP.append(np.full(len(q),j))
S=np.concatenate(S);SP=np.concatenate(SP);T=cKDTree(S);SK=len(block);print('pisteitä',len(S),round(time.time()-t0),flush=True)
bb=[(m['X'].min(0),m['X'].max(0)) for m in block]
def inside(Q,m): return igl.fast_winding_number(m['X'],np.ascontiguousarray(m['T'].astype(np.int64)),np.ascontiguousarray(Q))>.5
def within(Q):
    out=np.full(len(Q),-1)
    for j,m in enumerate(block):
        k=((Q>bb[j][0])&(Q<bb[j][1])).all(1)&(out<0)
        if k.any(): i=np.flatnonzero(k);out[i[inside(Q[i],m)]]=j
    k=out<0;i=np.flatnonzero(k);
    if len(i): out[i[~inside(Q[i],skin)]]=SK
    return out
def hits(c,u,L,W,g=.15): # how much of any surface is inside the node
    i=np.array(T.query_ball_point(c,L/2+g+.6));
    if not len(i): return {}
    d=S[i]-c;t=d@u;r=np.linalg.norm(d-t[:,None]*u,axis=1);sk=(SP[i]==SK)*.5;k=(t/(L/2+g+sk))**2+(r/(W/2+g+sk))**2<1
    j,n=np.unique(SP[i][k],return_counts=True);return dict(zip(j.tolist(),n.tolist()))
nm=lambda j:'Iho' if j==SK else ('ulkona' if j<0 else block[j]['n'])
wi=within(C);bad=[]
for n,w in zip(nodes,wi):
    n['h']=hits(n['c'],n['u'],n['L'],n['W'],0);n['in']=w;n['bad']=w>=0 or sum(n['h'].values())>=4
import collections
if __name__=='__main__':
    cc=collections.Counter()
    for n in nodes:
        if n['in']>=0: print('sisällä',n['id'],n['c'].round(),nm(n['in']))
        for j in n['h']: cc[(block+[skin])[j]['s']]+=n['h'][j]>=4
    print(sum(n['bad'] for n in nodes),'osuu johonkin',cc,round(time.time()-t0))

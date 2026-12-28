import json,numpy as np,trimesh,sys,os
D=os.environ.get('DD','.')
P=json.load(open(os.environ.get('SI','../bins')+'/data/osat.json'))['parts'];ix=json.load(open(D+'/ix.json'));V=np.fromfile(D+'/v.bin','f4').reshape(-1,3);F=np.fromfile(D+'/f.bin','u4').reshape(-1,3);L=np.fromfile(D+'/l.bin','u4').reshape(-1,3)
idx={p['id']:i for i,p in enumerate(P)}
def raw(i,light=0):
    i=idx.get(i,i);a,n,b,m,c,k=ix[i];return V[a:a+n].astype(float),(L[c:c+k] if light else F[b:b+m]).astype(int)
def weld(v,f,d=2):
    u,w=np.unique(v.round(d),axis=0,return_inverse=True);g=w.ravel()[f];g=g[(g[:,0]!=g[:,1])&(g[:,1]!=g[:,2])&(g[:,0]!=g[:,2])];return u,g
def mesh(i,light=0):
    u,g=weld(*raw(i,light));return trimesh.Trimesh(u,g,process=False)
def edges(t):
    c=np.unique(t.edges_sorted,axis=0,return_counts=True)[1];return int((c==1).sum()),int((c>2).sum())

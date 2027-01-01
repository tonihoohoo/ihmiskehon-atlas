# Edges that a move stretched by more than 1 mm: a web at a branch shows here. RAW=raw/ python3 tyokalut/luut/venyma.py ulos/id.json …
# A branch that is a separate piece and came loose is found by testit/jatkuvuus.mjs, not here.
import sys,json,numpy as np
from vaista import K
from scipy.spatial import cKDTree
for p in sys.argv[1:]:
  d=json.load(open(p));V=np.array(d['V'],float).reshape(-1,3);F=np.array(d['F']).reshape(-1,3);O=np.array(K.v(d['id']),float).reshape(-1,3)
  if len(O)!=len(V): print(d['id'],'eri määrä',len(O),len(V));continue
  E=np.unique(np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1),axis=0)
  a=np.linalg.norm(O[E[:,0]]-O[E[:,1]],axis=1);b=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1)
  m=(b-a)>1.0;c=(V[E[m,0]]+V[E[m,1]])/2
  s=np.linalg.norm(V-O,axis=1);o=[];r=c.copy();g=(b-a)[m]
  while len(r):
    i=g.argmax();n=np.linalg.norm(r-r[i],axis=1)<8;o.append((r[i].round().astype(int).tolist(),round(float(g[i]),1),int(n.sum())));r=r[~n];g=g[~n]
  print(d['id'],'siirto max',round(float(s.max()),1),'venyi',o[:6])

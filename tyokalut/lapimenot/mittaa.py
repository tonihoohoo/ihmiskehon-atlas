import sys,os,json,numpy as np,igl,time
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
os.environ.setdefault('ATLAS_TYO','/tmp/ty');sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','sukuelimet'))
from kirjasto import Keho
K=Keho(os.environ.get('RAW','/tmp/ty/raw/'))
def weld(i):
    V,F=K.v(i),K.f(i);_,a,b=np.unique(V.round(3),axis=0,return_index=True,return_inverse=True);T=b.reshape(-1)[F]
    return V[a],T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
if __name__=='__main__':
    t=time.time();M={i:weld(i) for i,p in K.P.items() if p['s'] in('muscle','bone','cart','tooth','artery','vein','nervep')}
    B={i:(v.min(0),v.max(0)) for i,(v,f) in M.items()}
    solid=[i for i in M if K.P[i]['s'] in('muscle','bone','cart','tooth')]
    # quality of the solids: open edges
    op={}
    for i in solid:
        e=np.sort(M[i][1][:,[[0,1],[1,2],[2,0]]].reshape(-1,2),1);_,c=np.unique(e,axis=0,return_counts=True);op[i]=float((c==1).mean())
    out=[]
    for i in M:
        if K.P[i]['s'] not in('artery','vein','nervep'):continue
        V,F=M[i];lo,hi=B[i]
        A=coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(V),)*2).tocsr()
        for q in solid:
            if (B[q][0]>hi).any() or (B[q][1]<lo).any():continue
            k=np.flatnonzero(((V>B[q][0])&(V<B[q][1])).all(1))
            if not len(k):continue
            w=igl.fast_winding_number(*M[q],np.ascontiguousarray(V[k]));k=k[w>.5]
            if not len(k):continue
            d=np.sqrt(np.maximum(igl.point_mesh_squared_distance(np.ascontiguousarray(V[k]),*M[q])[0],0))
            n,c=connected_components(A[k][:,k],directed=False)
            for j in range(n):
                m=c==j;X=V[k[m]]
                if d[m].max()<.3:continue
                out.append(dict(v=i,q=q,n=int(m.sum()),d=round(float(d[m].max()),2),md=round(float(np.median(d[m])),2),len=round(float(np.linalg.norm(X.max(0)-X.min(0))),1),c=X.mean(0).round(0).tolist(),p=X[d[m].argmax()].round(1).tolist()))
    json.dump(dict(out=out,open=op),open(sys.argv[2] if len(sys.argv)>2 else '/tmp/ty/tulos.json','w'));print(len(out),time.time()-t)

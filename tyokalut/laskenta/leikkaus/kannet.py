# lids over the open edges of every shell: fans over each connected loop, as indices to the vertices of the part. fine and light mesh. -> kannet.json {id:[v,f,[fine],[light]]}
from k import *
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
def lids(v,f):
    u,first,w=np.unique(v,axis=0,return_index=True,return_inverse=True);w=w.ravel();g=w[f];g=g[(g[:,0]!=g[:,1])&(g[:,1]!=g[:,2])&(g[:,0]!=g[:,2])];n=len(u)
    e=np.concatenate([g[:,[0,1]],g[:,[1,2]],g[:,[2,0]]]);s=np.where(e[:,0]<e[:,1],1,-1);k=e.min(1)*n+e.max(1);q,inv=np.unique(k,return_inverse=True);c=np.zeros(len(q),int);np.add.at(c,inv.ravel(),s)
    q=q[c!=0];c=c[c!=0]
    if not len(q):return []
    a,b=q//n,q%n;neg=c<0;a2=np.where(neg,b,a);b2=np.where(neg,a,b);m=np.abs(c);r=connected_components(coo_matrix((np.ones(len(a)),(a,b)),shape=(n,n)),directed=False)[1];o=[]
    for t in np.unique(r[a]):
        j=np.where(r[a]==t)[0];vs=np.unique(np.concatenate([a[j],b[j]]));ap=vs[np.linalg.norm(u[vs]-u[vs].mean(0),axis=1).argmin()]
        for i in j:
            if ap in(a2[i],b2[i]):continue
            o+=[first[b2[i]],first[a2[i]],first[ap]]*int(m[i])
    return [int(x) for x in o]
if __name__=='__main__':
    R={};tot=0
    for i,p in enumerate(P):
        if ix[i][3]==0:continue
        A=lids(*raw(i));B=lids(*raw(i,1))
        if A or B:R[p['id']]=[p['v'],p['f'],A,B];tot+=len(A)+len(B)
    json.dump(R,open('kannet.json','w'));print(len(R),'osaa',tot,'indeksiä',[(k,len(v[2])//3,len(v[3])//3) for k,v in sorted(R.items(),key=lambda x:-len(x[1][2])-len(x[1][3]))[:15]])

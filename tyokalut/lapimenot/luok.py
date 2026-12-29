# classifies every place where a vessel or nerve lies inside a muscle or bone: ends there / passes for a reason / fault
import re,sys,json,numpy as np,igl
from concurrent.futures import ThreadPoolExecutor
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components,dijkstra
from scipy.spatial import cKDTree
from mittaa import K,weld
S=lambda i:K.P[i]['s'];L=lambda i:(K.P[i].get('l') or '')
# parts that belong to the heart, the lungs, the liver or the outer genitals stay where they are
STAY=r'coronar|cardiac|ventric|circumflexus$|marginalis|posterolateralis|pulmonal|bronchial|hepat|penis|perineal|rectalis|cerebr|choroid|cerebelli|basilaris|ophthalm|durae'
TUBE=('artery','vein','nervep')
SKULL=r'Os (temporale|occipitale|frontale|sphenoid|ethmoid|pariet|zygom|lacr|nasale|palat)|Maxilla|Mandibula|Vomer|Concha|Dens|Malleus|Incus|Stapes'
# passes that anatomy knows: (vessel or nerve, what it goes through)
OK=[(r'.',SKULL),(r'.',r'[Ii]ntercostal'),(r'musculocutaneus',r'coracobrachialis'),(r'radialis',r'supinator'),(r'N\. medianus',r'pronator teres'),(r'N\. ulnaris',r'flexor carpi ulnaris'),
 (r'lumbosacralis|genitofemoralis|N\. femoralis|N\. obturatorius|cutaneus femoris|spinales',r'psoas'),(r'profunda femoris',r'adductor (magnus|brevis|minimus)'),(r'obturator',r'obturatorius'),
 (r'cava|Aorta|phrenic|vagus|sympath|azygos|epigastric|intercostales|oesoph|suprarenal',r'Diaphragma'),(r'epigastric|intercostales|iliohypo|lumbales|testicul|pampini',r'abdominis'),(r'epigastric',r'transversus thoracis'),
 (r'accessorius',r'sternocleido|trapezius'),(r'plexus brachialis',r'pectoralis major|scalenus medius|(supra|infra)spinatus|latissimus|teres major|subscapularis'),(r'pedis|manus|palmares|plantares|ulnaris',r'interosse|adductor (pollicis|hallucis)'),
 (r'iliaca|lumbosacralis|Cauda|spinales|sympath|glutea|glutei|pudend',r'sacrum'),(r'vertebralis|Cauda|spinales|spinalis|sympath',r'Vertebra|Atlas|Axis|sacrum|Discus'),(r'^(?!.*(intercost|spinales))',r'Pulmo'),(r'renal|testicul',r'Ren$'),(r'axillaris|circumflexae humeri',r'deltoideus'),(r'renal',r'abdominis|Diaphragma'),(r'glutei|glutea',r'gluteus'),(r'N\. tibialis',r'gastrocnemius'),(r'fibular',r'flexor hallucis longus'),(r'fibularis',r'fibularis longus'),(r'tibial',r'interosse'),
 (r'lumbales',r'psoas'),(r'pulmonal',r'abdominis|Diaphragma')] # the lumbar vessels run under the tendinous arches of the psoas; the lung vessels only touch the wall
allowed=lambda v,q:any(re.search(a,L(v)) and re.search(b,L(q)) for a,b in OK)
# broad muscles next to the skin: what does not belong to the skin runs on their deep side
SHEET=r'trapezius|Platysma|sternocleido|pectoralis major|obliquus externus'
SKINNY=r'saphena|cephalica|basilica|cutane|jugularis externa|suralis|clunium|mediana cubiti|manus|pedis|facialis|temporal|intercostales|accessorius|epigastric|superficialis|lumbales|iliohypo|spinales|plexus brachialis|auric|saphenus'
HEAD=1440
def prepare():
    ids=[i for i in K.P if S(i) in TUBE or S(i) in('muscle','bone','cart') or re.match(r'(Pulmo|Ren$)',L(i))]
    M={i:weld(i) for i in ids};tub=[i for i in ids if S(i) in TUBE];sol=[i for i in ids if S(i) not in TUBE]
    return M,tub,sol
def tips(M,tub):
    """ends of tubes that do not join another tube"""
    comp={};allv=[];lab=[];n0=0
    for i in tub:
        V,F=M[i];A=coo_matrix((np.ones(len(F)*3),(F[:,[0,1,2]].T.ravel(),F[:,[1,2,0]].T.ravel())),shape=(len(V),)*2).tocsr();n,c=connected_components(A,directed=False);comp[i]=(A,c,n);allv.append(V);lab.append(c+n0);n0+=n
    T=cKDTree(np.concatenate(allv));lab=np.concatenate(lab);cls=np.concatenate([[TUBE.index(S(i))]*len(M[i][0]) for i in tub]);out={};o=0
    for i,V in zip(tub,allv):
        A,c,n=comp[i];E=A.tocoo();G=coo_matrix((np.linalg.norm(V[E.row]-V[E.col],axis=1)+1e-4,(E.row,E.col)),shape=A.shape).tocsr();t=np.zeros(len(V),bool)
        first=np.array([np.flatnonzero(c==k)[0] for k in range(n)]);D=dijkstra(G,directed=False,indices=first,min_only=True);far=np.array([m[D[m].argmax()] for m in (np.flatnonzero(c==k) for k in range(n))]);D=dijkstra(G,directed=False,indices=far,min_only=True)
        nb=cKDTree(V);cand=[]
        deg=np.diff(A.indptr);mx=np.zeros(len(V));np.maximum.at(mx,E.row,D[E.col]);cand=np.flatnonzero(D>=mx)  # local maxima of the way along the tube
        for k in np.r_[cand,far]:
            near=np.array(nb.query_ball_point(V[k],7));near=near[c[near]==c[k]]
            if k not in far and D[near].max()>D[k]+.8:continue
            q=np.array(T.query_ball_point(V[k],3.0));
            if ((lab[q]!=c[k]+lab[o]-c[0])&(cls[q]==TUBE.index(S(i)))).any():continue
            t[k]=True
        out[i]=t;o+=len(V)
    return out,comp
def find(M,tub,sol,tip,comp):
    B={i:(M[i][0].min(0),M[i][0].max(0)) for i in M}
    def one(i):
        V,F=M[i];A=comp[i][0];r=[]
        for q in sol:
            if (B[q][0]>B[i][1]).any() or (B[q][1]<B[i][0]).any():continue
            k=np.flatnonzero(((V>B[q][0])&(V<B[q][1])).all(1))
            if not len(k):continue
            k=k[igl.fast_winding_number(*M[q],np.ascontiguousarray(V[k]))>.5]
            if not len(k):continue
            d=np.sqrt(np.maximum(igl.point_mesh_squared_distance(np.ascontiguousarray(V[k]),*M[q])[0],0));n,c=connected_components(A[k][:,k],directed=False)
            for j in range(n):
                m=c==j;kk=k[m];dd=d[m];X=V[kk]
                r.append(dict(v=i,q=q,k=kk,d=float(dd.max()),len=float(np.linalg.norm(np.ptp(X,axis=0))),p=X[dd.argmax()],end=bool(tip[i][kk].any()),ok=allowed(i,q)))
        return r
    with ThreadPoolExecutor(4) as ex:return [x for l in ex.map(one,tub) for x in l]
# the thigh vessels go through the opening of the great adductor just above the knee (hiatus adductorius)
hiatus=lambda v,q,z:bool(re.search(r'femoralis$|poplitea|saphenus|articulare genus|profunda femoris',L(v)) and re.search(r'adductor magnus',L(q)) and not re.match('N. fem',L(v))) and (np.asarray(z)<576)
fault=lambda o:not o['end'] and not o['ok'] and not hiatus(o['v'],o['q'],o['p'][2]) and o['d']>1.5
REG=lambda p:'pää' if p[2]>HEAD else 'yläraaja' if abs(p[0])>150 and p[2]>700 else 'kaula ja hartia' if p[2]>1300 else 'rinta' if p[2]>1110 else 'vatsa ja selkä' if p[2]>930 else 'lantio' if p[2]>790 else 'reisi' if p[2]>520 else 'polvi' if p[2]>390 else 'sääri' if p[2]>90 else 'jalkaterä'
if __name__=='__main__':
    import collections,time;t=time.time();M,tub,sol=prepare();tip,comp=tips(M,tub);print('tips',sum(x.sum() for x in tip.values()),time.time()-t);O=find(M,tub,sol,tip,comp);print(time.time()-t)
    O=[o for o in O if o['d']>1.5];print('yli 1.5 mm:',len(O),'päättyy',sum(o['end'] for o in O),'sallittu',sum(o['ok'] and not o['end'] for o in O),'vikoja',sum(map(fault,O)))
    f=[o for o in O if fault(o)];c=collections.Counter((REG(o['p']),{'muscle':'lihas','bone':'luu','cart':'rusto'}.get(S(o['q']),'elin')) for o in f);print(c)
    g=collections.defaultdict(list)
    for o in f:g[REG(o['p'])].append(o)
    for r in g:
        print('##',r)
        for o in sorted(g[r],key=lambda o:-o['d'])[:28]:print('  ',L(o['v'])[:34],o['v'][-5:],'|',S(o['q'])[0],L(o['q'])[:36],'|',round(o['d'],1),round(o['len']),o['p'].astype(int).tolist())

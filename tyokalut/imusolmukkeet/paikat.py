# Moves the nodes that are in a wrong place, and those that touch something, to free room. Then: papu.py
import pickle;from laske import *
g=np.arange(-14,15.);G=np.stack(np.meshgrid(g,g,g),-1).reshape(-1,3);R=np.linalg.norm(G,axis=1);G=G[(R<14.5)];G=G[np.argsort(np.linalg.norm(G,axis=1),kind='stable')]
def apart(n,c,s=1): # room to the other nodes: spheres along the axes
    A=lambda c,u,L,W:c+np.outer(np.linspace(-1,1,5)*max(0,(L-W)/2),u);a=A(c,n['u'],n['L']*s,n['W']*s)
    for o in nodes:
        if o is n or np.linalg.norm(o['c']-c)>22: continue
        b=A(o['c'],o['u'],o['L'],o['W']);d=np.linalg.norm(a[:,None]-b[None],axis=2).min()
        if d<(n['W']*s+o['W'])/2+.3: return False
    return True
def free(c,u,L,W,g=.5): return sum(hits(c,u,L,W,g).values())==0
def put(n,Q,us=None,scales=(1,.9,.8),near=False):
    for s in scales:
        o=0
        while o<len(Q):
            q=Q[o:o+200];w=within(q)
            for k in np.flatnonzero(w<0):
                u=n['u'] if us is None else us[o+k]
                if free(q[k],u,n['L']*s,n['W']*s):
                    n0=n['u'];n['u']=u
                    if apart(n,q[k],s): n['new']=q[k];n['s']=s;n['move']=float(np.linalg.norm(q[k]-n['c']));n['c']=q[k];n['L']*=s;n['W']*=s;return True
                    n['u']=n0
            o+=200
    return False
perp=lambda u:(lambda a:a/np.linalg.norm(a))(np.cross(u,[0,0,1] if abs(u[2])<.9 else [1,0,0]))
# 1. back of the head: from inside the skull to the outer side of the bone, under the skin
for n in nodes:
    if n['id'].startswith('imu_paa') and n['c'][1]>-30:
        n['laji']='takaraivo';c0=n['c'];sg=np.sign(c0[0]);b=[m for m in block if m['id']=='FMA52735'][0]
        a=np.stack(np.meshgrid(np.arange(14,48,1.),np.arange(-45,8,1.),np.arange(1492,1530,1.)),-1).reshape(-1,3)*[sg,1,1]
        d,_,cl=igl.point_mesh_squared_distance(a,b['X'],b['T'].astype(np.int64))[:3];d=np.sqrt(d);k=(d>1.2)&(d<7)&(np.linalg.norm(a-[sg*28,-21,1512],axis=1)<12);a,d,cl=a[k],d[k],cl[k];nr=(a-cl)/d[:,None]
        k=((a-[0,-90,1540])*nr).sum(1)>0;a,d,nr=a[k],d[k],nr[k] # outer side
        ord_=np.argsort(np.linalg.norm(a-[sg*28,-21,1512],axis=1));a,nr=a[ord_],nr[ord_];us=np.cross(nr,[1.,0,0]);us/=np.linalg.norm(us,axis=1)[:,None]
        print(n['id'],'takaraivo',put(n,a,us,(1,.9,.8,.7,.6)),n['c'],n.get('s'))
# 2. the mesentery: beside the branches of the superior mesenteric vessels, behind and between the loops of bowel
mes=[m for m in block if m['id'] in('Zaf309','Z62205')];SM=np.concatenate([m['X'] for m in mes]);km=cKDTree(SM);mu=[j for j,m in enumerate(block) if m['s'] in('muscle','lig')]
wall=np.concatenate([m['X'] for m in block if m['s']=='muscle' or m['n']=='Valkoinen jännesauma']);kw=cKDTree(wall)
sl=[n for n in nodes if n['id']=='imu_suolilieve'];keep=[]
for n in sl:
    d=km.query(n['c'])[0]-n['W']/2;n['far']=d>8 or kw.query(n['c'])[0]<8;keep+=[n] if not n['far'] else []
print('suolilieve jää',len(keep))
pt=SM[(SM[:,2]<1060)];ca=[];cu=[]
for p in pt[rng.permutation(len(pt))[:2600]]:
    q=SM[km.query_ball_point(p,7)];w,v=np.linalg.eigh(np.cov((q-q.mean(0)).T)) if len(q)>4 else (0,np.eye(3));t=v[:,2]
    for _ in range(4): r=rng.normal(size=3);r-=r@t*t;r/=np.linalg.norm(r);ca.append(p+r*rng.uniform(3,5.5));cu.append(t)
ca=np.array(ca);cu=np.array(cu);k=(kw.query(ca)[0]>10)&(ca[:,1]>-152)&(ca[:,2]<1062);ca,cu=ca[k],cu[k];di=[m for m in block if m['s']=='digest'];DX=np.concatenate([m['X'] for m in di]);DI=np.repeat(np.arange(len(di)),[len(m['X']) for m in di]);ne=DI[cKDTree(DX).query(ca)[1]];k=np.array([di[j]['n'] in('Tyhjäsuoli','Sykkyräsuoli') for j in ne]);ca,cu=ca[k],cu[k];w=within(ca);ca,cu=ca[w<0],cu[w<0];k=[free(c,u,8,4.2) for c,u in zip(ca,cu)];ca,cu=ca[k],cu[k];print('vapaita paikkoja',len(ca),ca.min(0),ca.max(0))
far=[n for n in sl if n['far']];have=[n['c'] for n in keep]
for n in far:n['old']=n['c'];n['c']=np.array([999.,0,0])
for n in far:
    d=np.min([np.linalg.norm(ca-h,axis=1) for h in have],axis=0);o=np.argsort(-d)[:300];n['laji']='suolilieve';n['c']=n['old']
    ok=put(n,ca[o],cu[o]);have.append(n['c']);print('suoli',ok,n['c'].round(),round(n['move']),round(float(km.query(n['c'])[0]),1))
# 3. the rest: the nearest free place, only for those that touch something
fail=0;mv=[]
for n in nodes:
    if 'laji' in n: continue
    arm=n['id']=='imu_kainalo_L' and n['i']==1 # with the arms up the skin of the armpit folds over this place, so the node goes a little forwards
    if arm or n['bad'] or not free(n['c'],n['u'],n['L'],n['W'],.4) or not apart(n,n['c']):
        n['laji']='osuma';n['arm']=arm;Q_=n['c']+G+(np.array([0,-5,-1.]) if arm else 0);k_=abs(Q_[:,0])<=abs(n['c'][0])+2 if 'lantio_sisa' in n['id'] else np.ones(len(G),bool) # in the pelvis not sideways, so that left and right stay alike
        g_=np.linalg.norm(G,axis=1);ok=any(put(n,Q_[(g_<=r)&k_],scales=(k,)) for k,r in((1,4),(.9,5),(.8,6),(.7,7),(1,14),(.8,14),(.7,14))) # a little smaller rather than far away
        if ok: mv.append(n['move'])
        else: fail+=1;print('EI PAIKKAA',n['id'],n['c'].round(),nm(n['in']),{nm(j):v for j,v in n['h'].items()})
mv=np.array(mv);print('siirretty',len(mv),'mediaani',np.median(mv),'max',mv.max(),'ei',fail)
for n in nodes:
    if n.get('move',0)>6 and n['laji']=='osuma': print(n['id'],n['c'].round(),round(n['move'],1),n['s'])
w=within(np.array([n['c'] for n in nodes]));print('sisällä lopuksi',[(n['id'],nm(x)) for n,x in zip(nodes,w) if x>=0]);pickle.dump(nodes,open(TYO+'paikat.pkl','wb'));print(round(time.time()-t0))

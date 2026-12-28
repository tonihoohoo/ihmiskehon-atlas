# The bean: 98 points, bent towards the side of the hilum, with a dent there. Then everything is measured again with the real surfaces.
import pickle;from laske import *
new=pickle.load(open(TYO+'paikat.pkl','rb'));NS,NR=12,8
def mesh():
    f=[];
    for i in range(NS):
        j=(i+1)%NS;f.append([0,2+i,2+j]);f.append([1,2+(NR-1)*NS+j,2+(NR-1)*NS+i])
        for r in range(NR-1): a=2+r*NS;b=a+NS;f+=[[a+i,b+i,b+j],[a+i,b+j,a+j]]
    return np.array(f)
def pt(th,ph,L,W,seed):
    z=np.cos(th);r=np.sin(th);x=r*np.cos(ph);y=r*np.sin(ph) # x: towards the hilum
    dent=.42*np.exp(-(z/.34)**2-(np.minimum(ph%(2*np.pi),2*np.pi-ph%(2*np.pi))/.75)**2);x=x*(1-dent);y=y*(.9+.06*np.sin(seed));b=.28*(z*z-.36)*(1-z**8*.55)
    k=1+.035*np.sin(2.1*z*2+seed)*np.cos(ph+seed*1.7)
    return np.stack([(x*k+b)*W/2,y*k*W/2,z*L/2*.985],-1)
def bean(L,W,seed):
    th=np.concatenate([[0,np.pi],np.repeat((np.arange(NR)+.8)/(NR+.6)*np.pi,NS)]);ph=np.concatenate([[0,0],np.tile(np.arange(NS)*2*np.pi/NS,NR)])
    x=pt(th,ph,L,W,seed);e=1e-4;d1=pt(th+e,ph,L,W,seed)-pt(th-e,ph,L,W,seed);d2=pt(th,ph+e,L,W,seed)-pt(th,ph-e,L,W,seed);n=np.cross(d1,d2);n[0]=[0,0,1];n[1]=[0,0,-1];n/=np.linalg.norm(n,axis=1)[:,None];return x,n
F=mesh()
if __name__=='__main__':
    ves=np.concatenate([m['X'] for m in P if m['s'] in('artery','vein')]);kv=cKDTree(ves);tot=0;worst=[]
    # weights: old ones by place, for the ones moved far those of the tissue round them
    ref=[m for m in P if m['s'] in('artery','vein','muscle','digest','bone')];RX=np.concatenate([m['X'] for m in ref]);RW=np.concatenate([m['W'] for m in ref]);kr=cKDTree(RX)
    x0,n0=bean(8,4,1.);print('tilavuus>0',np.einsum('ij,ij->i',np.cross(x0[F[:,1]]-x0[F[:,0]],x0[F[:,2]]-x0[F[:,0]]),x0[F].mean(1)).min(),'normaalit ulos',(np.einsum('ij,ij->i',np.cross(x0[F[:,1]]-x0[F[:,0]],x0[F[:,2]]-x0[F[:,0]]),n0[F].mean(1))>0).all())
    allq=[]
    for i,n in enumerate(new):
        u=n['u'];h=ves[kv.query(n['c'])[1]]-n['c'];h=h-h@u*u;h=h/np.linalg.norm(h) if np.linalg.norm(h)>.3 else np.cross(u,[0,1,0])/np.linalg.norm(np.cross(u,[0,1,0]))
        B=np.stack([h,np.cross(u,h),u]);x,nn=bean(n['L'],n['W'],i*2.399);n['V']=n['c']+x@B;n['N']=nn@B;allq.append(n['V'])
        old=n['X'];mv=n.get('move',0)
        if n.get('laji')=='osuma' or not mv: # moved a little: follows the same bones as before
            q=cKDTree(old-old.mean(0)).query(n['V']-n['c'])[1];n['w']=n['w'][q] if not n.get('arm') else np.tile([37,6,36,0,168,6,81,0],(98,1));n['ao']=n['ao'][q]
        else:
            q=kr.query(n['c'],12)[1];a=np.zeros(256)
            for w in RW[q]: np.add.at(a,w[:4],w[4:]/12)
            t=np.argsort(-a)[:4];v=np.floor(a[t]/a[t].sum()*255).astype(int);v[0]+=255-v.sum();t=np.where(v>0,t,0);n['w']=np.tile(np.concatenate([t,v]),(98,1));n['ao']=np.full((98,2),210)
        # surfaces inside the real bean
        k=np.array(T.query_ball_point(n['c'],n['L']/2+.5))
        c=int((igl.fast_winding_number(n['V'],F.astype(np.int64),S[k])>.5).sum()) if len(k) else 0
        if c>3: worst.append((c,n['id'],n['c'].round()))
    for it in range(9): # a point that still goes into something: the node gets a little smaller
        w=within(np.concatenate([n['V'] for n in new])).reshape(-1,98);b=np.flatnonzero((w>=0).any(1));print('siirto',it,len(b),[(new[i]['id'],new[i]['c'].round().tolist(),nm(w[i].max()),int((w[i]>=0).sum())) for i in b][:30] if it>5 else '')
        for i in b:
            n=new[i];q=(n['V'][w[i]>=0]-n['c']).mean(0);q/=np.linalg.norm(q)+1e-9
            if it<7: n['V']=n['V']-q*.35;n['c']=n['c']-q*.35
            else: n['V']=n['c']+(n['V']-n['c'])*.9;n['L']*=.9;n['W']*=.9
    w=within(np.concatenate([n['V'] for n in new]));print('kärkiä jonkin sisällä',(w>=0).sum(),'/',len(w),collections.Counter(nm(j) for j in w if j>=0).most_common(8));print('pinta läpäisee',worst)
    for k in sorted({n['id'] for n in new}): q=[n for n in new if n['id']==k];print(k,len(q),'%.1f x %.1f'%(np.mean([n['W'] for n in q]),np.mean([n['L'] for n in q])))
    for n in new:
        if n.get('laji')=='takaraivo': print(n['id'],n['c'].round(1),n['L'].round(1),n['W'].round(1))
    lo=np.array(json.load(open(TYO+'kehys.json'))['lo']);sc=json.load(open(TYO+'kehys.json'))['sc'];os.makedirs(TYO+'ulos',exist_ok=True)
    TXT={'imu_suolilieve':' Viidentoista solmukkeen paikka on valittu suolilievesuonten haarojen vierestä yleisen anatomisen tiedon mukaan.','imu_paa_L':' Takaraivon solmukkeen paikka takaraivoluun päällä on yleisen anatomisen tiedon mukainen.'};TXT['imu_paa_R']=TXT['imu_paa_L'];MI=json.load(open(TYO+'kehys.json'))['mi']
    for k in sorted({n['id'] for n in new}):
        q=[n for n in new if n['id']==k];V=np.concatenate([n['V'] for n in q]);raw=np.zeros((len(V),16),np.uint8);raw[:,:6]=np.round((V-lo)/sc*65535).astype('<u2').view(np.uint8).reshape(-1,6);raw[:,6:8]=np.concatenate([n['ao'] for n in q]);raw[:,8:11]=np.round(np.concatenate([n['N'] for n in q])*127).astype(np.int8).view(np.uint8)
        near={} # parts closer than 2.6 mm
        d,j=T.query(V,24,distance_upper_bound=2.6);ok=d<2.6;r,_=np.nonzero(ok);h=SP[j[ok]]
        for z in np.unique(h):
            if z!=SK: a=np.unique(r[h==z]);near[block[z]['id']]=(len(a),V[a].mean(0).round().astype(int).tolist())
        c=[[i,*x] for i,(m_,x) in sorted(near.items(),key=lambda e:-e[1][0]) if m_>=4][:14]
        mi=MI[k];mi=mi if 'Pavun muoto' in mi else mi.replace(' Yksittäinen solmuke',TXT.get(k,'')+' Pavun muoto ja lovi, josta suonet kulkevat, perustuvat yleiseen anatomiseen tietoon, eikä niitä ole mitattu. Yksittäinen solmuke')
        json.dump(dict(id=k,V=V.round(4).ravel().tolist(),raw=raw.ravel().tolist(),W=np.concatenate([n['w'] for n in q]).astype(int).ravel().tolist(),F=np.concatenate([F+98*i for i in range(len(q))]).ravel().tolist(),virhe=[0,.35],c=c,t=dict(mi=mi)),open(TYO+f'ulos/{k}.json','w'),ensure_ascii=False)
    print('kesto',round(time.time()-t0))

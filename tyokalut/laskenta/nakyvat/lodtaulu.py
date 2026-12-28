import json,numpy as np,igl,time
v=np.fromfile('t/v.bin','f4').reshape(-1,3);n=np.fromfile('t/n.bin','f4').reshape(-1,3);x0=np.fromfile('t/x0.bin','u4').reshape(-1,3);x1=np.fromfile('t/x1.bin','u4').reshape(-1,3);ix=json.load(open('t/ix.json'));rng=np.random.default_rng(1);out=[];t=time.time()
for a,nv,b,f,c,f1 in ix:
    V=v[a:a+nv].astype(float);N=n[a:a+nv];F=x0[b:b+f].astype(np.int64);L=x1[c:c+f1].astype(np.int64)
    A=np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1)/2;area=A.sum()
    k=rng.choice(f,1500,p=A/area);u=rng.random((1500,2));s=np.sqrt(u[:,:1]);w=np.hstack([1-s,s*(1-u[:,1:]),s*u[:,1:]]);P=(V[F[k]]*w[...,None]).sum(1);PN=(N[F[k]]*w[...,None]).sum(1);PN/=np.linalg.norm(PN,axis=1,keepdims=True)+1e-9
    d,j,C=igl.point_mesh_squared_distance(P,V,L)[:3];d=np.sqrt(d)
    # fine vertices too: ends of branches
    dv=np.sqrt(igl.point_mesh_squared_distance(V,V,L)[0]).max() if f!=f1 else 0
    T=V[L[j]];e0=T[:,1]-T[:,0];e1=T[:,2]-T[:,0];q=C-T[:,0];d00=(e0*e0).sum(1);d01=(e0*e1).sum(1);d11=(e1*e1).sum(1);d20=(q*e0).sum(1);d21=(q*e1).sum(1);den=d00*d11-d01**2+1e-12;y=np.clip((d11*d20-d01*d21)/den,0,1);z=np.clip((d00*d21-d01*d20)/den,0,1)
    M=N[L[j,0]]*(1-y-z)[:,None]+N[L[j,1]]*y[:,None]+N[L[j,2]]*z[:,None];M/=np.linalg.norm(M,axis=1,keepdims=True)+1e-9;ang=np.degrees(np.arccos(np.clip((M*PN).sum(1),-1,1)))
    out.append([round(float(x),3) for x in (np.percentile(d,50),np.percentile(d,90),np.percentile(d,99),dv,np.percentile(ang,50),np.percentile(ang,90),area)])
json.dump(out,open('t/taulu.json','w'));o=np.array(out);print(time.time()-t,'s');print('p50,p90,p99,max,ang50,ang90 quantiles 10..99');print(np.percentile(o,[10,50,90,99],axis=0).round(2))

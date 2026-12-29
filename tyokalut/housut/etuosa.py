"""The front of the shorts: the flat plate and the hollow under it (housut.py left the outer genitals out of the body the cloth is laid on) become one soft, covering curve from the lower belly to the crotch.
The cloth is opened into a straddle, laid like a taut sheet over a plain smooth form in front of the pubis, and carried back. The form is an ellipsoid: a general shape by common anatomical knowledge, not measured, with no details.
Only these vertices of data/housut.muoto.json move; their number, the triangles and the flank under the arm stay. A second run changes nothing, another input stops it.
   python3 tyokalut/housut/etuosa.py site   (numpy, scipy)"""
import sys,json,gzip,base64,hashlib,os
import numpy as np
from scipy.sparse import coo_matrix,diags
FROM='d9c167e4dd7d9848dcb77cf25bf9233dd32ecf67aa7a6246640c8bdda8f607cf';C0,AX=np.array([0,-150.,760.]),np.array([56.,42.,58.]) # the form: centre and half axes, mm
f=sys.argv[1]+'/data/housut.muoto.json';J=json.load(open(f));b=gzip.decompress(base64.b64decode(J['data']));h=hashlib.sha256(b).hexdigest()
if J.get('etuosa')==h: print('already done');sys.exit()
if h!=FROM: sys.exit('housut.muoto.json is not the one this was made for: '+h)
M=json.load(open(sys.argv[1]+'/data/osat.json'));lo,sc=np.array(M['lo']),M['sc'];rig=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../rig.json')))['groups'];GI={g['n']:i for i,g in enumerate(rig)};NG=len(rig)
n,m=np.frombuffer(b,'<u4',2);V=np.frombuffer(b,np.uint8,n*16,8).reshape(-1,16).copy();K=np.frombuffer(b,np.uint8,n*8,8+n*16).reshape(-1,8).copy();q=np.frombuffer(b,'<u2',m,8+n*24).reshape(-1,3).astype(int)
r0=V[:,:6].copy().view('<u2')/65535*sc+lo;W=np.zeros((n,NG))
for i in range(4): np.add.at(W,(np.arange(n),K[:,i]),K[:,4+i]/255)
B=np.zeros((NG,3,4));B[:,:,:3]=np.eye(3)
for s,k in(('L',1),('R',-1)): # legs 27 degrees apart, as in housut.py
    c=np.array(rig[GI['thigh'+s]]['j'][0]['p']);a,t=np.radians(-27*k),np.radians(8);R=np.array([[np.cos(a),0,np.sin(a)],[0,1,0],[-np.sin(a),0,np.cos(a)]])@np.array([[1,0,0],[0,np.cos(-t),-np.sin(-t)],[0,np.sin(-t),np.cos(-t)]])
    for g in('thigh','shin','foot','pat','toes'): B[GI[g+s],:,:3]=R;B[GI[g+s],:,3]=c-R@c
mat=lambda W:np.einsum('ng,gij->nij',W,B)
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def normals(y):
    e=np.cross(y[q[:,1]]-y[q[:,0]],y[q[:,2]]-y[q[:,0]]);N=np.zeros_like(y)
    for i in range(3): np.add.at(N,q[:,i],e)
    return N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
E=np.concatenate([q[:,[0,1]],q[:,[1,2]],q[:,[2,0]]]);E=np.r_[E,E[:,::-1]];A=coo_matrix((np.ones(len(E)),E.T),shape=(n,n)).tocsr();A.data[:]=1;A=diags(1/np.asarray(A.sum(1)).ravel())@A
Mt=mat(W);y0=np.einsum('nij,nj->ni',Mt[:,:,:3],r0)+Mt[:,:,3]
# where the cloth is free to move: the front between the groins, faded out to the belly, the thighs and the seat
g=np.sqrt((y0[:,0]/108)**2+((y0[:,2]-765)/115)**2);free=(1-sst(.5,1.,g))*(1-sst(-112,-80,y0[:,1]))
E0=np.linalg.norm(y0[q[:,0]]-y0[q[:,1]],axis=1)[free[q[:,0]]>.3];print('free',(free>.05).sum(),'edges mm',np.percentile(E0,[10,50,95]).round(1))
y=y0.copy()
for i in range(500):
    c=C0;ax=AX*min(1,.3+i/200)
    y+=.6*free[:,None]*(A@y-y) # taut
    u=(y-c)/ax;l=np.linalg.norm(u,axis=1);k=(l<1)&(free>.02);y[k]+=((u[k]/np.maximum(l[k],.05)[:,None]*ax+c)-y[k])*np.minimum(1,free[k]*1.6)[:,None] # over the form
for _ in range(40): y+=.5*free[:,None]*(A@y-y)
d=np.linalg.norm(y-y0,axis=1);print('moved',(d>.2).sum(),'most mm',d.max().round(1))
s=sst(2,20,d)[:,None]*free[:,None];P=np.zeros(NG);P[0]=1;w=W*(1-.8*s)+P*.8*s # what lies on the form goes with the pelvis
for _ in range(90): w=np.where(d[:,None]>.2,.5*w+.5*(A@w),w)
o=np.argsort(-w,1)[:,:4];t=np.take_along_axis(w,o,1);t/=t.sum(1,keepdims=True);e=np.floor(t*255).astype(int);e[:,0]+=255-e.sum(1);mv=d>.2;K[mv,:4]=o[mv];K[mv,4:]=e[mv]
w=np.zeros((n,NG))
for i in range(4): np.add.at(w,(np.arange(n),K[:,i]),K[:,4+i]/255)
Mt=mat(w);r=np.linalg.solve(Mt[:,:,:3],(y-Mt[:,:,3])[...,None])[...,0]
N1,N0=normals(y),normals(y0);old=V[:,8:11].view(np.int8)/127.;to=lambda v:(lambda a:a/np.linalg.norm(a,axis=1,keepdims=True))(np.einsum('nji,nj->ni',Mt[:,:,:3],v))
near=mv|(np.asarray(A@mv.astype(float))>0);f1=np.where(near,sst(0,2,np.maximum(d,A@d)),0)[:,None];nr=old*(1-f1)+to(N1)*f1;nr/=np.linalg.norm(nr,axis=1,keepdims=True)
V[mv,:6]=np.round((r[mv]-lo)/sc*65535).clip(0,65535).astype('<u2').view(np.uint8).reshape(-1,6);V[near,8:11]=np.round(nr[near]*127).astype(np.int8).view(np.uint8)
z=b[:8]+V.tobytes()+K.tobytes()+b[8+n*24:];J['tavut']=len(z);J['data']=base64.b64encode(gzip.compress(z,9,mtime=0)).decode();J['etuosa']=hashlib.sha256(z).hexdigest()
json.dump(J,open(f,'w'),ensure_ascii=False,separators=(',',':'))

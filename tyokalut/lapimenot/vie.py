# writes the moved tubes for asenna.mjs: python3 vie.py siirto.npz ulos/
import sys,os,json,numpy as np
from luok import *
NOTE=' Kulkua on siirretty %s yleisen anatomisen tiedon mukaan, joten siirretty kohta on mallinnettu.'
MUSCLE=' Lihasta on nostettu hieman sen alla kulkevien suonten päälle yleisen anatomisen tiedon mukaan, joten siirretty kohta on mallinnettu.'
def normals(X,F):
    n=np.zeros_like(X);f=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]])
    for c in range(3):np.add.at(n,F[:,c],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
J=np.fromfile(os.environ.get('RAW','/tmp/ty/raw/')+'j.bin','<u4').reshape(-1,3)
# the triangles of the light mesh stay the same too: made anew they would be twice as many
def F1(i):p=K.P[i];return J[p['a'][3]:p['a'][3]+p['f1']]
def main(mv,out):
    os.makedirs(out,exist_ok=True)
    for f in os.listdir(out):os.remove(os.path.join(out,f))
    for i,u in mv.items():
        tube=S(i) in TUBE
        V=K.v(i);X0,F=weld(i);_,b=np.unique(V.round(3),axis=0,return_inverse=True);b=b.reshape(-1);X=X0+u;m=np.linalg.norm(u,axis=1)
        raw=K.r(i).copy();far=m[b]>.1;raw[far,:6]=np.round((X[b]-K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1,6)[far]
        q=raw[:,8:11].view(np.int8)/127.+(normals(X,F)-normals(X0,F))[b];q/=np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9);raw[far,8:11]=np.round(q[far]*127).astype(np.int8).view(np.uint8)
        W=raw[:,:6].copy().view('<u2')*K.sc/65535+K.lo;t={};mi=K.P[i].get('mi') or '';note=NOTE%'lihasten väliin'
        if tube and m.max()>3 and note.strip() not in mi:t['mi']=(mi+note).strip()
        elif S(i)=='muscle' and m.max()>3 and MUSCLE.strip() not in mi:t['mi']=(mi+MUSCLE).strip()
        elif mi:t['mi']=mi
        json.dump(dict(id=i,V=W.round(4).ravel().tolist(),raw=raw.ravel().tolist(),W=K.w(i).ravel().tolist(),F=K.f(i).ravel().tolist(),jarj=1,F1=F1(i).ravel().tolist(),virhe=[0,.15],t=t),open(os.path.join(out,i+'.json'),'w'),ensure_ascii=False)
    print('osia',len(mv))
if __name__=='__main__':main(dict(np.load(sys.argv[1])),sys.argv[2])

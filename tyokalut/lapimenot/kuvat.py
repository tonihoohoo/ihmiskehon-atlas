import sys,os,json,numpy as np,subprocess
from luok import *
C={'artery':'#d0281e','vein':'#2f62c9','nervep':'#e8c21a','bone':'#e9e0c8','cart':'#cfe0e6','muscle':'#b0685c'}
# name, target, direction from target to the camera, half height, hidden muscles
SH=[('kasvo_L',(45,-125,1455),(.75,-.65,0),45,r'^$'),('kasvo2_L',(45,-125,1455),(.75,-.65,0),45,r'Platysma'),('kaula3_L',(35,-110,1400),(.8,-1,0),75,r'Platysma'),('niska_L',(80,-60,1370),(.3,1,.2),75,r'^$'),('kasvo_R',(-45,-125,1455),(-.75,-.65,0),45,r'^$'),('kaula2_R',(-35,-110,1400),(-.8,-1,0),75,r'Platysma|sternocleido'),('kyyn2_R',(-225,-90,930),(-.2,-1,0),80,r'palmaris longus|carpi radialis$|superficialis'),('kanava1_L',(48,-105,590),(-.5,-1,0),60,r'sartorius|gracilis|vastus medialis|rectus fem'),('kanava2_L',(48,-105,590),(-1,-.2,0),60,r'sartorius|gracilis|semi'),('reisi_edesta_L',(75,-100,650),(.25,-1,0),165,r'sartorius|rectus femoris|fasciae'),('reisi_sisalta_L',(40,-90,600),(-1,-.35,0),165,r'sartorius|gracilis'),('reisi_takaa_L',(70,-60,650),(0,1,0),165,r'gluteus maximus|semitend|biceps femoris'),
 ('polvi_takaa_L',(75,-50,400),(0,1,0),120,r'gastrocn'),('saari_takaa_L',(80,-50,230),(-.1,1,0),150,r'gastrocn|soleus|plantaris'),('saari_edesta_L',(100,-60,230),(.5,-1,0),150,r'tibialis anterior'),
 ('pakara_L',(85,-40,850),(.35,1,.1),110,r'gluteus maximus'),('pakara2_L',(85,-40,850),(.35,1,.1),110,r'gluteus (maximus|medius)'),('olkavarsi_takaa_L',(195,-50,1190),(.3,1,0),120,r'caput longum|deltoideus, pars (spin|acro)'),('olka_takaa_L',(170,-50,1290),(.2,1,0),90,r'deltoideus'),
 ('kyynarvarsi_edesta_L',(225,-90,960),(0,-1,0),130,r'palmaris longus|carpi radialis$|superficialis'),('selka_L',(60,-20,1290),(.2,1,.1),110,r'trapezius|latissimus|rhomboid'),('rinta_L',(110,-140,1270),(.3,-1,0),110,r'pectoralis major|Platysma'),('kaula_L',(35,-110,1400),(.8,-1,0),75,r'Platysma|sternocleido'),('vatsa',(0,-100,980),(0,-1,0),130,r'rectus abd|obliq|transversus abd'),('jalkapohja_L',(85,-110,20),(0,0,-1),110,r'flexor digitorum brevis')]
def dump(M,out,shots):
    os.makedirs(out,exist_ok=True)
    for n,at,d,h,hide in shots:
        L0=[]
        for i,(V,F) in M.items():
            if S(i) not in C or re.search(hide,L(i)) or re.search(r'penis|perineal|pampini|testicul|cremaster|bulbo|ischiocav',L(i)):continue
            c=np.array(at);
            if ((V.min(0)>c+h*1.5)|(V.max(0)<c-h*1.5)).any():continue
            F=F[(np.abs(V[F[:,0]]-c)<h*1.25).all(1)]
            if not len(F):continue
            a,b=np.unique(F,return_inverse=True);V=V[a];F=b.reshape(-1,3)
            L0.append(dict(v=V.round(2).ravel().tolist(),f=F.ravel().tolist(),c=C[S(i)]))
        json.dump(L0,open(f'{out}/{n}.json','w'))
if __name__=='__main__':
    M,tub,sol=prepare();mv=dict(np.load(sys.argv[1]));N=dict(M);pat=sys.argv[2] if len(sys.argv)>2 else '.'
    for i,u in mv.items():
        if i in M:N[i]=(M[i][0]+u,M[i][1])
    sh=[s for s in SH if re.search(pat,s[0])];dump(M,'/tmp/ty/ka',sh);dump(N,'/tmp/ty/kb',sh);u=lambda d:(np.array(d)/np.linalg.norm(d)).tolist()
    json.dump([dict(n=a,at=b,d=u(c),h=h) for a,b,c,h,_ in sh],open('/tmp/ty/shots.json','w'));subprocess.run(['node','kuva.mjs','/tmp/ty/ka','/tmp/ty/kb','/tmp/ty/img','/tmp/ty/shots.json'],env={**os.environ,'THREE':'/tmp/t/node_modules/three/build/three.min.js'},check=True)
    from PIL import Image
    for k in range(0,len(sh),2):
        P=[Image.open(f'/tmp/ty/img/{s[0]}_{t}.jpg') for s in sh[k:k+2] for t in'ab'];w=Image.new('RGB',(760*len(P),900))
        for j,p in enumerate(P):w.paste(p,(760*j,0))
        w.resize((w.width*2//3,600)).save(f'/tmp/ty/img/arkki{k//2}.jpg',quality=88)

import os;os.environ.setdefault('SI','../bins')
from k import *
import ctypes as C
from PIL import Image,ImageDraw,ImageFont
lib=C.CDLL('./ras.so');ptr=lambda a:a.ctypes.data_as(C.c_void_p)
LK=json.load(open('look.json'));hx=lambda h:np.array([int(h[i:i+2],16) for i in(1,3,5)],float)
A_=np.array([hx(l[0]) for l in LK]);B_=np.array([hx(l[1]) for l in LK]);KI=np.array([l[2] for l in LK])
ham={p['ham'] if 'ham' in p else -1 for p in P}
nm=lambda i:(P[i]['n'] or P[i]['id'])+(' '+P[i]['e'] if P[i].get('e') else '')
BB=[None if m==0 else (V[a:a+n].min(0),V[a:a+n].max(0)) for a,n,b,m,c,k in ix]
hammask=lambda p:p['id'].startswith('hammas_')
import re
HAIR=[i for i,p in enumerate(P) if re.search('hairs|eyebrows',p.get('en') or '')]
SKIP=set(HAIR)|{i for i,p in enumerate(P) if p['id'].startswith('korvalehti_')}
LAY={i for i,p in enumerate(P) if re.search('^(enamel|dentine) of|^dental pulp|^periodontal lig|^cementum of',p.get('en') or '')}
WHOLE={(idx[p['ham']] if isinstance(p['ham'],str) else p['ham']) for p in P if 'ham' in p}
F32=F.astype('u4').copy();L32=L.astype('u4').copy()
LID={idx[k]:v for k,v in json.load(open('kannet.json')).items()} if os.path.exists('kannet.json') and not os.environ.get('EIKANTTA') else {}
def cut(z,x0,x1,y0,y1,s=2,light=0,hide=(),only=None):
    W,H=int((x1-x0)*s),int((y1-y0)*s);Z=np.full((H,W),-1e9,'f4');I=np.full((H,W),-1,'i2');B=np.zeros((H,W),'i1');N=np.full((H,W,4),-1,'i2');wv=np.zeros((H,W,4),'i1');T=np.zeros((H,W),'i4');N0=np.zeros_like(N);w0=wv.copy()
    for i,(a,n,b,m,c,k) in enumerate(ix):
        if m==0 or i in SKIP or i in WHOLE or i in hide or (only is not None and i not in only):continue
        lo,hi=BB[i]
        if lo[2]>z or hi[0]<x0 or lo[0]>x1 or hi[1]<y0 or lo[1]>y1:continue
        v=np.ascontiguousarray(V[a:a+n]);f=np.ascontiguousarray(L32[c:c+k] if light else F32[b:b+m])
        q=LID.get(i)
        if q and q[3 if light else 2]:f=np.concatenate([f,np.array(q[3 if light else 2],'u4').reshape(-1,3)])
        lib.part(ptr(v),ptr(f),len(f),i,C.c_double(z),C.c_double(x0),C.c_double(y1),C.c_double(s),W,H,ptr(Z),ptr(I),ptr(B),ptr(N if hi[2]>z else N0),ptr(wv if hi[2]>z else w0),ptr(T),int(i in LAY and hi[2]>z))
    return dict(Z=Z,I=I,B=B,N=N,w=wv,z=z,x0=x0,y1=y1,s=s)
FT=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',11)
def pic(r,name=None,names=0,out=None):
    I,B,Z,z,s=r['I'],r['B'].astype(bool),r['Z'],r['z'],r['s'];H,W=I.shape;im=np.zeros((H,W,3))+30;ok=I>=0;j=I[ok]
    c=(A_[j]+B_[j])/2;sk=KI[j]==3;c[sk]=[215,168,95];cutf=B[ok];d=z-Z[ok]
    far=c*.45+np.array([30,40,70])*np.exp(-d/25)[:,None]*0+0;far=far*(.35+.65*np.exp(-d/40))[:,None]+np.array([0,25,45]);im[ok]=np.where(cutf[:,None],c,far)
    e=np.zeros((H,W),bool);k=I.astype(int)*2+B;e[:,1:]|=k[:,1:]!=k[:,:-1];e[1:]|=k[1:]!=k[:-1];im[e]*=.45
    p=Image.fromarray(im.clip(0,255).astype('u1'));D=ImageDraw.Draw(p);st=next(q for q in(2,5,10,20,50,100) if q*s>=55)
    for x in range(int(np.ceil(r['x0']/st))*st,int(r['x0']+W/s)+1,st):D.text(((x-r['x0'])*s-6,H-13),str(x),fill=(0,255,255),font=FT)
    for y in range(int(np.ceil((r['y1']-H/s)/st))*st,int(r['y1'])+1,st):D.text((1,(r['y1']-y)*s-6),str(y),fill=(0,255,255),font=FT)
    if names:
        from scipy import ndimage as nd
        seen=[]
        for i in np.unique(I[B&ok]):
            if P[i]['s']=='skin':continue
            l,n=nd.label((I==i)&B);sz=nd.sum(np.ones_like(l),l,range(1,n+1));q=int(np.argmax(sz))+1
            if sz.max()<names:continue
            dt=nd.distance_transform_edt(l==q);y,x=np.unravel_index(dt.argmax(),dt.shape);seen.append((i,x,y))
        for i,x,y in seen:D.text((x-14,y-6),str(i),fill=(255,255,255),font=FT,stroke_width=1,stroke_fill=(0,0,0))
        r['seen']=[i for i,_,_ in seen]
    D.text((4,2),f"{name or ''} z{z}",fill=(255,255,0),font=FT)
    if out:p.save(out)
    return p
def leg(r):return '; '.join(f'{i}={nm(i)}' for i in r['seen'])
def sheet(L,out,cols=2):
    w=max(p.width for p in L);h=max(p.height for p in L);S=Image.new('RGB',(w*cols,h*-(-len(L)//cols)))
    for i,p in enumerate(L):S.paste(p,(i%cols*w,i//cols*h))
    S.save(out,quality=90)
def true(r,name=None,names=0):
    "what a right cut would show: innermost part that holds the point; magenta = wound twice or inside out"
    N,w=r['N'],r['w'];vol=np.array([1e18 if b is None else np.prod(b[1]-b[0]+.1) for b in BB]+[1e19]);vol[idx['FMA7163']]=1e17
    q=vol[N].argmin(-1);I=np.take_along_axis(N,q[...,None],-1)[...,0];ww=np.take_along_axis(w,q[...,None],-1)[...,0]
    t=dict(r);t['I']=I;t['B']=np.ones_like(I,'i1');t['Z']=np.full(I.shape,r['z'],'f4');p=pic(t,name,names);r['seen']=t.get('seen',[])
    a=np.array(p);bad=(I>=0)&(ww!=1)&(I!=idx['FMA7163']);a[bad]=(a[bad]*.4+np.array([255,0,255])*.6).astype('u1');return Image.fromarray(a)

# aivorako.py <julkaisu>: the gap between the halves of the brain is an open space in the cut-face file, not fat; second run changes nothing
# A cut along the midline leaves the falx and the fluid out (gather() in leikkaus.js), so that the inner sides of the halves are seen. What no part fills there was painted as fat in blocks.
import sys,json,gzip,base64,numpy as np
import k as K_
from scipy.ndimage import binary_dilation
f=sys.argv[1]+'/data/leikkaus.muoto.json';J=json.load(open(f));raw=gzip.decompress(base64.b64decode(J['data']));hl=int.from_bytes(raw[:4],'little');h=json.loads(raw[4:4+hl]);at=4+hl+h['nk']*4+h.get('nb',0);run=raw[at:]
X,Y,Z=h['n'];val=[];cnt=[];i=0
while i<len(run):
    v=run[i];i+=1;n=s=0
    while 1:
        c=run[i];i+=1;n|=(c&127)<<s;s+=7
        if c<128:break
    val.append(v);cnt.append(n)
d=np.repeat(np.array(val,'u1'),cnt).reshape(Z,Y,X)
p,t=K_.raw('aivoneste');T=p[t];s,O=h['h'],np.array(h['O']);m=np.zeros(d.shape,bool);ax=lambda k,n:O[k]+(np.arange(n)+.5)*s # the fluid is one closed volume that fills the skull, brain and all
for iy,y in enumerate(ax(1,Y)):
    a=T[(T[:,:,1].min(1)<=y)&(T[:,:,1].max(1)>=y)]
    if not len(a):continue
    for ix,x in enumerate(ax(0,X)):
        if abs(x)>10:continue
        x0,y0=x+.013,y+.017;q=a-[x0,y0,0];U=q[:,1,0]*q[:,2,1]-q[:,2,0]*q[:,1,1];V=q[:,2,0]*q[:,0,1]-q[:,0,0]*q[:,2,1];W=q[:,0,0]*q[:,1,1]-q[:,1,0]*q[:,0,1]
        k=((U>=0)&(V>=0)&(W>=0))|((U<=0)&(V<=0)&(W<=0));D=(U+V+W);k&=D!=0;z=np.sort((U*q[:,0,2]+V*q[:,1,2]+W*q[:,2,2])[k]/D[k])
        if len(z):m[(ax(2,Z)>z[0])&(ax(2,Z)<z[-1]),iy,ix]=1 # from the floor to the roof of the skull
m[ax(2,Z)<1485]=0;m=binary_dilation(m,np.ones((3,3,1),bool));new=d.copy();new[m]=1;assert m.sum()>1000,'kallon sisätilaa ei löytynyt';print('aivojen rako: avattu',int((new!=d).sum()),'/',int(m.sum()),'ruutua')
if (new==d).all():print('leikkaus ennallaan');sys.exit()
fl=new.ravel();st=np.r_[0,np.where(np.diff(fl))[0]+1,fl.size];out=bytearray()
for p,n in zip(st[:-1],np.diff(st)):
    out.append(int(fl[p]));n=int(n)
    while 1:
        c=n&127;n>>=7;out.append(c|(128 if n else 0))
        if not n:break
r=raw[:at]+bytes(out);J['tavut']=len(r);J['data']=base64.b64encode(gzip.compress(r,9,mtime=0)).decode();json.dump(J,open(f,'w'),ensure_ascii=False,separators=(',',':'))

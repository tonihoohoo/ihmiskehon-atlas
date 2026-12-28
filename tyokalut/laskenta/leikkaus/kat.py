import numpy as np,json
from PIL import Image,ImageDraw
d=np.load('tila3d.npz');pt=d['part'];sk=d['sk'];lo=d['lo'];h=float(d['h'])
P=json.load(open(__import__('os').environ.get('SI','../bins')+'/data/osat.json'))['parts'];S=[p['s'] for p in P]+['-'];C={'bone':(230,220,190),'tooth':(255,255,255),'cart':(150,220,230),'muscle':(150,50,45),'lig':(220,200,160),'artery':(255,60,40),'vein':(70,90,220),'heart':(190,40,60),'nerve':(230,170,190),'nervep':(240,220,60),'resp':(200,120,160),'digest':(200,140,90),'uro':(120,200,120),'endo':(230,150,30),'sense':(120,240,200),'lymf':(90,200,60),'fat':(240,210,120),'-':(0,0,0)}
T=np.array([C.get(s,(255,0,255)) for s in S],'u1')
def im(p,s,out,k=4,off=(0,0)):
    a=T[p];a[(p<0)&s]=(60,60,60);i=Image.fromarray(a[::-1]).resize((a.shape[1]*k,a.shape[0]*k),0);D=ImageDraw.Draw(i)
    H=a.shape[0]
    for y in range(0,H,8):D.text((0,(H-1-y)*k),str(int(off[1]+(y+.5)*h)),fill=(0,255,255))
    for x in range(0,a.shape[1],12):D.text((x*k,0),str(int(off[0]+(x+.5)*h)),fill=(0,255,255))
    i.save(out)
xi=lambda x:int((x-lo[0])/h);yi=lambda y:int((y-lo[1])/h);zi=lambda z:int((z-lo[2])/h)
if __name__=='__main__':
    z0=zi(1370);a=[]
    im(pt[z0:,:,xi(0)],sk[z0:,:,xi(0)],'../s0.png',7,(lo[1],lo[2]+z0*h));im(pt[z0:,:,xi(16)],sk[z0:,:,xi(16)],'../s16.png',7,(lo[1],lo[2]+z0*h))

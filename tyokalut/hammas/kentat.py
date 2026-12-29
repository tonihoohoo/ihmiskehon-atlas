"""Distance fields of every layer. Enamel, dentine and pulp are the measured ones, smoothed; the ends of the canals, cementum, ligament, gum, bone and the canal of the jaw are built round them. python3 kentat.py <working folder>/"""
import numpy as np,sys
from scipy import ndimage as nd, sparse as sp
from scipy.sparse.linalg import spsolve
from scipy.sparse.csgraph import dijkstra
from skimage import measure
J=sys.argv[1]
H=.1; R=np.load(J+'vokselit.npz'); lo=np.array([-9,-21,-9.]); PZ=-.4   # cut plane through both canals
zpad=30; lo2=lo-[0,0,zpad*H]; k1=int(round((PZ-lo2[2])/H))
pad=lambda a:np.pad(a,((0,0),(0,0),(zpad,0)))
KZ=k1+14 # some room in front of the cut for smooth fields
E,D,P=[pad(R[k])[:,:,:KZ] for k in('kiille','hammasluu','ydin')]
X,Y,Z=np.meshgrid(*[lo2[i]+H*np.arange(n) for i,n in enumerate(E.shape)],indexing='ij')
def sd(m,s=1.6):
    f=nd.distance_transform_edt(~m)-nd.distance_transform_edt(m)+np.where(m,.5,-.5); return nd.gaussian_filter(f.astype(np.float32),s)*H
def caps(pts,rs,f=None):
    out=np.full(E.shape,99.,np.float32)
    for (a,b,r0,r1) in zip(pts[:-1],pts[1:],rs[:-1],rs[1:]):
        a=np.array(a);b=np.array(b);d=b-a;t=((X-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/(d@d);t=t.clip(0,1)
        out=np.minimum(out,np.sqrt((X-a[0]-t*d[0])**2+(Y-a[1]-t*d[1])**2+(Z-a[2]-t*d[2])**2)-(r0+(r1-r0)*t))
    return out
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
smax=lambda a,b,k:-smin(-a,-b,k)
# the shells of the scan do not quite touch, so the gap between them is closed
W=sd(nd.binary_fill_holes(nd.binary_closing(E|D|P,iterations=3))|E|D|P,1.3); T=sd(D|P,1.3); Pu=sd(P,2.)
# canals: the scan loses the thin ends, they are led on to the tips of the roots
i=lambda p:tuple(int(round(v)) for v in (np.array(p)-lo2)/H)
def tip(x0,x1):
    s=np.where((T[:,:,k1]<0)&(X[:,:,k1]>x0)&(X[:,:,k1]<x1));j=s[1].min();return X[s[0][s[1]==j].mean().astype(int),0,0],Y[0,j,0]
dt,mt=tip(-5,0),tip(1.5,6); print('tips',dt,mt)
Pu=smin(Pu,caps([(-1.2,-6.5,PZ),(-1.25,-8.5,PZ),(-1.45,-10.6,PZ),(dt[0]+.05,dt[1]+.9,PZ),(dt[0],dt[1]-.2,PZ)],[.42,.36,.26,.17,.2]),.3)
Pu=smin(Pu,caps([(2.75,-3.4,PZ),(3.3,-5,PZ),(3.6,-7,PZ),(3.55,-9,PZ),(mt[0]+.02,mt[1]+.8,PZ),(mt[0],mt[1]-.2,PZ)],[.42,.32,.26,.21,.15,.18]),.3)
# enamel-cementum line as a plane through the lower rim of the enamel
em=E&~nd.binary_erosion(E,iterations=1); pts=[]
for a in np.linspace(-np.pi,0,40):
    m=E&(np.abs(np.arctan2(Z,X)-a)<.06); 
    if m.any(): yy=Y[m]; j=yy.min(); q=m&(Y<j+.15); pts.append((X[q].mean(),j,Z[q].mean()))
pts=np.array(pts);A=np.c_[pts[:,0],pts[:,2],np.ones(len(pts))];co=np.linalg.lstsq(A,pts[:,1],rcond=None)[0];print('cej',co,np.abs(A@co-pts[:,1]).max())
ce=co[0]*X+co[1]*Z*.6+co[2]
# in the cut the rim is where the measured enamel ends
sl=W[:,:,k1]-T[:,:,k1]
print('cej in cut',[ (round(x,1),round(Y[0,np.where((T[ix,:,k1]>0)&(W[ix,:,k1]<0))[0],0].min(),2)) for x in(-5.2,-4.8,4.6,4.9) for ix in[int(round((x+9)/H))] if ((T[ix,:,k1]>0)&(W[ix,:,k1]<0)).any()])
up=Y-ce
st=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
W=np.where(up<.3,np.minimum(W+.0,T+.0)*(1-st(-.3,.3,up))+np.minimum(W,T)*st(-.3,.3,up),np.minimum(W,T)); W=np.minimum(W,T)
en=T+ .25*(1-st(-.4,.9,up))  # enamel thins to an edge
W=np.minimum(T,np.maximum(W,-0+T-np.maximum(0,2.2*st(-.25,4.,up)**.75*1.0+0)))
tipy=np.where(X<1,dt[1],mt[1]); fur=np.exp(-((X-1.1)**2/1.2+(Y+4.6)**2/2.))
q=np.clip((ce-Y)/(ce-tipy),0,1.2); tc=(.06+.12*q+.42*st(.6,1.,q)+.25*fur)*st(0,.25,-up+.15)
Dn=T+tc                       # dentine inside the cementum
wp=.2-.05*np.sin(np.pi*np.clip(q*1.05,0,1))+.05*st(.9,1.05,q)  # periodontal ligament
# bone and gum
yc=ce-1.75; zb=-(5.7+.9*st(1,-9,Y)+.9*st(-8,-20,Y)); zb=np.minimum(zb,-5.7-.0*Y)
Bn=smax(Y-yc-.12*np.sin(X*1.7),zb-Z,1.3)
yg=ce+1.15+.25*np.cos(X*.9)*0; zg=zb-1.15-.25*st(-3,-12,Y)
G=smax(Y-yg+.09*np.clip(np.sqrt(np.maximum(W,0))-.4,0,3)*2.2,zg-Z,1.5)
sul=W-.17*st(yg-.75-0,yg+.15,Y)*np.ones_like(W); G=np.maximum(G,np.where(Y>yg-.8,-sul,-9)); G=nd.gaussian_filter(G,.7)
L=T-wp
CY=-17.6+.05*X; Ca=np.sqrt((Y-CY)**2+(Z-PZ)**2)-1.35
Cf=caps([(dt[0],dt[1],PZ),(dt[0]+.15,dt[1]-1.2,PZ),(dt[0]+.3,-17.2,PZ)],[.22,.3,.34]);Cf=np.minimum(Cf,caps([(mt[0],mt[1],PZ),(mt[0]-.1,mt[1]-1.5,PZ),(mt[0]-.5,-17.2,PZ)],[.22,.3,.34]))
Ca=smin(Ca,Cf,.3)
x0,x1=int(round((-7.8-lo2[0])/H)),int(round((7.4-lo2[0])/H)); y0=int(round((-20.2-lo2[1])/H)); y1=int(round((8.4-lo2[1])/H))
np.savez(J+'kentat.npz',W=W,T=T,D=Dn,P=Pu,B=Bn,G=G,L=L,Ca=Ca,ce=ce,box=[x0,x1,y0,y1,k1],lo=lo2,co=co,dt=dt,mt=mt)

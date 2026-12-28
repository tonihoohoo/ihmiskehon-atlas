#include <math.h>
#include <stdlib.h>
// view from above, orthographic. res px/mm. inputs per part. nearest surface under the plane zp
// near: z, id, front ; ins: up to 4 ids of parts whose winding !=0 at the plane; wn: winding of each
void part(const float*V,const unsigned*F,int nf,int id,double zp,double x0,double y1,double s,int W,int H,float*Z,short*I,signed char*B,short*ins,signed char*wv,int*tmp,int layered){
 int ax=W,bx=-1,ay=H,by=-1;
 for(int t=0;t<nf;t++){double X[3],Y[3],z[3];int ab=0;for(int k=0;k<3;k++){const float*v=V+3*F[t*3+k];X[k]=(v[0]-x0)*s-.5;Y[k]=(y1-v[1])*s-.5;z[k]=v[2];ab+=z[k]>zp;}if(ab==3)continue;
  double A=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0]);if(fabs(A)<1e-12)continue;int fr=A<0; // y flipped: counterclockwise from above => A<0 => front
  int i0=(int)ceil(fmax(0,fmin(X[0],fmin(X[1],X[2])))),i1=(int)floor(fmin(W-1,fmax(X[0],fmax(X[1],X[2])))),j0=(int)ceil(fmax(0,fmin(Y[0],fmin(Y[1],Y[2])))),j1=(int)floor(fmin(H-1,fmax(Y[0],fmax(Y[1],Y[2]))));
  for(int j=j0;j<=j1;j++)for(int i=i0;i<=i1;i++){double a=((X[1]-i)*(Y[2]-j)-(X[2]-i)*(Y[1]-j))/A,b=((X[2]-i)*(Y[0]-j)-(X[0]-i)*(Y[2]-j))/A,c=1-a-b;if(a<0||b<0||c<0)continue;double q=a*z[0]+b*z[1]+c*z[2];if(q>zp)continue;int p=j*W+i;tmp[p]+=fr?-1:1;if(i<ax)ax=i;if(i>bx)bx=i;if(j<ay)ay=j;if(j>by)by=j;double zz=(layered&&!fr)?zp-1e-3-(zp-q)*1e-4:q;if(zz>Z[p]){Z[p]=zz;I[p]=id;B[p]=!fr;}}}
 for(int j=ay;j<=by;j++)for(int i=ax;i<=bx;i++){int p=j*W+i;if(tmp[p]){for(int k=0;k<4;k++)if(ins[p*4+k]<0){ins[p*4+k]=id;wv[p*4+k]=tmp[p];break;}tmp[p]=0;}}
}

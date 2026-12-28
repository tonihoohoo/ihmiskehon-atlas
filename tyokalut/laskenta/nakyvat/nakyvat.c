// parts.txt: count, then per part: first triangle, triangles, 1 covers others | 0 does not | -1 not looked at, first vertex, group. Only parts of the same group cover each other.
// which parts of the whole body can be seen from each of N directions (parallel light, 0.5 mm raster)
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define N 192
static float *v;static unsigned *x;static int (*ix)[5];
int main(int c,char**a){ // v.bin x0.bin parts.txt out.bin d0 d1
 FILE*f;long n;f=fopen(a[1],"rb");fseek(f,0,2);n=ftell(f);rewind(f);v=malloc(n);fread(v,1,n,f);fclose(f);long nv=n/12;f=fopen(a[2],"rb");fseek(f,0,2);n=ftell(f);rewind(f);x=malloc(n);fread(x,1,n,f);fclose(f);
 int P;f=fopen(a[3],"r");fscanf(f,"%d",&P);int G=0;ix=malloc(P*20);for(int i=0;i<P;i++){fscanf(f,"%d %d %d %d %d",&ix[i][0],&ix[i][1],&ix[i][2],&ix[i][3],&ix[i][4]);if(ix[i][4]>=G)G=ix[i][4]+1;}fclose(f);
 int d0=atoi(a[5]),d1=atoi(a[6]);unsigned char*o=calloc(P*2,N/8);const float px=.6;const int W=3600;float*z=malloc((long)W*W*4);float*q=malloc(nv*12);
 for(int d=d0;d<d1;d++){double t=1-(2*d+1.)/N,ph=d*2.399963229728653,r=sqrt(1-t*t);double w[3]={r*cos(ph),r*sin(ph),t};double u[3],h[3]={0,0,1};if(fabs(w[2])>.9){h[2]=0;h[0]=1;}u[0]=h[1]*w[2]-h[2]*w[1];u[1]=h[2]*w[0]-h[0]*w[2];u[2]=h[0]*w[1]-h[1]*w[0];double l=sqrt(u[0]*u[0]+u[1]*u[1]+u[2]*u[2]);for(int i=0;i<3;i++)u[i]/=l;double s[3]={w[1]*u[2]-w[2]*u[1],w[2]*u[0]-w[0]*u[2],w[0]*u[1]-w[1]*u[0]};
  for(long i=0;i<nv;i++){float*p=v+i*3;double X=p[0],Y=p[1]-100,Z=p[2]-850;q[i*3]=(X*u[0]+Y*u[1]+Z*u[2])/px+W/2;q[i*3+1]=(X*s[0]+Y*s[1]+Z*s[2])/px+W/2;q[i*3+2]=X*w[0]+Y*w[1]+Z*w[2];} // larger = nearer to the eye, which is in direction w
  for(int gr=0;gr<G;gr++){for(long i=0;i<(long)W*W;i++)z[i]=-1e9;
  for(int pass=0;pass<2;pass++)for(int k=0;k<P;k++){int m=ix[k][2];if(m<0||ix[k][4]!=gr)continue;if(!pass&&!m)continue;long np=0,nt=0;for(long j=ix[k][0];j<(long)ix[k][0]+ix[k][1];j++){unsigned*T=x+j*3;float*A=q+(T[0]+(long)ix[k][3])*3,*B=q+(T[1]+(long)ix[k][3])*3,*C=q+(T[2]+(long)ix[k][3])*3;
    float ar=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);
    int hit=0;if(pass)for(int e=0;e<3&&!hit;e++){float*E=e?e==1?B:C:A;int X=E[0],Y=E[1];if(X>=0&&Y>=0&&X<W&&Y<W&&E[2]>z[(long)Y*W+X]-.6)hit=1;}
    long n0=np;
    if(fabsf(ar)<1e-6){np+=hit;continue;}int x0=ceilf(fminf(A[0],fminf(B[0],C[0]))-.5),x1=floorf(fmaxf(A[0],fmaxf(B[0],C[0]))-.5),y0=ceilf(fminf(A[1],fminf(B[1],C[1]))-.5),y1=floorf(fmaxf(A[1],fmaxf(B[1],C[1]))-.5);if(x0<0)x0=0;if(y0<0)y0=0;if(x1>=W)x1=W-1;if(y1>=W)y1=W-1;float ia=1/ar;
    for(int Y=y0;Y<=y1;Y++)for(int X=x0;X<=x1;X++){float gx=X+.5-A[0],gy=Y+.5-A[1],b=(gx*(C[1]-A[1])-(C[0]-A[0])*gy)*ia,g=((B[0]-A[0])*gy-gx*(B[1]-A[1]))*ia;if(b<0||g<0||b+g>1)continue;float zz=A[2]+b*(B[2]-A[2])+g*(C[2]-A[2]);float*Q=z+(long)Y*W+X;if(!pass){if(zz>*Q)*Q=zz;}else{nt++;if(zz>*Q-.6)np++;}}
    if(np==n0)np+=hit;}
   if(pass&&np>=4)o[k*(N/8)+(d>>3)]|=1<<(d&7);if(pass&&np>=12&&np>=.02*nt)o[(P+k)*(N/8)+(d>>3)]|=1<<(d&7);}}
  fprintf(stderr,"%d ",d);}
 f=fopen(a[4],"wb");fwrite(o,1,P*2*(N/8),f);fclose(f);return 0;}

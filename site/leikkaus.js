// The cut face. Which part holds each point of the cut plane is worked out as a flat map of the plane, and the plane is then painted as a surface of its own.
// The map: the half of the parts that was cut away is drawn straight along the normal of the plane, each surface adding +1 or -1 times the number of its part. What is left over a point is the number of the
// part that the point lies in. Parts that overlap in the model are drawn in different rounds (data/leikkaus, "kerros"), and where several hold a point the one with the highest rank wins.
// The map changes only when the plane, the parts or the part of the plane in sight change, not when the body is turned.
import * as T from 'three';
import {COLS, EDGE, HEAD, U, Batch, MARKS} from './ydin.js';
import {whole} from './muoto.js';
import {POISSA} from './ihoalueet.js';

export const MUOTO = 2; // version of data/leikkaus.muoto.json that this file reads; the same number is written there by tee_data.sh
/* opens the data and checks all of it before anything is used: another version, a missing end or runs that do not fill the grid exactly are refused */
export function parse(b) {
  if (b.byteLength < 8) throw Error('leikkaus: aineisto on tyhjä'); const hl = new Uint32Array(b, 0, 1)[0]; if (hl % 4 || 4 + hl > b.byteLength) throw Error('leikkaus: otsikko on rikki'); const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl)));
  if (h.versio !== MUOTO) throw Error(`leikkaus: aineiston versio on ${h.versio}, pitäisi olla ${MUOTO}`);
  const whole = n => Number.isInteger(n) && n >= 0, size = Array.isArray(h.n) && h.n.length === 3 && h.n.every(whole) ? h.n[0]*h.n[1]*h.n[2] : 0; if (!size || size > 6e7 || !whole(h.nk) || !whole(h.nb)) throw Error('leikkaus: mitat ovat rikki');
  let at = 4 + hl; if (at + h.nk*4 + h.nb > b.byteLength) throw Error('leikkaus: aineisto on kesken'); const ix = new Uint32Array(b.slice(at, at += h.nk*4)), src = new Uint8Array(b, at, h.nb); at += h.nb;
  const run = new Uint8Array(b, at), field = new Uint8Array(size*2); let i = 0, k = 0;
  while (i < run.length) {const v = run[i++]; let n = 0, m = 1, c; do {if (i >= run.length || m > 268435456) throw Error('leikkaus: juoksu on rikki'); c = run[i++]; n += (c & 127)*m; m *= 128;} while (c & 128); if (k + n > size) throw Error('leikkaus: juoksu menee ruudukon yli'); if (v & 1 || v & 2) for (let j = k; j < k + n; j++) {field[j*2] = v & 1 ? 255 : 0; field[j*2 + 1] = v & 2 ? 255 : 0;} k += n;}
  if (k !== size) throw Error('leikkaus: ruudukko jää vajaaksi'); return {h, ix, src, field};
}
const ROUNDS = 8, RANK = {tooth:7, artery:6.6, nervep:6.4, lymf:6.2, vein:6, sense:5, bone:4.4, cart:4.3, heart:3.6, nerve:3.5, endo:3.4, uro:3.3, digest:3.2, resp:3, muscle:2, lig:1.4, fat:.5, skin:0}; // what is seen where two parts of the model overlap
const VERT = HEAD + '\nuniform vec3 uU,uV;uniform vec4 uWin;void main(){vec3 p,n;body(p,n);gl_Position=vec4((dot(p,uU)-uWin.x)/uWin.z,(dot(p,uV)-uWin.y)/uWin.w,0.,1.);}';
const FULL = 'void main(){gl_Position=vec4(position.xy,0.,1.);}', NUM = 'float num(vec4 c){return floor(c.x*255.+.5)+256.*floor(c.y*255.+.5);}\n';
const N3 = `uniform highp sampler3D tN;
float vn(vec3 x){vec3 i=floor(x),f=x-i;return textureLod(tN,(i+f*f*(3.-2.*f)+.5)/64.,0.).r;}
float line(float n,float w){float a=max(fwidth(n),1e-4);return (1.-smoothstep(w,w+a*1.5,abs(n-.5)))*min(1.,w*2.2/a);}
float fade(vec3 q){vec3 w=fwidth(q);return 1.-smoothstep(.22,.75,max(w.x,max(w.y,w.z)));}
`;
const CELLS = `const mat3 RO=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6); // turns the noise away from the axes of the plane
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec3 cells(vec2 x){vec2 n=floor(x),f=x-n,mr=vec2(0.),id=vec2(0.);float md=9.;for(int i=0;i<9;i++){vec2 g=vec2(float(i%3)-1.,float(i/3)-1.),r=g+.12+.76*h2(n+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;id=n+g;}}
  float e=9.;for(int i=0;i<9;i++){vec2 g=vec2(float(i%3)-1.,float(i/3)-1.),r=g+.12+.76*h2(n+g)-f,k=r-mr;if(dot(k,k)>1e-4)e=min(e,dot(.5*(mr+r),normalize(k)));}return vec3(e,h2(id+7.));} // x: distance to the edge of the cell, yz: its own numbers
`;
const PLACE = `varying vec3 vP;uniform vec3 uU,uV;uniform vec4 uWin;void main(){vP=uPl.xyz*uPl.w+uU*(uWin.x+position.x*uWin.z)+uV*(uWin.y+position.y*uWin.w);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const LOOKUP = `varying vec3 vP;uniform vec3 uU,uV,uFat;uniform vec4 uWin,uPl;uniform highp sampler2D tI,tP,tQ,tB;uniform float uRest;uniform vec2 uSize;uniform highp sampler3D tF;uniform vec3 uF0,uF1;
${NUM}
${EDGE}${POISSA}uniform float uHole,uMm;vec4 PG(float k,int c){return texelFetch(tP,ivec2(c,int((k>uHole?k-uHole:k)-.5)),0);} // k: number of the part + 1
vec4 Q(float k){int i=int(k-.5);return texelFetch(tQ,ivec2(i&63,i>>6),0)*255.;}
vec3 back(vec3 x,int g){vec4 a=texelFetch(tB,ivec2(g*3,0),0),b=texelFetch(tB,ivec2(g*3+1,0),0),c=texelFetch(tB,ivec2(g*3+2,0),0);x-=vec3(a.w,b.w,c.w);return a.xyz*x.x+b.xyz*x.y+c.xyz*x.z;} // from the pose back to the scanned body with bone g
vec3 rest(float k,float fl){vec3 x=vP-PG(k,0).xyz;return (uRest>.5||fl>1.5?x:back(x,int(Q(k).w+.5)))*100.;}
vec2 field(vec3 R){if(uRest<.5){int g[5]=int[5](8,7,6,3,0);float z[6]=float[6](1720.,1440.,1385.,1130.,950.,780.);bool ok=false;for(int i=0;i<5;i++){vec3 q=back(R*.01,g[i])*100.;if(q.y<=z[i]&&q.y>z[i+1]&&abs(q.x)<185.&&q.z>-60.&&q.z<240.){R=q;ok=true;break;}}if(!ok)return vec2(0.);} // the open spaces are all in the head and the trunk, which move with their bones
  return textureLod(tF,(vec3(R.x,-R.z,R.y)-uF0)*uF1,0.).rg;} // x: a space that stays open, y: fat among the organs and muscles
float gW=.5;vec3 gR=vec3(0.); // the share of the arm (ihoalueet.js) and the place of the point in the scanned pose, for the hidden areas of the skin
bool fatty(float k){float h=Q(k).z;return h>3.5&&h<4.5;}
vec3 home(float k,float fl,vec3 R){gW=.5;if((uAlu.x|uAlu.y|uAlu.z|uAlu.w)==0||fl<1.5&&!fatty(k)||uRest>.5&&(R.y<1090.||R.y>1290.||abs(abs(R.x)-157.)>40.))return R; // in a bent body, and in the fold under the arm, the fat does not tell which bone it follows: the nearest part that is neither skin nor fat does
  vec2 t=((vec2(dot(vP,uU),dot(vP,uV))-uWin.xy)/uWin.zw*.5+.5)*uSize;ivec2 M=ivec2(uSize)-1;float r=2.;for(int j=0;j<6;j++){for(int i=0;i<8;i++){float w=float(i)*.7854+float(j)*.39;vec4 q=texelFetch(tI,clamp(ivec2(t+vec2(cos(w),sin(w))*r*uMm),ivec2(0),M),0);float n=num(q),f=floor(q.z*255.+.5);if(n>.5&&f>.5&&f<1.5&&!fatty(n)){f=floor(Q(n).w+.5);gW=f>10.5&&f<29.5||f>36.5&&f<55.5?1.:0.;return uRest>.5?R:rest(n,1.);}}r*=1.9;}return R;}
bool bare(float k,float fl,vec3 R){if(k<.5||fl<.5)return true;if(fl<1.5)return uRaj.x>.5&&past(PG(k,12),R.y,28.)||(uAlu.y|uAlu.w)!=0&&fatty(k)&&poissa(gR,gW,uAlu.y,uAlu.w);vec2 f=field(R);return f.x>.5||(f.y>.5?uFat.y:uFat.x)<.5||f.y<=.5&&poissa(gR,gW,uAlu.y,uAlu.w);}
`;
// the cerebellum: fissures between its leaves and the fine folds at the edge. The leaves are the same as in its white matter mesh (kaavamainen)
const FOLIA = `vec3 folia(vec3 R,float dp,vec3 cc){float X=min(abs(R.x),46.),y=-R.z-((-60.0584)*1.+(-0.0568737)*X+(0.0021405)*X*X+(-8.86161e-06)*X*X*X),z=R.y-((1525.37)*1.+(-0.480796)*X+(0.00503053)*X*X+(7.44358e-05)*X*X*X),Rl=max(6.,(20.5496)*1.+(0.17525)*X+(-0.0108656)*X*X+(3.92284e-05)*X*X*X),r=length(vec2(y,z))+1e-4,t=atan(z,y),px=length(fwidth(R)),wob=.10*sin(r/5.+(R.x-(-53.36367889121387))/13.),dw=99.,df=99.,q0=0.;float th[10]=float[10](-2.648,-2.267,-1.507,-0.945,-0.328,0.295,0.816,1.516,2.096,2.916);
  for(int j=0;j<10;j++){float q=th[j]+wob*(.4+.1*float(j));dw=min(dw,abs(t-q)*r-1.35);if(j>0)df=min(df,abs(t-(q+q0)*.5)*r);q0=q;}
  float w=max(.22,px*.6),s=r/Rl,edge=1.-smoothstep(.2,1.2,dp-dw);cc=mix(cc,cc*vec3(1.16,1.13,1.10),smoothstep(1.2,.3,dw)*.5);
  float a=(1.-smoothstep(w*.5,w*1.6,df))*smoothstep(.42,.60,s);float n=fract(t*r/2.3+.12*r),e=abs(n-.5)*2.3;a=max(a,(1.-smoothstep(w*.4,w*1.4,e))*edge*(1.-smoothstep(1.3,2.2,dp))*smoothstep(.5,.62,s));
  return mix(cc,cc*vec3(.36,.24,.24),a*.85*min(1.,.5/w));}`;
const PAINT = `uniform vec4 uSat;uniform vec4 uHam,uHe;uniform float uSev,uHeat,uDis[16];uniform vec4 uMk[${MARKS}],uMc[${MARKS}];uniform sampler2D tD;uniform highp sampler2D tM;uniform vec2 uHalf;
${N3}${CELLS}
${FOLIA}
vec3 paint(float k,vec2 fl,vec3 R,float dp){ // fl: 1 a part or 2 fat, kind of the part; dp: mm to the edge of the part
  vec4 t0=PG(k,0),t1=PG(k,1),t2=PG(k,2),t6=PG(k,6),t8=PG(k,8);vec3 uB=t2.rgb,T=RO*R,q=T*1.15;float ks=fade(q),c1=mix(.5,vn(q),ks),c2=vn(T*.42+3.);int kind=int(fl.y+.5);float hollow=Q(k).z;
  bool fold=hollow>5.5;if(fold)hollow=0.;
  if(hollow>4.5)return uB*uB*.7*(.92+.16*c1); // blood in a vessel that has a wall of its own
  if(fl.x>1.5||hollow>3.5){bool own=hollow>3.5&&fl.x<1.5;vec2 f=own?vec2(0.):field(R),pq=vec2(dot(vP,uU),dot(vP,uV))*100.;vec3 a=mix(vec3(.80,.60,.30),vec3(.90,.74,.46),c2),b=mix(vec3(.76,.47,.16),vec3(.88,.62,.26),c2);
    float px=length(fwidth(pq)),w=max(.045,px*.075);vec3 lo=cells(pq*vec2(.125)+(vec2(vn(T*.13),vn(T*.13+19.))-.5)*1.1); // lobules 5-10 mm across, thin pale walls of connective tissue between them (kaavamainen)
    vec3 c=mix(a,b,smoothstep(.35,.65,f.y))*(.86+.28*c1)*(1.+.10*(lo.y-.5));c=mix(c,vec3(.93,.86,.72),(1.-smoothstep(w*.35,w*1.2,lo.x))*.55*min(1.,.06/w));return own||poissa(gR,gW,uAlu.x,uAlu.z)?c:mix(t1.rgb*vec3(1.05,.90,.84),c,smoothstep(1.3,2.3,dp+(c1-.5)*.5));} // and the skin itself about 2 mm thick
  vec3 base=t1.rgb;
  if(uSev>0.){vec4 s1=PG(k,9),s3=PG(k,11);if(s1.a>0.&&s3.y<=s3.x)base=mix(base,s1.rgb*(.62+.45*vn(R*.085+4.)+.35*vn(R*.33)),uSev*min(1.,s1.a));}
  vec3 cc=mix(base,uB,.5);
  if(kind==1){vec4 t3=PG(k,3),t4=PG(k,4),m0=texelFetch(tM,ivec2(int(k-.5),0),0),m1=texelFetch(tM,ivec2(int(k-.5),1),0);vec3 rel=R-t4.xyz,ax=length(m1.xyz)>.3*m1.w&&m1.w>.01?normalize(m1.xyz):t3.xyz;float al=dot(rel,ax);vec3 pr=rel-ax*al;pr+=(vec3(vn(R*.16),vn(R*.16+17.),vn(R*.16+31.))-.5)*2.2;
    float s=m0.x>.05?m0.y/m0.x:t4.w*smoothstep(.72,1.,abs(dot(rel,t3.xyz))/t3.w),big=vn(R*.045),n2=vn(pr*1.1+ax*al*.10);vec3 e1=normalize(cross(ax,abs(ax.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.)));vec2 pq=vec2(dot(pr,e1),dot(pr,cross(ax,e1)))+al*vec2(.05,.03);
    vec3 f1=cells(pq*.30),f2=cells(pq*.95+3.);float px=length(fwidth(R)),kh=1.-smoothstep(.35,1.1,px),w1=max(.05,px*.30*.6),w2=max(.055,px*.95*.6); // bundles of fibres about 3 mm thick and the finer ones inside them, seen end on or along by how the plane meets them
    cc=mix(uB,base,clamp(.60+.5*(big-.5)+.36*(f1.y-.5)*(1.-smoothstep(.7,2.2,px))+.22*(f2.y-.5)*kh,0.,1.));cc=mix(cc,vec3(.62,.36,.28),(1.-smoothstep(w1*.4,w1*1.3,f1.x))*.32*min(1.,.05/w1*1.6)+(1.-smoothstep(w2*.3,w2*1.2,f2.x))*.14*kh);
    float v=.5*clamp(dp/7.,0.,1.)+.5*clamp((vn(R*.13+7.)-.5)*1.6+.5,0.,1.),te=smoothstep(v-.10,v+.10,s*1.25-.13);cc=mix(cc,vec3(.80,.74,.63)*(.84+.24*mix(.5,n2,kh)),te*.94); // tendon: from the surface inwards, as much as the fibre data tells at this level
    if(uHeat>0.){vec4 t5=PG(k,5);float hq=smoothstep(.06,.5,t5.y);vec3 hc=mix(vec3(1.,.40,.03),vec3(1.,.86,.28),smoothstep(.35,.95,t5.y));if(uSev>.5)hc=mix(vec3(.30,.16,.62),vec3(.62,.40,1.),smoothstep(.05,.9,t5.y));cc=mix(cc,hc*(.66+.5*n2),uHeat*.9*hq*(1.-te*.7));}}
  else if(kind==0){
    if(t8.y>5.5&&t8.y<6.5){float g=mix(.5,c1*.6+vn(T*2.4)*.4,ks);vec4 t3=PG(k,3),t4=PG(k,4);vec3 rl=R-t4.xyz;float rr=length(rl-t3.xyz*dot(rl,t3.xyz))/max(t6.y,1.),al=abs(dot(rl,t3.xyz))/t3.w;
      vec3 mar=mix(vec3(.52,.24,.17),vec3(.80,.58,.30),t8.w);cc=mix(mar,vec3(.86,.76,.58),.25+.65*smoothstep(.36,.58,g));float sh=t8.w*(1.-smoothstep(.55,.78,al));cc=mix(cc,mar*(.9+.2*c1),sh*smoothstep(.22,.42,dp/max(t6.y,1.)));
      float th=mix(clamp(t6.y*.10,.5,1.6),clamp(t6.y*.34,1.,6.),sh);cc=mix(vec3(.86,.78,.62)*(.95+.1*c1),cc,smoothstep(th*.7,th*1.25+.2,dp));}
    else if(t8.y>8.5&&t8.y<9.5){float w=clamp(t6.y*.11,.16,1.4);cc=mix(vec3(.80,.62,.52),uB*uB*.7,smoothstep(w*.75,w*1.35,dp));}
    else cc*=.9+.2*c1;}
  else{cc=mix(cc*.92,base*1.08,c2)*(.88+.24*c1);cc=mix(cc,cc*vec3(.5,.3,.3),line(c2,.02)*.4);
    if(hollow>.5){float w=hollow<1.5?clamp(t6.y*.18,.6,2.2):clamp(t6.y*.18,1.2,4.);vec3 in1=hollow<1.5?vec3(.040,.020,.016):hollow<2.5?mix(vec3(.23,.14,.055),vec3(.34,.24,.10),c2)*(.8+.4*c1):vec3(.62,.50,.16);cc=mix(cc,in1,smoothstep(w,w+.5,dp+(c2-.5)*w*.5));}}
  if(fold)cc=folia(R,dp,cc);
  if(uHam.x>.5&&uHam.x<1.5&&uSev>0.&&t8.y>5.5&&t8.y<6.5){float g=smoothstep(.8,1.,mix(uHam.y,uHam.z,uSev))*uHe.w;if(g>.05){float d=length(R-uHe.xyz)+(vn(R*2.6)-.5)*.7;cc=mix(cc,vec3(.42,.07,.05)*(.75+.5*vn(R*1.7)),(1.-smoothstep(g-.25,g+.1,d))*.95);cc=mix(cc,vec3(.95,.86,.66),smoothstep(.45,.0,abs(d-g-.2))*.6);}} // the inflamed pocket in the jaw at the tip of the root, as in ydin.js
  if(uSev>0.&&PG(k,5).w>0.)for(int i=0;i<${MARKS};i++){vec4 m=uMk[i];float a=uMc[i].a;if(m.w<=0.||a<0.||a>799.&&a<2000.||a>2399.&&a<2500.)continue;float w=1.-smoothstep(.45,1.,distance(R,m.xyz)/m.w+(vn(R*.35)-.5)*.35);cc=mix(cc,uMc[i].rgb*(.7+.6*c1),w*.92*uSev);}
  return cc;
}
void main(){vec2 t=((vec2(dot(vP,uU),dot(vP,uV))-uWin.xy)/uWin.zw*.5+.5)*uSize-.5,b=floor(t),w=max(fwidth(t),vec2(1e-3)),f=clamp((t-b-.5)/min(w,1.)+.5,0.,1.);ivec2 B=ivec2(b),M=ivec2(uSize)-1; // the four texels around the point: the edge between two parts is mixed over one pixel
  vec4 c[4];float n[4],g[4];float W[4]=float[4]((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);for(int i=0;i<4;i++){c[i]=texelFetch(tI,clamp(B+ivec2(i&1,i>>1),ivec2(0),M),0);n[i]=num(c[i]);}
  int a=0,e=-1;for(int i=0;i<4;i++){g[i]=0.;for(int j=0;j<4;j++)if(n[j]==n[i])g[i]+=W[j];if(g[i]>g[a]+1e-4)a=i;}for(int i=0;i<4;i++)if(n[i]!=n[a]&&g[i]>.02&&(e<0||g[i]>g[e]))e=i;
  vec2 fa=vec2(floor(c[a].z*255.+.5),floor(c[a].w*255.+.5));vec3 R=rest(max(n[a],1.),fa.x);gR=home(max(n[a],1.),fa.x,R);if(bare(n[a],fa.x,R)){ // open. A slit narrower than about two pixels is closed by its neighbours, otherwise a small picture is full of dark grains
    int near=0;vec4 cn=c[a];for(int i=0;i<8;i++){float w=float(i)*.7854;vec4 q=texelFetch(tI,clamp(ivec2(round(t+vec2(cos(w),sin(w))*1.6)),ivec2(0),M),0);float k=num(q),f1=floor(q.z*255.+.5);if(f1>.5&&!bare(k,f1,R)){near++;if(cn==c[a]||q==cn)cn=q;}}
    if(near<5)discard;c[a]=cn;n[a]=num(cn);fa=vec2(floor(cn.z*255.+.5),floor(cn.w*255.+.5));R=rest(max(n[a],1.),fa.x);e=-1;}
  float dis=uDis[int(PG(n[a],5).x+.5)];if(dis>0.&&fa.x<1.5&&R.y/1685.>1.25-dis*1.5+(vn(R*.055)-.5)*.3)discard;
  vec2 D=texture2D(tD,(t+.5)/uSize*uHalf).rg*10.;
  if(uSat.z>0.&&fa.x>1.5&&D.y<2.4){vec2 mm=vec2(.024)/uWin.zw*.5*uHalf;bool ok=false;for(int i=0;i<12&&!ok;i++){float w=float(i)*.5236;ok=texture2D(tD,(t+.5)/uSize*uHalf+vec2(cos(w),sin(w))*mm).g*10.>=2.3;}if(!ok)discard;} // skin pressed against the saddle: threads thinner than 5 mm that belong to no fold are left out
  vec3 o=paint(n[a],fa,R,fa.x>1.5?D.y:D.x);float hot=fa.x<1.5?PG(n[a],0).w:0.;
  if(e>=0){vec2 fe=vec2(floor(c[e].z*255.+.5),floor(c[e].w*255.+.5));vec3 Re=rest(max(n[e],1.),fe.x);if(!bare(n[e],fe.x,Re))o=mix(o,paint(n[e],fe,Re,fe.x>1.5?D.y:0.),g[e]/(g[a]+g[e]));}
  o*=.50+.38*max(0.,dot(uPl.xyz,normalize(vec3(-.75,.95,1.1))));
  o=mix(o,o*1.18+vec3(1.,.78,.5)*.10,hot>1.?0.:hot);if(hot>1.)o=mix(o,dot(o,vec3(.3,.59,.11))*vec3(1.75,.8,.18),hot-1.);
  gl_FragColor=vec4(clamp(o,vec3(0.),vec3(6.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Is the map W still good enough? next: the grain a new map of this view would get, px: one pixel of the screen (same unit). A map of the whole body is coarse on a phone, so coming closer must make a new one
export const enough = (W, next, px, still) => px > W.t*.95 || !W.rough && W.t <= next*(still ? 1.1 : 1.7);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), v3 = () => new T.Vector3();
export class Cutface {
  constructor(core, {small = false, wake = () => {}, later = false} = {}) {
    const g = core.gl, c = g.getContext(), P = core.P, N = P.length; this.core = core; core.leikkaus = this; this.wake = wake; this.small = small || core.P[0]?.f === core.P[0]?.f1; this.max = this.small ? 2048 : 2560; this.on = false; this.fat = [0, 0, 0]; this.renders = 0;
    this.ok = !!(c.getExtension('EXT_color_buffer_float') || c.getExtension('EXT_color_buffer_half_float')); if (!this.ok) return;
    const near = {minFilter:T.NearestFilter, magFilter:T.NearestFilter, generateMipmaps:false}, G = this.un = {uU:{value:v3()}, uV:{value:v3()}, uWin:{value:new T.Vector4(0, 0, 1, 1)}, uSize:{value:new T.Vector2(1, 1)}, uHalf:{value:new T.Vector2(1, 1)}, uMm:{value:1}, tS:{value:null}, tI:{value:null}, tD:{value:null}, tM:{value:null}, tQ:{value:null}, tH:{value:null}, tF:{value:null}, uF0:{value:v3()}, uF1:{value:v3()}, uFat:{value:v3()}, uRow:{value:0}, uN:{value:N}, uHole:{value:64*Math.ceil(N/64)}, uTaa:{value:0}};
    this.sum = new T.WebGLRenderTarget(4, 4, {...near, type:T.HalfFloatType, depthBuffer:false}); this.ids = new T.WebGLRenderTarget(4, 4, {...near, depthBuffer:true}); this.dist = new T.WebGLRenderTarget(4, 4, {depthBuffer:false, generateMipmaps:false}); this.mean = new T.WebGLRenderTarget(N, 2, {...near, type:T.HalfFloatType, depthBuffer:false});
    G.tS.value = this.sum.texture; G.tI.value = this.ids.texture; G.tD.value = this.dist.texture; G.tM.value = this.mean.texture;
    const rows = Math.ceil(N/64); this.q = new Uint8Array(128*rows*4); this.tq = new T.DataTexture(this.q, 64, rows*2); this.tq.needsUpdate = true; G.tQ.value = this.tq;
    const f0 = new T.Data3DTexture(new Uint8Array([255, 0]), 1, 1, 1); f0.format = T.RGFormat; f0.needsUpdate = true; G.tF.value = f0; // until the field has come: no fat
    const add = {blending:T.CustomBlending, blendEquation:T.AddEquation, blendSrc:T.OneFactor, blendDst:T.OneFactor, depthTest:false, depthWrite:false, toneMapped:false}, mat = o => new T.ShaderMaterial({uniforms:{...U, ...G}, toneMapped:false, ...o});
    const count = mat({...add, side:T.DoubleSide, vertexShader:VERT, fragmentShader:'centroid varying vec3 vW;varying float vPid;uniform vec4 uPl;void main(){if(dot(vW,uPl.xyz)<=uPl.w)discard;float k=floor(vPid+.5)+1.;gl_FragColor=vec4(1.,mod(k,64.),floor(k/64.),mod(k*37.,61.))*(gl_FrontFacing?1.:-1.);}'});
    const half = this.half = 64*rows, hole = mat({...add, side:T.DoubleSide, vertexShader:VERT.replace('void main(){', `uniform highp usampler2D tH;varying float vIn;void main(){int hv=gl_VertexID;vIn=float((texelFetch(tH,ivec2((hv>>3)&2047,hv>>14),0).r>>uint(hv&7))&1u);`), fragmentShader:`varying float vIn;varying float vPid;centroid varying vec3 vW;uniform vec4 uPl;void main(){if(vIn<.999||dot(vW,uPl.xyz)<=uPl.w)discard;float k=floor(vPid+.5)+${half + 1}.;gl_FragColor=vec4(1.,mod(k,64.),floor(k/64.),mod(k*37.,61.))*(gl_FrontFacing?-1.:1.);}`}); this.holeMat = hole; // the hollow of an organ: the inner side of its wall, seen the other way round, with a number of its own
    this.parts = new Batch(core.geo, count, N); this.holes = new Batch(core.geo, hole, 64); this.holes.visible = false; this.S1 = new T.Scene(); this.S1.add(this.parts, this.holes); this.cam = new T.Camera();
    const flat = m => {const s = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return s;};
    this.S2 = flat(mat({depthFunc:T.LessDepth, vertexShader:FULL, fragmentShader:`uniform highp sampler2D tS,tQ;uniform vec2 uSize;
      float who(ivec2 p){vec4 a=texelFetch(tS,clamp(p,ivec2(0),ivec2(uSize)-1),0);if(abs(a.x)<.5)return 0.;vec3 b=a.yzw/a.x;vec2 r=floor(b.xy+.5);float k=r.x+64.*r.y;return k>.5&&abs(b.x-r.x)+abs(b.y-r.y)<.05&&abs(mod(k*37.,61.)-b.z)<.2?k:-1.;}
      void main(){ivec2 p=ivec2(gl_FragCoord.xy);float k=who(p);if(k==0.)discard;if(k<0.){k=0.;for(int r=1;r<11&&k<=0.;r+=r<4?1:2)for(int i=0;i<8;i++){float a=float(i)*.7854;k=max(k,who(p+ivec2(round(vec2(cos(a),sin(a))*float(r)))));}if(k<=0.)discard;} // two parts of the same round: whoever is next to it
        int i=int(k-.5);vec4 q=texelFetch(tQ,ivec2(i&63,i>>6),0);float fl=floor(q.y*255.+.5);gl_FragDepth=.99-q.x*.98;gl_FragColor=vec4(mod(k,256.),floor(k/256.),mod(fl,8.),floor(fl/8.))/255.;}`}));
    this.S3 = flat(mat({depthTest:false, vertexShader:FULL, fragmentShader:`uniform highp sampler2D tI;uniform vec2 uSize;uniform float uMm;${NUM} // mm to the edge of the part, up to 10 (x), and to the outside of the body (y); uMm: texels in a millimetre
      ivec2 M;float me;bool skin;bool other(vec2 p){float k=num(texelFetch(tI,clamp(ivec2(p),ivec2(0),M),0));return skin?k==0.:k!=me;}
      void main(){M=ivec2(uSize)-1;vec2 p=gl_FragCoord.xy*2.;vec4 c=texelFetch(tI,clamp(ivec2(p),ivec2(0),M),0);me=num(c);skin=c.z*255.>1.5;float d=10.;if(me>0.)for(int i=0;i<12;i++){vec2 u=vec2(cos(float(i)*.5236),sin(float(i)*.5236))*uMm;float a=0.,b=0.;bool hit=false;
        for(int j=0;j<7;j++){b=j<1?.35:j<2?.8:j<3?1.5:j<4?2.6:j<5?4.2:j<6?6.6:10.;if(a>=d)break;if(other(p+u*b)){hit=true;break;}a=b;}if(hit&&a<d){for(int j=0;j<3;j++){float m=(a+b)*.5;if(other(p+u*m))b=m;else a=m;}d=min(d,b);}}gl_FragColor=skin?vec4(0.,d*.1,0.,1.):vec4(d*.1,me>0.?1.:0.,0.,1.);}`}));
    this.S4 = new T.Scene(); this.dots = new Batch(core.geo, mat({...add, vertexShader:HEAD + '\nuniform float uRow,uN;uniform vec4 uPl;varying vec4 vS;void main(){vec3 p,n;body(p,n);float d=(dot(p,uPl.xyz)-uPl.w)/.05,g=exp(-d*d);vS=uRow<.5?vec4(1.,vAF.z,0.,0.)*g:vec4(vFib,1.)*g;gl_PointSize=1.;gl_Position=g<.03?vec4(9.,9.,0.,1.):vec4((pid.x+.5)/uN*2.-1.,uRow-.5,0.,1.);}', fragmentShader:'varying vec4 vS;void main(){gl_FragColor=vS;}'}), N);
    this.dots.isMesh = false; this.dots.isPoints = true; this.S4.add(this.dots); // tendon share and fibre direction of each muscle near the plane, from the vertices there
    const sq = new T.PlaneGeometry(2, 2), show = (o, scene, order) => {const m = new T.Mesh(sq, o); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.renderOrder = order; scene.add(m); return m;}, V = 'uniform vec4 uPl;' + PLACE;
    this.face = show(mat({toneMapped:true, vertexShader:V, fragmentShader:LOOKUP + PAINT}), core.scene, -10); // first of all: what lies behind the cut face is never shaded
    this.hit = show(mat({side:T.DoubleSide, blending:T.NoBlending, vertexShader:V, fragmentShader:LOOKUP + `uniform int uWhat;vec2 pk(float v){v=clamp(v,0.,1.)*65535.;float h=floor(v/256.);return vec2(h,floor(v-h*256.+.5))/255.;}
      void main(){vec2 t=((vec2(dot(vP,uU),dot(vP,uV))-uWin.xy)/uWin.zw*.5+.5)*uSize;vec4 c=texelFetch(tI,clamp(ivec2(t),ivec2(0),ivec2(uSize)-1),0);float k=num(c),fl=floor(c.z*255.+.5);vec3 R=rest(max(k,1.),fl);gR=home(max(k,1.),fl,R);if(bare(k,fl,R))discard;vec3 r=(R+vec3(1000.,200.,1000.))/2200.;
        gl_FragColor=fl>1.5?vec4(0.):uWhat==4?vec4(pk(log2(1./gl_FragCoord.w/.05)/13.),0.,1.):uWhat==0?vec4(pk(k/65535.),0.,1.):uWhat==1?vec4(pk(r.x),pk(r.y)):vec4(pk(r.z),0.,1.);}`}), core.pickS, 0); this.hit.material.uniforms.uWhat = core.pickB.material.uniforms.uWhat;
    P.forEach(p => {p.lr = 1 + ({muscle:0, bone:1, cart:2, lig:2, artery:3, vein:4, nervep:5}[p.s] ?? 6); /* round, until the file tells better */});
    this.win = null; this.sig = ''; this.L = []; if (!later) this.join();
  }
  async warm(cam) { // one at a time beside the page
    for (const [S, to] of [[this.S1, this.sum], [this.S2, this.ids], [this.S3, this.dist], [this.S4, this.mean]]) for (const o of [...S.children]) await this.core.link(o, this.cam, S, to); await this.core.link(this.face, cam, this.core.scene);
    this.join();
  }
  async load(url) { // rounds, the lids of open shells and the field of fat and open spaces; without them the cut works, only less exactly
    let D; try {D = parse(await whole(url));} catch (e) {this.ok = false; this.wake(); throw e;} // the plain cut, painted by the surfaces themselves, is used instead
    const {h, ix, src, field} = D, core = this.core, by = new Map(core.P.map(p => [p.id, p])), out = new Uint32Array(ix.length);
    for (const [id, r] of Object.entries(h.kerros)) {const p = by.get(id); if (p) p.lr = r;}
    for (const [id, v, f, a, n, c, m] of h.kannet) {const p = by.get(id); if (!p || p.v !== v || p.fine !== f) continue; for (const [s, k] of [[a, n], [c, m]]) for (let i = s; i < s + k; i++) out[i] = ix[i] + p.v0; p.lid = [a, n, c, m];} // a shape that has changed since is left as it is
    const nv = core.geo.attributes.position?.count || Math.max(...core.P.map(p => (p.v0 || 0) + p.v)), hb = new Uint8Array(2048*Math.ceil(nv/16384));
    for (const [id, v, f, a, n, c, m, s, k] of h.ontelot || []) {const p = by.get(id); if (!p || p.v !== v || p.fine !== f) continue; for (let i = 0; i < v; i++) if (src[s + (i >> 3)] >> (i & 7) & 1) hb[p.v0 + i >> 3] |= 1 << (p.v0 + i & 7); for (const [q, r] of [[a, n], [c, m]]) for (let i = q; i < q + r; i++) out[i] = ix[i] + p.v0; p.ont = [a, n, c, m]; p.lum = 0;}
    const th = new T.DataTexture(hb, 2048, hb.length/2048, T.RedIntegerFormat, T.UnsignedByteType); th.internalFormat = 'R8UI'; th.unpackAlignment = 1; th.needsUpdate = true; this.un.tH.value = th;
    const g = new T.BufferGeometry(); for (const [k, a] of Object.entries(core.geo.attributes)) g.setAttribute(k, a); g.setIndex(new T.BufferAttribute(out, 1)); this.lids = new Batch(g, this.parts.material, core.P.length); this.holeLids = new Batch(g, this.holeMat, 64); this.S1.add(this.lids, this.holeLids);
    const [X, Y, Z] = h.n, d = field;
    const t = new T.Data3DTexture(d, X, Y, Z); t.format = T.RGFormat; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; this.un.tF.value.dispose(); this.un.tF.value = t; this.un.uF0.value.set(...h.O); this.un.uF1.value.set(1/(X*h.h), 1/(Y*h.h), 1/(Z*h.h)); this.field = true; this.sig = ''; this.wake();
  }
  setFat(sub, inner) {this.fat = this.field && U.uKeh.value.x === 0 ? [+sub, +inner] : [0, 0];}
  join() { // the core draws the uncut surfaces; what is seen on the plane comes from here
    const deeper = (src, kind, at) => 'uniform float uTaa;\n' + src.replace(/\}\s*$/, `if(uTaa>0.&&(${kind}||PT(8).y>8.4)){vec4 c=projectionMatrix*vec4(${at}.xyz*(1.+uTaa/length(${at}.xyz)),1.);gl_Position.z=c.z/c.w*gl_Position.w;}}`), chosen = this.core.pickC.material; // what swells through the skin stays under it, in the picture and under the pointer
    chosen.uniforms.uTaa = this.un.uTaa; chosen.vertexShader = deeper(chosen.vertexShader, 'PT(6).x>8.5&&PT(6).x<9.5', '(viewMatrix*vec4(gP,1.))'); chosen.needsUpdate = true;
    const c = this.core, slices = c.slices, gather = c.gather, pick = c.pick, b = new T.Box3();
    c.slices = () => {const s = slices.call(c); for (let k = 0; k < 5; k++) for (const m of [s[k].material, s[k].calm, s[k].plain]) if (m) {m.userData.side ??= m.side; const side = !this.ok || U.uCut.value > 1.5 ? m.userData.side : T.FrontSide; /* a plane fixed to a disease is still painted by the surfaces themselves */ if (m.side !== side) {m.side = side; m.needsUpdate = true;}} for (const m of [0, 1].flatMap(k => [s[k].material, s[k].calm, s[k].plain])) if (m && !m.userData.taa) {m.userData.taa = 1; const f = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (q, r) => {f.call(m, q, r); q.uniforms.uTaa = this.un.uTaa; q.vertexShader = deeper(q.vertexShader, 'KIND==1', 'mvPosition');}; m.customProgramCacheKey = () => key.call(m) + 'taa'; m.needsUpdate = true;} return s;}; // no more insides of the far walls; muscles, vessels and nerves can be set a little deeper
    c.gather = (cam, st, fading) => {this.L.length = 0; this.on = this.ok && U.uCut.value > .5 && U.uCut.value < 1.5; const S = this.skin ||= c.P.find(p => p.en === 'skin'), whole = this.on && this.fat[0] && this.fat[1] && S && st(S) === 2 && !c.aukko; this.un.uTaa.value = whole ? c.posed ? .12 : .03 : 0; // whole skin and a full cut face: what they hide between them is left out, and a muscle that swells through the skin stays under it
      const near = p => p.s === 'skin' || p.kind === 4 || p.hot || p.out || p.s === 'heart' || p.s === 'nerve' || p.s === 'tooth' || p.rbox?.max.y > 13.9 || !c.side(p, b.copy(p.box).translate(p.off)), r = gather.call(c, cam, whole ? p => {if (!p.m || near(p)) return st(p); c.unseen.add(p); return 0;} : st, fading); if (this.on) for (const p of c.P) {if (!p.m || p.kind === 4) continue; b.copy(p.box).translate(p.off); if (c.bulge) b.expandByScalar(c.bulge); if (c.side(p, b) || Math.abs(U.uPl.value.x) > .9 && (p.en === 'falx cerebri' || p.en === 'cerebrospinal fluid' && Math.abs(U.uPl.value.w/U.uPl.value.x + .0065) < .02)) continue; /* a cut along the midline runs in the gap between the halves of the brain: the falx and the fluid there would hide them */ const s = st(p) || (fading(p) ? 2 : 0); if (s || this.field) this.L.push(p, s, b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z);} this.finish(cam, c.fr); return r;};
    c.pick = (cam, x, y, ok, rest) => {c.pickC.material.uniforms.uBack.value = this.ok && U.uCut.value < 1.5 ? 0 : 1; /* as in slices */ if (!this.on) return pick.call(c, cam, x, y, ok, rest); this.hit.visible = this.face.visible; let o = pick.call(c, cam, x, y, ok, rest); this.hit.visible = false; if (o && !(o.p && ok(o.p))) o = pick.call(c, cam, x, y, ok, rest); return o;};
  }
  finish(cam, fr) { // brings the map up to date
    this.core.fatCut?.hollows?.(this.on && this.un); if (this.face) this.face.visible = this.on; if (!this.on) return; const {core, L, un} = this, w = U.uPl.value, n = v3().set(w.x, w.y, w.z), u = un.uU.value.crossVectors(Math.abs(w.y) > .9 ? new T.Vector3(0, 0, -1) : new T.Vector3(0, 1, 0), n).normalize(), v = un.uV.value.crossVectors(n, u), O = n.clone().multiplyScalar(w.w); un.uFat.value.set(...this.fat, 0); const fat = this.fat[0] || this.fat[1];
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, h = 7, m = 0; const mix = x => {h = Math.imul(h ^ (x*8192 | 0), 16777619);};
    for (let i = 0; i < L.length; i += 8) {const p = L[i], s = L[i + 1]; if (!s && !fat) continue; m++; mix(p.k*4 + s); mix(p.off.x); mix(p.off.y); mix(p.off.z); if (!(s === 2 || p.en === 'skin' && s)) continue; let a = 0, b = 0, ra = 0, rb = 0; for (let k = 0; k < 3; k++) {const c = (L[i+2+k] + L[i+5+k])*.5, r = (L[i+5+k] - L[i+2+k])*.5, U_ = u.getComponent(k), V_ = v.getComponent(k); a += c*U_; b += c*V_; ra += r*Math.abs(U_); rb += r*Math.abs(V_);} x0 = Math.min(x0, a - ra); x1 = Math.max(x1, a + ra); y0 = Math.min(y0, b - rb); y1 = Math.max(y1, b + rb);}
    if (x1 < x0) {this.face.visible = false; this.win = null; return;}
    // the part of the plane that is in sight
    let q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (const pl of fr.planes) {const a = pl.normal.dot(u), b = pl.normal.dot(v), c = pl.normal.dot(O) + pl.constant, r = []; q.forEach((A, i) => {const B = q[(i + 1) % q.length], s = a*A[0] + b*A[1] + c, t = a*B[0] + b*B[1] + c; if (s >= 0) r.push(A); if (s >= 0 !== t >= 0) {const f = s/(s - t); r.push([A[0] + (B[0] - A[0])*f, A[1] + (B[1] - A[1])*f]);}}); q = r; if (!q.length) break;}
    if (!q.length) {this.face.visible = false; return;}
    const X0 = Math.min(...q.map(a => a[0])), X1 = Math.max(...q.map(a => a[0])), Y0 = Math.min(...q.map(a => a[1])), Y1 = Math.max(...q.map(a => a[1])), e = cam.position, foot = [clamp(e.dot(u), X0, X1), clamp(e.dot(v), Y0, Y1)], far = Math.max(.05, v3().copy(O).addScaledVector(u, foot[0]).addScaledVector(v, foot[1]).distanceTo(e)), px = 2*far*Math.tan(cam.fov*Math.PI/360)/(innerHeight*core.gl.getPixelRatio());
    for (const a of [w.x, w.y, w.z, w.w, U.uBr.value, U.uHb.value.x, U.uHb.value.y, U.uTau.value.w && U.uFx.value.x ? U.uTau.value.x : 0, U.uSev.value, U.uAge2.value.x, U.uAge.value.x, U.uAir.value.x, U.uAir.value.y, U.uAir.value.z, U.uRak.value.x, U.uKeh.value.x, core.tb.version, U.uFx.value.y ? core.tg.version : 0, m, fat ? 1 : 0]) mix(a); for (const k of U.uMk.value) {mix(k.x); mix(k.y); mix(k.w);}
    const W = this.win, same = this.sig === h, still = this.last && this.last.equals(cam.matrixWorld), rough = !same && performance.now() - (this.at || 0) < 400; (this.last ||= new T.Matrix4()).copy(cam.matrixWorld);
    if (same && W && X0 >= W.x0 - 1e-4 && X1 <= W.x1 + 1e-4 && Y0 >= W.y0 - 1e-4 && Y1 <= W.y1 + 1e-4 && (px > W.t*.95 || W.full && !W.rough || px > W.t*.6 && !still && !W.rough)) return;
    const gx = (X1 - X0)*.12, gy = (Y1 - Y0)*.12, a = {x0:Math.max(x0, X0 - gx) - .02, x1:Math.min(x1, X1 + gx) + .02, y0:Math.max(y0, Y0 - gy) - .02, y1:Math.min(y1, Y1 + gy) + .02}, lim = rough ? this.small ? 640 : 1280 : this.small && !still ? 1280 : this.max, long = Math.max(a.x1 - a.x0, a.y1 - a.y0); a.t = Math.max(px*(rough ? 1.7 : .85), long/lim); a.rough = rough;
    if (same && W && X0 >= W.x0 - 1e-4 && X1 <= W.x1 + 1e-4 && Y0 >= W.y0 - 1e-4 && Y1 <= W.y1 + 1e-4 && enough(W, a.t, px, still)) {if (!still && W.t > px*1.05) {clearTimeout(this.later); this.later = setTimeout(() => this.wake(), 420);} return;}
    this.win = a; this.sig = h;
    const sw = clamp(Math.ceil((a.x1 - a.x0)/a.t), 8, this.max), sh = clamp(Math.ceil((a.y1 - a.y0)/a.t), 8, this.max); a.w = sw; a.h = sh; this.draw(a, sw, sh, fat); this.at = performance.now();
    if (rough || !still) {clearTimeout(this.later); this.later = setTimeout(() => this.wake(), 420);} // sharpened when it has come to rest
  }
  draw(a, sw, sh, fat) {
    const {core, L, un, q} = this, g = core.gl, was = g.getRenderTarget(), ac = g.autoClear, cc = g.getClearColor(this.cl ||= new T.Color()), ca = g.getClearAlpha(); this.renders++;
    for (const [t, x, y] of [[this.sum, sw, sh], [this.ids, sw, sh], [this.dist, sw + 1 >> 1, sh + 1 >> 1]]) {if (t.width < x || t.height < y) t.setSize(Math.max(t.width, Math.ceil(x/256)*256), Math.max(t.height, Math.ceil(y/256)*256)); t.viewport.set(0, 0, x, y); t.scissor.set(0, 0, x, y); t.scissorTest = true;}
    un.uWin.value.set((a.x0 + a.x1)/2, (a.y0 + a.y1)/2, (a.x1 - a.x0)/2, (a.y1 - a.y0)/2); un.uSize.value.set(sw, sh); un.uHalf.value.set(sw/2/this.dist.width, sh/2/this.dist.height); un.uMm.value = .01/((a.x1 - a.x0)/sw);
    const R = this.rounds ||= Array.from({length:ROUNDS + 1}, () => []); for (const r of R) r.length = 0; this.dots._multiDrawCount = 0;
    for (let i = 0; i < L.length; i += 8) {const p = L[i], s = L[i + 1], o = p.k*4, l = core.pd[(p.k*COLS + 8)*4 + 1], skin = p.en === 'skin'; if (!s && (!fat || p.s === 'fat' || (this.cores ||= new Set(this.core.P.filter(q => q.ham !== undefined).map(q => q.ham))).has(p.k))) continue; /* a tooth drawn as its layers is counted once */ /* a hidden fat layer leaves no hole: the field fills its place */ if (skin && !fat) continue;
      if (p.vol === undefined) {const b = p.rbox;  p.vol = Math.log10(1 + (b.max.x - b.min.x)*(b.max.y - b.min.y)*(b.max.z - b.min.z)*1e3); p.lum = p.ont ? 0 : p.id === 'FMA67944' ? 6 : p.s === 'fat' || /ihonalainen rasva/i.test(p.n || '') || /subcutaneous (fat|adipose)/.test(p.en || '') ? 4 : p.s === 'resp' && /trachea|bronch/.test(p.en || '') ? 1 : /stomach|colon|duoden|jejun|ileum|rectum|esoph|appendix|caecum|cecum/.test(p.en || '') && p.s === 'digest' ? 2 : /urinary bladder|gallbladder/.test(p.en || '') ? 3 : 0;}
      q[o] = skin ? 0 : p.taso ?? clamp((p.s === 'resp' && /trachea|bronch/.test(p.en || '') ? 4 : RANK[p.s] ?? 1)*32 + 24*(1 - p.vol/7), 1, 255); q[o + 1] = (skin ? 2 : s === 2 && !p.glass && !(l > 15.5 && l < 19.5) ? 1 : 0) + p.kind*8; q[o + 2] = p.ont ? 0 : p.lum; q[o + 3] = p.dom; if (p.ont) {const z = o + this.half*4; const blood = p.s === 'artery' || p.s === 'vein'; q[z] = blood ? 114 : Math.max(1, q[o] - 1); /* the valves stay above the blood */ q[z + 1] = blood ? q[o + 1] : 0; q[z + 2] = blood ? 5 : 0; q[z + 3] = p.dom;} // the layers of the teeth are painted by their own surface
      R[skin ? 0 : clamp(p.lr, 1, ROUNDS)].push(p, Math.hypot(L[i+5] - L[i+2], L[i+6] - L[i+3], L[i+7] - L[i+4])*.5/a.t); if (s === 2 && p.kind === 1) this.dots.add(p, true);}
    this.tq.needsUpdate = true; g.autoClear = false; g.setClearColor(0, 0); g.setRenderTarget(this.ids); g.clear(true, true, false);
    for (const r of R) {if (!r.length) continue; const A = this.parts, B = this.lids, H = this.holes, J = this.holeLids; A._multiDrawCount = H._multiDrawCount = 0; if (J) J._multiDrawCount = 0; if (B) B._multiDrawCount = 0;
      for (let i = 0; i < r.length; i += 2) {const p = r[i], light = p.i0 === p.i1 || r[i + 1]*Math.sqrt(9e3/p.f) < (a.rough ? 160 : 70), l = p.lid; A.add(p, light); if (l && l[light ? 3 : 1]) {const j = B._multiDrawCount++; B._multiDrawStarts[j] = l[light ? 2 : 0]*4; B._multiDrawCounts[j] = l[light ? 3 : 1];} if (p.ont) {const o = p.ont; H.add(p, light); if (o[light ? 3 : 1]) {const j = J._multiDrawCount++; J._multiDrawStarts[j] = o[light ? 2 : 0]*4; J._multiDrawCounts[j] = o[light ? 3 : 1];}}}
      if (B) B.visible = B._multiDrawCount > 0; H.visible = H._multiDrawCount > 0; if (J) J.visible = J._multiDrawCount > 0; g.setRenderTarget(this.sum); g.clear(true, false, false); g.render(this.S1, this.cam); g.setRenderTarget(this.ids); g.render(this.S2, this.cam);}
    g.setRenderTarget(this.dist); g.render(this.S3, this.cam); if (this.dots._multiDrawCount) {g.setRenderTarget(this.mean); g.clear(true, false, false); for (const k of [0, 1]) {un.uRow.value = k; g.render(this.S4, this.cam);}}
    g.setRenderTarget(was); g.autoClear = ac; g.setClearColor(cc, ca);
  }
}

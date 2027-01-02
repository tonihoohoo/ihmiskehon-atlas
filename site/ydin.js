// Render core. Every body part lives in one shared vertex/index buffer and is drawn with a handful of multi-draw calls.
// Posing, breathing, heartbeat, gut waves, muscle bulging and lesions are all computed in the vertex shader from small data textures.
import * as T from 'three';
import {RUN, unpack, gauge} from './avaus.js';
import {bounds, upTo} from './karvaryhmat.js';
import {KIERRE, turns} from './kierre.js';
import {ALLA, POISSA, TAAKSE, ulottuu} from './ihoalueet.js';

export const KINDS = 5, MARKS = 12, COLS = 13; // column 8: bump strength, surface type, subsurface softness, slenderness (see SURF in atlas.js); 9-11: how a disease changes the whole part (paint in toiminnot.js): tint and its strength | swelling mm, height and width of nodules mm, opacity when see-through | from-to along the vessel or gut, winding mm, softness of the ends
export function noiseTable() { // 64^3 random lattice. Each texel also holds its y and z neighbours, so two fetches give all eight corners of a cell.
  const n = 64, h = new Uint8Array(n*n*n), d = new Uint8Array(n*n*n*4), f = v => {v = v*.3183099; return v - Math.floor(v);}; let i = 0;
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {const a = f(x + 2.2305)*17, b = f(y + .355)*17, c = f(z + 1.3163)*17, v = a*b*c*(a+b+c); h[i++] = (v - Math.floor(v))*255.99;}
  const at = (x, y, z) => h[(z%n)*n*n + (y%n)*n + x]; i = 0; for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {d[i++] = at(x, y, z); d[i++] = at(x, y+1, z); d[i++] = at(x, y, z+1); d[i++] = at(x, y+1, z+1);}
  const t = new T.Data3DTexture(d, n, n, n); t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return [t, slopes(h, n)];
}
function slopes(h, n) { // 128^3: the same lattice with a texel at every corner and half way between; r = value, gba = slope. One filtered read gives both, where the shader used to read and mix eight corners.
  const m = n*2, d = new Uint8Array(m*m*m*4), a = n - 1; let i = 0;
  for (let z = 0; z < m; z++) {const z0 = (z >> 1)*n*n, z1 = (((z >> 1) + 1) & a)*n*n, oz = z & 1;
    for (let y = 0; y < m; y++) {const y0 = (y >> 1)*n, y1 = (((y >> 1) + 1) & a)*n, oy = y & 1, A = z0 + y0, B = oy ? z0 + y1 : A, C = oz ? z1 + y0 : A, E = oz ? z1 + (oy ? y1 : y0) : B;
      for (let x = 0; x < n; x++) {const u = (x + 1) & a, p0 = h[A+x], p1 = h[B+x], p2 = h[C+x], p3 = h[E+x], q0 = h[A+u], q1 = h[B+u], q2 = h[C+u], q3 = h[E+u], p = p0+p1+p2+p3, q = q0+q1+q2+q3, k = .124; // .124 = 127/256/4: the steepest slope fits in a byte
        const gy = oy ? (p1+p3-p0-p2)*2 : 0, gz = oz ? (p2+p3-p0-p1)*2 : 0, hy = oy ? (q1+q3-q0-q2)*2 : 0, hz = oz ? (q2+q3-q0-q1)*2 : 0;
        d[i++] = p >> 2; d[i++] = 128; d[i++] = 128.5 + gy*k; d[i++] = 128.5 + gz*k;
        d[i++] = (p + q) >> 3; d[i++] = 128.5 + (q - p)*k; d[i++] = 128.5 + (gy + hy)*.5*k; d[i++] = 128.5 + (gz + hz)*.5*k;}}}
  const t = new T.Data3DTexture(d, m, m, m); t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; t.onUpdate = () => {t.image.data = null;}; /* 8 MB that is not needed twice */ return t;
}
export const EDGE = 'uniform vec2 uRaj;bool past(vec4 l,float y,float w){float r=(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+uRaj.y*5.588238,vec2(.06711056,.00583715))))-.5)*w;return l.z>.5&&(y+r<l.x||y+r>l.y);}\n'; // y: height in the scanned pose, w: width of the edge in mm
export const U = { // shared uniforms
  tP:{value:null}, tB:{value:null}, uElo:{value:1}, uKie:{value:new T.Vector2()}, tG:{value:null}, tN:{value:null}, tD:{value:null}, uRest:{value:1}, uLo:{value:new T.Vector3()}, uSc:{value:1}, uGrp:{value:1}, uCut:{value:0}, uFront:{value:0}, uPl:{value:new T.Vector4()}, uDis:{value:new Float32Array(16)},
  uGl:{value:new T.Vector2(1185,0)}, /* the surface of what is in the stomach: height mm, and how much the squeezing lifts it towards the pylorus, 0..1 */ uBr:{value:0}, tI:{value:(t => {t.needsUpdate = true; return t;})(new T.DataTexture(new Float32Array(4), 1, 1, T.RGBAFormat, T.FloatType))}, uIlm:{value:new T.Vector4(0,0,0,0)}, uLeu:{value:[0,1,2].map(() => new T.Vector4(0,0,0,0))}, uKat:{value:new T.Vector4(0,0,0,0)}, /* uSie: how far the left and the right nostril have moved */ uSie:{value:[0,1].map(() => new T.Vector3())}, uRyp:{value:[0,1,2,3,4,5].map(() => new T.Vector4(0,0,0,0))}, uLev:{value:new T.Vector4(1,1,0,0)}, /* uLev: share of the full swing of the ribs and of the belly, closing of the eyelids */ uHb:{value:new T.Vector4(0,0,0,0)}, uTau:{value:new T.Vector4(9,9,0,0)}, uFx:{value:new T.Vector4(0,0,0,0)}, uFlow:{value:new T.Vector4(0,0,0,0)}, uAir:{value:new T.Vector4(0,0,0,0)},
  uMk:{value:Array.from({length:MARKS}, () => new T.Vector4(0,0,0,1))}, uMc:{value:Array.from({length:MARKS}, () => new T.Vector4(0,0,0,0))}, uSev:{value:0}, uHeat:{value:0},
  uKeh:{value:new T.Vector4(0,0,0,0)}, uKel:{value:new T.Vector4(0,0,0,10)}, uKen:{value:new T.Vector3(1,1,1)}, tK:{value:(t => {t.needsUpdate = true; return t;})(new T.Data3DTexture(new Uint8Array(4), 1, 1, 1))},
  uRel:{value:new T.Vector4(0,0,0,0)}, uRc:{value:Array.from({length:12}, () => new T.Vector4(0,0,0,1))}, tR:{value:null}, tF:{value:null},
  uRaj:{value:new T.Vector2()}, uAlu:{value:new T.Vector4(0,0,0,0)}, uAluF:{value:new T.Vector4(12,1,0,0)}, uAluR:{value:new T.Vector2()}, uKav:{value:new T.Vector2()}, uAge:{value:new T.Vector4(0,0,0,0)}, uAge2:{value:new T.Vector4(0,0,0,0)}, uAgeW:{value:new T.Vector2()}, tA:{value:null}, uAn:{value:new T.Vector2()}, uKal:{value:new T.Vector4(0,0,0,0)}, uKar:{value:0}, uSat:{value:new T.Vector4(0,0,0,0)}, tC:{value:null}, uTo:{value:new T.Vector4(-99,0,0,0)}, uRo:{value:Array.from({length:4}, () => new T.Vector4())}, uBx:{value:Array.from({length:3}, () => new T.Vector4())}, uHou:{value:0}, uHuu:{value:-9}, uNen:{value:new T.Vector2(-9,-9)}, uHam:{value:new T.Vector4()}, uHe:{value:new T.Vector4()}, uHa:{value:new T.Vector3()}, uHd:{value:new T.Vector3(0,-1,0)}, uSyv:{value:0},
};
/* uSyv: 1 in a movement: what nothing can see in the scanned pose is drawn pid.y millimetres deeper (syva.muoto.json, Core.deep) */
/* uTo: contacts of the body (painauma.js): height under which something may touch, number of bars, 1 when there is a box or a ball, how deep these press in mm; tC: per bone the height of the surface, how deep it presses, and the middle of the contact times that depth */
/* uRaj: 1 when parts fade away at the edge of an area (column 12: from, to, on), number of the picture at rest, so that the grain of the edge evens out */
/* uHou: shorts of the movement tab (housut.js): 1 the skin under them is not drawn, 2 nor is anything else there */
/* uKal: male-pattern hair loss shown as a condition, hair falls out inside the marks (alopecia areata), body hair is gone inside the marks (burn), 1 when hair is drawn as strands (karvat.js) and 0 before that, when it is painted on the skin. uKar: 1 when the layer of hair is off */
/* uKeh: body composition (koostumuskuva.js): 1 when the fields of tK move the parts; uKel: corner of the grid and its step in mm; uKen: its size. tK: millimetres, the skin in the first half, all under it in the second */
/* uRel: muscles and veins showing through a lean skin (koostumuskuva.js): share of the muscle relief, height of the veins in mm, fibre bundles, tint of the veins; all 0: nothing is read.
   tR: relief of the muscles in mm and share of a vein, on four charts (trunk with the head, left arm and left leg unrolled, left foot seen from above; the right limbs are mirrored); tF: way of the muscle fibres on them; uRc: three rows for each chart, its curved axis, heights and place in the picture */
/* uAge: shape change of the skin, wrinkles, share of grey hair, hair loss front (Norwood order); uAge2: muscle thinning, mm per step of the skin displacement, age spots, sag of brightness
   uHb: atrial contraction, ventricular contraction (0..1); uTau: seconds since the last and the previous heartbeat, pulse wave speed mm/s, pulse strength
   tA: change of the skin normals from young to old, one texel per vertex of the skin; uAn: its first vertex, 1 when loaded
   uFx: strength of blood streaks, gut content, nerve signals, air; uFlow: travelled mm in arteries, veins, nerves, air; uAir: airway narrowing, left/right lung collapse */

// Domes on a surface, one per cell of a random lattice: x = height 0..1, yzw = its slope. Marks carry their kind in uMc.w: 0-99 a plain bulge, 800 and 900 broken bone, from 1000 on kind*100 + 50 + bulge.
const KNOB = `vec3 kh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec4 knob(vec3 p){vec3 c=floor(p),b=vec3(0.);float d=9.;for(int i=0;i<27;i++){vec3 o=c+vec3(float(i%3)-1.,float((i/3)%3)-1.,float(i/9)-1.),k=kh(o+71.),e=p-o-.1-.8*k;float w=.8+2.4*fract(k.x*7.3+k.y*3.1),r=dot(e,e)*w;if(r<d){d=r;b=e*w;}}return vec4(1.-min(d,1.),d<1.?-2.*b:vec3(0.));}
float mb(float w){return w<0.?w:w<1000.?mod(w,100.):mod(w,100.)-50.;}
float span(vec4 s,float f){if(s.y<=s.x)return 1.;float e=max((s.y-s.x)*s.w,1e-5);return smoothstep(s.x,s.x+e,f)*(1.-smoothstep(s.y-e,s.y,f));}`;
/* The eye by measures: its own frame (outwards, up, forwards, mm from the middle of the globe), edges of the lids for t from the inner corner 0 to the outer 1, front of the globe and cornea. The same curves shaped the lids of the skin. */
/* Faces (ilmeet.js). tI: first two numbers for each part: 0 nothing, -1 moves with the jaw, -5 and -6 the upper and the lower teeth and gums, a little backwards (BACK), -2 and -3 turns with the left and the right eye, otherwise where its own points are told, and the number of its first point;
   then for each of those points the place of its way (mm) and of the change of its normal. uIlm: 1 when on and 2..3 with the skin, more when the lips are further apart, extra closing of the lids of the right and the left eye (-: wider), how much lower the tongue lies, mm; uLeu: how the jaw moves; uKat: turn of the left and the right eye, radians; uRyp: lines of the forehead, between the brows, beside the eyes, from the nose to the mouth */
const LIDS = `uniform vec4 uIlm;float lidC(float x){return clamp(uLev.z+(x>0.?uIlm.z:uIlm.y),-.35,1.);}
`, ILME = `uniform highp sampler2D tI;uniform vec4 uLeu[3],uKat;vec4 iT(int i){return texelFetch(tI,ivec2(i&511,i>>9),0);}
vec2 gReu=vec2(0.); /* how near the edge of the lips a point of the skin is, 0..1, and 1 on the upper lip */
void ilme(inout vec3 p,inout vec3 n,vec3 q){
  #ifdef KARVA
  int s=int(ilv+.5);
  #else
  int k=int(pid+.5);vec4 h=iT(k>>1);vec2 b=(k&1)==0?h.xy:h.zw;if(b.x==0.)return;
  if(b.x<-1.5&&b.x>-3.5){vec2 r=b.x>-2.5?uKat.xy:uKat.zw;vec3 C=b.x>-2.5?vec3(27.85,1527.6,157.8):vec3(-29.5,1527.4,157.5);vec2 c=cos(r),e=sin(r);mat3 m=mat3(c.x,0.,-e.x,0.,1.,0.,e.x,0.,c.x)*mat3(1.,0.,0.,0.,c.y,e.y,0.,-e.y,c.y);p=C+m*(p-C);n=m*n;return;}
  if(b.x<-4.5)p.z-=2.;if(b.x<-4.5&&b.x>-5.5)return;
  if(b.x<0.){vec4 a=vec4(q,1.);p+=vec3(dot(uLeu[0],a),dot(uLeu[1],a),dot(uLeu[2],a));n=normalize(n+vec3(dot(uLeu[0].xyz,n),dot(uLeu[1].xyz,n),dot(uLeu[2].xyz,n)));return;}
  int j=gl_VertexID-int(b.y+.5)+int(b.x+.5),s=int(iT(j>>2)[j&3]+.5);
  #endif
  if(s>0){float e=length((q.xy-vec2(q.x>0.?28.:-28.,1531.))*vec2(1.,1.25)),u=uIlm.x<1.5||q.z<140.?1.:1.-max(lidC(q.x),0.)*(1.-smoothstep(15.,24.,e)); /* a shut eye: the lids meet where the blink puts them */
    gReu=vec2(iT(s).w,iT(s+1).w);p+=iT(s).xyz*u;n=normalize(n+iT(s+1).xyz*u);
    if(q.z>140.&&q.y>1528.&&q.y<1552.){float x=abs(q.x)-28.5;p+=vec3(0.,.35,.94)*2.6*smoothstep(.45,1.,lidC(q.x))*exp(-(q.y-1538.6+.012*x*x)*(q.y-1538.6+.012*x*x)/5.)*(1.-smoothstep(9.,17.,abs(x)));}} /* a shut lid is full under its crease, not hollow */
}
`;
const EYEG = `vec3 eyeL(vec3 q){return q.x>0.?vec3(q.x-27.85,q.y-1527.6,q.z-157.8):vec3(-29.5-q.x,q.y-1527.4,q.z-157.5);}
float eyeT(float s){return clamp((s+13.6)/26.8,0.,1.);}
float lidU(float t){return -2.2+2.5*t+4.80*pow(max(sin(3.14159*pow(t,.92)),0.),.80);}
float lidD(float t){return -2.2+2.5*t-4.50*pow(max(sin(3.14159*pow(t,1.12)),0.),.86);}
float eyeZ(vec2 e){float r=length(e);return r<5.9?5.105+sqrt(67.160-r*r):sqrt(151.29-min(r,10.6)*min(r,10.6))-max(r-10.6,0.)*.85;}
`, BLINK = `{float lc=lidC(q.x);if(lc!=0.&&t6.x>9.5&&q.z>157.&&q.y>1522.&&q.y<1541.&&abs(abs(q.x)-28.7)<15.){ // blink: the upper lid slides over the globe down to the lower one, the skin above it stretches
    vec3 e=eyeL(q);float t=eyeT(e.x),a=lidU(t),b=lidD(t),u=smoothstep(-.30,-.05,e.z-eyeZ(e.xy))*smoothstep(-.25,.25,e.y-.5*(a+b))*(1.-smoothstep(a+1.6,max(a+6.,12.9),e.y)),h=clamp(e.z-eyeZ(e.xy),0.,2.1),d=(a-b)*u*lc,g=eyeZ(vec2(e.x,e.y-d))+h-e.z;d+=.55*h*u*lc*smoothstep(-13.,-9.,e.x)*smoothstep(13.,9.,e.x);p.y-=d;p.z+=mix(max(g,0.),g,smoothstep(.75,1.,u)*smoothstep(-8.,-5.,e.x))*smoothstep(0.,.3,u*abs(lc));
  }}`;
export const NOR = `float norw(vec3 p){p.x=abs(p.x);float k=.09;return -k*log(exp(-(.05+distance(p,vec3(47.,1597.,158.))/85.)/k)+exp(-(.36+distance(p,vec3(0.,1626.,38.))/105.)/k)+exp(-(.38+distance(p,vec3(0.,1596.,174.))/95.)/k))+max(0.,1592.-p.y)/38.;}
`; // order of hair loss on the scalp (norwood in karvat.js)
// where the shorts cover the body, by the place at rest: their edges are at 588 mm on the thighs and at the waist at 962 mm in front, 976 mm behind. The hands hang at the same height and are told apart by their bones (9-29, 35-55 in luusto.json).
const HOU = `float hou(vec3 q){return min(q.y-588.,962.-q.y+14.*smoothstep(-60.,20.,-q.z));}
`;
const REL = `uniform highp sampler2D tR;uniform vec4 uRel,uRc[12];
vec3 ruv(int c,vec3 q){vec4 a=uRc[c*3],b=uRc[c*3+1];if(c==3)return vec3((q.x-a.x)/a.y,(-q.z-a.w)/b.w,a.y/6.2831853);float t=q.y/700.-1.;vec2 d=vec2(q.x-((a.x*t+a.y)*t+a.z),-q.z-((b.x*t+b.y)*t+b.z));return vec3(atan(d.x,-d.y)/6.2831853+.5,(q.y-a.w)/b.w,length(d));} // place on chart c and distance from its axis
vec2 rtx(int c,vec2 u){vec4 r=uRc[c*3+2];if(u.y<=0.||u.y>=1.)return vec2(0.);vec2 v=textureLod(tR,r.xy+u*r.zw,0.).xy;float t=.5*(1.-smoothstep(0.,.3,uRel.x));v.y=max(v.y-t,0.)/(1.-t);return v;} // the weaker half of the veins shows only on a lean man
vec4 rwt(float s,vec3 q){float a=smoothstep(.25,.75,s),l=smoothstep(.25,.75,-s),f=l*smoothstep(88.,108.,q.z)*smoothstep(125.,110.,q.y);return vec4(1.-a-l,a,l-f,f*smoothstep(4.,9.,q.y));} // s: share of the arm bones, that of the leg bones is negative; the foot has its chart ahead of the ankle, none on the sole
`;
// the same relief in the vertex program: limb() tells the arm from the trunk by the bones that carry the point
const LIMB = `${REL}float limb(){vec4 w=bw/255.;float s=0.;for(int i=0;i<4;i++){float g=bi[i];if(g>10.5&&g<29.5||g>36.5&&g<55.5)s+=w[i];else if(g>29.5&&g<34.5||g>55.5)s-=w[i];}return s;}
float relief(vec3 q,float s){vec4 w=rwt(s,q);vec3 m=vec3(abs(q.x),q.yz);vec2 o=vec2(0.);if(w.x>0.)o+=w.x*rtx(0,ruv(0,q).xy);if(w.y>0.)o+=w.y*rtx(1,ruv(1,m).xy);if(w.z>0.)o+=w.z*rtx(2,ruv(2,m).xy);if(w.w>0.)o+=w.w*rtx(3,ruv(3,m).xy);return dot(o,uRel.xy);} // mm along the normal, for whatever has to follow the skin
vec3 sink(int c,vec3 q){float f=c>0&&q.x<0.?-1.:1.;vec3 m=vec3(q.x*f,q.yz);vec4 a=uRc[c*3],b=uRc[c*3+1];float t=q.y/700.-1.,h=min(dot(rtx(c,ruv(c,m).xy),uRel.xy),0.)*1.4;vec2 d=vec2(m.x-((a.x*t+a.y)*t+a.z),m.z+(b.x*t+b.y)*t+b.z);return vec3(d.x*f,0.,d.y)*h/max(length(d),1.);}
vec3 sunk(vec3 q,float s){vec3 w=rwt(s,q).xyz,o=vec3(0.);if(w.x>0.)o+=w.x*sink(0,q);if(w.y>0.)o+=w.y*sink(1,q);if(w.z>0.)o+=w.z*sink(2,q);return o;} // the way in, a little more than the skin, towards the axis of the limb, where the skin of a lean man sinks between his muscles: for the vessels and nerves under it, whose own normals point every way
`;
/* Soft tissue pressed by what the body rests on: the same as Contact.press() in painauma.js. Bones stay. n: the normal turns with the surface */
const YIELD = `uniform sampler2D tC;uniform vec4 uTo,uRo[4],uBx[3];
vec2 flatp(float h,float a){return h>=a?vec2(h,1.):h>-a?vec2(.98*(h+a)*(h+a)/(4.*a)+.02*h,.49*(h+a)/a+.02):vec2(.02*h,.02);}
void yield_(inout vec3 o,inout vec3 n){
  if(o.y<uTo.x){vec4 w=bw/255.,s=vec4(0.);for(int i=0;i<4;i++)if(w[i]>0.){vec4 k=texelFetch(tC,ivec2(int(bi[i]+.5),0),0);s+=w[i]*vec4(k.x,k.y,k.zw);}
    if(s.y>.01){float h=o.y*100.-s.x;if(h<9.*s.y){float t=(h-s.y)/(2.*s.y);t=1.+t*t;vec2 d=o.xz*100.-s.zw/s.y;o.xz+=d*(.0035*s.y/(t*t*(length(d)+30.)));vec2 f=flatp(h,s.y);o.y=(s.x+f.x)*.01;n=vec3(n.x*f.y,n.y,n.z*f.y);}}}
  for(int i=0;i<2;i++)if(float(i)<uTo.y-.5){vec4 p=uRo[i*2],x=uRo[i*2+1];vec3 q=(o-p.xyz)*100.;float s=dot(q,x.xyz);if(abs(s)>x.w)continue;q-=s*x.xyz;float l=length(q),a=fract(p.w)*100.,h=l-floor(p.w);if(h>=a||l<.01)continue;q/=l;vec2 f=flatp(h,a);o+=q*(f.x-h)*.01;n=mix(q*dot(q,n),n,f.y);}
  if(uTo.z>.5){float co=uBx[2].x,si=uBx[2].y,a=uTo.w;vec3 v=(o-uBx[0].xyz)*100.,q=vec3(v.x*co-v.z*si,v.y,v.x*si+v.z*co),d=abs(q)-uBx[1].xyz,m=max(d,0.),e;float l=length(m),h=l;if(l>1e-4)e=m/l*sign(q);else{e=d.x>d.y&&d.x>d.z?vec3(1.,0.,0.):d.y>d.z?vec3(0.,1.,0.):vec3(0.,0.,1.);h=dot(e,d);e*=sign(q);}h-=uBx[0].w;
    if(h<a){e=vec3(e.x*co+e.z*si,e.y,e.z*co-e.x*si);vec2 f=flatp(h,a);o+=e*(16.-16.*exp((h-f.x)/16.))*.01;n=mix(e*dot(e,n),n,f.y);}}
}
`;
export const HEAD = `
uniform vec4 uHam,uHe;uniform vec3 uHa,uHd;
uniform float uHou;${HOU}bool arm(float g){return g>8.5&&g<29.5||g>34.5&&g<55.5;}
attribute vec4 pa,nt,fb,bi,bw;attribute vec2 pid;uniform float uSyv;
uniform float uCut;${EYEG}uniform vec4 uSat; // bike (pyora.js): place of the saddle in z and y, its half width behind in mm, and the angle by which the outer genitals turn forwards on a seated body (0: neither)
vec3 press(vec3 o,float th,float sd){ // soft tissue gives way to the saddle: what belongs to the pelvis goes up on it, what belongs to the thigh beside it and the post, and between them the way goes round the edge. Bones lie outside this on their own
  float x=o.x*100.,f=(o.z-uSat.x)*100.,u=(o.y-uSat.y)*100.;if(f<-90.||f>300.||u>14.||u<-330.||abs(x)>140.)return o;
  float w=(15.5+(uSat.z-15.5)*(1.-smoothstep(4.,92.,f)))*sqrt(max(0.,1.-pow(max(0.,-12.-f)/52.,2.))),near=smoothstep(-90.,-64.,f),t=smoothstep(.35,.85,th),ta=min(1.,2.*t),tb=max(0.,2.*t-1.),a=x*sd,we=17.+(max(w,17.)-17.)*smoothstep(-105.,-65.,u),d=a-we-7.;
  float b=near*(1.-smoothstep(3.,14.,u))*smoothstep(-330.,-230.,u)*(1.-smoothstep(230.,300.,f)),X=mix(x,sd*(a+(we+7.+.5*(d+sqrt(d*d+256.))-a)*b),ta),e=abs(X);
  float c=near*(1.-smoothstep(212.,240.,f))*max((1.-smoothstep(w+3.,w+18.,e))*(1.-tb),(1.-smoothstep(w+1.,w+7.,e))*smoothstep(-110.,-40.,u));
  return vec3(X*.01,uSat.y+(u+(1.5+12.5/(1.+(14.-u)/12.5)-u)*c)*.01,o.z);}
float thighs(out float sd){vec4 w=bw/255.;float th=0.;sd=0.;for(int i=0;i<4;i++){float g=bi[i];if(g>29.5&&g<34.5||g>67.5){th+=w[i];sd-=w[i];}else if(g>55.5){th+=w[i];sd+=w[i];}}return th;} // share of the leg bones, and whether left or right
void lie(inout vec3 p,inout vec3 n,vec3 q,float th){float s=(1.-smoothstep(26.,44.,abs(q.x)))*(1.-smoothstep(752.,800.,q.y))*smoothstep(100.,128.,q.z)*(1.-smoothstep(.3,.65,th))*uSat.w;if(s<=0.||q.y<600.)return;float c=cos(s),e=sin(s);vec2 a=p.yz-vec2(7.82,1.22);p.yz=vec2(7.82,1.22)+vec2(a.x*c+a.y*e,a.y*c-a.x*e);n.yz=vec2(n.y*c+n.z*e,n.z*c-n.y*e);} // the outer genitals of a seated body lie forwards
${YIELD}vec3 seated(vec3 o,vec3 q,float th,float sd){return press(o,th*(1.-(1.-smoothstep(8.,26.,abs(q.x)))*smoothstep(640.,690.,q.y)),abs(sd)<.02?(q.x<0.?-1.:1.):sign(sd));}
vec3 soft(vec3 o,vec3 q,float th,float sd,float kind){if(kind>.5||abs(q.x)>40.||q.y<660.||q.y>750.||q.z<128.)return seated(o,q,th,sd);vec3 c=vec3(clamp(o.x,-.1,.1),o.yz);return o+seated(c,vec3(0.,q.yz),0.,sd)-c;} // the testes rest on the nose of the saddle whole, or their outer half would hang beside it
uniform highp sampler2D tP,tB;uniform sampler2D tG,tA;uniform vec2 uAn;uniform vec3 uLo;uniform float uSc,uBr,uSev,uRest;uniform vec2 uAgeW;uniform vec4 uLev,uKal,uAge,uAge2,uHb,uTau,uFx,uAir,uMk[${MARKS}],uMc[${MARKS}];
${LIDS}${ILME}
${KIERRE}
#ifdef RAUHA
/* A healthy part: nothing of diseases, age or body composition. uElo: 0 when the body stands still in its scanned pose, so that nothing moves */
vec4 PT(int k){return texelFetch(tP,ivec2(k,int(pid+.5)),0);}
uniform float uElo;
vec3 sg(vec3 b){return (b-step(127.5,b)*256.)/127.;}
vec3 zup(vec3 v){return vec3(v.x,v.z,-v.y);}
vec4 fetchB(float g,int r){return texelFetch(tB,ivec2(int(g+.5)*3+r,0),0);}
float pressure(float s){return s<0.?0.:smoothstep(0.,.07,s)*exp(-max(s-.12,0.)*4.2);}
float pulseAt(float mm){float d=mm/max(uTau.z,1.);float a=uTau.x-.09-d;return a>=0.?pressure(a):pressure(uTau.y-.09-d);}
float valveAt(){float a=uTau.x-.09;return uTau.w<=0.?0.:smoothstep(0.,.0275,a)*(1.-.25*clamp((a-.0275)/.237,0.,1.))*(1.-smoothstep(.2645,.3085,a));} // semilunar valves: they open in 27.5 ms, sink slowly for 237 ms and shut in 44 ms (Zhong 2021, MRI); how far they sink in the slow phase is an estimate
float avOpen(float x,float rr){float o=min(.481,rr-.12);return smoothstep(o,o+.07,x)*(1.-.5*smoothstep(o+.14,o+.3,x));} // atrioventricular valves open 82 ms after the semilunar ones have shut (Yilmaz Coskun 2014, 23 healthy); the speed and the half shut rest are estimates
float avAt(){if(uTau.w<=0.)return 0.;float x=uTau.x,rr=max(uTau.y-x,.2);if(x<.1)return avOpen(rr,rr)*(1.-smoothstep(0.,.035,x));float o=avOpen(x,rr);return o+(1.-o)*uHb.x*smoothstep(.0,.2,o);} // shut 55 ms before the semilunar ones open; the atria push them wide again
void elo(inout vec3 p,vec3 n,vec3 q,float flow,vec4 t6){
  if(uBr!=0.){ // breathing: ribs swing up and out, the dome of the diaphragm sinks, the belly gives way
    float tor=1.-smoothstep(150.,190.,abs(q.x));float dz=clamp((q.z-45.)/150.,0.,1.2);
    float rib=smoothstep(1090.,1190.,q.y)*(1.-smoothstep(1330.,1430.,q.y))*tor;
    p+=uBr*uLev.x*rib*vec3(q.x*.045,dz*7.,dz*9.);
    float rr=length(vec2(q.x/128.,(q.z-112.)/92.));
    float dome=smoothstep(940.,1110.,q.y)*(1.-smoothstep(1160.,1330.,q.y))*(1.-smoothstep(.5,.98,rr));p.y-=uBr*dome*17.;
    float bel=smoothstep(900.,1000.,q.y)*(1.-smoothstep(1080.,1160.,q.y))*tor;p.z+=uBr*uLev.y*bel*dz*9.;
  }
  ${BLINK}
  if(t6.x>6.5&&t6.x<7.5)p+=zup(sg(fb.xyz))*16.*valveAt(); // the free bytes of a semilunar valve hold the way of each point from shut to open
  else if(t6.x>7.5&&t6.x<8.5)p+=zup(sg(fb.xyz))*24.*avAt(); // mitral and tricuspid valve, chordae included
  if(t6.w>.5&&t6.w<1.5){ // heart: the apex stays, the plane of the valves is pulled towards it, ventricles narrow and twist, atria squeeze just before. The great vessels follow the same field and it dies out along them, so nothing comes apart
    vec3 C=vec3(22.,1238.,122.),ax=normalize(vec3(.62,-.62,.48)),r=q-C;float R=length(r),a=dot(r,ax);float wv=smoothstep(-22.,8.,a),wa=1.-wv,F=mix(1.-smoothstep(42.,105.,R),1.-smoothstep(76.,130.,R),wv);
    float th=.16*uHb.y*wv*smoothstep(0.,60.,a);vec3 o=r-ax*a,s=o*cos(th)+cross(ax,o)*sin(th);
    p+=F*(s*(1.-.16*uHb.y*wv+.04*uHb.x*wv)-o-.14*uHb.x*wa*r+ax*11.*uHb.y*smoothstep(-75.,-12.,a)*(1.-smoothstep(-12.,66.,a)));
  }else if(t6.w>1.5&&t6.w<3.5){float k=t6.w<2.5?uAir.y:uAir.z;vec3 H=vec3(t6.w<2.5?22.:-22.,1262.,86.);p+=(H-q)*k;p+=n*uFx.w*0.;}
  if(t6.x>.5&&t6.x<1.5)p+=n*pulseAt(flow)*uTau.w*(.35+.25*min(t6.y,6.)*.2);
  else if(t6.x>2.5&&t6.x<3.5&&uFx.y>0.){vec4 g=texture2D(tG,vec2(flow,.5));p+=n*(g.r*(flow<.64?mix(3.6,1.2,smoothstep(.195,.22,flow)):3.6)-g.g*(3.2+3.*smoothstep(.135,.17,flow)*(1.-smoothstep(.18,.2,flow))))*uFx.y;}
  else if(t6.x>4.5&&t6.x<5.5)p-=n*uAir.x*min(t6.y*.5,2.2)*smoothstep(40.,150.,flow);
  float sw=PT(5).z;if(sw!=0.){vec4 a=PT(3),m=PT(4);float al=dot(q-m.xyz,a.xyz)/a.w;p+=n*sw*t6.y*max(0.,1.-al*al);}
}
#if defined(KIND)&&KIND==3
${LIMB}#endif
centroid varying vec3 vRest,vW,vFib;centroid varying vec4 vAF;centroid varying float vEx;varying float vPid,vKas;varying vec2 vReu;
float limbW(float g){return g>10.5&&g<29.5||g>36.5&&g<55.5?1.:0.;} // the arm from the shoulder joint outwards (ihoalueet.js)
void body(out vec3 P,out vec3 N){
  vec3 q=zup(pa.xyz*uSc/65535.+uLo),n=zup(sg(nt.xyz));vec4 t6=PT(6);float raw=fb.x+fb.y*256.,flow=t6.x>2.5&&t6.x<3.5?raw/65535.:raw*.1;bool sk=t6.x>9.5&&PT(8).y<13.5;
  vec3 p=q;float lb=0.;
  #if defined(KIND)&&KIND==3
  if(uRel.x+uRel.y>0.&&sk){lb=limb();p+=n*relief(q,lb);} // muscles and veins of a lean man in a movement
  #endif
  if(uElo>.5){elo(p,t6.x>.5&&t6.x<1.5&&nt.w>.5?-n:n,q,flow,t6);if(uIlm.x>.5)ilme(p,n,q);}p*=.01;float th=0.,sd=0.;if(uSat.w>0.&&uRest<.5){th=thighs(sd);lie(p,n,q,th);}P=p;N=n;
  if(uRest<.5){vec4 w=bw/255.;ivec4 g=ivec4(bi+.5)*3;vec4 a=vec4(0.),b=a,c=a; /* the matrices are mixed first, then used once */
    if(w.x>0.){a=w.x*texelFetch(tB,ivec2(g.x,0),0);b=w.x*texelFetch(tB,ivec2(g.x+1,0),0);c=w.x*texelFetch(tB,ivec2(g.x+2,0),0);}
    if(w.y>0.){a+=w.y*texelFetch(tB,ivec2(g.y,0),0);b+=w.y*texelFetch(tB,ivec2(g.y+1,0),0);c+=w.y*texelFetch(tB,ivec2(g.y+2,0),0);}
    if(w.z>0.){a+=w.z*texelFetch(tB,ivec2(g.z,0),0);b+=w.z*texelFetch(tB,ivec2(g.z+1,0),0);c+=w.z*texelFetch(tB,ivec2(g.z+2,0),0);}
    if(w.w>0.){a+=w.w*texelFetch(tB,ivec2(g.w,0),0);b+=w.w*texelFetch(tB,ivec2(g.w+1,0),0);c+=w.w*texelFetch(tB,ivec2(g.w+2,0),0);}
    vec4 h=vec4(p,1.);P=vec3(dot(a,h),dot(b,h),dot(c,h));N=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));
    vec3 pa_,pb_,na_,nb_;if(kierre(sk,bi,w,q,p,n,pa_,pb_,na_,nb_)){P=N=vec3(0.);for(int i=0;i<4;i++){float k=w[i];if(k<=0.)continue;bool r=rolls(bi[i])>.5;a=fetchB(bi[i],0);b=fetchB(bi[i],1);c=fetchB(bi[i],2);h=vec4(r?pb_:pa_,1.);vec3 m=r?nb_:na_;P+=k*vec3(dot(a,h),dot(b,h),dot(c,h));N+=k*vec3(dot(a.xyz,m),dot(b.xyz,m),dot(c.xyz,m));}} // between the bones of the forearm: kierre.js
  }
  if(uRest<.5){if(uSat.z>0.&&uSat.w>0.)P=soft(P,q,th,sd,t6.x);if((uTo.x>-90.||uTo.y+uTo.z>0.)&&PT(5).x!=3.)yield_(P,N);}P+=PT(0).xyz;vRest=q;vW=P;float ao=floor(pa.w/256.);vAF=vec4((pa.w-ao*256.)/255.,ao/255.,t6.x>8.5?nt.w/255.:flow,lb);vReu=gReu;vPid=pid.x;vKas=dot(bw,vec4(limbW(bi.x),limbW(bi.y),limbW(bi.z),limbW(bi.w)))/255.;vEx=t6.x>9.5?sk?-fb.w/255.:max(fb.w,1.)/255.:0.;if(uHou>0.&&(sk||uHou>1.5)&&hou(q)>-40.&&!arm(bi.x))vEx=-2.;
  vFib=t6.x>8.5&&t6.x<9.5?zup(sg(fb.xyz)):vec3(0.);
  #ifdef KIND
  #if KIND==4||KIND==3
  vFib=n;
  #endif
  #endif
}
#else
${KNOB}
vec4 PT(int k){return texelFetch(tP,ivec2(k,int(pid+.5)),0);}
#ifndef KSLAB
#define KSLAB (t6.x>9.5?0.:1.)
#endif
uniform highp sampler3D tK;uniform vec4 uKeh,uKel;uniform vec3 uKen;
${LIMB}vec4 keh(vec3 q,float s){vec3 g=clamp((vec3(q.x,-q.z,q.y)-uKel.xyz)/uKel.w,vec3(0.),uKen-1.)+.5;g.z+=s*uKen.z;return textureLod(tK,g/vec3(uKen.xy,uKen.z*2.),0.);}
vec3 sg(vec3 b){return (b-step(127.5,b)*256.)/127.;}
vec3 zup(vec3 v){return vec3(v.x,v.z,-v.y);}
vec4 fetchB(float g,int r){return texelFetch(tB,ivec2(int(g+.5)*3+r,0),0);}
float pressure(float s){return s<0.?0.:smoothstep(0.,.07,s)*exp(-max(s-.12,0.)*4.2);}
float pulseAt(float mm){float d=mm/max(uTau.z,1.);float a=uTau.x-.09-d;return a>=0.?pressure(a):pressure(uTau.y-.09-d);}
float valveAt(){float a=uTau.x-.09;return uTau.w<=0.?0.:smoothstep(0.,.0275,a)*(1.-.25*clamp((a-.0275)/.237,0.,1.))*(1.-smoothstep(.2645,.3085,a));} // semilunar valves: they open in 27.5 ms, sink slowly for 237 ms and shut in 44 ms (Zhong 2021, MRI); how far they sink in the slow phase is an estimate
float avOpen(float x,float rr){float o=min(.481,rr-.12);return smoothstep(o,o+.07,x)*(1.-.5*smoothstep(o+.14,o+.3,x));} // atrioventricular valves open 82 ms after the semilunar ones have shut (Yilmaz Coskun 2014, 23 healthy); the speed and the half shut rest are estimates
float avAt(){if(uTau.w<=0.)return 0.;float x=uTau.x,rr=max(uTau.y-x,.2);if(x<.1)return avOpen(rr,rr)*(1.-smoothstep(0.,.035,x));float o=avOpen(x,rr);return o+(1.-o)*uHb.x*smoothstep(.0,.2,o);} // shut 55 ms before the semilunar ones open; the atria push them wide again
bool hairy(vec4 t6){return t6.x>9.5&&t6.y>30.&&PT(8).y>13.5;}
vec3 ageF(vec3 q){float hd=smoothstep(1400.,1450.,q.y),ws=smoothstep(770.,1000.,q.y)*(1.-smoothstep(1080.,1290.,q.y))*(1.-smoothstep(150.,175.,abs(q.x)));float f=mix(mix(uAgeW.x,uAgeW.y*mix(1.,mix(.55,1.,smoothstep(890.,990.,q.y)),step(q.y,990.))*(1.+.9*exp(-(q.y-1072.)*(q.y-1072.)/2800.)*smoothstep(90.,150.,q.z)),ws),uAge.x,hd);return vec3(f,mix(mix(uAgeW.x,min(uAgeW.y,uAge.x),smoothstep(770.,1290.,q.y)),uAge.x,hd),f);} // limbs, waist and head follow their own measured curves; the waist widens but does not slide down in proportion, which would fold the belly into a shelf
void deform(inout vec3 p,vec3 n,vec3 q,float flow,vec4 t5,vec4 t6,out float mk){
  mk=0.;
  if(uBr!=0.){ // breathing: ribs swing up and out, the dome of the diaphragm sinks, the belly gives way
    float tor=1.-smoothstep(150.,190.,abs(q.x));float dz=clamp((q.z-45.)/150.,0.,1.2);
    float rib=smoothstep(1090.,1190.,q.y)*(1.-smoothstep(1330.,1430.,q.y))*tor;
    p+=uBr*uLev.x*rib*vec3(q.x*.045,dz*7.,dz*9.);
    float rr=length(vec2(q.x/128.,(q.z-112.)/92.));
    float dome=smoothstep(940.,1110.,q.y)*(1.-smoothstep(1160.,1330.,q.y))*(1.-smoothstep(.5,.98,rr));p.y-=uBr*dome*17.;
    float bel=smoothstep(900.,1000.,q.y)*(1.-smoothstep(1080.,1160.,q.y))*tor;p.z+=uBr*uLev.y*bel*dz*9.;
  }
  ${BLINK}
  if(t6.x>6.5&&t6.x<7.5)p+=zup(sg(fb.xyz))*16.*valveAt(); // the free bytes of a semilunar valve hold the way of each point from shut to open
  else if(t6.x>7.5&&t6.x<8.5)p+=zup(sg(fb.xyz))*24.*avAt(); // mitral and tricuspid valve, chordae included
  if(t6.w>.5&&t6.w<1.5){ // heart: the apex stays, the plane of the valves is pulled towards it, ventricles narrow and twist, atria squeeze just before. The great vessels follow the same field and it dies out along them, so nothing comes apart
    vec3 C=vec3(22.,1238.,122.),ax=normalize(vec3(.62,-.62,.48)),r=q-C;float R=length(r),a=dot(r,ax);float wv=smoothstep(-22.,8.,a),wa=1.-wv,F=mix(1.-smoothstep(42.,105.,R),1.-smoothstep(76.,130.,R),wv);
    float th=.16*uHb.y*wv*smoothstep(0.,60.,a);vec3 o=r-ax*a,s=o*cos(th)+cross(ax,o)*sin(th);
    p+=F*(s*(1.-.16*uHb.y*wv+.04*uHb.x*wv)-o-.14*uHb.x*wa*r+ax*11.*uHb.y*smoothstep(-75.,-12.,a)*(1.-smoothstep(-12.,66.,a)));
  }else if(t6.w>1.5&&t6.w<3.5){float k=t6.w<2.5?uAir.y:uAir.z;vec3 H=vec3(t6.w<2.5?22.:-22.,1262.,86.);p+=(H-q)*k;p+=n*uFx.w*0.;}
  if(t6.x>.5&&t6.x<1.5)p+=n*pulseAt(flow)*uTau.w*(.35+.25*min(t6.y,6.)*.2);
  else if(t6.x>2.5&&t6.x<3.5&&uFx.y>0.){vec4 g=texture2D(tG,vec2(flow,.5));p+=n*(g.r*(flow<.64?mix(3.6,1.2,smoothstep(.195,.22,flow)):3.6)-g.g*(3.2+3.*smoothstep(.135,.17,flow)*(1.-smoothstep(.18,.2,flow))))*uFx.y;}
  else if(t6.x>4.5&&t6.x<5.5)p-=n*uAir.x*min(t6.y*.5,2.2)*smoothstep(40.,150.,flow);
  if(t6.x>9.5){
    if(hairy(t6)){float x=fb.w/255.;p-=zup(sg(fb.xyz))*127.*uAge2.y*(1.-mix(1.,smoothstep(-.02,.34,x-uAge.w),smoothstep(0.,.06,uAge.w))*(1.-.5*uAge.x));} // the free bytes of hair hold its height above the scalp: it sinks into the skin where it falls out and is cut shorter with age
    else if(uAge.x>0.)p+=zup(sg(fb.xyz))*127.*uAge2.y*ageF(q);}
  else if(t6.x>5.5&&t6.x<6.5&&uAge.x>0.)p+=zup(sg(fb.xyz))*127.*uAge2.y*ageF(q)+n*fb.w/255.*10.*uAgeW.x*smoothstep(420.,520.,q.y)*(1.-smoothstep(760.,860.,q.y)); // the inner side of the thigh fat goes in with the thinned muscles, or the shrunken outer side would sink under it
  float sw=t5.z-(t6.x>8.5&&t6.x<9.5?uAge2.x:0.);if(sw!=0.){vec4 a=PT(3),m=PT(4);float al=dot(q-m.xyz,a.xyz)/a.w;p+=n*sw*t6.y*max(0.,1.-al*al);}
  if(uSev>0.&&t5.w>0.)for(int i=0;i<${MARKS};i++){vec4 k=uMk[i];float w=1.-smoothstep(.25,1.,distance(q,k.xyz)/k.w);if(w>0.){
    if(uMc[i].w>999.&&uMc[i].w<1999.){float b=mod(uMc[i].w,100.)*.5*uSev;p-=n*(uMc[i].w<1099.?1.5:1.+b*.35)*(1.-smoothstep(b*.7,b+6.,abs(dot(q-k.xyz,uMc[i].xyz))))*w*uSev;} // torn soft tissue: 10 cut through, 11 a split in a muscle, b mm wide; the ends taper
    else if(uMc[i].w>799.&&uMc[i].w<1999.){vec3 N=uMc[i].xyz;float s=dot(q-k.xyz,N),b=mod(uMc[i].w,100.)*w*uSev;if(uMc[i].w>899.)p-=N*s*b*.01;else if(s>0.)p+=normalize(cross(N,vec3(.03,.05,1.)))*b;} // broken bone: 8 the far side slips b mm, 9 the bone is crushed by b per cent
    else p+=n*mb(uMc[i].w)*w*uSev;mk=max(mk,w);}}
  if(uHam.x>1.5&&t5.w>0.&&uSev>0.){float s=mix(uHam.y,uHam.z,uSev); // teeth: 2 bone and gum give way, 3 acid thins the enamel, 6 the gum draws back
    if(uHam.x<2.5){float yb=q.z-142.,cr=1466.8-yb*.471+yb*yb*.00505,lo=s*5.4,z=smoothstep(127.,133.,q.z)*(1.-smoothstep(3.5,6.5,q.y-cr));if(PT(8).y>5.5&&PT(8).y<6.5){float top=cr-lo+.35*sin(q.z*1.3+q.x*.9);p.y-=max(0.,q.y-top)*z*smoothstep(.0,.08,s);}else p.y-=lo*.42*smoothstep(cr-9.,cr-1.,q.y)*z;}
    else if(uHam.x<3.5){vec3 o=vec3(q.x-uHa.x,(q.y-uHa.y)*.35,q.z-uHa.z);if(dot(n,o)>0.)p-=n*.62*s*smoothstep(uHa.y-5.,uHa.y-1.,q.y);}
    else{float w=1.-smoothstep(.35,1.,distance(q,uHa)/uHe.w);p.y-=3.2*s*w*smoothstep(uHa.y-7.,uHa.y-.5,q.y);}}
  if(uSev>0.&&t6.x<9.5){vec4 a=PT(10),b=PT(11);if(a.x!=0.||a.y>0.||b.z>0.){float w=span(b,flow)*uSev; // the whole part swells, shrinks, turns nodular or winds
    float s=a.x;if(b.z>0.){p+=b.z*w*vec3(sin(flow*.115)+.5*sin(flow*.31),.0,sin(flow*.083+1.3)*.8+.4*sin(flow*.27));s*=.55+.45*sin(flow*.19)+.35*sin(flow*.071+2.);}
    if(a.y>0.)s+=a.y*(knob(q/a.z).x-.4);p+=n*s*w;}}
}
centroid varying vec3 vRest,vW,vFib;centroid varying vec4 vAF;centroid varying float vEx;varying float vPid,vKas;varying vec2 vReu;
float limbW(float g){return g>10.5&&g<29.5||g>36.5&&g<55.5?1.:0.;} // the arm from the shoulder joint outwards (ihoalueet.js)
void body(out vec3 P,out vec3 N){
  vec3 q=zup(pa.xyz*uSc/65535.+uLo),n=zup(sg(nt.xyz));vec4 t0=PT(0),t5=PT(5),t6=PT(6);float raw=fb.x+fb.y*256.,flow=t6.x>2.5&&t6.x<3.5?raw/65535.:raw*.1;
  bool sk=t6.x>9.5&&PT(8).y<13.5;
  if(sk&&uAn.y>0.&&uAge.x>0.){int i=gl_VertexID-int(uAn.x+.5);n=normalize(n+sg(texelFetch(tA,ivec2(i&511,i>>9),0).xyz*255.)*min(ageF(q).x,1.2));} // folds catch the light
  float mk;vec3 p=q;if(uKeh.x>.5&&t6.z>-.5){float s=KSLAB;vec4 e=keh(t6.z>.5?PT(4).xyz:q,s);vec3 d=e.xyz;if(t6.z>.1&&t6.z<.5&&e.w>.01)d=mix(d,keh(q,0.).xyz,min(e.w,1.));bool fat=t6.x>5.5&&t6.x<6.5;if(fat)d=mix(d,keh(q,0.).xyz,fb.w/255.);p+=d; // fat under the skin: its outer side goes with the skin, the inner side with the muscles, fb.w tells which
    if(uRel.x>0.&&t6.z>.1&&t6.z<.5&&e.w>.03)p+=sunk(q,limb())*smoothstep(.03,.2,e.w);
    if(fat&&uRel.x+uRel.y>0.)p+=n*relief(q,limb())*fb.w/255.;
    if(s<.5){vec3 a=vec3(1.,0.,0.)+(keh(q+vec3(6.,0.,0.),s).xyz-d)/6.,b=vec3(0.,1.,0.)+(keh(q+vec3(0.,6.,0.),s).xyz-d)/6.,c=vec3(0.,0.,1.)+(keh(q+vec3(0.,0.,6.),s).xyz-d)/6.;n=normalize(n.x*cross(b,c)+n.y*cross(c,a)+n.z*cross(a,b));}
    }if(uRel.x+uRel.y>0.&&sk)p+=n*relief(q,limb()); // the skin leans as the field stretches it; a lean one follows the veins and muscles
  deform(p,t6.x>.5&&t6.x<1.5&&nt.w>.5?-n:n,q,flow,t5,t6,mk);if(uIlm.x>.5)ilme(p,n,q);p*=.01; /* the inside of a hollow artery moves with its outside */
  vec4 w=bw/255.;vec3 o=vec3(0.),m=vec3(0.);float th=0.,sd=0.;if(uSat.w>0.&&uRest<.5){th=thighs(sd);lie(p,n,q,th);}
  vec3 pa_,pb_,na_,nb_;if(uRest>.5){o=p;m=n;}else {kierre(sk,bi,w,q,p,n,pa_,pb_,na_,nb_);for(int i=0;i<4;i++){float k=w[i];if(k<=0.)continue;float g=bi[i];bool r=rolls(g)>.5;vec4 a=fetchB(g,0),b=fetchB(g,1),c=fetchB(g,2);vec4 h=vec4(r?pb_:pa_,1.);vec3 l=r?nb_:na_;o+=k*vec3(dot(a,h),dot(b,h),dot(c,h));m+=k*vec3(dot(a.xyz,l),dot(b.xyz,l),dot(c.xyz,l));}}
  if(uRest<.5){if(uSat.z>0.&&uSat.w>0.)o=soft(o,q,th,sd,t6.x);if((uTo.x>-90.||uTo.y+uTo.z>0.)&&t5.x!=3.)yield_(o,m);}P=o+t0.xyz;N=m;vRest=q;vW=P;vFib=t6.x>8.5?zup(sg(fb.xyz)):vec3(0.);float ao=floor(pa.w/256.);vAF=vec4((pa.w-ao*256.)/255.,ao/255.,t6.x>8.5?nt.w/255.:flow,mk);vReu=gReu;vPid=pid.x;vKas=dot(bw,vec4(limbW(bi.x),limbW(bi.y),limbW(bi.z),limbW(bi.w)))/255.;vEx=t6.x>9.5?sk?-fb.w/255.:max(fb.w,1.)/255.:0.;if(uHou>0.&&(sk||uHou>1.5)&&hou(q)>-40.&&!arm(bi.x))vEx=-2.;if(t6.x>9.5)vFib=vec3(0.);if(sk)vAF.w=limb();
  #ifdef KIND
  #if KIND==4||KIND==3
  vFib=n;
  #endif
  #endif
}
#endif`;
export const INSAT = `uniform vec4 uSat;bool insat(vec3 v){if(uSat.z<=0.)return false;float x=abs(v.x)*100.,f=(v.z-uSat.x)*100.,u=(v.y-uSat.y)*100.;if(f<-58.||f>205.||u>-2.||u<-60.)return false;float w=(15.5+(uSat.z-15.5)*(1.-smoothstep(4.,92.,f)))*sqrt(max(0.,1.-pow(max(0.,-12.-f)/52.,2.)));return x<18.+(max(w,17.)-17.)*smoothstep(-55.,-38.,u)&&(u<-6.||x<w-1.)&&u<-2.-7.*smoothstep(150.,205.,f);}
`; // nothing of the body is drawn inside the saddle or in the gap between the thighs under it, where press() leaves only stretched triangles
const HAM = INSAT + `
#ifdef RAUHA
/* what never happens to a healthy part is not even compiled */
const float uSev=0.;const vec4 uHam=vec4(0.),uAge=vec4(0.),uAge2=vec4(0.);
#else
uniform float uSev;uniform vec4 uAge,uAge2,uMk[${MARKS}],uMc[${MARKS}];uniform vec4 uHam,uHe;uniform vec3 uHa,uHd;
float hamS(float v){return mix(uHam.y,uHam.z,v);} // how far the tooth disease has gone, 0..1
float decay(vec3 q,float s,float nz){ // tooth decay: a narrow cone in the enamel that widens inwards, then a second one in the dentine that points at the pulp
 vec3 e=q-uHa;float h=dot(e,uHd),r=length(e-h*uHd)+(nz-.5)*.55,f=s<.2?s*5.:s<.4?1.+(s-.2)*3.5:min(8.6,1.7+(s-.4)*24.),he=1.4;if(h>f+.25||h<-2.5)return 0.;
 float R=h<he?(.30+.55*max(h,0.)/he)*smoothstep(0.,.8,f)+1.3*smoothstep(0.,.08,s)*(1.-smoothstep(.2,.4,s))*step(h,.3)+smoothstep(1.2,3.4,f)*(.55+max(h,0.)/he*.75):max(f-h,0.)/max(f-he,.05)*(.8+.42*min(f-he,3.4));return (1.-smoothstep(R*.55,R+.12,r))*(1.-smoothstep(f-.15,f+.2,h));}
#endif
`;
const FHEAD = HAM + `
#ifdef CUTS
uniform mat4 projectionMatrix;
#endif
uniform float uHou,uHuu,uKar;uniform vec2 uGl,uNen;${HOU}${EYEG}centroid varying vec3 vRest,vW,vFib;centroid varying vec4 vAF;centroid varying float vEx;varying float vPid,vKas;varying vec2 vReu;uniform highp sampler2D tP;uniform sampler2D tG;uniform highp sampler3D tN,tD;uniform float uCut,uGrp,uDis[16],uHeat;uniform vec4 uKal,uPl,uTau,uFx,uFlow;uniform vec4 uLev,uRyp[6],uKat;uniform vec3 uSie[2];
${LIDS}#define uLid lidC(vRest.x)
${KNOB}
#ifdef RAUHA
#define t5 PF(5)
#define t6 PF(6)
#else
${NOR}
float kalju(){return uKal.x<0.?-uKal.x:uKal.x*(.2+.8*uSev);}
#endif
vec4 PF(int k){return texelFetch(tP,ivec2(k,int(vPid+.5)),0);}
${EDGE}${POISSA}${ALLA}uniform float uAuki;float h3(vec3 p){p=fract(p*.3183099+vec3(.71,.113,.419));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=x-i;return textureLod(tN,(i+f*f*(3.-2.*f)+.5)/64.,0.).r;}
// Noise with its slope. The numbers bring the spread of the value and of the slope to what the eight-corner sum has (measured over 10^6 points).
vec4 vr(vec3 x){return textureLod(tD,x/64.+.00390625,0.);}
vec4 vs(vec4 t){return vec4(t.x*1.177-.0873,(t.yzw-.50196)*4.26);}
vec4 vd(vec3 x){return vs(vr(x));}
vec4 vk(vec4 t){return vec4(t.x*1.12-.0589,(t.yzw-.50196)*4.21);}
vec4 kuitu7(vec3 b,vec3 f){vec3 d=f*2.,e=f*3.;return vk((vr(b)+(vr(b+f)+vr(b-f))*.945+(vr(b+d)+vr(b-d))*.78+(vr(b+e)+vr(b-e))*.505)/5.46);} // mean along a fibre
vec4 kuitu5(vec3 b,vec3 f){vec3 d=f*2.;return vk((vr(b)+(vr(b+f)+vr(b-f))*.89+(vr(b+d)+vr(b-d))*.56)/3.9);}
float tri(float x){return abs(fract(x)-.5)-.25;}
#ifndef RAUHA
float torn(vec3 e,vec3 N,float r,float b){ // mm to the frayed edge of a tear across the fibres N, negative inside the gap; e = offset from the mark
 vec3 A=normalize(cross(N,vec3(.31,.22,1.))),B=cross(N,A);vec2 u=vec2(dot(e,A),dot(e,B));float s=dot(e,N),z=s<0.?3.:21.,h=b*.5*uSev*(1.-smoothstep(.55,1.,length(e)/r));
 return abs(s)-h+min(1.,h/3.)*((vn(vec3(u*1.7,z))-.5)*b*.55+(vn(vec3(u*.5,z+7.))-.5)*b*.45)+(h<.05?.3:0.);}
float crack(vec3 e,vec3 N,float r,float px,float thin,out float halo){ // jagged break where the plane through the mark cuts the bone; e = offset from the mark, N = along the bone
 float g=clamp(r/30.,.25,1.),R=length(e)/r;vec3 A=normalize(cross(N,vec3(.31,.22,1.))),B=cross(N,A);vec2 u=vec2(dot(e,A),dot(e,B))/g;
 float s=abs(dot(e,N)+g*(tri(u.x*.071+u.y*.018)*11.+tri(u.x*.043-u.y*.088+.3)*9.+tri(u.x*.23+u.y*.19)*3.4)),w=max((.18+.62*uSev)*(.35+.65*g)*thin,px*.75),f=(1.-smoothstep(.86,1.,R))*min(1.,uSev*3.);
 halo=(1.-smoothstep(w,w+4.*g,s))*f;return (1.-smoothstep(w,w+max(px,.12),s))*f;}
#endif
const mat3 RO=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6); // turns the noise lattice away from the body axes
float brow(vec3 p,float far){float x=abs(p.x);vec2 d=normalize(vec2(1.,.34-x*.011));float u=x*d.x+p.y*d.y,v=p.y*d.x-x*d.y;vec3 q=vec3(u*.17,v*2.6,p.z*.5+sign(p.x)*9.);float w=max(max(fwidth(v),far*.045)*2.6,.02);return mix(smoothstep(.40,.60,vn(q)*.65+vn(q*vec3(1.4,2.1,1.))*.35),.55,smoothstep(.5,1.4,w));} // single brow hairs
float line(float n,float w){float a=max(fwidth(n),1e-4);return (1.-smoothstep(w,w+a*1.5,abs(n-.5)))*min(1.,w*2.2/a);} // thin vessel-like line that fades instead of flickering
float fade(vec3 q){vec3 w=fwidth(q);return 1.-smoothstep(.22,.75,max(w.x,max(w.y,w.z)));}
// how full the gut is here: along its length from the texture, in the stomach up to the level surface of the contents
float fill(float r,float f,vec3 R){return f<.1||f>.22?r:r*(1.-smoothstep(-.7,.7,R.y-mix(uGl.x,max(uGl.x,1103.),uGl.y*smoothstep(.135,.212,f))));}
vec3 foodCol(float h){return h<.5?mix(vec3(1.,.72,.30),vec3(.80,.62,.16),h*2.):mix(vec3(.80,.62,.16),vec3(.24,.125,.05),h*2.-1.);}
float pressF(float s){return s<0.?0.:smoothstep(0.,.07,s)*exp(-max(s-.12,0.)*4.2);}
vec3 flowGlow(float ty,float f,float hotm){vec3 o=vec3(0.);
 if(uFx.x>0.&&ty>.5&&ty<2.5){bool ar=ty<1.5;float s=ar?fract((f-uFlow.x)/70.):fract((f+uFlow.y)/70.);float b=smoothstep(.0,.12,s)*(1.-smoothstep(.12,.55,s));float d=f/max(uTau.z,1.);float a=uTau.x-.09-d;float pw=ar?(a>=0.?pressF(a):pressF(uTau.y-.09-d)):.35;o+=(ar==(fract(ty+.05)<.15)?vec3(1.,.36,.22):vec3(.34,.55,1.))*(b*.75+pw*.35)*uFx.x;}
 if(uFx.z>0.&&ty>3.5&&ty<4.5&&hotm>0.){float s=(fract((f-uFlow.z)/520.)-.5)*520.;o+=vec3(1.,.93,.55)*exp(-s*s/900.)*2.2*uFx.z;}
 return o;}`;
const DISC = `
 if(insat(vW))discard;
 bool kuori=false;if((uAlu.x|uAlu.y|uAlu.z|uAlu.w)!=0){float al=PF(6).x;bool ih=al>9.5||PF(12).w>1.5,ra=al>5.5&&al<6.5;kuori=ih||ra;if(ih?poissa(vRest,vKas,uAlu.x,uAlu.z):ra&&poissa(vRest,vKas,uAlu.y,uAlu.w)||PF(12).w<.5&&alla(vRest,vKas,ra?uAluR.x:uAluR.y))discard;} // an area of the skin or the fat is hidden (ihoalueet.js)
#ifdef VALINTA
 if(uRaj.x>.5&&past(PF(12),vRest.y,0.))discard;
#else
 if(uRaj.x>.5&&past(PF(12),vRest.y,28.))discard;
#endif
#if !defined(RAUHA)||KIND==3
 if(uHou>0.&&vEx<-1.&&hou(vRest)>16.&&(uCut<.5||uCut>1.5||gl_FrontFacing||dot(cameraPosition,uPl.xyz)<uPl.w))discard; /* in a cut the far side stays: the cut face is painted on it */ // 16 mm of skin goes in under the edges of the shorts
#endif
#ifndef RAUHA
 if(uSev>0.&&PF(5).w>0.)for(int i=0;i<${MARKS};i++)if(uMc[i].w>999.&&uMc[i].w<1099.&&torn(vRest-uMk[i].xyz,uMc[i].xyz,uMk[i].w,uMc[i].w-1000.)<0.)discard;
#ifndef KIND
 #ifdef VALINTA
 if(PF(8).y<15.5) // layers of teeth and the erectile bodies have the numbers above, and can be chosen
 #endif
 if(PF(8).y>13.5&&PF(6).y<30.&&abs(PF(8).y-15.)>.5)discard; // the thin sheet of eyebrow hairs throws no speckled shadow on the skin under it
#endif
#endif
#if !defined(RAUHA)&&(!defined(KIND)||KIND==4)
 if(uAge.w>0.&&vEx>0.&&vEx+(vn(vec3(vRest.x*2.1,vRest.y*.07,vRest.z*2.1)+3.)-.5)*.16<uAge.w)discard; // hair that has gone casts no shadow either
#endif
#ifdef CUTS
 if(uCut>.5&&(uCut<1.5||PF(8).y>15.5&&PF(8).y<19.5)&&dot(vW,uPl.xyz)>uPl.w)discard; // 2: only the layered teeth are cut
 float dis=uDis[int(PF(5).x+.5)];float dedge=0.;
 if(dis>0.){float dn=vn(vRest*.055)*.6+vn(vRest*.21)*.4;float dh=dis*1.5-.25+(dn-.5)*.5;float dv=vRest.y/1685.;if(dv>1.-dh)discard;dedge=smoothstep(.035,.0,1.-dh-dv);}
#endif`;
const NOSTRIL = `if(vPid>uNen.x-.5&&vPid<uNen.y+.5){vec3 q=vRest,m=vec3(0.);if(uIlm.x>.5){q=vW*100.;m=vRest.x>0.?uSie[0]:uSie[1];}vec3 d=cameraPosition*100.-q;float t=(1489.+m.y-q.y)/d.y;vec3 h=q+d*t-m;vec2 e=vec2(abs(h.x+.5)-6.1,200.3-h.z);if(d.y>=0.||t>1.||dot(e,e)>(uIlm.x>.5?66.:50.))discard;}`; // under a whole skin the mucosa of the nose is seen through the nostrils only: elsewhere it would glimmer through the hair-thin seams of the skin
const SOCKET = `if(uIlm.x>.5&&uCut<.5&&!gl_FrontFacing&&vRest.z>140.&&abs(vRest.x)<42.&&abs(vRest.y-1468.)<32.)discard;if(uIlm.x>.5&&vRest.z>140.&&abs(vRest.y-1527.5)<15.){vec3 q=vW*100.-(vRest.x>0.?vec3(27.85,1527.6,157.8):vec3(-29.5,1527.4,157.5));vec2 k=vRest.x>0.?uKat.xy:uKat.zw;float r=length(q);if(r<12.9&&dot(q,vec3(sin(k.x)*cos(k.y),-sin(k.y),cos(k.x)*cos(k.y)))>.77*r)discard;}`; // a face that looks aside: the lining of the socket does not come between the clear front of the eye and the iris. Round an open mouth the back of the skin is not drawn: the lining is there
const LIPCUT = `if(abs(vPid-uHuu)<.5){ // the lips in a cut under a whole skin: only their cut face and the side towards the mouth, for their front goes through the skin
          vec3 e=cameraPosition-vW,wn=cross(dFdx(vW),dFdy(vW)),rn=cross(dFdx(vRest),dFdy(vRest));if(gl_FrontFacing?rn.z*dot(wn,e)>0.:dot(cameraPosition,uPl.xyz)<uPl.w)discard;}`;
const OFFSET = 'gl_Position.z+=(PT(6).x>9.5?0.:mod(vPid*7.,16.)+1.)*min(4e-7*gl_Position.w,3e-4*abs(projectionMatrix[3][2])/gl_Position.w);'; // surfaces that a cut goes through: parts that touch each other always lie in the same order
const NEARER = 'if(uCut>.5&&uCut<1.5&&uRest<.5&&PT(6).x>9.5){vec3 vV=normalize(cameraPosition-gP);vec4 vQ=projectionMatrix*viewMatrix*vec4(gP+vV*.12*smoothstep(0.,.3,dot(normalize(gN),vV))*(uSat.z>0.&&gP.y<uSat.y+.8?smoothstep(.35,.6,abs(gP.x)):1.),1.);gl_Position.z=vQ.z/vQ.w*gl_Position.w;}'; // in a cut the skin of a bent body is drawn a little nearer, so that a bent muscle does not show through it
const PUSH = 'if((uAlu.x|uAlu.y|uAlu.z|uAlu.w)!=0){vec4 k6=PT(6);if(k6.x<9.5&&PT(12).w<.5){float tk=taakse(vRest,vKas,k6.x>5.5&&k6.x<6.5);if(tk>0.){vec4 tq=viewMatrix*vec4(gP,1.);tq=projectionMatrix*vec4(tq.xyz*(1.+tk/length(tq.xyz)),1.);gl_Position.z=tq.z/tq.w*gl_Position.w;}}}'; // while an area is hidden, what lies under the rest of the skin is drawn too: it is set a little deeper, as in a cut
const DEEPER = 'if(uSyv>.5&&pid.y>.5){vec4 dq=viewMatrix*vec4(gP,1.);dq=projectionMatrix*vec4(dq.xyz*(1.+pid.y*.01/length(dq.xyz)),1.);gl_Position.z=dq.z/dq.w*gl_Position.w;}'; // in a movement a bone that was under the muscles stays behind them: only its depth changes, not its place in the picture, so that no holes open where nothing covers it
const ONPLANE = 'if(t8.y>15.5&&t8.y<19.5){vec4 cq=projectionMatrix*viewMatrix*vec4(X,1.);gl_FragDepth=uCut>1.5?gl_FragCoord.z-4e-4:clamp(cq.z/cq.w*.5+.5+dp*1.6e-5,0.,1.);}';
const share = s => Object.assign(s.uniforms, U);
export const vert = src => (HEAD + '\n' + TAAKSE + src).replace('#include <batching_pars_vertex>', '').replace('#include <batching_vertex>', 'vec3 gP,gN;body(gP,gN);')
  .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=gN;').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*gN;')
  .replace('#include <begin_vertex>', 'vec3 transformed=gP;').replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(gP,1.);gl_Position=projectionMatrix*mvPosition;\n#ifdef CUTS\n' + OFFSET + '\n#endif\n#if defined(KIND)||defined(VAATE)\n' + NEARER + PUSH + DEEPER + '\n#endif\n')
  .replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(gP,1.);');

export const LOOKS = {}; // extra shader defines; NAIS: the female body, whose face and hands are not where the painted details of the male skin are
// Nails (left side, mirrored): middle of the plate, direction to the tip, outward normal, half width and half length in mm; the plate and the folds round it are in the skin itself (tyokalut/jalkatera, which prints these numbers). Toe axes: first to last bone.
const v3 = a => 'vec3[' + a.length + '](' + a.map(v => 'vec3(' + v.map(x => x.toFixed(2)).join() + ')').join() + ')';
// The skin of the outer genitals: 1 on the penis and the scrotum, fades out towards the belly and the thighs. suu: the opening of the foreskin
const GENI = `float geni(vec3 q,out float suu){suu=0.;if(abs(q.x)>50.||q.y<664.||q.y>818.||q.z<104.)return 0.;vec2 A[5]=vec2[5](vec2(774.,124.),vec2(783.,158.),vec2(765.,176.),vec2(740.,187.),vec2(700.,187.));float d=1e3;for(int i=0;i<4;i++){vec2 a=q.yz-A[i],b=A[i+1]-A[i];d=min(d,length(vec3(q.x+.7,a-b*clamp(dot(a,b)/dot(b,b),0.,1.))));}
 vec2 e=q.xz-vec2(-.6,186.9);suu=smoothstep(3.6,1.9,length(e))*smoothstep(708.,705.,q.y);vec3 s=(q-vec3(0.,712.,148.))/vec3(40.,38.,30.);return max(smoothstep(30.,19.,d),smoothstep(1.35,1.,length(s)))*smoothstep(818.,788.,q.y);}`;
// Veins that show through the thin skin of the penis, where there is no fat: x, y, z and width in mm. The ways are those of the part v_dorsalis_superficialis_penis (suku.mjs holds them to it);
// the last points of each, with a width under .5, go on along the skin where the part ends (general knowledge, not measured).
const SUONET = [
  [[.1,800,152.7,1], [-.6,791.5,160.2,1], [-1.1,786.3,165.2,1], [-.3,782.2,172.7,1], [.3,777.1,178.3,1], [.8,768.4,185.3,.95], [.6,761.4,189.3,.9], [-.6,752.2,193,.8], [-.7,747.9,194.5,.75], [-.2,740,198,.45], [.8,731,199.8,.2]],
  [[.1,780.5,174.7,.75], [3.5,777.4,177.6,.7], [7.2,771.5,181,.65], [9.5,766.2,183.1,.55], [11.8,757,183.2,.4], [12.4,747,184.5,.2]],
  [[-.1,773.3,181.5,.75], [-4.3,770,183.5,.7], [-8.4,763.8,186,.6], [-10.4,758.4,187,.5], [-13.4,749,186,.25]],
  [[.7,760.7,189.4,.7], [4.1,756.2,190.9,.65], [7.7,748.8,191.7,.55], [8.9,744.9,191.4,.5], [12.2,736.5,190.2,.25]]];
const SEG = SUONET.flatMap(L => L.slice(1).map((b, i) => [L[i], b])), v4 = a => 'vec4[' + a.length + '](' + a.map(v => 'vec4(' + v.map(x => x.toFixed(2)).join() + ')').join() + ')';
// n: normal at rest; on: share of the skin of the genitals here; g: slope of the skin over a vein (mm per mm for a height of one); returns how much of a vein lies here
const VEIN = `float vein(vec3 q,vec3 n,float on,out vec3 g){g=vec3(0.);float px=length(fwidth(q)),best=0.;vec4 A[${SEG.length}]=${v4(SEG.map(s => s[0]))},B[${SEG.length}]=${v4(SEG.map(s => s[1]))};
 if(q.y>726.&&q.z>150.)for(int i=0;i<${SEG.length};i++){vec4 b=B[i]-A[i];vec3 e=q-A[i].xyz;float h=clamp(dot(e,b.xyz)/dot(b.xyz,b.xyz),0.,1.),w=A[i].w+b.w*h;e-=b.xyz*h;if(dot(e,e)>49.)continue;float dp=abs(dot(e,n));e-=n*dot(e,n);
  float s0=.55+.6*w,s=max(s0,.6*px),l=w*s0/s*exp(-dot(e,e)/(2.*s*s))*smoothstep(728.,738.,q.y)*smoothstep(6.,3.5,dp);/* at the root it dives into the fat */if(l>best){best=l;g=-e/(s*s)*l;}}
 vec3 k=vec3(.105,.045,.06);vec4 v=vd(q*k+17.);float d=(v.x-.5)/.055,l=exp(-d*d)*.5*smoothstep(712.,728.,q.y+smoothstep(174.,164.,q.z)*30.)*smoothstep(1.6,.5,px); // fine ones on the sides and on the scrotum, like those on the back of the hand
 if(l>best){best=l;g=-v.yzw*k*d/.055*2.*l;g-=n*dot(g,n);}g*=on;return best*on;}`;
// The red of the lips on the skin (right and left alike, shape measured from the lips of the model): how much of it lies here; dy: mm above the line where the lips meet, dc: mm inside the border
// The edge of the lips of an open mouth, the same on the skin and on the inner side that goes on from it (suu.js), so that no line stays between them: the red, and the grooves as a colour (x) and a slope (y). p: x and y at rest, y from the line where the lips meet, z: 1 on the upper lip
export const UURRE = `vec2 uura(vec3 p){vec3 q=vec3((p.x*(1.-.018*abs(p.y))+(vn(vec3(p.x*.30,p.y*.30,p.z*5.+1.))-.5)*.9)*1.05,p.y*.20,p.z*7.+3.),h=vec3(.11,0.,0.);
 float a=smoothstep(.62,.12,vn(q))*.8+smoothstep(.60,.12,vn(q*vec3(2.1,2.,1.)+5.))*.45,b=smoothstep(.62,.12,vn(q+h))*.8+smoothstep(.60,.12,vn((q+h)*vec3(2.1,2.,1.)+5.))*.45;return .34*vec2(-.13*a,(a-b)*1.24)*(.55+.45*smoothstep(1.,.5,abs(p.x)/24.));}
vec3 reuna(float up){return mix(vec3(.462,.156,.130),vec3(.392,.122,.101),up);}
`;
const LIPS = UURRE + `float lipv(vec3 p,float n,out float dy,out float dc){float x=abs(p.x),u=1.-min(x*x/600.,1.);dy=p.y-(1467.65+.62*exp(-x*x/22.)-.5*smoothstep(20.,25.,x));
 float o=1.-.20*uAge.x,t=(9.1*u-2.7*exp(-x*x/10.5))*o,b=9.9*pow(u,.8)*o;dc=(dy>0.?t-dy:b+dy)+(n-.5)*.7;return smoothstep(-.35,.45,dc)*smoothstep(25.2,22.8,x)*step(165.,p.z);}
/* the way into the nose: 0 on the skin, 1 deep in the nostril, where hardly any light reaches (tyokalut/nena) */
float nosv(vec3 p){vec2 e=vec2(abs(p.x+.5)-6.1,-p.z+200.3);if(p.y<1484.||p.y>1500.||dot(e,e)>50.)return 0.;vec2 r=vec2(dot(e,vec2(.407,.914)),dot(e,vec2(.914,-.407)))/vec2(6.2,3.9);
 float d=p.y-(1487.2+.35*e.x-.25*e.y);return smoothstep(.3,4.5,d)*smoothstep(1.,.86,length(r-vec2(.2,-.1)*smoothstep(1.,9.,d))/mix(1.12,.92,smoothstep(0.,3.,d)));}`;
const DETAIL = `const vec3 NC[10]=${v3([[324.82,736.71,160.42],[307.44,673.44,175.63],[276.88,665.21,184.07],[249.23,675.64,184.32],[221.11,688.69,172.69],[83.26,9.21,229.89],[104.77,5.09,231.61],[119.12,3.34,225.04],[133.42,2.17,211.57],[144.07,1.04,194.53]])},
NA[10]=${v3([[0.21,-0.81,0.55],[0.16,-0.38,0.91],[0.06,-0.46,0.88],[0.0,-0.23,0.97],[-0.06,-0.55,0.84],[0.16,-0.27,0.95],[0.1,-0.62,0.78],[0.05,-0.63,0.78],[0.02,-0.66,0.75],[-0.1,-0.64,0.76]])},
NN[10]=${v3([[0.85,-0.13,-0.51],[0.18,-0.9,-0.41],[0.25,-0.85,-0.46],[0.09,-0.97,-0.23],[-0.14,-0.82,-0.55],[0.04,0.96,0.26],[0.12,0.79,0.61],[0.13,0.78,0.62],[0.2,0.74,0.65],[0.28,0.72,0.64]])},
NS[10]=${v3([[6.4,7.4,0],[4.9,6,0],[4.9,5.9,0],[4.7,5.7,0],[4,4.8,0],[8.4,7,0],[4.9,4,0],[4.6,3.7,0],[4.4,3.4,0],[3.8,2.8,0]])};
const vec4 TA[5]=vec4[5](vec4(75.3,190.5,81.9,214.7),vec4(96.3,190.2,104.2,223.8),vec4(110.2,184.2,119.2,217.),vec4(122.9,175.,131.5,202.9),vec4(134.9,163.2,141.9,186.2));const float TR[5]=float[5](11.5,7.6,7.4,7.2,7.6);
float navel(vec3 a){if(abs(a.y-987.)>22.||a.x>14.||a.z<150.)return 0.;return smoothstep(.6,7.,211.6+.0045*(a.y-985.)*(a.y-985.)-a.z);} // 0 on the belly, 1 deep in the navel: the pit is in the mesh (tyokalut/napa), its thin skin is darker and duller
void anatomy(vec3 a,float sx,vec3 nr,float n1,float n2,inout vec3 cA,inout vec3 gh,inout float rgh){
 #ifdef MATTA
 #define KYNSIPX length(fwidth(a))
 #else
 float fa=length(fwidth(a)); // with the wet film a slope inside the loop of the nails doubled the time of the whole skin (Intel, Windows). Without the film the loop is the faster one there: 54 ms against 67
 #define KYNSIPX fa
 #endif
 if(a.y>1180.&&a.y<1290.){vec3 e=a-vec3(105.,1235.,208.);if(e.z>-40.){vec3 E=vec3(e.xy,e.z*.6);float d=length(E)*(1.+.10*(n1-.5)),ar=1.-smoothstep(10.5,14.5,d),np=smoothstep(4.6,2.6,d);cA=mix(cA,cA*vec3(.70,.47,.43)*(.92+.2*n2),ar*.80);cA=mix(cA,cA*vec3(.82,.70,.68),np*.7);rgh+=.10*ar;
  vec3 g=-E/max(d,.2)*(1.15*smoothstep(.3,2.6,d)*smoothstep(4.8,3.4,d));vec3 k=floor(a/3.4),o=(k+.3+.4*vec3(h3(k),h3(k+7.),h3(k+13.)))*3.4,b=a-o;float q=dot(b,b)/1.1;if(q<1.&&h3(k+3.)>.72&&d>5.&&d<13.)g-=b*.9;gh+=vec3(g.x*sx,g.yz);}} // areola with its small glands, nipple
 if(a.y>722.&&a.y<756.&&a.x<16.&&a.z>18.&&a.z<56.){vec3 e=vec3(a.x*sx+.4,a.y-740.6,a.z-38.5),u=vec3(0.,-.901,-.434);float d=length(e-u*dot(e,u));cA*=mix(vec3(1.),vec3(.70,.50,.45)*(.92+.2*n2),smoothstep(11.,4.5,d));rgh+=.06*smoothstep(9.,4.,d);} // anal opening: darker skin, the folds are in the mesh
 {float k=navel(a);cA*=mix(vec3(1.),vec3(.80,.64,.60),k)*(1.-.10*k*n2);rgh+=.26*k;}
 if(a.y<32.&&a.z>150.){float b1=99.,b2=99.,T=0.;vec2 D1=vec2(0.);for(int i=0;i<5;i++){vec2 A=TA[i].xy,B=TA[i].zw-A,p=a.xz-A;float t=dot(p,B)/dot(B,B);vec2 q=p-B*clamp(t,0.,1.6);float d=length(q)/TR[i];if(d<b1){b2=b1;b1=d;D1=q/max(length(q),.1);T=t;}else if(d<b2)b2=d;}
  float w=smoothstep(.45,.95,T)*step(b2,3.),c=(b2-b1)*3.4;cA*=1.-.62*w*smoothstep(1.5,.1,c);cA=mix(cA,cA*vec3(.92,.74,.68),w*smoothstep(3.5,.5,c)*.6);gh-=vec3(D1.x*sx,0.,D1.y)*w*smoothstep(4.2,.6,c)*.9;} // clefts between the toes
 if(a.y<24.&&a.z>170.||a.x>205.&&a.y<770.)for(int i=0;i<10;i++){vec3 e=a-NC[i];if(dot(e,e)>200.)continue;vec3 N=normalize(NN[i]-NA[i]*dot(NN[i],NA[i])),S=cross(NA[i],N);float U=dot(e,S),V=dot(e,NA[i]),H=dot(e,N);if(dot(nr,N)<-.15||H<-8.)continue;
  vec2 hs=NS[i].xy;float cr=(V>0.?.10:.34)*U*U/hs.x;vec2 q=abs(vec2(U,V+(V>0.?cr:-cr)))-hs+2.2;float sd=length(max(q,0.))+min(max(q.x,q.y),0.)-2.2,px=max(KYNSIPX,.12),in1=1.-smoothstep(-px,px,sd),fr=smoothstep(-1.3,-.8,V+cr-hs.y);
  float old=uAge.x,lu=(1.-smoothstep(hs.y*.42,hs.y*.52,length(vec2(U*.75,V+hs.y*1.05))))*(i<5?.75:.25);vec3 bed=mix(vec3(.76,.36,.29),vec3(.70,.47,.30),old*(i<5?.45:.8));bed=mix(bed,vec3(.84,.60,.53),lu);bed=mix(bed,vec3(.84,.72,.60),fr*.65);bed*=.95+.10*n2;
  cA=mix(cA,cA*vec3(.72,.50,.44),smoothstep(1.5,.2,abs(sd-.4))*.5);cA=mix(cA,bed,in1);rgh=mix(rgh+.10*smoothstep(2.4,.4,sd),-.10,in1);
  vec3 g=normalize(S*U/hs.x+NA[i]*V/hs.y*.6+1e-4)*smoothstep(1.6,.2,abs(sd-.5))*.55;gh=mix(gh+vec3(g.x*sx,g.yz),vec3(S.x*sx,S.yz)*(sin(U*5.2)*.20*(.15+old)+U/hs.x*.12),in1);}
}
void lips(vec3 a,vec3 p,vec3 nr,float v,float dy,float dc,float n1,float n2,float blo,inout vec3 cA,inout vec3 gh,inout float rgh,inout float matt){ // the red of the lips with its grooves, the mouth line, and the skin round them
 float px=length(fwidth(p)),old=uAge.x,sx=sign(p.x),near=smoothstep(.40,.13,px),x=a.x/24.;
 float ri=exp(-pow((dc+.75)/.62,2.))*(1.-smoothstep(.75,1.,x))*(1.-.6*old);cA=mix(cA,cA*vec3(1.13,1.10,1.07),ri*.75); // pale ridge just outside the red
 {float d=a.x-(3.6+.10*(1488.-a.y)),w=smoothstep(1475.5,1478.,a.y)*smoothstep(1488.,1484.,a.y),e=exp(-d*d/2.6)*w;gh.x-=sx*d*e*.16;cA*=1.+.04*e-.05*exp(-a.x*a.x/5.)*w;} // edges of the philtrum
 {float d=(a.x-(18.5+(1493.-a.y)*.60+.006*(1493.-a.y)*(1493.-a.y)))*.82,w=smoothstep(1464.,1474.,a.y)*smoothstep(1500.,1490.,a.y),e=exp(-d*d/7.)*w*(.35+.65*old);gh.x+=sx*d*e*.10;cA*=mix(vec3(1.),vec3(.90,.83,.80),e*.6);} // fold from the nose to the corner of the mouth
 {float d=a.y-(1454.6+a.x*a.x*.012);cA*=mix(vec3(1.),vec3(.88,.80,.76),exp(-d*d/5.)*smoothstep(20.,8.,a.x)*.55);} // hollow under the lower lip
 if(old>.3&&v<.99){float c=p.x/(1.+.035*abs(dy)),s=sin(c*1.75+2.*vn(vec3(c*.3,dy*.05,3.))),e=exp(-s*s*9.)*smoothstep(9.,2.,-dc)*step(dc,0.)*smoothstep(24.,17.,a.x)*(dy>0.?1.:.6)*smoothstep(.3,.9,old)*near;gh.x+=e*s*1.1;cA*=1.-.16*e;} // lines that run into the red in old age
 if(v>0.){float up=smoothstep(-.4,.4,dy),wet=exp(-dy*dy/7.),c=p.x*(1.-.018*abs(dy)),h=.11; // grooves fan out from the mouth line
  c+=(vn(vec3(p.x*.30,dy*.30,up*5.+1.))-.5)*.9;vec3 q=vec3(c*1.05,dy*.20,up*7.+3.);float g0=vn(q),g1=vn(q+vec3(h,0.,0.)),f0=vn(q*vec3(2.1,2.,1.)+5.),f1=vn((q+vec3(h,0.,0.))*vec3(2.1,2.,1.)+5.),gr=smoothstep(.62,.12,g0)*.8+smoothstep(.60,.12,f0)*.45,g2=smoothstep(.62,.12,g1)*.8+smoothstep(.60,.12,f1)*.45;
  float am=near*v*(.55+.45*smoothstep(1.,.5,x))*(1.+.5*old);
  vec3 red=mix(vec3(.490,.176,.148),vec3(.395,.132,.112),up);red=mix(red,vec3(.47,.265,.215),old*.6);red*=.93+.14*blo+.06*(n2-.5);red=mix(red,red*vec3(.93,.76,.74),wet*.6);
  cA=mix(cA,red,v*.88);cA*=1.-.13*gr*am;gh*=1.-.85*v;gh.x-=(g2-gr)/(h/1.05)*.13*am;
  {float d=p.x/3.4,e=exp(-d*d-pow((a.y-1470.3)/1.7,2.))*up*v;cA*=1.+.05*e;} // tubercle
  rgh+=v*mix(.02,-.13,wet)+v*.10*gr;matt=mix(matt,mix(.62,.20,wet),v);}
 float dl=dy<0.?dy*.7:max(dy-.6,0.),ln=exp(-pow(dl/max(.42,px*.8),2.))*(1.-smoothstep(.90,1.04,x))*min(1.,.5/max(px,.01)),wd=exp(-abs(dl)/1.05)*(1.-smoothstep(.92,1.10,x));ln=max(ln,smoothstep(.55,.85,abs(nr.y))*exp(-dy*dy/2.6)*(1.-smoothstep(.95,1.05,x)));ln=max(ln,smoothstep(.4,1.4,190.-.0445*a.x*a.x-.2*x*x*x*x-a.z)*exp(-dy*dy/2.)*(1.-smoothstep(.80,.92,x))); /* the ledge and the walls inside the slit */ vec3 co=a-vec3(24.2,1467.1,176.);float cn=exp(-dot(co.xy,co.xy)/7.);
 cA*=mix(vec3(1.),vec3(.40,.25,.23),min(1.,ln*.95+.30*wd));cA*=mix(vec3(1.),vec3(.74,.60,.56),cn*.55);gh*=1.-.8*ln;matt=max(matt,max(ln,.8*cn));rgh+=.30*ln;} // line where the lips meet, shade in the corners
// Creases of the hand (shape and place by common anatomical knowledge, on the joints of the model's own bones): joint, direction to the tip, outwards on the back of the hand, across; the first five bend creases at the roots of the fingers lie on the palm side only.
const vec3 JC[14]=${v3([[308,767,150],[292,716,141],[269,715,146],[247,719,145],[228,730,146],[313.7,749.4,157.2],[298.1,698,150.2],[271.7,695.8,157.3],[247.7,701.3,155.5],[225.3,714.8,153.6],[304.9,683.3,167.5],[275.3,674,175.9],[249,681.4,175.9],[221.9,698.4,166.5]])},
JA[14]=${v3([[.36,-.84,.41],[.28,-.86,.42],[.14,-.85,.5],[.03,-.88,.47],[-.13,-.88,.45],[.36,-.87,.42],[.3,-.77,.57],[.13,-.79,.6],[.05,-.77,.64],[-.16,-.83,.54],[.24,-.62,.75],[.12,-.6,.79],[.06,-.54,.84],[-.13,-.75,.65]])},
JN[14]=${v3([[.77,.02,-.63],[-.06,-.45,-.89],[-.02,-.51,-.86],[-.01,-.47,-.88],[.03,-.46,-.89],[.78,.02,-.63],[-.01,-.6,-.8],[-0,-.61,-.8],[0,-.64,-.77],[.01,-.55,-.84],[.05,-.76,-.65],[.03,-.79,-.61],[.02,-.84,-.54],[-.01,-.65,-.76]])},
JS[14]=${v3([[.52,.54,.66],[.96,.22,-.18],[.99,.11,-.09],[1,.02,-.02],[.99,-.1,.08],[.52,.54,.66],[.95,.23,-.19],[.99,.1,-.08],[1,.04,-.03],[.99,-.13,.1],[.97,.19,-.15],[.99,.1,-.08],[1,.05,-.04],[.99,-.1,.08]])};
void crease(float s,float w,float k,vec3 d,float px,inout vec3 cA,inout vec3 g){float W=max(w,px*.75);k*=w/W;float q=s/W,e=exp(-q*q);g+=d*(2.*q*e*k);cA*=mix(vec3(1.),vec3(.74,.58,.52),min(e*k,1.));} // s: mm from the furrow, w: its half width, d: direction in which s grows
float oldVe=1.; // 0 when the veins come from the chart (lean)
void hands(vec3 a,float sx,vec3 nr,float n1,float n2,inout vec3 cA,inout vec3 gh,inout float rgh){
 float px=length(fwidth(a));if(px>1.6)return;vec3 g=vec3(0.);float sf=1.-smoothstep(.7,1.6,px),bend=(vn(a*.23+4.)-.5)*1.8+(n1-.5)*.5;
 if(a.y<785.)for(int i=0;i<14;i++){vec3 e=a-JC[i];if(dot(e,e)>(i==0?330.:210.))continue;vec3 A=JA[i];float s=dot(e,A)+bend*.6;if(abs(s)>7.)continue;float u=dot(e,JS[i]),f=dot(nr,JN[i]);
  float pa=smoothstep(.05,-.45,f)*sf,ba=smoothstep(.15,.6,f)*sf*(i<5?0.:1.);
  if(pa>0.){s+=u*u*.012;crease(s-(i<10?.9:0.),.42,.52*pa,A,px,cA,g);if(i<10)crease(s+1.5,.36,.42*pa*(.45+.55*h3(vec3(float(i),3.,sx))),A,px,cA,g);}
  if(ba>0.){float m=i<10?1.:.62,t=s+sign(s)*u*u*.030,en=exp(-s*s/(i<10?15.:7.))*exp(-u*u/42.)*ba,ph=t*(i<10?2.5:3.3)+(n1-.5)*1.3,w=.5+.5*cos(ph);w*=w*w;float vis=smoothstep(1.,.35,px);g+=A*(1.5*w*sin(ph)*en*m*vis);cA*=mix(vec3(1.),vec3(.86,.70,.64),en*(.30+.55*w*vis)*m);rgh+=.08*en;}} // folds of loose skin over the bent side of a finger joint, redder than the rest
 float pm=smoothstep(.15,.5,nr.z)*sf;if(pm>0.&&a.y>715.&&a.y<830.){float b=bend*.8; // the palm: two cross creases, the one round the ball of the thumb, the wrist
  float t=(a.x-226.)/51.,s=a.y-(750.-4.*t-19.*t*t*t)+b;crease(s,.62,.62*pm*smoothstep(-.12,.08,t)*smoothstep(1.03,.85,t),vec3(.18,.98,0.),px,cA,g);
  t=(a.x-238.)/55.;s=a.y-(764.-10.*t-7.*t*t)+b;crease(s,.58,.52*pm*smoothstep(-.05,.3,t)*smoothstep(1.08,.95,t),vec3(.3,.95,0.),px,cA,g);
  t=(a.y-748.)/56.;s=a.x-(293.-62.*t+31.*t*t)+b;crease(s,.66,.66*pm*smoothstep(-.02,.1,t)*smoothstep(1.05,.7,t),vec3(.9,.42,0.),px,cA,g);
  float wr=smoothstep(236.,244.,a.x)*smoothstep(290.,282.,a.x);crease(a.y-813.+b,.55,.45*pm*wr,vec3(0.,1.,0.),px,cA,g);crease(a.y-820.5+b*1.3,.5,.34*pm*wr,vec3(0.,1.,0.),px,cA,g);
  cA*=mix(vec3(1.),vec3(1.03,.90,.86),pm*smoothstep(800.,770.,a.y)*(.35+.4*vn(a*.11+3.)));}
 float bk=smoothstep(.1,-.4,nr.z)*smoothstep(705.,730.,a.y)*smoothstep(880.,800.,a.y)*sf*oldVe;if(bk>0.){vec4 v=vd(vec3(a.x*sx*.105,a.y*.036,a.z*.06)+3.);float l=exp(-pow((v.x-.5)/.055,2.))*bk*.30;cA*=mix(vec3(1.),vec3(.72,.86,.94),l);g-=v.yzw*vec3(.105*sx,.036,.06)*(v.x-.5)/.055*l*2.2;} // faint veins of the back of the hand, until their true ways are there (lean)
 gh+=vec3(g.x*sx,g.yz);}
void knees(vec3 a,float sx,vec3 nr,float n1,inout vec3 cA,inout vec3 gh,inout float rgh){ // loose skin over the kneecap, two bend lines at the back
 float px=length(fwidth(a)),sf=1.-smoothstep(.8,2.2,px);if(sf<=0.)return;vec3 e=(a-vec3(83.,426.,112.))/vec3(30.,34.,60.);float w=exp(-dot(e.xy,e.xy)*1.4)*smoothstep(.1,.6,nr.z)*sf;vec3 g=vec3(0.);
 if(w>.01){float ph=a.y*.95+(a.x-83.)*(a.x-83.)*.0045+9.*vn(a*vec3(.06,.07,.06))+(n1-.5)*1.2,c=.5+.5*cos(ph);c*=c;float k=w*(.12+.88*smoothstep(.38,.72,vn(a*vec3(.09,.17,.09)+7.)));g.y+=.30*c*sin(ph)*k;cA*=mix(vec3(1.),vec3(.88,.76,.70),k*(.12+.24*c));rgh+=.10*w;}
 float b=smoothstep(-.2,-.7,nr.z)*sf*smoothstep(38.,24.,abs(a.x-83.));if(b>0.){float q=(vn(a*.06)-.5)*7.+(a.x-83.)*.10;crease(a.y-432.+q,.75,.34*b,vec3(0.,1.,0.),px,cA,g);crease(a.y-421.+q*.7,.65,.22*b,vec3(0.,1.,0.),px,cA,g);}
 gh+=vec3(g.x*sx,g.yz);}
// The tints of the face (general knowledge, not measured): a yellower forehead, a redder middle with a fine mottle of blood, thin bluish skin under the eyes, faint freckles, the stubs of a shaved beard
void tone(vec3 a,vec3 p,float be,float hd,float n1,float blo,inout vec3 cA,inout float rgh){
 float px=length(fwidth(p)),fr=hd*smoothstep(70.,125.,a.z),mid=smoothstep(1462.,1482.,a.y)*smoothstep(1524.,1504.,a.y),m0=vn(p*.052+21.),m1=vn(p*.31+13.),m2=vn(p*.83+3.);
 cA*=mix(vec3(1.),vec3(1.,.995,.93),fr*smoothstep(1540.,1562.,a.y)*.8);
 float bl=(m0-.42)*.9+(m1-.5)*.75+(m2-.5)*.55*smoothstep(1.4,.5,px);cA*=mix(vec3(1.),vec3(1.02,.84,.80),fr*clamp(bl*.60+.22*mid*smoothstep(66.,30.,a.x),-.25,.6));
 {float c=a.y-(1514.5-.012*(a.x-28.)*(a.x-28.)),e=exp(-c*c/26.)*smoothstep(46.,34.,a.x)*smoothstep(11.,18.,a.x)*step(140.,a.z);cA*=mix(vec3(1.),vec3(.90,.84,.89),e*.6*hd);}
 if(px<.9&&fr>0.){vec3 c=p/3.7,i=floor(c);float h=h3(i+41.),de=fr*smoothstep(1470.,1488.,a.y)*(.35+.65*mid);if(h>.62){vec3 o=.3+.4*vec3(fract(h*91.),fract(h*317.),fract(h*733.));float d=length((c-i-o)*3.7),R=.35+.55*fract(h*57.);cA*=mix(vec3(1.),vec3(.80,.66,.56),(1.-smoothstep(R*.4,R*1.3,d+(n1-.5)*.5))*de*(.12+.4*fract(h*23.))*smoothstep(.9,.35,px));}}
 float nb=smoothstep(.30,.12,px)*smoothstep(.15,.6,be);if(nb>0.){float s=0.;for(int l=0;l<4;l++){float cs=1.02-.09*float(l);vec3 c=RO*p/cs+float(l)*5.7,i=floor(c);float h=h3(i+63.);if(h<.22)continue;vec3 e=(c-i-(.3+.4*vec3(fract(h*91.),fract(h*317.),fract(h*733.))))*cs;float R=.075+.035*fract(h*57.);s=max(s,(1.-smoothstep(R*.6,R*1.5+px*.6,length(e)))*(.55+.45*fract(h*23.)));}
  cA=mix(cA,mix(cA*vec3(.36,.34,.36),vec3(.42,.40,.37),clamp(uAge.z*.8,0.,1.)),s*nb*be*.72);}
}
void face(vec3 a,vec3 p,vec3 nr,float hd,float n1,float blo,inout vec3 cA,inout vec3 gh,inout float rgh,inout float matt){
 float fz=hd*smoothstep(84.,120.,a.z)*smoothstep(1452.,1470.,a.y);if(fz<=0.)return;float px=length(fwidth(p)),fo=smoothstep(1551.,1560.,a.y);
 float tz=max(max(fo*smoothstep(62.,30.,a.x),smoothstep(18.,9.,a.x)*smoothstep(1484.,1492.,a.y)*(1.-fo)),smoothstep(44.,26.,a.x)*smoothstep(1482.,1492.,a.y)*smoothstep(1514.,1504.,a.y)*.9),v=vn(p*.085+9.); // forehead, nose and inner cheeks: larger pores
 {vec3 e=(a-vec3(13.,1512.,181.))/vec3(8.,20.,18.);rgh+=.34*fz*exp(-dot(e,e));} /* no white spot in the hollow between the eye and the nose */ rgh+=fz*(.06+.15*(v-.5)+.10*(blo-.5)+.05*fo);matt=max(matt,fz*mix(.55,.95,clamp(v*1.3-.1+.25*fo,0.,1.)));
 float near=smoothstep(.42,.16,px);if(near>0.){vec3 g=vec3(0.);float pc=0.;for(int l=0;l<2;l++){float cs=l==0?1.55:1.05;vec3 q=RO*p/cs+float(l)*7.3,i=floor(q);float h=h3(i+3.);if(h<.34)continue;vec3 e=((q-i-(.34+.32*vec3(fract(h*91.),fract(h*317.),fract(h*733.))))*RO)*cs;vec3 N=vec3(nr.x*sign(p.x),nr.yz);e-=N*dot(e,N);
   float R=cs*(.11+.11*fract(h*57.)),d=dot(e,e)/(R*R),x=exp(-d)*(.42+.58*tz)*(.25+.75*fract(h*23.))*near;g+=e/R*x*.62;pc=max(pc,x);}
  gh+=g*fz;cA*=mix(vec3(1.),vec3(.80,.66,.60),pc*fz*.42);}
 float w=fo*smoothstep(1604.,1590.,a.y)*smoothstep(56.,34.,a.x)*smoothstep(.40,.14,px)*(1.-.6*uAge.y); // the lines that raising the brows leaves: faint in the young, the deep ones of age lie on the same rows
 if(w>0.){float ph=p.y*.40+2.2*vn(p*vec3(.036,.02,.036))+.9*vn(p*vec3(.09,.05,.09)),s=sin(ph),e=exp(-s*s*22.)*w*smoothstep(.30,.62,vn(p*vec3(.05,.12,.05)+5.));gh.y+=.40*44.*s*cos(ph)*e*.05;cA*=mix(vec3(1.),vec3(.86,.74,.69),e*.6);}
}
/* The folds of the face (general knowledge, not measured): furrows with a narrow floor and round shoulders, uneven in depth and length as on real skin. Faint at rest; a face that makes an expression (ilmeet.js) deepens them, each half by itself.
   R and L: the two halves. 1: raised brow, its inner end alone, frown, squeezed eye; 2: fold from the nose to the corner of the mouth, wrinkled nose, lifted cheek, pulled corner of the mouth; 3: chin, corner down, puckered lips, stretched neck */
void fur(float d,vec3 dir,float w,float k,float px,inout vec3 g,inout float sh){ // d: mm from the floor of the furrow along dir, w: its half width
 if(k<.004||abs(d)>w*7.+px*3.)return;float we=max(w,px*.85),q=k*(w/we)*smoothstep(3.6,1.1,px/w),x=d/we,e=exp(-x*x),b=exp(-x*x*.11);g+=dir*x*(1.55*e-.085*b)*q*.62;sh=max(sh,q*exp(-x*x*2.2));}
void folds(vec3 a,vec3 p,vec4 r1,vec4 r2,vec4 r3,vec4 l1,vec4 l2,vec4 l3,float n1,float blo,inout vec3 cA,inout vec3 gh,inout float rgh,inout float occ,inout float matt){
 float px=length(fwidth(p));if(a.z<40.||px>1.6)return;float sx=sign(p.x),m=smoothstep(-5.,5.,p.x),ax=a.x,y=a.y,sh=0.,wa=vn(p*.10+3.)-.5,wb=vn(p*.27+8.)-.5;vec3 g=vec3(0.);
 vec4 b=max(mix(r1,l1,m),vec4(.13,0.,.11,.13)),c=max(mix(r2,l2,m),vec4(.24,0.,.26,.05)),d=max(mix(r3,l3,m),vec4(0.,.06,.05,0.));
 if(y>1546.&&y<1612.&&ax<66.){ // forehead: long furrows that arch over each brow, each with its own length and depth, and short fine ones between them
  float up=max(b.x,b.y*(1.-smoothstep(15.,30.,ax))),ed=smoothstep(1552.,1561.,y)*smoothstep(1606.,1594.,y)*smoothstep(62.,40.,ax)*up,ar=3.6*exp(-(ax-27.)*(ax-27.)/260.)-b.y*.25*ax*(1.-smoothstep(20.,34.,ax));
  float yy=y-ar+5.*(vn(p*vec3(.030,.016,.030)+1.)-.5)+2.2*wa+.8*wb;{float t=(yy-1557.)/8.6,i=floor(t+.5),h=h3(vec3(i,3.,7.)),s=smoothstep(.22,.56,vn(vec3(p.x*.042+i*5.3,i*2.7,4.)));fur((t-i)*8.6,vec3(0.,1.,0.),.62+.38*h,ed*(.55+.6*h)*s,px,g,sh);}
  {float t=(yy+1.6*wb-1557.)/3.1,i=floor(t+.5),s=smoothstep(.50,.72,vn(vec3(p.x*.075+i*3.1,i*1.9,9.)));fur((t-i)*3.1,vec3(0.,1.,0.),.30,ed*.40*s,px,g,sh);}}
 if(ax<22.&&y>1524.&&y<1566.&&a.z>120.){ // between the brows: two upright furrows, a shorter pair beside them, and a cross line at the root of the nose
  float f=b.z,t=y-1543.,le=p.x>0.?1.:.86;fur(ax-(6.4+.16*t+.006*t*t)+2.6*wa+.9*wb,vec3(sx,-.16,0.),1.25,f*.62*le*smoothstep(1533.,1541.,y)*smoothstep(1558.+30.*(le-1.),1546.,y),px,g,sh);
  fur(ax-(12.6+.22*t)+1.4*wa,vec3(sx*.96,-.25,0.),.60,f*.24*smoothstep(1538.,1543.,y)*smoothstep(1556.,1549.,y),px,g,sh);fur(p.x+1.2+2.*wa,vec3(1.,0.,0.),.5,f*.10*smoothstep(1536.,1541.,y)*smoothstep(1555.,1548.,y),px,g,sh);
  float nr=max(f*.40,c.y*.45)*smoothstep(10.,4.,ax);fur(y-1530.2-.035*ax*ax+1.3*wa,vec3(0.,1.,0.),.70,nr,px,g,sh);fur(y-1534.6-.03*ax*ax+1.6*wa,vec3(0.,1.,0.),.50,nr*.35,px,g,sh);}
 {float l=(163.-p.z)*.72+(ax-42.)*.69+11.,dy=y-1527.5,r=length(vec2(dy,l));if(l>8.&&r<40.&&ax>40.){ // from the outer corner of the eye: a few soft lines of unlike length. They do not meet in a point: the middle of the fan lies inside the eye, 11 mm in front of the corner
  float an=atan(dy,l)+.16*wa+.07*wb,f=b.w;vec3 er=vec3(.69*sx,0.,-.72),pe=(vec3(0.,1.,0.)*l-er*dy)/r;for(int i=0;i<4;i++){float k=float(i),h=h3(vec3(k,sx,2.)),h2=h3(vec3(k,sx,6.)),at=-.62+.33*k+.15*(h-.5),st=14.5+3.*h2,en=(i==0?24.:i==3?22.:29.)+6.*h,q=(-.010+.005*k)*(r-14.);fur(r*sin(clamp(an-at-q,-1.2,1.2)),pe,.50+.55*h,f*(.30+.34*h2)*smoothstep(st-2.,st+4.,r)*smoothstep(en,en-11.,r)*smoothstep(.10,.42,vn(vec3(r*.16,k*5.,sx))),px,g,sh);}
  {float t=an/.115,i=floor(t+.5);fur((t-i)*.115*r,pe,.22,f*.15*smoothstep(13.,17.,r)*smoothstep(31.,20.,r)*smoothstep(.85,.5,abs(an))*step(.45,h3(vec3(i,sx,5.))),px,g,sh);}}}
 if(ax>12.&&ax<46.&&y>1496.&&y<1522.&&a.z>120.){ // under the eye: thin skin gathers in fine arcs
  float q=ax-28.,c0=1517.4+.0125*q*q+.9*wa,f=c.z*smoothstep(13.,19.,ax)*smoothstep(46.,38.,ax);for(int i=0;i<4;i++){float k=float(i);fur(y-c0+2.1+2.5*k+.006*k*q*q+.5*wb,normalize(vec3(-sx*.025*q,1.,0.)),.34+.10*k,f*(i==1?.85:.52-.07*k)*smoothstep(.25,.55,vn(vec3(p.x*.13+k*4.,k,2.))),px,g,sh);}}
 {float f=smoothstep(.45,1.,lidC(p.x));if(f>0.&&abs(ax-28.)<18.&&y>1528.&&y<1547.&&a.z>140.){float q=ax-28.5,f2=f*smoothstep(17.,10.,abs(q)),w=f2*exp(-(y-1538.4+.012*q*q)*(y-1538.4+.012*q*q)/7.);occ=mix(occ,1.,.8*w);cA*=1.+.20*w;for(int i=0;i<3;i++){float k=float(i);fur(y-1540.5+2.7*k+.017*q*q+.5*wb,normalize(vec3(sx*.034*q,1.,0.)),.40,f2*(i==0?.42:.20),px,g,sh);}}} // the upper lid keeps the marks of its folds when it is shut
 if(ax>4.&&ax<19.&&y>1508.&&y<1533.&&a.z>150.)for(int i=0;i<3;i++){float k=float(i),h=h3(vec3(k,sx,8.)),q=ax-10.;fur((y-1527.5+5.6*k-1.6*h+.62*q+.030*q*q+2.2*wa)*.85,vec3(sx*.53,.85,0.),.60+.25*h,c.y*(.46-.10*k)*(.6+.5*h)*smoothstep(4.5,8.5,ax)*smoothstep(18.-2.*k,12.,ax),px,g,sh);} // side of a wrinkled nose: three short slanting lines, the bridge itself stays smooth
 if(y>1440.&&y<1500.&&a.z>110.&&ax<62.){ // the cheek folds over the lip
  float v=clamp((1493.-y)/28.,0.,1.3),x0=17.6+13.5*v-3.6*v*v+1.1*wa,e0=smoothstep(1497.,1489.,y)*smoothstep(1455.,1466.,y),dd=ax-x0;vec3 di=normalize(vec3(sx*.88,.46,0.));fur(dd*.88,di,1.05+.5*v,c.x*.98*e0,px,g,sh);g+=di*.17*c.x*e0*exp(-(dd-3.)*(dd-3.)/14.); // the cheek side stands higher
  fur((dd-6.8-3.*v+wa)*.88,di,.75,max(c.x-.45,0.)*.75*smoothstep(1488.,1480.,y)*smoothstep(1460.,1467.,y),px,g,sh);fur((dd-12.5-4.*v+1.5*wa)*.88,di,.65,max(c.x-.62,0.)*.65*smoothstep(1486.,1479.,y)*smoothstep(1461.,1468.,y),px,g,sh);
  {vec2 u=vec2(ax-20.5,y-1467.8);float r=length(u);fur(r-8.6+.6*wa,vec3(sx*u.x,u.y,0.)/max(r,.1),.62,c.w*.9*smoothstep(.25,.75,u.x/max(r,.1)),px,g,sh);}
  {float w=clamp((1464.-y)/16.,0.,1.);fur(ax-(25.2+6.5*w-1.2*w*w)+1.8*wa+.6*wb,vec3(sx*.95,.3,0.),1.05,d.y*.55*smoothstep(1465.,1461.,y)*smoothstep(1449.,1459.,y),px,g,sh);}
  if(ax<27.&&abs(y-1467.6)<19.&&a.z>150.){ // the lips: soft skin that gathers into upright folds when the mouth narrows, each fold runs on a little way over the border, and is pulled out smooth when the mouth widens
   float dy,dc,v=lipv(p,n1,dy,dc),P=d.z,S=min(1.,c.w*.9+d.w*.7),up=dy>0.?1.:0.,ad=abs(dy),sk=smoothstep(-9.,-.5,dc)*(1.-v),ed=smoothstep(26.,20.,ax),cx=p.x/(1.+.030*ad)+.14*wa*ad+.5*wb+(vn(vec3(p.x*.22,dy*.30,up*5.+2.))-.5)*(.8+2.6*P);
   for(int l=0;l<2;l++){float T=l==0?3.3:1.25,t=(cx+up*1.7+float(l)*.6)/T,i=floor(t+.5),h=h3(vec3(i,up*5.+float(l),2.)),h2=h3(vec3(i,up*3.,float(l)+6.)),f=t-i-(h-.5)*.62,le=l==0?4.+8.*h2:2.5+6.*h2;vec3 di=normalize(vec3(1.,-.030*p.x*sign(dy)*.8,0.));
    float k=(l==0?.07+.24*P*(.25+.9*h2*h2+.3*h):(.10+.04*P)*(.5+.6*h))*(1.-.80*S)*smoothstep(le,le-3.5,ad)*v*(1.-.75*min(max(uIlm.x-2.,0.),1.)*smoothstep(4.5,.5,ad))+(l==0?.20*P*step(.45,h2)*sk*(.4+.6*h):0.);k*=ed;fur(f*T,di,l==0?.30+.26*P*h:.17+.05*P,k,px,g,sh);
    if(l==0)g+=di*sin(clamp(f,-.5,.5)*6.2832)*.11*P*(.4+h)*v*ed*smoothstep(1.2,.5,px);} // the skin between two folds swells
   cA*=mix(vec3(1.),vec3(1.10,1.16,1.15)*(1.+.10*wb),S*v*.55)*(1.+v*.16*(vn(p*vec3(.9,.45,.9)+4.)-.5));rgh-=.07*S*v;cA*=mix(vec3(1.),vec3(.95,.84,.84),P*v*.5)*mix(vec3(1.),vec3(.52,.36,.33),P*exp(-dot(vec2(ax-24.,dy),vec2(ax-24.,dy))/9.));}} // stretched lips go pale, gathered ones darker
 if(d.x>.01&&ax<24.&&y>1430.&&y<1460.&&a.z>120.){vec3 q=RO*(p*.30);vec4 k=vd(q);float w=d.x*smoothstep(21.,12.,length(vec2(ax,(y-1444.)*1.3)))*smoothstep(.9,.35,px);g+=(k.yzw*RO)*.30*1.4*w;sh=max(sh,smoothstep(.52,.30,k.x)*w*.30);fur(y-1455.2+.016*ax*ax+wa,vec3(0.,1.,0.),1.1,d.x*.6*smoothstep(18.,9.,ax),px,g,sh);} // the chin puckers like the skin of an orange
 {float q=smoothstep(8.,2.5,length(vec2(ax-25.,(y-1467.6)*1.3)))*min(1.,c.x+c.w+d.y);matt=max(matt,q);rgh+=.35*q;cA*=mix(vec3(1.),vec3(.74,.60,.56),q*.6);} /* no gloss in the corner of a stretched mouth */ gh+=g;sh=min(sh,1.);cA*=mix(vec3(1.),vec3(.60,.43,.39),sh*.62);occ*=1.-.30*sh;rgh+=.10*sh;matt=max(matt,.7*sh);
}
#if !defined(RAUHA)||KIND==3
${REL}uniform sampler2D tF;
vec3 lean(vec3 q,float s,out float ve){ // slope of the relief at rest (mm per mm), worked out from three readings; ve: how much of a vein lies here
 vec4 w=rwt(s,q);vec3 o=vec3(0.);float e=max(textureSize(tR,0).x>1500?1.3:2.,.7*length(fwidth(q)));ve=0.;
 for(int c=0;c<4;c++){float k=w[c];if(k<.02)continue;float sx=c>0&&q.x<0.?-1.:1.;vec3 p=vec3(q.x*sx,q.yz),u=ruv(c,p);vec2 d=vec2(e/(6.2831853*max(u.z,12.)),e/uRc[c*3+1].w),g=rtx(c,u.xy+vec2(0.,d.y)),a=rtx(c,u.xy+vec2(.866,-.5)*d),b=rtx(c,u.xy-vec2(.866,.5)*d);
  float hu=dot(a-b,uRel.xy)*.577/e,hv=dot(g-(a+b)*.5,uRel.xy)*.667/e,th=(u.x-.5)*6.2831853,t=q.y/350.-2.;vec4 A=uRc[c*3],B=uRc[c*3+1];vec3 et=vec3(cos(th),0.,-sin(th)),z=vec3(0.,1.,0.),cs=vec3((A.x*t+A.y)/700.,0.,-(B.x*t+B.y)/700.);vec3 G=c==3?vec3(hu,0.,-hv):hu*(et-z*dot(cs,et))+hv*z;
  if(uRel.z>0.&&e<2.2){vec4 r=uRc[c*3+2];vec2 f=u.y<=0.||u.y>=1.?vec2(0.):textureLod(tF,r.xy+u.xy*r.zw,0.).xy*2.-1.;float m=length(f);if(m>.12){float an=.5*atan(f.y,f.x);vec3 bb=RO*(p*.27),fr=RO*(et*cos(an)+z*sin(an))*.62;vec4 v=kuitu5(bb,fr);G+=(v.yzw*RO)*.27*uRel.z*smoothstep(.12,.7,m)*smoothstep(2.2,1.4,e);}} // bundles of the muscle's own fibres
  G.x*=sx;o+=k*G;ve+=k*(a.y+b.y+g.y)*.333;}
 return o;}
#endif
#ifndef RAUHA
// What years leave on the skin: cherry spots and seborrhoeic warts on the trunk, bruises on thin forearm skin, veins showing on the back of the hand
void years(vec3 a,vec3 p,vec3 nr,float n1,float n2,inout vec3 cA,inout vec3 gh,inout float rgh){
 float tr=smoothstep(960.,1010.,a.y)*smoothstep(1400.,1370.,a.y)*smoothstep(185.,165.,a.x),fa=smoothstep(185.,205.,a.x)*smoothstep(1000.,960.,a.y);
 if(tr>0.){float am=smoothstep(.12,.9,uAge.x);vec3 c=p/19.,i=floor(c);float h=h3(i+21.);if(h>1.-.20*am){vec3 o=(i+.3+.4*vec3(fract(h*97.),fract(h*331.),fract(h*719.)))*19.;float d=length(p-o),R=.6+1.3*fract(h*53.)*(.4+am),w=1.-smoothstep(R*.8,R*1.1+.1,d);cA=mix(cA,vec3(.36,.020,.024),w*.85*tr);rgh-=.15*w;gh-=(p-o)/R*w*.5;}
  c=p/37.+5.;i=floor(c);h=h3(i+57.);if(h>1.-.17*am*(p.z<80.?1.6:.7)){vec3 o=(i-5.+.3+.4*vec3(fract(h*97.),fract(h*331.),fract(h*719.)))*37.;float R=2.2+3.6*fract(h*53.),d=length(p-o)+(n1-.5)*1.6,w=1.-smoothstep(R*.85,R*1.05,d);cA=mix(cA,mix(vec3(.22,.115,.060),vec3(.36,.22,.13),n2),w*.75*tr);rgh+=.18*w;gh+=((n2-.5)*1.2-(1.-smoothstep(0.,R,d))*.2)*(p-o)/R*w-(p-o)/R*w*smoothstep(R*.5,R,d)*.8;}}
 if(fa>0.){float o=smoothstep(.62,1.,uAge.x),b=vn(p*.043+31.)+.06*(n1-.5);cA=mix(cA,vec3(.19,.045,.060),smoothstep(.70,.80,b)*o*.55*fa*smoothstep(.6,-.1,nr.z)*smoothstep(730.,760.,a.y));
  float bk=smoothstep(.1,-.4,nr.z)*smoothstep(690.,715.,a.y)*smoothstep(880.,800.,a.y);if(bk>0.){vec4 v=vd(vec3(p.x*.105,p.y*.036,p.z*.06)+3.);float l=exp(-pow((v.x-.5)/.055,2.)),st=bk*.88*smoothstep(.08,.9,uAge.x);cA=mix(cA,cA*vec3(.74,.84,.90),l*st*.55);gh-=v.yzw*vec3(.105,.036,.06)*(v.x-.5)/.055*l*st*2.6;}}
}
#endif`;
// The cut face of a healthy part is painted first: the lights are never worked out for it
const CUTFACE = `
        #if defined(CUTS)&&defined(RAUHA)
        #ifdef DEEP
        gl_FragDepth=gl_FragCoord.z;
        #endif
        if(uCut>.5&&!gl_FrontFacing&&(uCut<1.5||t8.y>15.5&&t8.y<19.5)){ // the cut face: where the ray meets the plane, painted as the inside of the tissue
          vec3 rd=vW-cameraPosition;float dn=dot(rd,uPl.xyz),t=(uPl.w-dot(cameraPosition,uPl.xyz))/(abs(dn)<1e-5?-1e-5:dn);
          if(t>0.&&t<1.){vec3 X=cameraPosition+rd*t,R=vRest+(X-vW)*100.;float dp=length(X-vW)*100.;
            #ifdef DEEP
            ${ONPLANE} /* thin layers inside one another: the cut face lies on the plane itself */
            #endif
            vec3 uB=t2.rgb,q=R*1.15;if(t8.y>8.5&&t8.y<9.5)uB=sqrt(t1.rgb*.5);float ks=fade(q),c1=vn(q),c2=vn(R*.42+3.);vec3 cc=mix(t1.rgb,uB,.5); /* the colour comes from the plane alone: what the far wall looks like must not show through */
            #if KIND==1
              float fz=line(vn(R*.62),.035);cc=mix(uB,t1.rgb,.5+.3*(c1-.5)*ks);cc=mix(cc,vec3(.70,.48,.38),fz*.3);
            #elif KIND==3
              cc=mix(vec3(.80,.60,.30),vec3(.90,.74,.46),c2)*(.86+.28*c1);cc=mix(t1.rgb,cc,smoothstep(1.,2.6,dp));
            #elif KIND==0
              if(t8.y>5.5&&t8.y<6.5){float g=mix(.5,c1*.6+vn(R*2.4)*.4,ks);vec4 t3=PF(3),t4=PF(4);vec3 rl=R-t4.xyz;float rr=length(rl-t3.xyz*dot(rl,t3.xyz))/max(t6.y,1.),al=abs(dot(rl,t3.xyz))/t3.w;
                vec3 mar=mix(vec3(.52,.24,.17),vec3(.80,.58,.30),t8.w);cc=mix(mar,vec3(.86,.76,.58),.25+.65*smoothstep(.36,.58,g));cc=mix(cc,mar*(.9+.2*c1),t8.w*(1.-smoothstep(.45,.65,rr))*(1.-smoothstep(.55,.75,al)));cc=mix(vec3(.86,.78,.62),cc,smoothstep(1.2,3.5,dp));}
              else if(t8.y>8.5&&t8.y<9.5)cc=mix(vec3(.80,.62,.52),uB*uB*.7,smoothstep(.6,1.8,dp));
              else cc*=.9+.2*c1;
            #elif KIND==2
              cc=mix(cc*.92,t1.rgb*1.08,c2)*(.88+.24*mix(.5,c1,ks));if(t8.y>19.5&&t8.y<20.5){if(vAF.z<50.)cc=vec3(.84,.74,.65)*(.93+.14*c1);else{vec3 Q=RO*R;float a=fade(Q*1.5),b=fade(Q*3.4),m=(vn(Q*1.5)-.5)*1.2,k=(vn(Q*3.4)-.5)*1.1,w=max(1.-smoothstep(.05,.21,abs(m+k*.35)),.8*(1.-smoothstep(.04,.2,abs(k))));cc=mix(vec3(.27,.065,.06),vec3(.70,.40,.33),mix(.47,w,a*(.45+.55*b)))*(.9+.2*c2);}} /* erectile tissue: beams and blood spaces inside a light fibrous coat */
              else cc*=1.+.10*(vn(R*2.6)-.5)*ks; // even, finely grained
            #endif
            gl_FragColor=vec4(cc*(.50+.38*max(0.,dot(uPl.xyz,normalize(vec3(-.75,.95,1.1))))),1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            return;
          }}
        #endif`;
export function tissue(kind, cuts, deep = cuts, calm = false) { // deep: sets the depth itself (layered teeth), which costs a lot: then nothing hidden can be left unshaded
  const m = new T.MeshPhysicalMaterial({clearcoat:kind === 4 || LOOKS.MATTA ? 0 : 1, /* hair has no wet film, and a weak device draws none */ clearcoatRoughness:kind === 3 ? .42 : .24, side:cuts ? T.DoubleSide : T.FrontSide}); m.defines = {...m.defines, KIND:LOOKS.PLAIN ? 9 : kind, ...LOOKS}; if (kind === 3) m.defines.IHO = 1; if (cuts) m.defines.CUTS = 1; if (deep) m.defines.DEEP = 1; if (calm) m.defines.RAUHA = 1;
  m.userData.auki = {value:0}; m.onBeforeCompile = s => {
    share(s); s.uniforms.uAuki = m.userData.auki; s.vertexShader = vert(s.vertexShader);
    s.fragmentShader = FHEAD + '\n' + (kind === 3 && !LOOKS.NAIS ? LIPS + '\n' + (LOOKS.PLAIN ? '' : DETAIL + '\n' + GENI + '\n' + VEIN + '\n') : '') + s.fragmentShader.replace('#include <clipping_planes_fragment>', DISC + (kind === 3 ? '\n' + SOCKET : '\n' + NOSTRIL))
      .replace('#include <color_fragment>', `
        #if defined(CUTS) && !defined(IHO)
        ${LIPCUT}
        #endif
        #if KIND==2||KIND==3
        if(uAuki>.5&&!gl_FrontFacing){if(!kuori)discard; // the edge of a hidden area: the inside of the hollow shell of fat is painted as fat, so that it looks solid
          #ifdef DEEP
          gl_FragDepth=gl_FragCoord.z;
          #endif
          gl_FragColor=vec4(vec3(.80,.60,.30)*.55*(.85+.3*vn(vRest*.42)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;}
        #endif
        vec4 t0=PF(0),t1=PF(1),t2=PF(2),t8=PF(8);
        #ifndef RAUHA
        vec4 t5=PF(5),t6=PF(6);
        #endif
        vec2 AO=clamp(vAF.xy,0.,1.);float lost=0.;
        ${CUTFACE}
        #if KIND==3&&!defined(RAUHA)
        if(vEx<-.004&&vRest.y>1400.){float g=max(uAge.w,kalju());if(g>0.)lost=smoothstep(-.16,.17,g-norw(vRest)+(vn(vRest*.11)-.5)*.10)*smoothstep(0.,.06,g);}
        #endif
        #if KIND==3
        if(uKar>.5&&vEx<-.004&&vRest.y>1400.)lost=1.;
        if(uKar>.5&&vRest.z>140.){float bx=abs(vRest.x)-31.,k=smoothstep(28.,19.,abs(bx))*smoothstep(12.,5.,abs(vRest.y-1549.5+bx*bx*.006));AO=mix(AO,max(AO,vec2(.85)),k);} // nor is the skin under the brows
        #endif
        AO.y=mix(AO.y,1.,lost); /* a bald scalp is no longer in the shade of hair */ float occ=AO.x*mix(1.,AO.y,uGrp*.75);float mkw=0.,matt=0.,gen=0.;vec3 uB=t2.rgb;vec3 gh=vec3(0.);float rgh=0.;vec3 cA=t1.rgb;float big=vn(vRest*.045);
        #if KIND==9 && defined(IHO) && !defined(NAIS)
          if(abs(vRest.x)<26.&&vRest.y>1450.&&vRest.y<1480.&&vRest.z>165.){float dy,dc,v=lipv(vRest,.5,dy,dc);vec3 red=dy>0.?vec3(.395,.132,.112):vec3(.490,.176,.148),ln=mix(vec3(1.),vec3(.40,.25,.23),exp(-dy*dy/.3)*(1.-smoothstep(21.,25.,abs(vRest.x))));cA=mix(cA,red,v*.88)*ln;uB=mix(uB,red*.92,v*.88)*ln;}
          {float k=nosv(vRest);vec3 c=mix(vec3(1.),vec3(.13,.05,.045),k);cA*=c;uB*=c;rgh+=.3*k;matt=max(matt,k);}
        #endif
        #if KIND==1
          vec4 t3=PF(3),t4=PF(4);vec3 rel=vRest-t4.xyz;float al=dot(rel,t3.xyz);float ff=dot(vFib,vFib);float fb1,kk1,f2,k2;
          vec3 pr=rel-t3.xyz*al;pr+=(vn(vRest*.03)-.5)*5.;vec3 q2=pr*1.35+t3.xyz*al*.03;f2=.5;k2=0.;
          if(ff>.2){vec3 fd=normalize(vFib+vec3(1e-4,2e-4,1e-4));vec3 ax=t3.xyz*.62,rs=rel-ax*dot(rel,t3.xyz),fs=fd-ax*dot(fd,t3.xyz);fs*=.76/max(length(fs),.45);vec3 b=RO*(rs*.72),fr=RO*fs;kk1=fade(b);fb1=.5;if(kk1>.01){vec4 a=kuitu7(b,fr);fb1=clamp((a.x-.5)*2.7+.5,0.,1.);vec3 gg=(a.yzw*RO)*2.7*.72*.40*kk1;gh+=gg-ax*dot(gg,t3.xyz);}
            vec3 c=RO*(rs*2.1)+5.3;float kc=fade(c);if(kc>.02){vec4 a=kuitu5(c,fr);f2=clamp((a.x-.5)*2.3+.5,0.,1.);k2=kc;vec3 gg=(a.yzw*RO)*2.3*2.1*.10*kc;gh+=gg-ax*dot(gg,t3.xyz);}}
          else{vec3 q1=pr*.42+t3.xyz*al*.012;vec4 a=vd(q1);fb1=a.x;kk1=fade(q1);gh+=a.yzw*.42*.6*kk1;}
          float fbr=.5+(fb1-.5)*kk1*1.1+(f2-.5)*k2*.8;cA=mix(cA,uB,clamp(.12+(1.-fbr)*.85+(big-.5)*.7,0.,1.));cA=mix(cA,vec3(.56,.40,.36),smoothstep(.5,.95,vn(vRest*.021+3.))*.22+(fbr>.62?(fbr-.62)*.35:0.));
          float te;if(ff>.2)te=smoothstep(.22,.82,vAF.z+.10*(fbr-.5));else te=t4.w*smoothstep(.70+.16*(vn(pr*.16)-.5)+.10*(fbr-.5),1.0,abs(al)/t3.w)*1.5;
          te=clamp(te,0.,1.);cA=mix(cA,vec3(.80,.74,.63)*(.80+.28*fbr),te*.92);rgh=-.08*te+(1.-fbr)*.12+(big-.5)*.16;
          float sep=smoothstep(.80,.42,AO.y+(big-.5)*.35)*uGrp*(1.-te);cA=mix(cA,vec3(.74,.55,.34),sep*.24); // loose connective tissue and fat between muscles
          if(uHeat>0.){float hq=smoothstep(.06,.5,t5.y);vec3 hc=mix(vec3(1.,.40,.03),vec3(1.,.86,.28),smoothstep(.35,.95,t5.y));if(uSev>.5)hc=mix(vec3(.30,.16,.62),vec3(.62,.40,1.),smoothstep(.05,.9,t5.y));cA=mix(cA,hc*(.66+.5*fbr),uHeat*.9*hq*(1.-te*.7));}
        #elif KIND==2
          vec3 q=vRest*.33;vec4 g1=vd(q);float n1=g1.x,kf=fade(q);vec3 qq=RO*(vRest*1.2);vec4 g2=vd(qq);g2.yzw=g2.yzw*RO;float k2=fade(qq);gh+=(g1.yzw*.33*.42*kf+g2.yzw*1.2*.09*k2)*t8.x;rgh=(big-.5)*.16+(g2.x-.5)*.10*k2;
          cA=mix(cA,uB,clamp((1.-big)*.55+(1.-n1)*.4*kf,0.,1.));
          float ty=t8.y;
          if(ty<.5||ty>3.5&&ty<4.5){float vv=vn(vRest*.12+7.);cA=mix(cA,cA*vec3(.76,.42,.42),line(vv,.010+.03*n1)*.42*smoothstep(.35,.6,big));} // small vessels under the serosa
          if(ty>.5&&ty<1.5){cA*=mix(vec3(1.),mix(vec3(.84,.78,.76),vec3(1.12,1.10,1.05),g2.x),k2*.8);} // liver, spleen, kidney: fine lobules under a smooth capsule
          else if(ty>1.5&&ty<2.5){float w=vn(vRest*.31+3.),v1=vn(vRest*.075+w*.55),v2=vn(vRest*.13+w*.35+11.);float su=.10+.75*smoothstep(1.,.62,occ);cA=mix(cA,vec3(.36,.10,.14),line(v1,.020*smoothstep(.35,.7,big)+.002)*su*smoothstep(.30,.55,n1));cA=mix(cA,vec3(.50,.08,.07),line(v2,.012*smoothstep(.7,.3,big)+.001)*su*.8);cA=mix(cA,vec3(.60,.33,.30),smoothstep(.75,.35,occ)*.45);} // pial veins and arteries
          else if(ty>2.5&&ty<3.5){float s=line(n1,.022);cA=mix(cA,cA*vec3(.62,.48,.50),s*.55*kf);cA=mix(cA,vec3(.20,.16,.18),smoothstep(.70,.86,g2.x)*smoothstep(.42,.75,big)*.42*k2);} // lobules and carbon specks of the lung
          else if(ty>4.5&&ty<5.5){float f=smoothstep(.98,1.62,(1.-AO.y)*1.5+(1.-AO.x)*.75+(big-.5)*.6+(n1-.5)*.22*kf);cA=mix(cA,mix(vec3(.84,.61,.31),vec3(.91,.74,.46),n1),f*.88);gh+=g1.yzw*.33*.5*kf*f;rgh+=.08*f;} // epicardial fat in the grooves and around the coronary vessels
          if(uFx.y>0.&&t6.x>2.5&&t6.x<3.5){vec4 g=texture2D(tG,vec2(vAF.z,.5));g.r=fill(g.r,vAF.z,vRest);cA=mix(cA,mix(vec3(.42,.66,.92),foodCol(g.b),g.a),g.r*.55*uFx.y);}
          if(ty>20.5&&ty<21.5){vec3 N=inverseTransformDirection(normalize(vNormal),viewMatrix);float px=length(fwidth(vRest)),ax=abs(vRest.x),top=smoothstep(-.25,.35,N.y),nr=smoothstep(.55,.16,px),md=smoothstep(.12,.05,px),bk=vRest.z-(106.+.55*ax); // tongue
            cA=mix(vec3(.50,.155,.135),vec3(.60,.235,.20),vn(vRest*.14));vec3 g=vec3(0.);
            vec4 k1=knob(vRest*vec3(2.7,2.7,2.1)),k2=knob(vRest*4.6+5.);float coat=top*smoothstep(22.,8.,ax)*smoothstep(-4.,6.,bk)*(.45+.55*vn(vRest*.11+4.))*smoothstep(168.,150.,vRest.z); // the thread-like papillae make the back velvety and pale, most in the middle
            cA=mix(cA,vec3(.66,.36,.31),coat*.50);cA*=1.-.30*top*mix(.35,1.,nr)*smoothstep(.45,.05,k1.x);g+=(k1.yzw*vec3(2.7,2.7,2.1)*.075+k2.yzw*4.6*.016*md)*top*nr;
            {vec3 c=vRest/3.1+2.,i=floor(c);float h=h3(i+17.);if(h>.48-.25*smoothstep(140.,160.,vRest.z)){vec3 o=(c-i-.3-.4*vec3(fract(h*91.),fract(h*317.),fract(h*733.)))*3.1;o-=N*dot(o,N);float R=.30+.20*fract(h*57.),d=length(o)/R,w=(1.-smoothstep(.55,1.25,d))*top*smoothstep(.9,.25,px)*step(0.,bk);cA=mix(cA,vec3(.62,.13,.11),w*.55);g-=o/R*w*.45*nr;}} // mushroom-like papillae: red dots
            {float s=vRest.x+1.1*(vn(vRest*.09)-.5),d=exp(-s*s/2.2)*top*step(0.,bk)*smoothstep(170.,160.,vRest.z);g.x+=s*.42*d;cA*=1.-.30*d;} // groove in the middle
            {float q=(ax+2.)/5.2,i=floor(q);vec2 o=vec2(ax-(i+.5)*5.2+2.,vRest.z-(103.+.55*((i+.5)*5.2-2.)));float d=length(o),w=step(ax,20.)*top;cA=mix(cA,vec3(.56,.18,.16),(1.-smoothstep(1.3,1.5,d))*w);cA*=1.-.45*w*exp(-(d-1.75)*(d-1.75)/.10);if(bk<-3.){vec4 kn=knob(vRest*.33);g+=kn.yzw*.33*.9*top;cA*=.80+.25*kn.x;}} // ring papillae in front of the lymph bumps of the root
            float cr=vn(vec3(vRest.x*.33,vRest.y*.1,vRest.z*.55)+12.);cA*=1.-.22*top*smoothstep(.10,.0,abs(cr-.5))*smoothstep(.5,.2,px);if(top<1.){float v=abs(ax-5.+1.5*(vn(vRest*.12)-.5));cA=mix(cA,mix(vec3(.60,.20,.18),vec3(.24,.11,.17),exp(-v*v/1.1)*.65),(1.-top)*.8);}
            gh=g;rgh=.10+.16*top*(1.-k1.x)*nr+.10*coat;}
        #elif KIND==3
          vec3 q=RO*(vRest*.9);vec4 g1=vd(q);float n1=g1.x,kf=fade(q);vec3 qq=RO*(vRest*2.7)+4.;float k2=fade(qq);vec4 g2=vec4(.5,0.,0.,0.);if(k2>.01)g2=vd(qq);
          gh+=((g1.yzw*RO)*.9*.05*kf+(g2.yzw*RO)*2.7*.048*k2)*t8.x*smoothstep(.12,.55,abs(dot(normalize(vNormal),normalize(vViewPosition))));
          vec3 a=vec3(abs(vRest.x),vRest.yz);float hd=smoothstep(1405.,1440.,a.y);
          #ifndef NAIS
          gh*=1.-.42*hd; // the grain of the face is finer than that of the body, its pores come in face()
          #endif
          float mot=vn(vRest*.021+2.),blo=vn(vRest*.16+5.);
          cA=mix(cA,uB,clamp((1.-big)*.55+(blo-.5)*.35+(n1-.5)*.40*kf+(g2.x-.5)*.35*k2,0.,1.));
          #ifndef NAIS
          float red=smoothstep(.5,.9,mot)*.25+(blo-.5)*.12; // blood shows through on cheeks, nose, ears, knees, hands and feet
          vec3 e=a-vec3(42.,1500.,166.);red+=.34*exp(-dot(e,e)/800.);e=a-vec3(0.,1499.,206.);red+=.75*exp(-dot(e,e)/190.);
          e=a-vec3(84.,415.,115.);red+=.55*exp(-dot(e,e)/1500.);red+=.45*smoothstep(800.,690.,a.y)*smoothstep(165.,200.,a.x)+.40*smoothstep(45.,8.,a.y);
          cA*=mix(vec3(1.),vec3(1.02,.76,.72),clamp(red,0.,1.)*.62);
          if(hd>0.){ // shaved beard, lash line
            float top=1487.-15.*smoothstep(7.,26.,a.x)+clamp((168.-a.z)*.30,0.,30.),be=smoothstep(1408.,1432.,a.y)*smoothstep(top+5.,top-6.,a.y)*smoothstep(92.,118.,a.z);
            cA*=mix(vec3(1.),vec3(.74,.765,.80)*(1.-.22*smoothstep(.55,.75,g2.x)*k2),be*(.42+.36*blo)*(1.-uKar));tone(a,vRest,be*(1.-uKar),hd,n1,blo,cA,rgh);rgh+=.05*be-.08*exp(-a.x*a.x/900.)*smoothstep(1490.,1510.,a.y);
            {float bx=a.x-31.,by=a.y-(1549.5-bx*bx*.006),tp=1.-.55*smoothstep(0.,22.,bx),m=smoothstep(25.,17.,abs(bx))*step(140.,a.z)*step(abs(by),8.);if(m>0.){float s=brow(vRest,length(vViewPosition));m*=1.-smoothstep(1.6,5.2,abs(by)/tp+(1.-s)*1.6);cA=mix(cA,mix(vec3(.060,.034,.022),vec3(.30,.28,.25),clamp(uAge.z*.7,0.,1.)),m*(.42+.50*s)*(1.-uKar));}} // hair roots under the eyebrow
            if(abs(a.x-28.7)<17.&&abs(a.y-1527.5)<9.&&a.z>157.){vec3 e=eyeL(vRest);float t=eyeT(e.x),du=e.y-lidU(t),o=max(du,lidD(t)-e.y)+max(abs(e.x+.2)-13.4,0.)*.8,up=step(-1.,du),ins=length(e)-12.3,w=1.-smoothstep(.35,1.05,o+(n1-.5)*.12),q=e.x<-6.5?w:1.-smoothstep(.25,1.5,ins); // o: mm outside the opening, ins: how far from the globe
              float ro=smoothstep(1.2,1.9,ins)*(1.-smoothstep(1.0,2.2,o))*smoothstep(.10,.22,t)*smoothstep(1.02,.9,t);cA=mix(cA,cA*vec3(.42,.33,.30),ro*(uKal.w>0.?.12:.20+.42*up)*(1.-uKar)); // roots of the lashes
              cA=mix(cA,cA*vec3(1.04,.74,.70),(1.-smoothstep(.6,2.6,o))*.55);cA=mix(cA,vec3(.60,.27,.215),w*.62);cA=mix(cA,vec3(.62,.215,.175),q*w*.75);rgh-=.20*w+.22*q*w;gh*=1.-.85*w;
              rgh-=.25*(1.-smoothstep(.0,.35,ins))*(1.-up);cA=mix(cA,vec3(.80,.62,.56),(1.-smoothstep(.05,.40,ins))*(1.-up)*w*.45);}} // the line of tears lies on the lower lid
          
          vec3 cc=vRest/27.,ci=floor(cc);float mr=h3(ci+9.);if(mr>.90){vec3 o=.25+.5*fract(mr*vec3(173.,391.,947.));float d=length((cc-ci-o)*27.);cA=mix(cA,vec3(.30,.16,.10),(1.-smoothstep(.5,1.1+fract(mr*61.)*1.3,d))*.62);} // a few moles
          #endif
          rgh+=(n1-.5)*.10*kf+(big-.5)*.10;
          if(vEx<-.004&&vRest.y>1400.){ // roots of the hair on the scalp, a thin down where it has gone
            float rt=-vEx,ed=smoothstep(.0,.34,rt+(blo-.5)*.12),ha=1.-lost,gy=clamp(uAge.z,0.,1.);
            #ifndef RAUHA
            if(uKal.y>0.&&uSev>0.)for(int i=0;i<${MARKS};i++){vec4 k=uMk[i];if(k.w>0.)ha*=smoothstep(.86,1.02,distance(vRest,k.xyz)/(k.w*(.5+.5*uSev)));}
            #endif
            cA=mix(cA,mix(vec3(.050,.030,.021),vec3(.26,.235,.205),gy)*(.8+.4*g2.x),ed*(1.-uKar)*(uKal.w>0.?.92*ha*ha:.16+.62*ha)*(.80+.4*(n1-.5)*kf));rgh+=.12*ha*ed-.13*(1.-ha)*smoothstep(0.,1.,rt);cA=mix(cA,cA*vec3(1.05,.95,.92),lost*.5);}
          #ifndef NAIS
          {vec3 nr=vFib*vec3(sign(vRest.x),1.,1.);anatomy(a,sign(vRest.x),nr,n1,g2.x,cA,gh,rgh);matt=max(matt,min(navel(a)*3.,1.));if(a.x>205.&&a.y<740.)occ=mix(occ,1.,.7);
          oldVe=uRel.y>0.?0.:1.;if(a.x>205.&&a.y<880.&&a.y>640.)hands(a,sign(vRest.x),nr,n1,g2.x,cA,gh,rgh);else if(a.y>385.&&a.y<475.)knees(a,sign(vRest.x),nr,n1,cA,gh,rgh);else if(hd>0.&&vEx>-.99){float dy=0.,dc=-9.,v=0.;bool li=a.x<38.&&a.y>1440.&&a.y<1500.&&a.z>165.;if(li)v=lipv(vRest,n1,dy,dc);face(a,vRest,nr,hd*(1.-v)*smoothstep(-1.,0.,min(vEx,0.)),n1, /* the gloss of the face passes into the gloss of the scalp little by little: a bare hairline showed as a sharp streak on the temple */ blo,cA,gh,rgh,matt);if(li){lips(a,vRest,nr,v,dy,dc,n1,g2.x,blo,cA,gh,rgh,matt);occ=max(occ,.75*smoothstep(-2.6,-1.4,dy)*smoothstep(1.4,.7,dy)*smoothstep(20.,14.,a.x));}{float k=nosv(vRest);vec3 c=mix(vec3(1.),vec3(.13,.05,.045),k);cA*=c;uB*=c;rgh+=.3*k;matt=max(matt,k);}}
          {float su;gen=geni(vRest,su);if(gen>0.){cA=mix(cA,cA*vec3(.74,.645,.62)*(.92+.16*blo),gen);vec3 gv;float ve=vein(vRest,vFib,gen*(1.-su),gv);cA*=mix(vec3(1.),vec3(.62,.80,.95),ve*.95);gh+=gv*.14;cA=mix(cA,vec3(.19,.055,.045),su*.9);rgh+=.10*gen;matt=max(matt,.8*gen);}}
          {float bz=smoothstep(.05,-.45,nr.z)*smoothstep(900.,960.,a.y)*(1.-hd);rgh+=.10*bz;matt=max(matt,.75*bz);} // the back has less grease on it than the face
          if(uRel.x+uRel.y>0.){float ve;gh+=lean(vRest,vAF.w,ve)*1.25;cA=mix(cA,cA*vec3(.68,.84,1.02),min(ve*uRel.w,1.));} // muscles and veins under a thin skin
          #ifndef RAUHA
          if(uAge.x>.02)years(a,vRest,nr,n1,g2.x,cA,gh,rgh);
          #endif
          }
          #endif
          #ifndef NAIS
          if(hd>0.&&vEx>-.99)folds(a,vRest,uRyp[0],uRyp[1],uRyp[2],uRyp[3],uRyp[4],uRyp[5],n1,blo,cA,gh,rgh,occ,matt);if(uIlm.x>2.&&vRest.z>140.)occ=mix(occ,1.,.9*min(uIlm.x-2.,1.)*smoothstep(33.,24.,abs(vRest.x))*smoothstep(17.,9.,abs(vRest.y-1466.)));if(uIlm.x>2.&&abs(vRest.x)<27.&&vRest.z>150.){float e=vRest.y-1467.65;cA*=mix(vec3(1.),vec3(1.10,1.22,1.24),min(uIlm.x-2.,1.)*exp(-e*e/6.)*smoothstep(27.,21.,abs(vRest.x)));} // the shade between closed lips goes away when they part
          if(uIlm.x>2.&&vReu.x>.001){float w=vReu.x*min(uIlm.x-2.,1.),up=vReu.y;vec2 u=uura(vec3(vRest.x,vRest.y-1467.7,up))*smoothstep(.40,.13,length(fwidth(vRest)));cA=mix(cA,reuna(up)*(1.+u.x),w);gh=mix(gh,vec3(u.y,0.,0.),w);rgh=mix(rgh,.5-t1.a,w);matt=mix(matt,1.,w);occ=mix(occ,1.,w);}
          #endif
          #ifndef RAUHA
          if(t6.x>9.5&&uAge.y>0.){ // wrinkles where the face folds: across the forehead, between the brows and fanning out from the eyes; fine crepe elsewhere
            float ax=abs(vRest.x),sx=sign(vRest.x),hd=smoothstep(1420.,1450.,vRest.y),near=smoothstep(.35,.12,length(fwidth(vRest)));
            vec3 q=vRest*vec3(.036,.02,.036);float ph=vRest.y*.40+2.2*vn(q)+.9*vn(vRest*vec3(.09,.05,.09)),s=sin(ph),e=exp(-s*s*7.),w=smoothstep(1547.,1557.,vRest.y)*(1.-smoothstep(1590.,1608.,vRest.y))*(1.-smoothstep(40.,62.,ax))*step(90.,vRest.z)*(.45+.8*vn(vRest*.045+5.));
            float gr=w*e;gh+=vec3(0.,.40,0.)*(14.*s*cos(ph)*e)*w*.52*uAge.y*near;
            float dy=vRest.y-1527.,l=max((148.-vRest.z)*.7+(ax-42.)*.7,.01),r=length(vec2(dy,l)),an=atan(dy,l);ph=an*7.5+1.3*vn(vRest*.12);s=sin(ph);e=exp(-s*s*6.);w=smoothstep(3.,8.,r)*(1.-smoothstep(17.,29.,r))*(1.-smoothstep(.65,1.05,abs(an)))*step(60.,vRest.z)*hd;
            gr+=w*e;gh+=(vec3(0.,1.,0.)*l+vec3(-.7*sx,0.,.7)*dy)/(r*r)*7.5*(12.*s*cos(ph)*e)*w*.42*uAge.y*near;
            ph=ax*.62+.8*vn(vRest*.08);s=sin(ph-1.2);e=exp(-s*s*8.);w=(1.-smoothstep(5.,9.,ax))*smoothstep(1532.,1539.,vRest.y)*(1.-smoothstep(1550.,1560.,vRest.y))*step(120.,vRest.z);gr+=w*e;gh+=vec3(sx*.62,0.,0.)*(16.*s*cos(ph-1.2)*e)*w*.42*uAge.y*near;
            vec3 c2=vRest*vec3(.85,.5,.85);vec4 a2=vd(c2);float g2a=smoothstep(.22,.0,abs(a2.x-.5));gh+=a2.yzw*vec3(.85,.5,.85)*sign(a2.x-.5)*g2a*mix(.50,.34,hd)*(vAF.z*.6+.15)*uAge.y*fade(c2);if(hd<1.){vec3 c3=RO*(vRest*vec3(.11,.24,.11)+vec3(0.,.8*blo,0.));vec4 a3=vd(c3);gh+=(a3.yzw*RO)*vec3(.11,.24,.11)*(.45*min(vAF.z,.6)+.30)*uAge.y*uAge.y*1.5*(1.-hd);} /* loose folds on the body */ cA*=1.-.24*min(gr,1.)*uAge.y;}
          if(uAge2.z>0.){vec3 qs=RO*(vRest+1.6*(vec3(n1,g2.x,blo)-.5));float sp=smoothstep(.70,.84,vn(qs*.23+11.))*(.35+.65*smoothstep(.35,.7,vn(vRest*.03+5.)))*.75+smoothstep(.74,.86,vn(qs*.55+3.))*.35;float sun=max(max(smoothstep(1400.,1470.,vRest.y),smoothstep(165.,190.,abs(vRest.x))*(1.-smoothstep(1040.,1120.,vRest.y))),.18*smoothstep(1180.,1300.,vRest.y));cA=mix(cA,cA*vec3(.74,.60,.50),min(sp,1.)*uAge2.z*sun);cA=mix(cA,vec3(dot(cA,vec3(.35,.5,.15)))*vec3(1.10,.99,.86)*(.94+.12*blo),.30*uAge2.z);}
          #endif
        #elif KIND==4
          vec3 hn=normalize(vFib+1e-5),gd;float bw=step(t6.y,30.);
          if(bw>.5)gd=vec3(sign(vRest.x)*1.,.28-abs(vRest.x)*.012,-.25);else gd=normalize(vRest-vec3(0.,1572.,78.))+vec3(0.,-.35,.12);
          vec3 hT=normalize(gd-hn*dot(gd,hn)+vec3(1e-4,2e-4,1e-4)),fd4=RO*hT*.8;
          vec3 q=RO*(vRest*1.05);float kf=fade(q);vec3 f2=fd4*2.,f3=fd4*3.;vec4 g1=vk((vr(q)+vr(q+fd4)+vr(q-fd4)+vr(q+f2)+vr(q-f2)+vr(q+f3)+vr(q-f3))/7.);float n1=clamp((g1.x-.5)*3.2+.5,0.,1.);
          vec3 qq=RO*(vRest*3.2)+3.;float k2=fade(qq);vec4 g2=vec4(.5,0.,0.,0.);if(k2>.01)g2=vk((vr(qq)+vr(qq+fd4)+vr(qq-fd4)+vr(qq+f2)+vr(qq-f2))/5.);float n2=clamp((g2.x-.5)*2.6+.5,0.,1.);
          float st=mix(.5,n1,kf)*.6+mix(.5,n2,k2)*.4;cA=mix(uB*.75,cA*1.12,smoothstep(.15,.9,st));gh+=(g1.yzw*RO)*1.05*2.6*kf+(g2.yzw*RO)*3.2*.7*k2;
          {float ed=1.-abs(dot(normalize(vNormal),normalize(vViewPosition)));if(bw>.5){float s=brow(vRest,length(vViewPosition));if(length(vViewPosition)>2.6||length(fwidth(vRest))>.13||s<.60+.25*smoothstep(36.,54.,abs(vRest.x)))discard;cA=mix(uB,cA,.55);}else{float th=min(vAF.z,uAge.w>0.?smoothstep(-.02,.30,vEx-uAge.w):1.);if(st<max(smoothstep(.55,1.,ed)*.66*max(kf,.35),(1.-th)*.62))discard;}} // loose strands at the outline
          #ifndef RAUHA
          if(t6.x>9.5&&uAge.z>0.){float gs=vn(vec3(vRest.x*2.6,vRest.y*.09,vRest.z*2.6)+9.)*.6+n1*.4,gz=uAge.z*(bw>.5?.6:1.+.3*smoothstep(1590.,1540.,vRest.y)*smoothstep(35.,65.,abs(vRest.x))); // white hairs among the others, the temples first
            cA=mix(cA,vec3(.50,.47,.42)*(.68+.45*n1),mix(clamp(gz*gz*.35+gz*.6,0.,1.),smoothstep(-.36,.36,gz-((gs-.5)*1.55+.58)),.55)*smoothstep(0.,.08,uAge.z));}
          #endif
        #else
          vec3 q=vRest*.55;vec4 g1=vd(q);float n1=g1.x,kf=fade(q);gh+=g1.yzw*.55*.2*kf*t8.x;cA=mix(cA,uB,clamp((1.-big)*.7+(1.-n1)*.3*kf,0.,1.));float ty=t8.y;rgh=(big-.5)*.10;
          if(ty>5.5&&ty<6.5){vec3 qq=RO*(vRest*3.6);float k2=fade(qq);if(k2>.01){vec4 g2=vd(qq);float pit=smoothstep(.70,.88,g2.x);gh-=(g2.yzw*RO)*3.6*(.012+.03*pit)*k2;cA*=1.-.16*pit*k2;}
            cA=mix(cA,vec3(.60,.42,.27),smoothstep(.85,.35,occ)*.42);cA*=mix(vec3(1.),vec3(1.02,.90,.82),smoothstep(.55,.85,vn(vRest*.10+9.))*.6);} // bone: vascular pores, stained hollows
          else if(ty>6.5&&ty<7.5){float h=abs(vRest.y-1465.6),c=smoothstep(5.,11.5,h),e=1.-smoothstep(.2,2.4,h),f1=vn(vRest*vec3(1.1,.16,1.1)),px=length(fwidth(vRest));cA=mix(cA,cA*vec3(1.01,.93,.78),c*.55);cA=mix(cA,cA*vec3(.90,.93,.95),e*.45*step(150.,vRest.z));cA*=.97+.06*f1;
            vec4 w=vd(vec3(vRest.x*.5,vRest.y*1.15,vRest.z*.5));gh=w.yzw*vec3(.5,1.15,.5)*.030*smoothstep(.5,.15,px);rgh+=.05*(w.x-.5)+.10*smoothstep(9.,13.,h);} // tooth: thin enamel lets the light through at the edge, the warm dentine shows near the gum, faint ripples run across
          else if(ty>9.5&&ty<10.5){vec3 e=eyeL(vRest);float r=length(e.xy);vec2 u=e.xy/max(r,1e-3);float w=(vn(vec3(e.xy*1.1,3.))-.5),f1=vn(vec3(u*9.+w*.9,r*.55)),f2=vn(vec3(u*24.+w*1.6,r*.9+4.)),f3=vn(vec3(u*52.,r*1.6+8.)),nr=fade(vRest*4.),f=mix(.5,f1*.42+f2*.36+f3*.22,.35+.65*nr),co=3.05+(vn(vec3(u*4.5,2.))-.5)*.95,in1=1.-smoothstep(-.18,.30,r-co); // co: the collarette, a wavy ring round the pupil
            cA=mix(vec3(.060,.088,.098),vec3(.215,.262,.262),smoothstep(.28,.74,f));cA=mix(cA,vec3(.185,.125,.062)*(.55+.9*f),in1*.80);cA=mix(cA,vec3(.20,.165,.115)*(.6+.8*f),(1.-in1)*.45*(1.-smoothstep(3.1,5.0,r+w*1.6)));
            cA=mix(cA,vec3(.34,.32,.27),exp(-pow((r-co-.10)/.20,2.))*(.22+.38*f1));float cr=smoothstep(.66,.80,vn(vec3(u*7.5,r*1.15+20.)))*smoothstep(3.2,3.6,r)*(1.-smoothstep(4.6,5.1,r));cA*=1.-.42*cr*nr;cA*=1.-.14*nr*smoothstep(.6,1.,cos(r*7.5+w*5.))*smoothstep(3.9,4.4,r)*(1.-smoothstep(5.1,5.4,r));
            cA=mix(cA,vec3(.030,.036,.040),smoothstep(4.75,5.85,r+w*.5)*.86);cA=mix(cA,vec3(.022,.013,.009),1.-smoothstep(1.86,2.12,r+(f3-.5)*.16));
            float t=eyeT(e.x);cA*=mix(mix(.30,1.,smoothstep(-.3,3.0,lidU(t)-(lidU(t)-lidD(t))*uLid-(uIlm.x>.5?eyeL(vW*100.).y:e.y))),1.,1.-uGrp);gh=vec3(0.);} // iris: fine radial fibres, crypts, contraction rings, a soft dark ring at the limbus, the shade of the upper lid
          else if(ty>10.5&&ty<11.5){vec3 e=eyeL(vRest);float r=length(e.xy),b=atan(e.y,abs(e.x)),w=vn(vRest*.75)-.5,w2=vn(vRest*2.1+7.)-.5,sd=sign(e.x)*sign(vRest.x)*5.,px=length(fwidth(vRest)),fr=step(0.,e.z);
            float v1=smoothstep(.055+px*.25,.0,abs(vn(vec3(b*5.2+w*1.7+w2*.35,r*.13,sd))-.5))*smoothstep(.40,.62,vn(vec3(b*3.,r*.3,sd+9.))),v2=smoothstep(.05+px*.3,.0,abs(vn(vec3(b*11.+w*2.6+w2*.8,r*.22,sd+20.))-.5))*smoothstep(.45,.65,vn(vRest*.5+30.));
            float far=smoothstep(6.6,11.5,r);cA=mix(cA,vec3(.80,.70,.60),.30);cA=mix(cA,vec3(.72,.40,.32),far*far*.30*fr);cA=mix(cA,vec3(.52,.10,.075),(v1*.62*smoothstep(6.8,10.5,r)+v2*.40*smoothstep(7.5,11.,r))*(1.-smoothstep(.12,.5,px))*fr); // white of the eye: warm, small vessels run from the corners towards the cornea
            cA*=mix(vec3(.30,.33,.36),vec3(1.),mix(1.,smoothstep(5.75,6.75,r+w*.35),fr));float t=eyeT(e.x),hu=lidU(t)-(lidU(t)-lidD(t))*uLid,ey=uIlm.x>.5?eyeL(vW*100.).y:e.y,o=min(hu-ey,(ey-lidD(t))*1.8);cA*=mix(1.,mix(.42,1.,smoothstep(-.4,2.6,o)),uGrp*fr);gh*=0.;}
        #endif
        #ifndef RAUHA
        #if KIND==3
        if(uSev>0.&&t5.w>0.){ // skin conditions: patches grow with severity and have an edge, scale, blisters, bumps or pigment of their own
          float W=0.,D=9.,RR=1.,ty=0.;vec3 C=vec3(0.);vec3 Q=RO*vRest;Q+=vec3(vn(Q*.21),vn(Q*.21+17.),vn(Q*.21+31.))*3.6;float ed=(vn(Q*.075+3.)-.5)*.7+(vn(Q*.2)-.5)*.28;
          for(int i=0;i<${MARKS};i++){vec4 k=uMk[i];if(k.w<=0.||uMc[i].a<0.)continue;float T=floor(uMc[i].a/100.+.01),r=T>0.?k.w*(.5+.5*uSev):k.w,d=distance(vRest,k.xyz)/r+ed*(T==21.?.22:r<13.?.35:1.),w=1.-smoothstep(T==1.||T==2.||T==6.||T==7.?.86:T==21.?1.15:T==22.?1.2:T==23.?.965:T==25.?.70:T==26.?.30:.45,T==21.?1.4:T==22.?1.6:1.,d);if(w>W){W=w;D=d;RR=r;C=uMc[i].rgb;ty=T;}}
          float near=smoothstep(1.6,.35,length(fwidth(vRest)));
          if(W>0.){float m1=vn(Q*.33+7.),m2=vn(Q.yzx*.83+vn(Q*.6)*1.3);
            if(ty<.5)cA=mix(cA,C,W*.88*uSev*(.82+.36*m1));
            else if(ty<1.5){float sc=smoothstep(.34,.80,m1*.55+m2*.45)*smoothstep(1.,.72,D);cA=mix(cA,C*(.86+.2*m1),W*.82);cA=mix(cA,vec3(.86,.74,.69),sc*.8*uSev);rgh+=.18*W;gh+=(vd(Q*.8).yzw*RO)*.8*.4*W*near;}
            else if(ty<4.5){float dense=ty<2.5?.52:ty<3.5?.5:.62,cs=ty<2.5?19.:ty<3.5?5.4:9.;cA=mix(cA,C,W*(ty<2.5?.10:ty<3.5?.62:.30)*(.65+.7*m1)); // 2 wheals, 3 blisters, 4 pimples
              vec3 cc=vRest/cs,ci=floor(cc);float best=9.;vec3 bo=vec3(0.);float br=1.;for(int a=0;a<27;a++){vec3 c=ci+vec3(float(a%3)-1.,float((a/3)%3)-1.,float(a/9)-1.);float h=h3(c+3.);if(h<dense)continue;vec3 o=(c+.25+.5*vec3(fract(h*91.),fract(h*317.),fract(h*733.)))*cs;float R=cs*((ty<2.5?.30:.20)+.16*fract(h*57.));vec3 e=vRest-o;float q=length(e)/R+(ty<2.5?ed*.9:0.);if(q<best){best=q;bo=e;br=R;}}
              float in1=smoothstep(1.,.86,best)*smoothstep(.05,.45,W),halo=smoothstep(2.1,.9,best)*W;cA=mix(cA,C*.92,halo*.45);
              if(ty<2.5){cA=mix(cA,C*vec3(1.,.82,.80),in1*.75);cA=mix(cA,vec3(.92,.74,.66),smoothstep(.75,.3,best)*in1*.7);}else if(ty<3.5){cA=mix(cA,mix(vec3(.93,.80,.62),C,.22),in1*.72);rgh-=.22*in1;}else{cA=mix(cA,C*.95,in1*.7);cA=mix(cA,vec3(.93,.84,.66),smoothstep(.42,.2,best)*in1*.8);}
              gh-=2.*bo/(br*br)*br*(ty<2.5?.12:.40)*in1*near;}
            else if(ty<5.5){float in1=smoothstep(1.,.75,D);cA=mix(cA,mix(C,vec3(dot(C,vec3(.33))),.1)*(.82+.36*m2),in1*.85);cA=mix(cA,C*vec3(.62,.36,.32),smoothstep(.40,.12,D)*.45*uSev);cA=mix(cA,vec3(.62,.16,.13),line(vn(Q*.8),.03)*in1*.4);rgh-=.10*in1;gh+=(vd(Q*.9).yzw*RO)*.3*in1*near;} // single lump
            else if(ty<6.5){float in1=smoothstep(1.02,.86,D);cA=mix(cA,mix(vec3(.018,.010,.009),mix(vec3(.13,.055,.030),vec3(.030,.026,.040),smoothstep(.5,.7,vn(Q*.45+40.))),smoothstep(.30,.75,vn(Q*.38)*.7+m2*.3)),in1*.95);} // mole
            else if(ty<20.)cA=mix(cA,C*(.95+.1*m1),W*(.25+.65*uSev));
            else if(ty<21.5){float in1=smoothstep(1.02,.86,D),fw=smoothstep(.6,.15,length(fwidth(vRest)));vec4 kn=knob(vRest*.95+3.),k2=knob(vRest*1.7+9.);cA=mix(cA,cA*vec3(.86,.66,.60),(W-in1)*.7); // wart: a rough grey-yellow dome of horny papillae, black dots of clotted capillaries, a thickened rim
              vec3 ker=mix(vec3(.46,.26,.15),vec3(.80,.57,.38),smoothstep(.05,.65,kn.x)*.8+.2*m2);cA=mix(cA,ker,in1*.92);cA*=1.-in1*.45*smoothstep(.22,.0,kn.x);float dt=h3(floor(vRest*.95+3.)+5.);vec3 dc=fract(vRest*.62+m1*.4)-.5;cA=mix(cA,vec3(.035,.012,.010),in1*smoothstep(.20,.12,length(dc))*step(.55,h3(floor(vRest*.62+m1*.4)+2.))*.92);
              gh+=(kn.yzw*.95*.55+k2.yzw*1.7*.12)*in1*max(fw,.35);rgh+=.30*in1;}
            else if(ty<22.5){float in1=smoothstep(1.,.90,D),deep=smoothstep(.92,.45,D+(m1-.5)*.35),ch=smoothstep(.55,.72,vn(Q*.17+2.)*.55+m2*.20+.32*smoothstep(.9,.1,D)),hal=W*(1.-in1);cA=mix(cA,cA*vec3(1.02,.52,.46),hal*.85);cA=mix(cA,vec3(.45,.075,.055)*(.8+.4*m2),smoothstep(1.14,1.02,D)*(1.-deep)*.85); // full-thickness burn: dry leathery eschar, waxy white to brown and charred, red edge
              vec3 es=mix(vec3(.56,.46,.35),vec3(.24,.115,.055),smoothstep(.30,.60,m1*.6+vn(Q*.12)*.4));es=mix(es,vec3(.022,.016,.014),ch);es*=.82+.36*m2;cA=mix(cA,es,in1*deep*uSev);cA=mix(cA,vec3(.14,.018,.014),line(vn(Q*.16+vn(Q*.33)*.7),.022)*in1*deep*(1.-ch)*.8);
              float cr=line(vn(Q*.42+9.),.030);cA=mix(cA,vec3(.10,.03,.02),cr*in1*ch*.7);gh+=((vd(Q*.9).yzw*RO)*.9*.16+(vd(Q*.16).yzw*RO)*.16*1.5)*in1*deep;rgh+=mix(.05,.28,ch)*in1;}
            else if(ty<23.5){float is=smoothstep(.80,.85,vn(Q*.55+4.))*smoothstep(.55,.95,D),w=W*(1.-is)*smoothstep(0.,.35,uSev);cA=mix(cA,cA*vec3(.84,.76,.70),smoothstep(1.13,1.01,D)*(1.-W)*.8);float lu=dot(cA,vec3(.3,.5,.2));cA=mix(cA,vec3(.86,.69,.60)*(.66+.62*lu),w*.86);} // vitiligo: chalk-white with a sharp scalloped edge, normal surface, some pigment returning at the hair follicles
            else if(ty<24.5){cA=mix(cA,cA*vec3(1.,.70,.64),W*.50*(.5+m1)); // acne: blackheads, whiteheads, red papules and pustules side by side
              for(int lv=0;lv<2;lv++){float cs=lv==0?3.7:7.6;vec3 cc=vRest/cs+float(lv)*3.3,ci=floor(cc);for(int a=0;a<27;a++){vec3 c=ci+vec3(float(a%3)-1.,float((a/3)%3)-1.,float(a/9)-1.);float h=h3(c+3.);if(h<(lv==0?.58:.52))continue;vec3 o=(c-float(lv)*3.3+.25+.5*vec3(fract(h*91.),fract(h*317.),fract(h*733.)))*cs,e=vRest-o;float kd=fract(h*57.),R=lv==0?(kd<.55?.55:.80):1.5+1.3*fract(h*211.),q=length(e)/R;if(q>2.4)continue;float i1=smoothstep(1.,.80,q)*smoothstep(.10,.5,W);
                if(lv==0){if(kd<.55){cA=mix(cA,vec3(.045,.028,.020),i1*.90);gh-=e/R*smoothstep(1.7,1.,q)*smoothstep(.7,1.1,q)*.35*near*W;}else{cA=mix(cA,vec3(.88,.76,.62),i1*.70);gh-=e/R*i1*.55*near;}}
                else{cA=mix(cA,vec3(.52,.105,.085),smoothstep(2.3,.7,q)*W*.65);cA=mix(cA,vec3(.50,.085,.065),i1*.75);gh-=e/R*smoothstep(1.25,.9,q)*.80*W*near;if(kd>.45){float hd=smoothstep(.55,.36,q)*W;cA=mix(cA,vec3(.90,.80,.52),hd*.9);rgh-=.2*hd;}}}}}
            else if(ty<25.5){float in1=W,sc=smoothstep(.46,.62,m1*.45+m2*.55)*smoothstep(1.,.65,D);cA=mix(cA,mix(C,vec3(.50,.17,.12),.45)*(.78+.45*m1),in1*.78);vec4 kn=knob(Q*.75);cA=mix(cA,mix(vec3(.50,.33,.19),vec3(.76,.61,.43),kn.x),sc*.85*uSev);cA*=1.-.30*sc*smoothstep(.25,.0,kn.x);gh+=(kn.yzw*RO)*.75*.55*sc*near+(vd(Q*.9).yzw*RO)*.9*.35*in1*near;rgh+=.25*in1;} // actinic keratosis: red base, stuck-on yellowish horn
            else if(ty<26.5){float w2=W*(.55+.75*m1),sr=line(vn(vec3(dot(vRest,vec3(.8,.5,.3))*.42,dot(vRest,vec3(-.5,.8,.2))*.05,3.)),.02)*smoothstep(.45,.65,m1);cA=mix(cA,mix(cA*vec3(.98,.46,.38),vec3(.46,.12,.085),.36)*(.80+.36*m2),min(w2,1.)*.90);cA=mix(cA,vec3(.80,.62,.50),smoothstep(.60,.72,vn(vRest*1.3+vec3(0.,m1*2.,0.)))*W*.42*uSev);cA=mix(cA,vec3(.30,.030,.022),sr*W*.8*uSev); // eczema: ill-defined, dry, fine scale, thickened skin lines, scratch marks
              vec4 li=vd(RO*(vRest*.62));gh+=(li.yzw*RO)*.62*sign(li.x-.5)*smoothstep(.16,.0,abs(li.x-.5))*.9*W*near;rgh+=.16*W;}
            }
        }
        #else
        {vec4 s1=PF(9),s2=PF(10);if(uSev>0.&&(s1.a>0.||s2.y>0.)){float w=span(PF(11),vAF.z)*uSev,m1=vn(vRest*.085+4.),m2=vn(vRest*.33); // the whole part takes a sick colour, patchy as tissue is
          cA=mix(cA,s1.rgb*(.62+.45*m1+.35*m2),w*min(1.,s1.a*(.75+.5*m1)));
          if(s2.y>0.){vec4 k=knob(vRest/s2.z);gh+=k.yzw/s2.z*s2.y*.95*w;cA*=mix(1.,.80+.42*k.x,w);cA=mix(cA,vec3(.42,.27,.20)*(.7+.5*m2),smoothstep(.28,.0,k.x)*.6*w);rgh+=.30*w;matt=w;}}}
        if(uSev>0.&&t5.w>0.)for(int i=0;i<${MARKS};i++){vec4 k=uMk[i];if(k.w<=0.)continue;
          if(uMc[i].a>1999.){float T=floor(uMc[i].a/100.)-20.,m1=vn(vRest*3.1/k.w+5.),m2=vn(vRest*.42+9.),m3=vn(vRest*9./k.w),d=distance(vRest,k.xyz)/k.w+(m1-.5)*.75+(m3-.5)*.35,w;vec3 C=uMc[i].rgb;
            if(T<1.5){w=(1.-smoothstep(.55,1.,d))*uSev;cA=mix(cA,C*(.7+.6*m2),w*.65);} // tissue around a tumour
            else if(T<2.5){w=(1.-smoothstep(.72,.90,d))*uSev;float e=(1.-smoothstep(.88,1.12,d))*uSev;cA=mix(cA,vec3(.45,.07,.06),(e-w)*.75);cA=mix(cA,mix(C,C*vec3(1.75,1.6,1.45),smoothstep(.35,.7,m2)),w*.93);rgh+=.22*w;matt=max(matt,w*.8);} // dead tissue: dull, mottled, with a red rim
            else if(T<3.5){w=(1.-smoothstep(.40,1.,d))*uSev;cA=mix(cA,C*(.62+.75*m2),w*.80);cA=mix(cA,vec3(.36,.02,.03),line(vn(vRest*.45+m3*.8),.03)*w*.55);} // inflamed
            else if(T<4.5)continue; else if(T<5.5){w=(1.-smoothstep(.82,1.,d))*uSev;cA=mix(cA,C*(.6+.8*m2),w*.97);rgh-=.10*w;} // clotted blood
            else if(T<7.5){w=(1.-smoothstep(.92,1.02,d))*uSev;float o=(1.-smoothstep(.45,.58,d))*uSev;cA=mix(cA,vec3(.62,.13,.11)*(.7+.6*m2),w*.9);cA=mix(cA,mix(vec3(.80,.68,.44),vec3(.42,.12,.08),smoothstep(.55,.72,m2)),o);} // ulcer: fibrin floor, raised red edge
            else if(T<8.5){w=(1.-smoothstep(.70,.92,d))*uSev;float e=(1.-smoothstep(.90,1.12,d))*uSev;cA=mix(cA,vec3(.60,.27,.21),(e-w)*.8);cA=mix(cA,mix(vec3(.72,.42,.34),vec3(.93,.86,.72),smoothstep(.38,.56,m2)),w*.9);rgh-=.12*w;gh+=vd(vRest*.8).yzw*.55*w;} // worn joint surface: cartilage gone, bare pitted bone
            else{w=(1.-smoothstep(.60,1.,d))*uSev;cA=mix(cA,mix(C,vec3(.88,.74,.42),smoothstep(.45,.75,m2)),w*.95);rgh+=.12*w;} // fatty plaque
            mkw=max(mkw,w);continue;}
          if(uMc[i].a>999.){if(t8.y>5.5&&t8.y<6.5)continue;vec3 e=vRest-k.xyz;float g=torn(e,uMc[i].rgb,k.w,mod(uMc[i].a,100.)),R=length(e)/k.w,fw=max(length(fwidth(vRest)),.15);
            if(uMc[i].a<1099.)cA=mix(cA,vec3(.36,.035,.03),(1.-smoothstep(0.,4.5,g))*.85*(1.-smoothstep(.7,1.,R)));
            else{float br=(1.-smoothstep(.45,1.,R+(vn(vRest*.12)-.5)*.5))*uSev;cA=mix(cA,vec3(.13,.018,.045),br*.72);vec3 A=normalize(cross(uMc[i].rgb,vec3(.31,.22,1.)));float st=smoothstep(.60,.68,vn(vec3(dot(e,A)*.75,dot(e,cross(uMc[i].rgb,A))*.75,dot(e,uMc[i].rgb)*.05)));
              cA=mix(cA,mix(vec3(.012,.002,.003),vec3(.42,.10,.07),st),1.-smoothstep(-fw,fw,g));cA=mix(cA,vec3(.60,.20,.15),(smoothstep(-fw,fw,g)-smoothstep(1.2,2.6,g))*.6);rgh-=.12*br;}continue;}
          if(uMc[i].a>799.){if(t8.y>5.5&&t8.y<6.5){float hl,cr=crack(vRest-k.xyz,uMc[i].rgb,k.w,length(fwidth(vRest)),mod(uMc[i].a,100.)<.3?.45:1.,hl);cA=mix(cA,vec3(.42,.085,.06),hl*.55);cA=mix(cA,vec3(.022,.006,.005),cr);rgh+=.3*cr;}continue;}
          float w=1.-smoothstep(.45,1.,(distance(vRest,k.xyz)/k.w)+(vn(vRest*.35)-.5)*.35);cA=mix(cA,uMc[i].rgb,w*.92*uSev);mkw=max(mkw,w*uSev);}
          if(uHam.x>.5&&uSev>0.&&t8.y>15.5&&t8.y<19.5){float s=hamS(uSev),nz=vn(vRest*2.6);if(uHam.x<1.5&&t8.y>18.5){float d=decay(vRest,s,nz);cA=mix(cA,mix(vec3(1.25,1.24,1.2),mix(vec3(.30,.15,.06),vec3(.03,.016,.01),smoothstep(.35,.9,d)),smoothstep(.12,.32,s)),d*.96);rgh+=.3*d;}
            if(uHam.x<1.5&&t8.y<16.5){float a=smoothstep(.55,.75,s);cA=mix(cA,vec3(.62,.03,.03),a*.8);cA=mix(cA,vec3(.10,.07,.06)*(.7+.6*nz),smoothstep(.78,.92,s)*.92);}
            if(uHam.x>2.5&&uHam.x<3.5&&t8.y>18.5&&t5.w>0.){cA=mix(cA,vec3(.86,.68,.36),s*.45*smoothstep(uHa.y-4.,uHa.y+3.,vRest.y));rgh-=.05*s;}}
        #endif
        #endif
        #if KIND==3
          occ=mix(occ,1.,.3);{vec3 sh=vec3(.80,.62,.55);
          #ifndef NAIS
          sh=mix(sh,vec3(.88,.74,.68),hd); // the hollows of the face are not brick red
          #endif
          cA=mix(cA*sh,cA,smoothstep(.1,.85,occ));}
        #else
          cA=mix(cA*cA*vec3(.85,.62,.58)*1.1,cA,smoothstep(.05,.8,occ));
        #endif
        diffuseColor.rgb=cA;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(t1.a+rgh,.08,1.);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat=t2.a*(1.-.85*matt);\n#endif')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx),qx=dFdx(vRest),qy=dFdy(vRest);float dt=dot(dx,r1);
         vec3 gr=sign(dt)*(dot(gh,qx)*.01*r1+dot(gh,qy)*.01*r2);float mg=length(gr)/max(abs(dt),1e-12);gr*=1./(1.+mg*.9);vec3 nn=abs(dt)*normal-gr;float nl=dot(nn,nn);if(nl>1e-30)normal=nn/sqrt(nl);}`)
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n#ifdef USE_CLEARCOAT\nclearcoatNormal=normalize(mix(clearcoatNormal,normal,.6));\n#endif')
      .replace('#include <aomap_fragment>', `
        #if defined(NAIS) && KIND==3
          reflectedLight.indirectDiffuse*=vec3(1.30,1.,.80); // the sky light alone makes skin in the shade grey: her skin is warmed there
        #endif
        #if defined(IHO) && !defined(NAIS)
        {const vec3 LU=vec3(.3,.5,.2);vec3 c=max(diffuseColor.rgb,vec3(.02)),E=reflectedLight.directDiffuse/c,I=reflectedLight.indirectDiffuse/c; // the cool and the warm light from behind would paint grey and orange bands: skin takes most of their brightness, little of their tint
         reflectedLight.directDiffuse=c*mix(E,vec3(1.13,.985,.84)*dot(E,LU),.72);reflectedLight.indirectDiffuse=c*mix(I,vec3(1.09,.98,.915)*dot(I,LU),.72);reflectedLight.directSpecular=mix(reflectedLight.directSpecular,vec3(1.10,.99,.88)*dot(reflectedLight.directSpecular,LU),.8);
         #ifdef USE_CLEARCOAT
         clearcoatSpecularDirect=mix(clearcoatSpecularDirect,vec3(1.10,.99,.88)*dot(clearcoatSpecularDirect,LU),.8);
         #endif
        }
        #endif
        reflectedLight.indirectDiffuse*=occ;reflectedLight.indirectSpecular*=occ*occ*(1.-.8*gen);reflectedLight.directDiffuse*=mix(.45,1.,occ);reflectedLight.directSpecular*=occ;
        #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect*=occ;clearcoatSpecularDirect*=occ;
        #endif
        #if NUM_DIR_LIGHTS>0
        {float nl=dot(geometryNormal,directionalLights[0].direction);vec3 w=vec3(KIND==3?.17:.24,.10,.07)*t8.z;
         #if defined(IHO) && !defined(NAIS)
           w=mix(w,vec3(.50,.42,.38)*t8.z,smoothstep(1340.,1420.,vRest.y)); // on the face a red edge alone made an orange patch on the cheek, with grey beside it: a wide and nearly even passage instead
         #endif
         #if defined(NAIS) && KIND==3
           w=vec3(.14,.11,.09)*t8.z; // on the uneven surface of a scan a strong red edge breaks into patches like bruises
         #endif
         // light that has travelled under the surface reddens the edge of the shade
         reflectedLight.directDiffuse+=max((nl+w)/(1.+w)-max(nl,0.),0.)*directionalLights[0].color*diffuseColor.rgb*RECIPROCAL_PI*occ*occ;}
        #if KIND==4
        {vec3 T4=normalize(mat3(viewMatrix)*hT+normal*(st-.5)*.35),V=normalize(vViewPosition),hs=vec3(0.);for(int i=0;i<NUM_DIR_LIGHTS;i++){vec3 L=directionalLights[i].direction;float th=dot(T4,normalize(L+V)),s=sqrt(max(0.,1.-th*th)),d=smoothstep(-.1,.6,dot(geometryNormal,L));hs+=directionalLights[i].color*d*(pow(s,90.)*.035+pow(s,18.)*.10*(cA*3.));}
         reflectedLight.directSpecular=reflectedLight.directSpecular*.15+hs*occ*smoothstep(.2,.9,st)*1.3;reflectedLight.indirectSpecular*=.35;}
        #endif
        #endif`)
      .replace('#include <opaque_fragment>', `
        float fr=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        outgoingLight+=diffuseColor.rgb*fr*(KIND==3?.14:.22)*occ*(1.-gen); // on a narrow round part the bright edge would look like a white halo
        outgoingLight=mix(outgoingLight,outgoingLight*1.18+vec3(1.,.78,.5)*(.05+fr*1.1),t0.w>1.?0.:t0.w);if(t0.w>1.)outgoingLight=mix(outgoingLight,dot(outgoingLight,vec3(.3,.59,.11))*vec3(1.75,.8,.18),t0.w-1.); // over 1: a part a guided tour points at
        if(uFx.x>0.||uFx.z>0.)outgoingLight+=flowGlow(t6.x,t6.x>4.3&&t6.x<4.5?1488.-vRest.y:vAF.z,t5.w)*(1.-mkw); // the signal comes down through the brain and goes on in the cord, whose distances begin at 1488 mm
        #ifdef CUTS
        outgoingLight+=vec3(1.,.42,.16)*dedge*1.6;
        #if defined(DEEP)&&!defined(RAUHA)
        gl_FragDepth=gl_FragCoord.z;
        #endif
        #ifdef RAUHA
        if(uCut>.5&&!gl_FrontFacing&&(uCut<1.5||t8.y>15.5&&t8.y<19.5))outgoingLight=mix(cA,uB,.35)*.62;
        #else
        if(uCut>.5&&!gl_FrontFacing&&(uCut<1.5||t8.y>15.5&&t8.y<19.5)){ // the cut face: where the ray meets the plane, painted as the inside of the tissue
          vec3 rd=vW-cameraPosition;float dn=dot(rd,uPl.xyz),t=(uPl.w-dot(cameraPosition,uPl.xyz))/(abs(dn)<1e-5?-1e-5:dn);
          if(t>0.&&t<1.){vec3 X=cameraPosition+rd*t,R=vRest+(X-vW)*100.;float dp=length(X-vW)*100.;
            #ifdef DEEP
            ${ONPLANE} /* thin layers inside one another: the cut face lies on the plane itself */
            #endif
            vec3 q=R*1.15;if(t8.y>8.5&&t8.y<9.5)uB=sqrt(t1.rgb*.5);float ks=fade(q),c1=vn(q),c2=vn(R*.42+3.);vec3 cc=mix(uSev>0.?cA:t1.rgb,uB,.5); /* the colour comes from the plane alone: what the far wall looks like must not show through */
            #if KIND==1
              float fz=line(vn(R*.62),.035);cc=mix(uB,t1.rgb,.5+.3*(c1-.5)*ks);cc=mix(cc,vec3(.70,.48,.38),fz*.3);
            #elif KIND==3
              cc=mix(vec3(.80,.60,.30),vec3(.90,.74,.46),c2)*(.86+.28*c1);cc=mix(t1.rgb,cc,smoothstep(1.,2.6,dp));
            #elif KIND==0
              if(t8.y>5.5&&t8.y<6.5){float g=mix(.5,c1*.6+vn(R*2.4)*.4,ks);vec4 t3=PF(3),t4=PF(4);vec3 rl=R-t4.xyz;float rr=length(rl-t3.xyz*dot(rl,t3.xyz))/max(t6.y,1.),al=abs(dot(rl,t3.xyz))/t3.w;
                vec3 mar=mix(vec3(.52,.24,.17),vec3(.80,.58,.30),t8.w);cc=mix(mar,vec3(.86,.76,.58),.25+.65*smoothstep(.36,.58,g));cc=mix(cc,mar*(.9+.2*c1),t8.w*(1.-smoothstep(.45,.65,rr))*(1.-smoothstep(.55,.75,al)));cc=mix(vec3(.86,.78,.62),cc,smoothstep(1.2,3.5,dp));}
              else if(t8.y>8.5&&t8.y<9.5)cc=mix(vec3(.80,.62,.52),uB*uB*.7,smoothstep(.6,1.8,dp));
              else cc*=.9+.2*c1;
            #elif KIND==2
              cc=mix(cc*.92,t1.rgb*1.08,c2)*(.88+.24*mix(.5,c1,ks));if(t8.y>19.5&&t8.y<20.5){if(vAF.z<50.)cc=vec3(.84,.74,.65)*(.93+.14*c1);else{vec3 Q=RO*R;float a=fade(Q*1.5),b=fade(Q*3.4),m=(vn(Q*1.5)-.5)*1.2,k=(vn(Q*3.4)-.5)*1.1,w=max(1.-smoothstep(.05,.21,abs(m+k*.35)),.8*(1.-smoothstep(.04,.2,abs(k))));cc=mix(vec3(.27,.065,.06),vec3(.70,.40,.33),mix(.47,w,a*(.45+.55*b)))*(.9+.2*c2);}} /* erectile tissue: beams and blood spaces inside a light fibrous coat */
              else cc*=1.+.10*(vn(R*2.6)-.5)*ks; // even, finely grained
            #endif
            if(uHam.x>.5&&uHam.x<1.5&&uSev>0.){float s=hamS(uSev),nz=vn(R*2.6);
              if(t8.y>18.5){float d=decay(R,s,nz);cc=mix(cc,mix(vec3(1.3,1.29,1.24),mix(vec3(.36,.18,.07),vec3(.025,.014,.01),smoothstep(.3,.85,d)),smoothstep(.12,.32,s)),d*.97);}
              else if(t8.y>15.5&&t8.y<16.5){float h=dot(R-uHa,uHd),a=smoothstep(.52,.62,s)*(1.-smoothstep(0.,3.,h-3.5-(s-.55)*40.));cc=mix(cc,vec3(.72,.03,.03)*(.8+.4*nz),a*.9);cc=mix(cc,vec3(.10,.065,.055)*(.6+.7*nz),smoothstep(.78,.92,s)*.94);}
              float g=smoothstep(.8,1.,s)*uHe.w;if(g>.05&&(t8.y>5.5&&t8.y<6.5||t8.y>16.5&&t8.y<17.5)){float d=length(R-uHe.xyz)+(nz-.5)*.7,w=1.-smoothstep(g-.25,g+.1,d);cc=mix(cc,vec3(.42,.07,.05)*(.75+.5*vn(R*1.7)),w*.95);cc=mix(cc,vec3(.95,.86,.66),smoothstep(.45,.0,abs(d-g-.2))*.6);}} // the inflamed pocket at the tip of the root, walled off by denser bone
            outgoingLight=cc*(.50+.38*max(0.,dot(uPl.xyz,normalize(vec3(-.75,.95,1.1)))));
          }else outgoingLight=mix(cA,uB,.35)*.62;}
        #endif
        #endif
        #if KIND!=3&&KIND!=4
        if(t8.y>6.5&&t8.y<7.5){float l=dot(outgoingLight,vec3(.3,.5,.2));outgoingLight=mix(outgoingLight,l*vec3(1.10,1.,.845),.72);} // enamel scatters light: the room shows on it without its blue
        #endif
        if(!(outgoingLight.x+outgoingLight.y+outgoingLight.z>=0.))outgoingLight=cA.x+cA.y+cA.z>=0.?cA*.55:uB*.6;outgoingLight=clamp(outgoingLight,vec3(0.),vec3(6.)); // no fireflies in the averaged picture
        #if !defined(NAIS)&&KIND!=3
        if(uIlm.x>.5&&vPid>uNen.x-.5&&vPid<uNen.y+.5)outgoingLight*=mix(.04,.55,smoothstep(1503.,1490.,vRest.y)); // up in the nose it is dark
        if(uIlm.x>1.5&&abs(vRest.x)<42.&&abs(vRest.y-1465.)<32.&&vRest.z>100.)outgoingLight=(totalDiffuse+(outgoingLight-totalDiffuse)*(KIND==2?.06:mix(.10,.6,smoothstep(162.,178.,vRest.z))))*mix(.10,1.,min(1.,uIlm.x-2.+.02))*mix(.36,1.,smoothstep(146.,182.,vRest.z+.006*vRest.x*vRest.x)); // little light comes into the mouth of a face that has its skin on, and the room does not mirror in the wet tongue
        #endif
        #if !defined(NAIS)&&KIND==3
        if(uIlm.x>1.5&&abs(vRest.x)<30.&&abs(vRest.y-1453.)<11.&&vRest.z>140.){float w=smoothstep(30.,20.,abs(vRest.x))*smoothstep(11.,6.,abs(vRest.y-1453.));outgoingLight=mix(outgoingLight,totalDiffuse+(outgoingLight-totalDiffuse)*.15,w);} // the hollow under a pouting or an open lower lip: the room did mirror there as on metal
        if(uIlm.x>2.&&vReu.x>.001)outgoingLight=mix(outgoingLight,totalDiffuse+(outgoingLight-totalDiffuse)*.25,vReu.x*min(uIlm.x-2.,1.)); // nor does it mirror in the edge of a lip that turns into the mouth
        #endif
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 't' + kind + (cuts ? 'c' : '') + (deep ? 'd' : '') + (calm ? 'r' : ''); return m;
}
export function ghostMaterial() {
  const s = {uniforms:{...U}, transparent:true, depthWrite:false, defines:{CUTS:1},
    vertexShader:HEAD + '\nuniform float uFront;varying vec3 vN,vV;void main(){vec3 p,n;body(p,n);vec4 q=viewMatrix*vec4(p,1.);vN=normalMatrix*n;vV=-q.xyz;if(uFront>0.&&PT(5).x<.5)q.xyz*=1.-uFront/length(q.xyz);gl_Position=projectionMatrix*q;}', // uFront: a see-through skin is drawn this much nearer (0.1 = 1 cm), so that a bone that reaches the surface of the scan stays behind it
    fragmentShader:FHEAD + `\nvarying vec3 vN,vV;void main(){${DISC}
      vec4 g=PF(7),t5=PF(5),t6=PF(6);if(uCut<.5&&!gl_FrontFacing&&(uFx.y<=0.||t6.x<2.5||t6.x>3.5||fill(texture2D(tG,vec2(vAF.z,.5)).r,vAF.z,vRest)*uFx.y<.16))discard; /* the far side is drawn only behind the contents of the gut, so that the open end of a filled loop is not seen as a cut pipe */ float f=1.-abs(dot(normalize(vN),normalize(vV)));vec3 c=g.rgb;float a=1.-pow(1.-min(1.,pow(f,3.)*g.a+g.a*.03),2.4);a=min(a+PF(0).w*.25,1.);
      if(t6.x>2.5&&t6.x<3.5&&uFx.y>0.){vec4 q=texture2D(tG,vec2(vAF.z,.5));q.r=fill(q.r,vAF.z,vRest);float w=smoothstep(.09,.24,q.r)*uFx.y,li=.42+.85*max(0.,dot(normalize(dot(vN,vV)<0.?-vN:vN),normalize(mat3(viewMatrix)*vec3(-.75,.95,1.1))));vec3 fc=mix(vec3(.50,.78,1.),foodCol(q.b),q.a)*li;c=mix(c,mix(fc,g.rgb*.62,smoothstep(.45,1.,f)*.75),w);a=mix(a,.93,w);} // the contents fill the inside, the wall shows at the edge of each loop
      vec4 s1=PF(9),s2=PF(10),s3=PF(11);float lit=1.; if(uSev>0.||s2.w>0.){vec3 N=normalize(vN);lit=.60+.75*max(0.,dot(N,normalize(mat3(viewMatrix)*vec3(-.75,.95,1.1))))+.25*f*f;}
      if(s2.w>0.){c=mix(c,PF(1).rgb,.75)*lit;a=max(a,s2.w*(.75+.6*f));}
      if(uSev>0.&&s1.a>0.){float w=span(s3,vAF.z)*s1.a*uSev*(s3.y>s3.x?1.:1.-.8*f);c=mix(c,s1.rgb*lit,w);if(s3.y>s3.x)a=mix(a,.95,min(1.,w*1.3));else a=mix(a,a*(1.-.45*f),w);}
      if(uSev>0.&&s2.y>0.){vec4 k=knob(vRest/s2.z);float e=smoothstep(.35,.0,k.x)*uSev;c=mix(c,vec3(.93,.90,.86)*lit,e*.6);a=min(.9,a*(1.-.45*uSev*smoothstep(.2,.8,k.x))+e*.22);} // blebs with thin walls
      if(uSev>0.&&t5.w>0.)for(int i=0;i<${MARKS};i++){vec4 k=uMk[i];if(uMc[i].a>799.&&uMc[i].a<1999.||uMc[i].a>2399.&&uMc[i].a<2500.)continue;bool nw=uMc[i].a>1999.;float w=nw?(1.-smoothstep(.5,1.,distance(vRest,k.xyz)/k.w+(vn(vRest*3.1/k.w+5.)-.5)*.6))*uSev:(1.-smoothstep(.3,1.,distance(vRest,k.xyz)/k.w))*uSev;c=mix(c,uMc[i].rgb*(nw?lit:1.),w);a=mix(a,nw?.86:.78,w);}
      if(PF(8).y>11.5&&PF(8).y<12.5){vec3 L=normalize(mat3(viewMatrix)*vec3(-.62,.75,1.1)),V=normalize(vV),N=normalize(mat3(viewMatrix)*(vRest-PF(4).xyz+vec3(0.,0.,6.5)));f=1.-abs(dot(N,V));a=pow(f,4.)*.20+.012;vec3 H=normalize(L+V);vec3 s=abs(H-N*dot(H,N)),u=normalize(cross(N,vec3(0.,1.,.01)));float gx=abs(dot(H-N*dot(H,N),u)),gy=length(s);float w=(1.-smoothstep(.045,.105,gx))*(1.-smoothstep(.055,.135,gy)),t=eyeT(eyeL(vRest).x);w=max(w,exp(-gy*gy*22.)*.10);w*=smoothstep(-.1,.7,lidU(t)-eyeL(vRest).y);float sd=smoothstep(.45,.95,1.-abs(dot(V,normalize(mat3(viewMatrix)*vec3(0.,0.,1.)))));c=mix(vec3(.30,.37,.38),vec3(.78,.86,.88),smoothstep(.75,1.,f));a=max(a*.6,sd*(.34+.40*smoothstep(.80,1.,f)));c=mix(c,vec3(1.6),w);a=max(a,w*.80);} // window reflected in the wet cornea; from the side the dome bends the colour of the iris into itself
      if(PF(8).y>14.5&&PF(8).y<15.5){c=vec3(.004,.004,.005);a=.97;} // the lens seen through the iris is a black pupil
      vec3 e=flowGlow(t6.x,vAF.z,t5.w);c+=e;a=min(1.,a+max(e.r,e.b)*.6);
      gl_FragColor=vec4(c,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`};
  return new T.ShaderMaterial(s);
}
function foodDepth() { // drawn before the see-through parts: a filled loop hides the filled loops behind it
  return new T.ShaderMaterial({uniforms:{...U}, side:T.DoubleSide, transparent:true, colorWrite:false, polygonOffset:true, polygonOffsetFactor:1, polygonOffsetUnits:2, defines:{CUTS:1}, vertexShader:HEAD + '\nvoid main(){vec3 p,n;body(p,n);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fragmentShader:FHEAD + `\nvoid main(){${DISC}\n vec4 t6=PF(6);if(t6.x<2.5||t6.x>3.5||fill(texture2D(tG,vec2(vAF.z,.5)).r,vAF.z,vRest)*uFx.y<.16)discard;gl_FragColor=vec4(1.);}`});
}
export function calmDepth() {
  const m = new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking, side:T.DoubleSide}); m.defines = {RAUHA:1};
  m.onBeforeCompile = s => {share(s); s.vertexShader = vert(s.vertexShader);}; m.customProgramCacheKey = () => 'syvyys-r'; return m;
}
function depthMaterial() {
  const m = new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking, side:T.DoubleSide}); m.defines = {CUTS:1};
  m.onBeforeCompile = s => {share(s); s.vertexShader = vert(s.vertexShader).replace('#include <common>', '#include <common>'); s.fragmentShader = FHEAD + '\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', DISC);}; m.customProgramCacheKey = () => 'depth'; return m;
}
function pickMaterial(uWhat, sliced) { // the choice under the pointer follows the surfaces of the picture. sliced: the parts that a cut goes through; uBack: the insides of their far walls are drawn too
  return new T.ShaderMaterial({uniforms:{...U, uWhat, uBack:{value:1}}, side:sliced ? T.DoubleSide : T.FrontSide, defines:{CUTS:1, VALINTA:1}, blending:T.NoBlending, vertexShader:HEAD + TAAKSE + `\nvoid main(){vec3 gP,gN;body(gP,gN);gl_Position=projectionMatrix*viewMatrix*vec4(gP,1.);${sliced ? OFFSET : ''}${NEARER}${PUSH}${DEEPER}}`,
    fragmentShader:FHEAD + `\nuniform int uWhat;uniform float uBack;vec2 pk(float v){v=clamp(v,0.,1.)*65535.;float h=floor(v/256.);return vec2(h,floor(v-h*256.+.5))/255.;}
      void main(){${DISC}\n ${sliced ? `vec4 t8=PF(8);bool thin=t8.y>15.5&&t8.y<19.5;if(!gl_FrontFacing&&uBack<.5&&!thin&&!kuori)discard;${LIPCUT}
       gl_FragDepth=gl_FragCoord.z;if(thin&&!gl_FrontFacing){vec3 rd=vW-cameraPosition;float dn=dot(rd,uPl.xyz),t=(uPl.w-dot(cameraPosition,uPl.xyz))/(abs(dn)<1e-5?-1e-5:dn);if(t>0.&&t<1.){vec3 X=cameraPosition+rd*t;float dp=length(X-vW)*100.;${ONPLANE}}}` : 'if(!gl_FrontFacing&&!kuori)discard;'}
       vec3 r=(vRest+vec3(1000.,200.,1000.))/2200.;gl_FragColor=uWhat==4?vec4(pk(log2(1./gl_FragCoord.w/.05)/13.),0.,1.):uWhat==0?vec4(pk((floor(vPid+.5)+1.)/65535.),0.,1.):uWhat==1?vec4(pk(r.x),pk(r.y)):uWhat==2?vec4(pk(r.z),0.,1.):vec4(pk((floor(vPid+.5)+1.)/65535.),(abs(vRest.x)<38.&&vRest.y>676.&&vRest.y<792.&&vRest.z>(abs(vRest.x)<26.?112.:120.)||distance(vRest,vec3(0.,736.,42.))<20.?.6:0.)+(vRest.y<800.?.3:0.),1.);}`});
}
const SUN = [-.75, .95, 1.1];
const UNDER = /^(FMA18247|esinah\w+|dartos|kivespussin_valiseina|siittimen_syva_kalvo|v_dorsalis_superficialis_penis)$/;
const COVERS = new Set(['muscle', 'bone', 'lig', 'cart']); // what hides others in the table of sights (tyokalut/laskenta/nakyvat); anything else can be taken away without a change in it
export const hide = {suku:false}, bare = (p, light) => hide.suku && p.suku ? p.suku[light || p.i0 === p.i1 ? 1 : 0] : 0; // nerves and vessels of the external genitals lie last in the lists and go with their layer
export class Batch extends T.Mesh { // draws any subset of the shared index buffer in one call
  constructor(g, m, n) {super(g, m); n += n && 4096; /* room for parts drawn in pieces */ this.isBatchedMesh = true; this._multiDrawStarts = new Int32Array(n); this._multiDrawCounts = new Int32Array(n); this._multiDrawCount = 0; this._multiDrawInstances = null; this._colorsTexture = null; this.colorTexture = null; this.frustumCulled = false; this.matrixAutoUpdate = false; this.sh = {s:new Int32Array(n), c:new Int32Array(n), n:0};}
  add(p, light) {const i = this._multiDrawCount++; this._multiDrawStarts[i] = (light ? p.i1 : p.i0)*4; this._multiDrawCounts[i] = (light ? p.f1 : p.f) - bare(p, light);}
  swap() {const s = this.sh, a = this._multiDrawStarts, b = this._multiDrawCounts, c = this._multiDrawCount; this._multiDrawStarts = s.s; this._multiDrawCounts = s.c; this._multiDrawCount = s.n; s.s = a; s.c = b; s.n = c;}
  onBeforeShadow() {this.swap();} onAfterShadow() {this.swap();}
  onBeforeRender(g, s, c, geo, m) {if (this.auki && m.side === T.FrontSide) {m.side = T.DoubleSide; this.shut = m; if (m.userData.auki) m.userData.auki.value = 1;}} // auki: the insides show at the edge of a hidden area of the skin. Only for the time of the drawing and without a new program: three.js reads the side anew for every draw
  onAfterRender() {const m = this.shut; if (m) {m.side = T.FrontSide; this.shut = null; if (m.userData.auki) m.userData.auki.value = 0;}}
}

export function middle(px) { // which of 3 x 3 points of four bytes tells what is under the middle one. Where two triangles meet, a single point can slip through a surface: a middle unlike all its neighbours gives way to the part they show. An empty neighbour never wins, or nerves thinner than a point could not be hit
  const V = Array.from({length:9}, (_, i) => px[i*4]*256 + px[i*4+1]), n = V.map(v => v ? V.filter(w => w === v).length : 0); if (n[4] > 1) return 16;
  let best = 4; for (const i of [1, 3, 5, 7, 0, 2, 6, 8]) if (n[i] > n[best] && (n[i] > 2 || !V[4])) best = i; return best*4;
}

/* The box b as seen through the matrix m (with a perspective or without): left, bottom, right, top and how near its nearest point is; null when it reaches behind the eye. pad: how much is added around it */
export function outline(b, m, pad = 0) {
  const e = m.elements, o = [1e9, 1e9, -1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < 8; i++) {const x = i & 1 ? b.max.x + pad : b.min.x - pad, y = i & 2 ? b.max.y + pad : b.min.y - pad, z = i & 4 ? b.max.z + pad : b.min.z - pad, w = e[3]*x + e[7]*y + e[11]*z + e[15]; if (w <= 1e-3) return null;
    const X = (e[0]*x + e[4]*y + e[8]*z + e[12])/w, Y = (e[1]*x + e[5]*y + e[9]*z + e[13])/w, Z = (e[2]*x + e[6]*y + e[10]*z + e[14])/w; if (X < o[0]) o[0] = X; if (Y < o[1]) o[1] = Y; if (X > o[2]) o[2] = X; if (Y > o[3]) o[3] = Y; if (Z < o[4]) o[4] = Z; if (Z > o[5]) o[5] = Z;}
  return o;
}
/* What has been taken away, as seen from one place: a coarse picture of its nearest depths. A part that the table of sights calls hidden is still hidden if nothing that is gone could have stood in front of it. */
export class Gap {
  constructor(n = 32) {this.n = n; this.z = new Float32Array(n*n); this.any = false; this.m = null;}
  clear(m, pad) {this.any = false; this.all = false; this.z.fill(1e9); this.m = m; this.pad = pad;}
  span(o, k) {const f = v => Math.max(0, Math.min(this.n - 1, Math.floor((v + 1)*.5*this.n))); return [f(o[k]), f(o[k+2])];}
  add(b) {this.any = true; const o = outline(b, this.m, this.pad); if (!o) {this.all = true; return;} const [x0, x1] = this.span(o, 0), [y0, y1] = this.span(o, 1); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (o[4] < this.z[y*this.n + x]) this.z[y*this.n + x] = o[4];}
  bares(b) {if (!this.any) return false; if (this.all) return true; const o = outline(b, this.m, this.pad); if (!o) return true; const [x0, x1] = this.span(o, 0), [y0, y1] = this.span(o, 1); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.z[y*this.n + x] < o[5]) return true; return false;}
}

/* Every part as an object of one and the same form, with all the fields that anybody writes later there from the start. The files leave out what a part does not have, which made over fifty forms
   of object: the browser then has to search for every field of every part, thousands of times in each picture. What a part does not have is undefined, as before. */
class Part {
  constructor(p) {
    this.k = p.k; this.m = p.m; this.id = p.id; this.s = p.s; this.en = p.en; this.kind = p.kind; this.hot = p.hot; this.box = p.box; this.off = p.off; this.to = p.to; this.c = p.c; this.rc = p.rc; this.glass = p.glass; this.ham = p.ham; this.taso = p.taso; this.kuori = p.kuori; this.suku = p.suku; this.out = p.out;
    this.f = p.f; this.f1 = p.f1; this.i0 = p.i0; this.i1 = p.i1; this.runs = p.runs; this.runl = p.runl; this.vis = p.vis; this.lit = p.lit; this.lt = p.lt; this.sub = p.sub; this.dom = p.dom; this.rbox = p.rbox; this.near = p.near; this.e = p.e; this.n = p.n; this.l = p.l; this.d = p.d; this.r = p.r; this.v = p.v; this.x = p.x; this.g = p.g; this.o = p.o; this.b = p.b;
    this.v0 = p.v0; this.fine = p.fine; this.full = p.full; this.next = p.next; this.ax = p.ax; this.len = p.len; this.wide = p.wide; this.slim = p.slim; this.k_ = p.k_; this.k2 = p.k2; this.c3 = p.c3; this.mid = p.mid; this.lab = p.lab; this.q = p.q; this.twin = p.twin; this.trunk = p.trunk; this.lside = p.lside; this.lm = p.lm; this.aivot = p.aivot;
    this.lr = p.lr; this.lid = p.lid; this.ont = p.ont; this.lum = p.lum; this.vol = p.vol; this.mo = p.mo; this.mi = p.mi; this.lah = p.lah; this.silta = p.silta; this.vertailu = p.vertailu; this.kuopat = p.kuopat; this.auki = p.auki; this.lonkka = p.lonkka; this.korva = p.korva; for (const k in p) if (!(k in this)) this[k] = p[k];
  }
}
export const alike = L => L.map(p => new Part(p));

export class Core {
  constructor(gl, scene, man, groups, lite) { // lite: only the light meshes, for a phone that ran out of memory. 1: the skin and the eyes stay true, because the light lids would cover the eye
    this.gl = gl; this.scene = scene; this.P = man.parts; const P = this.P; let V = 0, I = 0;
    for (const p of P) {p.v0 = V; V += p.v; p.fine = p.f; if (lite && !(lite < 2 && (p.s === 'skin' || /^(Värikalvo|Sarveiskalvo|Mykiö|Kovakalvo \(s)/.test(p.n)))) {p.i0 = p.i1 = I; p.f = p.f1;} else {p.i0 = I; I += p.f; p.i1 = I;} I += p.f1;} this.q = []; this.qn = 0;
    this.lo = man.lo; this.sc = man.sc; U.uLo.value.set(...man.lo); U.uSc.value = man.sc;
    // The mesh goes straight into GPU buffers, part by part, in the layout of the files: no second copy in memory and no single huge upload.
    const c = this.c = gl.getContext(), was = c.getParameter(c.VERTEX_ARRAY_BINDING), buf = (n, t = c.ARRAY_BUFFER) => {const b = c.createBuffer(); c.bindBuffer(t, b); c.bufferData(t, n, c.STATIC_DRAW); return b;};
    c.bindVertexArray(null); this.b = {v:buf(V*16), s:buf(V*8), id:buf(V*4), ix:buf(I*4, c.ELEMENT_ARRAY_BUFFER)}; c.bindVertexArray(was); // the first binding fixes what a buffer is for
    const g = this.geo = new T.BufferGeometry(), view = (b, type, elementSize, stride) => ({isGLBufferAttribute:true, buffer:b, type, elementSize, stride, count:V, version:1}), h = view(this.b.v, c.UNSIGNED_SHORT, 2, 8), q = view(this.b.v, c.UNSIGNED_BYTE, 1, 16), w = view(this.b.s, c.UNSIGNED_BYTE, 1, 8);
    for (const [n, d, k, o] of [['pa', h, 4, 0], ['nt', q, 4, 8], ['fb', q, 4, 12], ['bi', w, 4, 0], ['bw', w, 4, 4], ['pid', view(this.b.id, c.UNSIGNED_SHORT, 2, 2), 2, 0]]) g.setAttribute(n, new T.InterleavedBufferAttribute(d, k, o));
    g.index = new T.GLBufferAttribute(this.b.ix, c.UNSIGNED_INT, 1, 4, I); g.boundingSphere = new T.Sphere(new T.Vector3(0,8,0), 50);
    this.pd = new Float32Array(P.length*COLS*4); this.tp = new T.DataTexture(this.pd, COLS, P.length, T.RGBAFormat, T.FloatType); this.tp.needsUpdate = true; U.tP.value = this.tp;
    this.bd = new Float32Array(groups*12); for (let g = 0; g < groups; g++) for (let r = 0; r < 3; r++) this.bd[g*12 + r*5] = 1;
    this.tb = new T.DataTexture(this.bd, groups*3, 1, T.RGBAFormat, T.FloatType); this.tb.needsUpdate = true; U.tB.value = this.tb; this.cd = new Float32Array(groups*4); this.tc = new T.DataTexture(this.cd, groups, 1, T.RGBAFormat, T.FloatType); this.tc.needsUpdate = true; U.tC.value = this.tc; U.uTo.value.set(-99, 0, 0, 0);
    this.gd = new Uint8Array(512*4); this.tg = new T.DataTexture(this.gd, 512, 1); this.tg.minFilter = this.tg.magFilter = T.LinearFilter; this.tg.needsUpdate = true; U.tG.value = this.tg; [U.tN.value, U.tD.value] = noiseTable();
    this.posed = false; this.triangles = 0; this.lodPx = 70; this.buried = new Set(); this.whole = false; // buried: parts wrapped inside others from every direction, skipped while the body is whole
  }
  // While the body loads, parts wait here and go to the graphics memory together, when nothing is being drawn from it: Safari copies a whole buffer
  // every time a part of it is changed during drawing, and hundreds of such copies made phones drop the page.
  hold(b, at, data) {this.q.push([b, at, data]); this.qn += data.byteLength;}
  flush() {if (!this.q.length) return; this.c.finish(); for (const [b, at, data] of this.q) this.send(b, at, data); let swap = false; for (const p of this.wait) {p.m = true; if (p.next) {Object.assign(p, p.next); p.next = null; swap = true;}} this.q = []; this.wait = []; this.qn = 0; if (swap && this.posed) this.refit();}
  send(b, at, data) {const c = this.c; c.bindBuffer(c.COPY_WRITE_BUFFER, b); c.bufferSubData(c.COPY_WRITE_BUFFER, at, data);}
  fill(p, D, buf) {this.take(p, unpack(this.job(p), D, buf, this.sc, this.lo));} // decode one part, hand it to the GPU and measure it
  job(p) {const T = p.full || p; return {k:p.k, v:p.v, v0:p.v0, o:p.o, b:p.b, end:p.b.reduce((a, b) => a + b, p.o), fine:p.fine, f1:T.f1, i0:T.i0, i1:T.i1, lite:T.f !== p.fine || T.i0 === T.i1, own:p.en === 'skin' && !LOOKS.NAIS};} // what avaus.js needs to know to open the part
  take(p, u) { // an opened part goes to the queue of the graphics card
    const {v0} = p, T = p.full ? {...p.full} : p; // T: where the figures of the true shape go; a sketch stays as it is until the new one is on the graphics card
    if (u.whole) this.skin = {raw:u.raw, sk:u.sk, k:p.k, ix:u.whole}; this.hold(this.b.v, v0*16, u.raw); this.hold(this.b.s, v0*8, u.sk); this.hold(this.b.id, v0*4, this.deepen(p, u.id)); for (const a of u.ix) {if (a.runs) T[a.first ? 'runs' : 'runl'] = a.runs; this.hold(this.b.ix, a.at*4, a.x);}
    if (p.full) {p.next = T; p.full = null;} this.place(p, u.m);
  }
  sketch(p, D, buf, o, v, f, b) { // the first, light shape of a part: it borrows the place of the light mesh
    const raw = new Uint8Array(v*16), sk = new Uint8Array(v*8), x = new Uint32Array(f), {v0} = p; D.decodeVertexBuffer(raw, v, 16, buf.subarray(o, o += b[0])); D.decodeVertexBuffer(sk, v, 8, buf.subarray(o, o += b[1])); D.decodeIndexBuffer(new Uint8Array(x.buffer), f, 4, buf.subarray(o, o + b[2])); for (let i = 0; i < f; i++) x[i] += v0;
    this.hold(this.b.v, v0*16, raw); this.hold(this.b.s, v0*8, sk); this.hold(this.b.id, v0*4, new Uint16Array(v*2).map((_, i) => i & 1 ? 0 : p.k)); this.hold(this.b.ix, p.i1*4, x); p.full = {f:p.f, f1:p.f1, i0:p.i0, i1:p.i1, suku:p.suku}; p.f = p.f1 = f; p.i0 = p.i1; p.suku = null; this.measure(p, raw, sk, v);
  }
  deep(b) { // syva.muoto.json: a bit for each point of the body, 1 when nothing sees it in the scanned pose; before the bits the number of parts and the points of each, so that a part whose shape has changed without the file is left as it is
    const n = new DataView(b), N = n.getUint32(0, true), at = new Map(), bits = new Uint8Array(b, 4 + N*4); let o = 0; for (let k = 0; k < N; k++) {const v = n.getUint32(4 + k*4, true); at.set(k, [o, v]); o += v;} this.syva = {at, bits};
  }
  deepen(p, id) {const a = this.syva?.at.get(p.k), d = p.s === 'skin' || p.s === 'fat' ? 0 : p.s === 'muscle' ? 15 : 30; if (!a || a[1] !== p.v || !d) return id; const {bits} = this.syva; for (let i = 0, o = a[0]; i < p.v; i++, o++) id[i*2+1] = bits[o >> 3] >> (o & 7) & 1 ? d : 0; return id;} // mm
  measure(p, raw, sk, v) {this.place(p, gauge(raw, sk, v, this.sc, this.lo));}
  place(p, m) { // the measures of a part (avaus.js) as the objects the page works with
    const V = a => new T.Vector3(...a), box = new T.Box3(); p.sub = m.sub.map(([g, ...a]) => {const b = new T.Box3(new T.Vector3(a[0], a[1], a[2]), new T.Vector3(a[3], a[4], a[5])); box.union(b); return {g, c:b.getCenter(new T.Vector3()), h:b.getSize(new T.Vector3()).multiplyScalar(.5)};}); p.dom = m.dom;
    p.rbox = box.clone(); p.box = box; p.rc = V(m.c); p.c = V(m.c); p.near = V(m.near); /* the point of the part itself closest to its middle: a curved or two-piece part is not at its middle */ p.ax = V(m.ax); p.len = m.len; p.wide = m.wide; p.slim = m.slim; p.off = new T.Vector3(); p.to = new T.Vector3(); p.hot = 0; (this.wait ||= []).push(p);
  }
  pieces(p, to, f, light, u) { // adds the stretches of p that the frustum touches and the cut u leaves, returns the number of indices
    const R = light ? p.runl : p.runs, at = light ? p.i1 : p.i0, all = (light ? p.f1 : p.f) - bare(p, light), N = Math.ceil(all/RUN), x = p.off.x, y = p.off.y, z = p.off.z, m = .02 + (this.bulge || 0) + (U.uElo.value ? .3 : 0), S = to._multiDrawStarts, C = to._multiDrawCounts; if (to._multiDrawCount + N > S.length) {to.add(p, light); return all;} let sum = 0, was = -9;
    for (let r = 0; r < N; r++) {const o = r*6; let inside = true; for (let i = 0; i < 4 && inside; i++) {const P = f.planes[i], n = P.normal; if (((n.x > 0 ? R[o+3] : R[o]) + x)*n.x + ((n.y > 0 ? R[o+4] : R[o+1]) + y)*n.y + ((n.z > 0 ? R[o+5] : R[o+2]) + z)*n.z + P.constant < -m) inside = false;} if (!inside || u && ((u.x > 0 ? R[o] : R[o+3]) + x)*u.x + ((u.y > 0 ? R[o+1] : R[o+4]) + y)*u.y + ((u.z > 0 ? R[o+2] : R[o+5]) + z)*u.z - u.w > m) continue;
      const n = Math.min(RUN, all - r*RUN); if (was === r - 1) C[to._multiDrawCount - 1] += n; else {const i = to._multiDrawCount++; S[i] = (at + r*RUN)*4; C[i] = n;} was = r; sum += n;}
    return sum;
  }
  put(p, col, a, b, c, d) {const o = (p.k*COLS + col)*4, t = this.pd; t[o] = a; t[o+1] = b; t[o+2] = c; if (d !== undefined) t[o+3] = d; this.tp.needsUpdate = true;}
  edge(e) { // e: {lo, hi, own}: of the parts own, those that go past these heights fade away there; null: none
    if (e === this.edged) return; this.edged = e; let any = 0; for (const p of this.P) {const on = e && p.rbox && e.own.has(p.k) && (p.rbox.min.y*100 < e.lo - 14 || p.rbox.max.y*100 > e.hi + 14) ? 1 : 0; any |= on; this.put(p, 12, on && e.lo, on && e.hi, on);} U.uRaj.value.x = any;
  }
  span(p) {const o = (p.k*COLS + 12)*4; return this.pd[o+2] ? [this.pd[o]*.01, this.pd[o+1]*.01] : null;} // the heights between which the part shows, in the scale of the scene
  set1(p, col, i, v) {if (col === 5 && i === 2 && v) this.elo = true; const o = (p.k*COLS + col)*4 + i; v = Math.fround(v); if (this.pd[o] === v) return; this.pd[o] = v; this.tp.needsUpdate = true;}
  start() { // the batches that draw it
    const g = this.geo;
    const N = this.P.length, dm = depthMaterial(), dr = calmDepth(); this.solid = [];
    for (let k = 0; k < KINDS; k++) {const b = new Batch(g, tissue(k, false, false, true), N); b.calm = b.material; b.plain = tissue(k, false); b.dm = dm; b.dr = dr; b.customDepthMaterial = dm; b.castShadow = b.receiveShadow = true; b.visible = false; b.renderOrder = [0, -1, 0, -2, 0][k]; /* skin, then muscles: what they cover is never shaded */ this.solid.push(b); this.scene.add(b);}
    this.ghost = new Batch(g, ghostMaterial(), N); this.ghost.renderOrder = 5; this.ghost.visible = false; this.scene.add(this.ghost);
    const gh = this.ghost, fd = this.food = new Batch(g, foodDepth(), 0); fd._multiDrawStarts = gh._multiDrawStarts; fd._multiDrawCounts = gh._multiDrawCounts; Object.defineProperty(fd, '_multiDrawCount', {get:() => gh._multiDrawCount}); fd.renderOrder = 4; fd.visible = false; this.scene.add(fd);
    const what = {value:0}; this.pickB = new Batch(g, pickMaterial(what), N); this.pickC = new Batch(g, pickMaterial(what, true), N); this.pickS = new T.Scene(); this.pickS.add(this.pickB, this.pickC); this.unseen = new Set(); /* parts that are on but were left out of the last picture */ this.rt = new T.WebGLRenderTarget(3, 3); this.px = new Uint8Array(36);
  }
  async warm(cam, say) { // the surfaces are compiled one at a time before the first picture; all at once was too much for a phone
    for (const [n, b] of [...this.solid.map((b, k) => ['pinta ' + (k + 1), b]), ['läpikuultava', this.ghost]]) {say(n); await this.gl.compileAsync(b, cam, this.scene); for (const p of this.gl.info.programs) p.getUniforms(); /* waits until it is truly ready */ b.visible = true; (this.okay ||= new WeakMap()).set(b.material, b.material.version); await new Promise(r => setTimeout(r));}
  }
  cuts(on) {for (const b of this.solid) {b.fade = on;}} // on: a layer is fading in or out
  slices() { // surfaces for the parts that a cut plane really goes through; the rest keep the light ones, where what is hidden is never shaded
    return this.sl ||= [0, 1, 2, 3, 4, 5].map(k => {const s = this.solid[k%5], b = new Batch(this.geo, tissue(s.plain.defines.KIND, true, k > 4, true), this.P.length); b.calm = b.material; b.deep = k > 4; b.dm = b.dr = s.dm; b.customDepthMaterial = s.dm; b.castShadow = b.receiveShadow = true; b.renderOrder = 1; b.visible = false; this.scene.add(b); return b;});
  }
  // Two sets of surfaces: the lean one of a healthy body and the full one with diseases, age and body composition. The full one is made when it is first needed, or in the background.
  sick(k) {const z = v => !v.x && !v.y && !v.z && !v.w, a = U.uAge2.value, l = U.uKal.value; return U.uSev.value > 0 || !z(U.uAge.value) || a.x !== 0 || a.z !== 0 || U.uKeh.value.x > .5 || l.x !== 0 || l.y !== 0 || l.z !== 0 || U.uHam.value.x > 0 || U.uHou.value > 1.5 && k !== 3;}
  surf(b, k) {return this.sick(k) ? b.fade ? b.cutm ||= tissue(b.plain.defines.KIND, true, false) : b.plain ||= tissue(b.calm.defines.KIND, true, b.deep) : b.fade ? b.cutr ||= tissue(b.plain.defines.KIND, true, false, true) : b.calm;}
  ahead(cam) { // are the surfaces of the next picture ready? If not, they are made one at a time beside the page
    const ok = this.okay; if (!ok) return true; if (this.making) return false; const W = [], see = (b, k) => {const m = this.surf(b, k); if (ok.get(m) !== m.version) W.push(m);}; this.solid.forEach(see); if (U.uCut.value > .5 && !this.solid[0].fade) this.slices().forEach((b, k) => see(b, k%5)); if (!W.length) return true;
    let done = false; const end = () => {if (done) return; done = true; this.making = false; for (const m of W) ok.set(m, m.version);}; this.making = true; setTimeout(end, 4000); (async () => {for (const m of W) {const o = new Batch(this.geo, m, 1); o.castShadow = o.receiveShadow = true; await this.link(o, cam, this.scene);}})().then(end, end); return false;
  }
  async link(o, cam, scene, to = null) { // makes the program of o for drawing into `to`, and reads its list of uniforms, which would otherwise stop the first picture
    const g = this.gl, was = g.getRenderTarget(); g.setRenderTarget(to); const p = g.compileAsync(o, cam, scene); g.setRenderTarget(was); await p; await new Promise(r => setTimeout(r)); g.properties.get(o.material).currentProgram?.getUniforms(); await new Promise(r => setTimeout(r));
  }
  look(b, k) { // picks the surface of batch b, kind k; a cut or a fading layer needs the variant that can leave something out
    const m = this.surf(b, k); if (b.material !== m) b.material = m; b.auki = this.aukko && (k === 2 || k === 3); /* fat and skin */ b.customDepthMaterial = m === b.calm && !U.uCut.value && !U.uRaj.value.x && k !== 4 && !(k === 3 && U.uHou.value) && !b.auki ? b.dr : b.dm;
  }
  async rest(cam) { // the full surfaces, one at a time while nothing is waiting for them
    for (const [b, k] of [...this.solid.map((b, k) => [b, k]), ...(this.sl || []).map((b, k) => [b, k%5])]) {
      const o = new Batch(this.geo, b.plain ||= tissue(b.calm.defines.KIND, true, b.deep), 1); o.castShadow = o.receiveShadow = true; await this.gl.compileAsync(o, cam, this.scene); await new Promise(r => setTimeout(r, 200));}
  }
  side(p, b) { // 0 the plane goes through the part, 1 it stays whole, 2 it is cut away
    const u = U.uPl.value, layered = this.pd[(p.k*COLS + 8)*4 + 1]; if (U.uCut.value > 1.5 && this.ehja?.has(p.k)) return 1; if (U.uCut.value > 1.5) return layered > 15.5 && layered < 19.5 ? 0 : 1; if (p.en === 'skin') return 0;
    const c = (b.min.x + b.max.x)*u.x + (b.min.y + b.max.y)*u.y + (b.min.z + b.max.z)*u.z, h = (b.max.x - b.min.x)*Math.abs(u.x) + (b.max.y - b.min.y)*Math.abs(u.y) + (b.max.z - b.min.z)*Math.abs(u.z), d = c*.5 - u.w, r = h*.5 + .1; return d - r > 0 ? 2 : d + r < 0 ? 1 : 0;
  }
  aged(p, a) { // change of the normals with age for skin part p, four signed bytes per vertex
    const h = Math.ceil(p.v/512), d = new Uint8Array(512*h*4); d.set(a.subarray(0, p.v*4)); const t = new T.DataTexture(d, 512, h); t.needsUpdate = true; U.tA.value = t; U.uAn.value.set(p.v0, a.length === p.v*4 ? 1 : 0);
  }
  contacts(k) { // what the body rests on (painauma.js), or null
    const o = U.uTo.value; if (!k) {o.set(-99, 0, 0, 0); return;} const L = k.lv, d = this.cd, S = .01; if (k.top > -1e8) {for (let i = 0; i < d.length; i += 4) {const a = L[i+1]; d[i] = L[i]; d[i+1] = a; d[i+2] = L[i+2]*a; d[i+3] = -L[i+3]*a;} this.tc.needsUpdate = true;}
    k.rods.slice(0, 2).forEach((r, i) => {U.uRo.value[i*2].set(r.p[0]*S, r.p[2]*S, -r.p[1]*S, Math.round(r.r) + r.a*S); U.uRo.value[i*2+1].set(r.ax[0], r.ax[2], -r.ax[1], r.l);});
    const b = k.box; if (b) {U.uBx.value[0].set(b.c[0]*S, b.c[2]*S, -b.c[1]*S, b.r); U.uBx.value[1].set(b.s[0], b.s[2], b.s[1], 0); U.uBx.value[2].set(Math.cos(b.yaw), Math.sin(b.yaw), 0, 0);} o.set(k.top > -1e8 ? k.top*S : -99, Math.min(2, k.rods.length), b ? 1 : 0, b ? b.a : 0);
  }
  bones(G) { // z-up millimetres -> y-up decimetres
    const d = this.bd, k = turns(G); U.uKie.value.set(...k); this.kie = k.map(v => .7*(1 - Math.cos(v/2))); /* dm: how far soft tissue may go outside the boxes that the bones carry */ for (let g = 0, o = 0; g < G.length; g++, o += 12) {const m = G[g];
      d[o] = m[0]; d[o+1] = m[2]; d[o+2] = -m[1]; d[o+3] = m[3]*.01; d[o+4] = m[8]; d[o+5] = m[10]; d[o+6] = -m[9]; d[o+7] = m[11]*.01; d[o+8] = -m[4]; d[o+9] = -m[6]; d[o+10] = m[5]; d[o+11] = -m[7]*.01;}
    this.tb.needsUpdate = true; this.posed = true; this.refit();
  }
  xf(g, v, w = 1) {const d = this.bd, o = g*12, {x,y,z} = v; v.x = d[o]*x + d[o+1]*y + d[o+2]*z + d[o+3]*w; v.y = d[o+4]*x + d[o+5]*y + d[o+6]*z + d[o+7]*w; v.z = d[o+8]*x + d[o+9]*y + d[o+10]*z + d[o+11]*w; return v;}
  refit() { // posed boxes and centres
    const d = this.bd, A = Math.abs; for (const p of this.P) {if (!p.m) continue; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (const s of p.sub) {const o = s.g*12, c = s.c, h = s.h, a = d[o], b = d[o+1], e = d[o+2], f = d[o+4], g = d[o+5], i = d[o+6], j = d[o+8], k = d[o+9], l = d[o+10];
        const x = a*c.x + b*c.y + e*c.z + d[o+3], y = f*c.x + g*c.y + i*c.z + d[o+7], z = j*c.x + k*c.y + l*c.z + d[o+11], X = A(a)*h.x + A(b)*h.y + A(e)*h.z, Y = A(f)*h.x + A(g)*h.y + A(i)*h.z, Z = A(j)*h.x + A(k)*h.y + A(l)*h.z;
        if (x - X < x0) x0 = x - X; if (y - Y < y0) y0 = y - Y; if (z - Z < z0) z0 = z - Z; if (x + X > x1) x1 = x + X; if (y + Y > y1) y1 = y + Y; if (z + Z > z1) z1 = z + Z;}
      const b = p.sub.length > 1 ? Math.max(0, ...p.sub.map(s => s.g === 13 ? this.kie[0] : s.g === 39 ? this.kie[1] : 0)) : 0; p.box.min.set(x0 - b, y0 - b, z0 - b); p.box.max.set(x1 + b, y1 + b, z1 + b); this.xf(p.dom, p.c.copy(p.rc));}
  }
  // Where each part of the whole body can be seen from (nakyvat.py): bits for 192 directions, worked out beforehand. err: distance of the light mesh from the fine one in 0.01 mm.
  sights(o) {
    if (!o) return; const bytes = t => {const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b;}, n = o.n, dir = new Float32Array(n*3);
    for (let i = 0; i < n; i++) {const z = 1 - (2*i + 1)/n, a = i*2.399963229728653, r = Math.sqrt(1 - z*z); dir[i*3] = r*Math.cos(a); dir[i*3+1] = z; dir[i*3+2] = -r*Math.sin(a);} this.seen = {n, a:bytes(o.a), b:bytes(o.b), c:bytes(o.c), dir, w:n/8, err:o.virhe.map(v => v*.01), parts:o.osia};
    for (const p of this.P) if (p.k < o.osia && (p.fine ?? p.f) !== o.f[p.k]) {for (const t of [this.seen.a, this.seen.b, this.seen.c]) t.fill(255, p.k*n/8, (p.k + 1)*n/8); this.seen.err[p.k] = 9;} // a mesh changed after the table was made: always drawn, always fine
  }
  without(L) {L = L.filter(p => COVERS.has(p.s)); if (L.length !== this.away?.length || L.some((p, i) => p !== this.away[i])) {this.away = L; this.was = null;} return true;} // parts that hide others but have been taken away: what they may have hidden is drawn again
  gaps(m, pad, eye, light, cutE, cutL, sun) { // what is gone from the way of the eye and of the light: the parts taken away, and in a cut the half that is cut off
    const G = this.gapE ||= new Gap(), H = this.gapL ||= new Gap(), M = this.sm ||= new T.Matrix4(), b = this.gb ||= new T.Box3(), u = U.uPl.value; G.clear(m, pad);
    const z = new T.Vector3(...sun).normalize(), x = new T.Vector3(z.y, -z.x, 0); if (x.lengthSq() < .01) x.set(1, 0, 0).addScaledVector(z, -z.x); x.normalize(); const y = z.clone().cross(x), k = 1/14, c = new T.Vector3(0, 8, 0); M.set(x.x*k, x.y*k, x.z*k, -x.dot(c)*k, y.x*k, y.y*k, y.z*k, -y.dot(c)*k, -z.x*k, -z.y*k, -z.z*k, z.dot(c)*k, 0, 0, 0, 1); H.clear(M, pad);
    const put = p => {b.copy(p.box).translate(p.off); if (eye) G.add(b); if (light) H.add(b);}; for (const p of this.away || []) put(p); if (!cutE && !cutL) return;
    const n = [u.x, u.y, u.z], a = n.findIndex(v => Math.abs(v) > .9999); for (const p of this.P) {if (!p.m || !COVERS.has(p.s)) continue; b.copy(p.box).translate(p.off); const w = this.side(p, b); if (w === 1) continue; if (!w && a >= 0) {const q = 'xyz'[a], at = u.w/n[a]; if (n[a] > 0) b.min[q] = Math.min(b.max[q], Math.max(b.min[q], at)); else b.max[q] = Math.max(b.min[q], Math.min(b.max[q], at));} if (eye && cutE) G.add(b); if (light && cutL) H.add(b);}
  }
  open(cam, f) { // is the table good here: a whole body in the scanned pose, and nothing behind the camera that could stand between
    const e = cam.matrixWorld.elements, q = cam.position, x = this.bk ||= new T.Vector3(); x.set(-e[8], -e[9], -e[10]); // the way it looks
    const u = Math.abs(x.x), v = Math.abs(x.y), w = Math.abs(x.z), P = f.planes; for (const p of this.P) {if (!p.m || p.s === 'skin') continue; const a = p.box.min, b = p.box.max; if ((((a.x + b.x)*.5 - q.x)*x.x + ((a.y + b.y)*.5 - q.y)*x.y + ((a.z + b.z)*.5 - q.z)*x.z) - ((b.x - a.x)*u + (b.y - a.y)*v + (b.z - a.z)*w)*.5 > 0) continue;
      let back = true; for (let i = 0; i < 4 && back; i++) {const n = P[i].normal, low = (n.x > 0 ? a.x : b.x)*n.x + (n.y > 0 ? a.y : b.y)*n.y + (n.z > 0 ? a.z : b.z)*n.z + P[i].constant; if (low > 0) back = false;} if (back) return false;} // the picture carried on through the eye, backwards
    return true;
  }
  faces(p, x, y, z, r) { // can p be seen from the way (x, y, z)? r: its radius, which widens the way of looking; 0 for the light
    if (r || U.uElo.value) return this.scan(p, x, y, z, r); const S = this.seen; if (p.k >= S.parts) return true; // the light on a body in the scanned pose stays the same from picture to picture: each part is looked up once for each direction of the light
    let M = this.sunny; if (M?.S !== S || M.x !== x || M.y !== y || M.z !== z) M = this.sunny = {S, x, y, z, a:new Int8Array(S.parts)}; return (M.a[p.k] ||= this.scan(p, x, y, z, 0) ? 1 : -1) > 0;
  }
  scan(p, x, y, z, r) {
    const S = this.seen; if (p.k >= S.parts) return true; const D = Math.sqrt(x*x + y*y + z*z); if (D <= r) return true; const still = !U.uElo.value, a = Math.asin(r/D) + (still ? r ? .24 : .15 : .42); if (a > 3) return true;
    if (!still) {const m = this.bd, o = p.dom*12, X = m[o]*x + m[o+4]*y + m[o+8]*z, Y = m[o+1]*x + m[o+5]*y + m[o+9]*z; z = m[o+2]*x + m[o+6]*y + m[o+10]*z; x = X; y = Y;} // seen from the bone that carries it
    const lim = Math.cos(a)*D, d = S.dir, b = still ? S.a : this.quick ? S.c : S.b, w = S.w, o = p.k*w, H = r ? this.hintE ||= new Uint8Array(S.parts) : this.hintL ||= new Uint8Array(S.parts), t = H[p.k], T = t*3; if (b[o + (t >> 3)] >> (t & 7) & 1 && d[T]*x + d[T+1]*y + d[T+2]*z > lim) return true; // the direction that showed it in the last picture nearly always shows it again: the answer is the same whichever is met first
    for (let j = 0; j < w; j++) for (let v = b[o + j]; v; v &= v - 1) {const n = j*8 + 31 - Math.clz32(v & -v), i = n*3; if (d[i]*x + d[i+1]*y + d[i+2]*z > lim) {H[p.k] = n; return true;}} return false; // only the bits that are set
  }
  get aukko() {const a = U.uAlu.value; return !!(a.x || a.y || a.z || a.w);} // is an area of the skin or the fat hidden, or on its way?
  bared(p) {const a = U.uAlu.value, m = a.x | a.z; return !!m && !!(ulottuu(p) & m);} // does the part reach an area whose skin is hidden?
  lens(p, b, cut) {return !!p.glass && !!cut && /^Mykiö/.test(p.n) && this.side(p, b) === 0;} // a lens that the cut goes through is solid
  // choose what to draw: st(p) -> 0 hidden, 1 see-through, 2 solid. Off-screen parts are skipped, small ones use the light mesh.
  gather(cam, st, fading) {
    U.uRest.value = this.posed ? 0 : 1; U.uElo.value = this.elo || this.ilme || this.posed || U.uBr.value || U.uLev.value.z || U.uHb.value.x || U.uHb.value.y || U.uTau.value.w || U.uFx.value.y || U.uAir.value.x || U.uAir.value.y || U.uAir.value.z ? 1 : 0; const f = this.fr ||= new T.Frustum(), m = this.mm ||= new T.Matrix4(), b = new T.Box3(), k = innerHeight*this.gl.getPixelRatio()/(2*Math.tan(cam.fov*Math.PI/360)); f.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const il = this.ilme /* what an expression moves or bares (ilmeet.js): the table of sights does not know it, and the light meshes are too rough for it */, table = !il && !!this.seen && this.packed && !this.bulge && U.uCut.value < 1.5, w = U.uPl.value, lit = table, see = table && this.open(cam, f), tol = this.lodPx/50, sun = this.sun || SUN, fresh = !(lit && !U.uCut.value && this.quick && this.was === this.quick), turn = this.turn = (this.turn + 1 | 0) & 7; this.was = lit && this.quick; /* while a movement plays, a fourth of the parts (an eighth for the light) is looked at in each picture */
    const cut = U.uCut.value > .5 && !this.solid[0].fade ? this.slices() : null; this.solid.forEach((b, k) => this.look(b, k)); if (cut) cut.forEach((b, k) => this.look(b, k%5)); for (const s of this.solid) s._multiDrawCount = s.sh.n = 0; for (const s of this.sl || []) {s._multiDrawCount = s.sh.n = 0; s.visible = !!cut;} this.ghost._multiDrawCount = 0; this.ghost.material.side = cut || U.uFx.value.y > 0 ? T.DoubleSide : T.FrontSide; /* a cut skin keeps its whole outline */ this.fatCut?.clear(!!cut); this.food.visible = U.uFx.value.y > 0 && !this.fasting; let tri = 0, n = 0; const L = this.L ||= [], E = this.E ||= []; const skip = this.whole && this.buried.size && !this.P.some(p => p.m && p.s !== 'skin' && p.box.containsPoint(cam.position)) ? this.buried : null;
    if (see || lit) this.gaps(m, .06 + (U.uElo.value ? .3 : 0), see, lit, cut && !(w.x*cam.position.x + w.y*cam.position.y + w.z*cam.position.z < w.w - .02) /* seen from the side that is left, a cut bares nothing: what was taken away lies behind the plane */, !!cut, sun);
    this.pickB.auki = this.aukko; const kv = this.strands; if (kv) {kv.un.uKv.value.set(0, 0, 0); this.kp = [];}
    const unseen = this.unseen; unseen.clear(); const Sk = this.P.find(p => p.en === 'skin'), skinned = !!Sk?.m && st(Sk) === 2, pl = U.uPl.value, kept = skinned && !!cut && U.uCut.value < 1.5 && pl.x*cam.position.x + pl.y*cam.position.y + pl.z*cam.position.z < pl.w + .02 /* the camera is on the side that is left: the cut face is not seen */, whole = skinned && (!cut || kept); U.uHuu.value = -9; {const i = whole && !cut && !this.posed ? this.P.findIndex(p => p.id === 'nenaontelo_L' && !this.bared(p)) : -1; U.uNen.value.set(i < 0 ? -9 : i, i < 0 ? -9 : i + 1);} /* the two sides follow each other */
    const Z = this.Z ||= new Float64Array(this.P.length); for (let pi = 0; pi < this.P.length; pi++) {const p = this.P[pi];
      if (!p.m || skip?.has(p.k)) continue; if (kept && !(this.aukko && this.bared(p)) && p.id.startsWith('hammas_') && p.hot < .45 && p.off.distanceToSquared(Sk.off) < 1e-4) {unseen.add(p); continue;} /* teeth would show in the slit of the mouth */ if (skinned && p.en === 'labial part of mouth' && p.hot < .45 && p.off.distanceToSquared(Sk.off) < 1e-4) {if (whole) {unseen.add(p); continue;} if (U.uCut.value < 1.5) U.uHuu.value = p.k;} if (whole && UNDER.test(p.id) && !this.bared(p) && p.hot < .45 && p.off.distanceToSquared(Sk.off) < 1e-4) {unseen.add(p); continue;} /* thin layers less than two millimetres under the skin: the light meshes of the two would cross */ /* the skin has the shape of the lips and is painted as them; the part itself shows when it is chosen, taken apart, cut or without skin */ if ((p.en === 'cerebrospinal fluid' || p.en === 'cranial dura mater') && this.P.some(q => q.m && q.taso === 105 && st(q))) {unseen.add(p); continue;} /* the fluid fills the skull as one body: it shows in the cut face only, or it would hide the brain */ const s = st(p) || (fading(p) ? 2 : 0); if (!s) continue; b.copy(p.box).translate(p.off); if (this.bulge) b.expandByScalar(this.bulge); const lens = s === 2 && this.lens(p, b, cut), solid = s === 2 && (!p.glass || lens); /* a lens the plane cuts through shows its cut face */ if (kv && s === 2 && (p.kind === 4 || p.en === 'skin' && !U.uKar.value)) {const u = this.strands.un, i = p.en === 'skin' ? 2 : /brow/.test(p.en) ? 1 : 0; u.uKv.value.setComponent(i, 1); if (i < 2) {this.kp[i] = p; continue;} this.kp[2] = p;}
      let to = solid ? this.solid[p.kind] : this.ghost; if (cut) {const w = this.side(p, b); if (w === 2 || !w && p.en === 'falx cerebri' && Math.abs(U.uPl.value.x) > .9) {unseen.add(p); continue;} /* a cut along the midline goes beside the falx, or it would hide the brain */ if (solid && !w) {const l = this.pd[(p.k*COLS + 8)*4 + 1]; to = cut[l > 15.5 && l < 19.5 ? 5 : p.kind];}}
      if (solid && (!lit || (fresh || (p.k + turn & 7) === 0 ? p.lit = this.faces(p, sun[0], sun[1], sun[2], 0) || this.gapL.bares(b) : p.lit))) {const h = to.sh, t = il?.has(p); h.s[h.n] = (t ? p.i0 : p.i1)*4; h.c[h.n++] = (t ? p.f : p.f1) - bare(p, !t);}
      if (!f.intersectsBox(b)) continue; const c = b.getCenter(m.v ||= new T.Vector3()), r = b.min.distanceTo(b.max)*.5; if (see && !p.hot && !(fresh || (p.k + turn & 3) === 0 || p.vis === undefined ? p.vis = this.faces(p, cam.position.x - c.x, cam.position.y - c.y, cam.position.z - c.z, r) || this.gapE.bares(b) : p.vis)) continue; if (!see) p.vis = undefined;
      const d = Math.max(.05, c.distanceTo(cam.position) - r*.6); if (this.tiny && r*k/d < this.tiny && !p.hot) continue; /* smaller than a dot while the view moves */ const e = E[n] ||= {}, err = this.seen?.err[p.k]; Z[n] = Math.round(d*65536)*8192 + n; e.p = p; e.to = to; // err: how far the light mesh is from the fine one, mm
      if (err >= 0) {const px = err*k*.01/Math.max(.05, b.distanceToPoint(cam.position)); p.lt = px < tol*(p.lt ? 1.15 : .9);} else p.lt = false; if (!(err >= 0)) p.lt = r*k/d*Math.sqrt(9e3/p.f) < this.lodPx*(p.ham === undefined ? 2 : .5); if (il?.has(p)) p.lt = false;
      L[n++] = e;
    }
    L.length = n;
    const near = Z.subarray(0, n).sort(); for (let i = 0; i < near.length; i++) {const {p, to} = L[near[i]%8192], light = p.lt; /* nearest first: the place in the list rides in the low bits */ let n = light ? p.f1 : p.f; if ((light ? p.runl : p.runs) && !this.posed) n = this.pieces(p, to, f, light, cut && U.uCut.value < 1.5 && cut.includes(to) ? U.uPl.value : null); else to.add(p, light); if (cut && this.fatCut) this.fatCut.add(p, light, cut.includes(to)); tri += n/3;}
    if (kv) tri += this.comb(cam, f, b);
    this.triangles = tri; this.shown = L.length;
  }
  comb(cam, f, b) { // hair: how many strands are worth drawing from here
    const {mesh, un} = this.strands, S = this.P.find(p => p.en === 'skin'), px = un.uPxm.value = 200*Math.tan(cam.fov*Math.PI/360)/(innerHeight*this.gl.getPixelRatio()); let tri = 0;
    this.kp.forEach((p, i) => {const o = un.uKo.value[i]; o.set(p.off.x - S.off.x, p.off.y - S.off.y, p.off.z - S.off.z, 0); un.uKh.value.x = this.pd[p.k*COLS*4 + 3];});
    const o = this.kb ||= [], kb2 = this.kb2 ||= new T.Box3(), kw = (this.kw ||= new T.Vector3()).copy(un.uKo.value[1]), pl = U.uPl.value, cut = U.uCut.value > .5, pad = .5 + (this.bulge || 0) + (this.posed && this.kie ? Math.max(...this.kie) : 0), hq = un.uHq.value = this.calmHair || 1; /* pad: the length of a hair, and how far soft tissue gives way */
    for (const m of mesh) {
      const i = m.kind, on = i === 1 ? un.uKv.value.z + un.uKv.value.y : un.uKv.value.x, q = i === 1 ? S : this.kp[0]; m.visible = false; if (!on || !q) continue; /* 2: the short hair of the sideburns and round the ears */
      bounds(m.sub, this.posed ? this.bd : null, o); b.min.set(o[0], o[1], o[2]); b.max.set(o[3], o[4], o[5]); b.expandByScalar(pad).translate(q.off); if (i === 1 && kw.lengthSq() > 1e-6) {kb2.copy(b).translate(kw); b.union(kb2);} /* the brows may lie apart from the skin */ if (!f.intersectsBox(b)) continue;
      if (cut && (pl.x > 0 ? b.min.x : b.max.x)*pl.x + (pl.y > 0 ? b.min.y : b.max.y)*pl.y + (pl.z > 0 ? b.min.z : b.max.z)*pl.z > pl.w) continue; // on the side that is cut away
      const d = Math.max(.2, b.distanceToPoint(cam.position)), k = Math.min(hq, i ? Math.max(.25, m.wide*4/(d*px)) : m.wide*1.6/(d*px*.45)), n = upTo(m.ord, k); if (!n) continue; m.visible = true; m.geometry.instanceCount = n; tri += n*m.geometry.index.count/3;
    }
    return tri;
  }
  pick(cam, x, y, ok, rest) { // the clear parts of the eye are found only where nothing is seen through them. An area of the skin that is just coming back or going away counts as there or gone at once: the change moves on only with the pictures, and on a slow device a press went through the skin for seconds
    const a = U.uAlu.value, r = U.uAluR.value, [z, w, rx, ry] = [a.z, a.w, r.x, r.y]; a.z = a.w = 0; if (!a.x) r.set(0, 0); const d = U.uDis.value; U.uDis.value = d.map(() => 0); // the same for a whole layer that is coming back
    try {return this.under(cam, x, y, ok, rest, false) || this.under(cam, x, y, ok, rest, true);} finally {a.z = z; a.w = w; r.set(rx, ry); U.uDis.value = d;}
  }
  depth(cam, x, y, ok) {return this.under(cam, x, y, ok, 'far', false)?.far || 0;} // how far in front of the camera the surface under this point is, as it is now: also bent, cut or pulled apart
  async within(cam, r, ok, own) { // where in the rectangle r of the screen do the external genitals and the anus show, with what is in front of them taken into account? The light meshes on a small picture of their own; the answer comes a picture or two later, so that nothing waits. own: the numbers of the parts, and of the skin
    const n = 48, B = this.pickB, C = this.pickC, cut = U.uCut.value > .5, b = new T.Box3(), f = new T.Frustum(), c = this.wc ||= new T.PerspectiveCamera(); c.copy(cam); const v = cam.view, ox = v?.enabled ? v.offsetX : 0, oy = v?.enabled ? v.offsetY : 0; c.setViewOffset(innerWidth, innerHeight, ox + r.l, oy + r.t, r.w, r.h); c.updateMatrixWorld(); f.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); B._multiDrawCount = C._multiDrawCount = 0;
    for (const p of this.P) if (p.m && !p.glass && !this.unseen.has(p) && ok(p)) {b.copy(p.box).translate(p.off); if (this.bulge) b.expandByScalar(this.bulge); if (f.intersectsBox(b)) (cut && !this.side(p, b) ? C : B).add(p, true);}
    const g = this.gl, t = this.wrt ||= new T.WebGLRenderTarget(n, n), px = this.wpx ||= new Uint8Array(n*n*4), was = g.getRenderTarget(), au = g.shadowMap.autoUpdate; B.material.uniforms.uWhat.value = 3; g.shadowMap.autoUpdate = false; g.setRenderTarget(t); g.setClearColor(0, 0); g.clear(); g.render(this.pickS, c); g.setRenderTarget(was); g.shadowMap.autoUpdate = au; B._multiDrawCount = C._multiDrawCount = 0;
    const x = g.getContext(), read = g.readRenderTargetPixelsAsync(t, 0, 0, n, n, px); x.bindBuffer(x.PIXEL_PACK_BUFFER, null); /* three.js leaves its buffer bound while it waits, and a tap on the body could not read its own point */ await read; const L = []; for (let i = 0; i < n*n; i++) {const k = px[i*4]*256 + px[i*4+1] - 1, q = px[i*4+2]; if (k === own.skin ? q > 140 : own.parts.has(k) && (q > 60 && q < 100 || q > 200)) L.push([(i%n + .5)/n, 1 - (Math.floor(i/n) + .5)/n]);} return L;
  }
  under(cam, x, y, ok, rest, clear) { // what the picture shows under the pointer: the same parts, sides, meshes and depths as in gather(), also for bent, cut or exploded bodies
    const ray = this.ray ||= new T.Raycaster(), b = new T.Box3(), B = this.pickB, C = this.pickC, cut = U.uCut.value > .5; ray.setFromCamera({x:x/innerWidth*2-1, y:1-y/innerHeight*2}, cam); B._multiDrawCount = C._multiDrawCount = 0;
    for (const p of this.P) if (p.m && !this.unseen.has(p) && (clear ? p.glass : true) && ok(p) && ray.ray.intersectsBox(b.copy(p.box).translate(p.off).expandByScalar(.06 + (this.bulge || 0)))) {b.copy(p.box).translate(p.off); if (this.bulge) b.expandByScalar(this.bulge); if (!clear && p.glass && !this.lens(p, b, cut)) continue; (cut && !this.side(p, b) ? C : B).add(p, p.lt);} if (!B._multiDrawCount && !C._multiDrawCount) return null;
    const c = this.pc ||= new T.PerspectiveCamera(); c.copy(cam); const v = cam.view, ox = v?.enabled ? v.offsetX : 0, oy = v?.enabled ? v.offsetY : 0; c.setViewOffset(innerWidth, innerHeight, ox + x - 1, oy + y - 1, 3, 3);
    const g = this.gl, au = g.shadowMap.autoUpdate, rd = w => {B.material.uniforms.uWhat.value = w; g.setRenderTarget(this.rt); g.setClearColor(0, 0); g.clear(); g.render(this.pickS, c); g.readRenderTargetPixels(this.rt, 0, 0, 3, 3, this.px); g.setRenderTarget(null); return this.px;};
    rd(0); const at = middle(this.px), k = this.px[at]*256 + this.px[at+1] - 1; g.shadowMap.autoUpdate = au; if (!this.P[k]) return null; const o = {p:this.P[k], ray:ray.ray.clone()};
    if (rest === 'far') {const a = rd(4); g.shadowMap.autoUpdate = au; o.far = .05*2**((a[at]*256 + a[at+1])/65535*13); return o;}
    if (rest) {const a = rd(1).slice(at, at + 4), d = rd(2).slice(at, at + 4), u = (h, l) => (h*256 + l)/65535*2200; const X = u(a[0], a[1]) - 1000, Y = u(a[2], a[3]) - 200, Z = u(d[0], d[1]) - 1000; o.rest = [X, -Z, Y];} // back to z-up millimetres
    return o;
  }
}

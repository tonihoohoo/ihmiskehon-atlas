/* Hammaspala: a lower first molar cut in two in its socket, for three.js (WebGL2). 1 unit = 1 mm, x mesial, y towards the crown, z out of the cut.
   The shapes come ready made from data/hammas.muoto.json (tyokalut/hammas): the outer form, the dentine and the pulp are those of the measured tooth of the body, the rest is built round them.
   The cut face is one plane painted from distance fields, so that the borders stay sharp at any distance. Real size and what is drawn:
     enamel 1-2 mm, cementum 0.06-0.6, ligament 0.15-0.25 mm   -> as they are
     enamel prism 0.005 mm, dentinal tubule 0.002-0.004 mm     -> lines 0.02-0.11 mm apart, the finer ones come out near by
     striae of Retzius 0.025-0.15 mm apart                     -> 0.15
     odontoblast layer some 0.05 mm                            -> 0.1       predentine 0.02 mm -> 0.06
     vessels and nerves of the pulp                            -> widened for legibility */
import {whole} from './muoto.js';

// every structure that can be picked, and the solid it is a part of: 1 enamel, 2 dentine, 3 pulp, 4 cementum, 5 ligament, 6 bone, 7 gum
export const IDS = [['', 0], ['kiille', 1], ['hammasluu', 2], ['esihammasluu', 2], ['ydin', 3], ['odontoblastit', 3], ['juurikanava', 3], ['juurenkarki', 3], ['sementti', 4], ['juurikalvo', 5], ['kuoppaluu', 6], ['hohkaluu', 6], ['tiivisluu', 6], ['hermokanava', 6], ['ien', 7], ['ienepiteeli', 7], ['ienuurre', 7], ['kiinnitysepiteeli', 7], ['valtimo', 0], ['laskimo', 0], ['hermo', 0]];
const ID = Object.fromEntries(IDS.map(([n], i) => [n, i])), INSIDE = {esihammasluu:'hammasluu', odontoblastit:'ydin'}, SHEET = {kiille:'kiille', hammasluu:'hammasluu', ydin:'ydin', sementti:'sementti', juurikalvo:'juurikalvo', ien:'ien'}; // INSIDE: painted on a larger one, hidden with it
const BASE = [.2, 5.9, 4], PULL = [[0, 0, 0], [-8, 5, 9], [-8, 0, 9], [-16, 0, 12], [-2, 0, 5], [3, 0, 1], [9, 0, -4], [9, 4, -7]]; // the middle of the block to the origin, and how far each solid moves when the block is pulled apart
const THIN = ['kiinnitysepiteeli', 'juurikalvo', 'sementti', 'esihammasluu', 'odontoblastit', 'ienepiteeli'];

const C = h => 'vec3(' + [1, 3, 5].map(i => {const c = parseInt(h.substr(i, 2), 16)/255; return (c < .04045 ? c/12.92 : ((c + .055)/1.055)**2.4).toFixed(4);}) + ')'; // '#rrggbb' -> linear GLSL colour
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], nor = a => {const l = Math.hypot(...a) || 1; return a.map(v => v/l);}, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* the file: length and text of the head, then fields and surfaces as differences of 16-bit numbers */
export function read(buf) {
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n, {nx, ny, nz} = H;
  const field = (at, i, w, h, s) => {const d = new Int16Array(buf, o + at + i*w*h*2, w*h), f = new Float32Array(w*h); for (let a = 0; a < w; a++) {let v = 0; for (let b = 0; b < h; b++) f[b*w + a] = (v = (v + d[a*h + b]) << 16 >> 16)/s;} return f;}; // rows of x, y upwards
  const F = H.sc.map((s, i) => field(H.f, i, nx, ny, s)), S = Array.from({length:6}, (_, i) => {const f = new Float32Array(ny*nz), d = new Int16Array(buf, o + H.s + i*ny*nz*2, ny*nz); for (let y = 0; y < ny; y++) {let v = 0; for (let z = 0; z < nz; z++) f[y*nz + z] = (v = (v + d[y*nz + z]) << 16 >> 16)/500;} return f;});
  const M = H.mesh.map(([id, v, f, a, b, c]) => {const p = new Float32Array(v*3), q = new Float32Array(v*3), ix = new Uint32Array(f), P = new Int16Array(buf, o + a, v*3), N = new Int8Array(buf, o + b, v*3), I = new Int16Array(buf, o + c, f); for (let k = 0; k < 3; k++) {let s = 0; for (let i = 0; i < v; i++) {s = (s + P[k*v + i]) << 16 >> 16; p[i*3 + k] = s/1000; q[i*3 + k] = N[k*v + i]/127;} s = 0; for (let i = 0; i < f/3; i++) {s = (s + I[k*f/3 + i]) & 65535; ix[i*3 + k] = s;}} return {id, p, n:q, ix};});
  return {H, F, S, M};
}
let bytes = null; const data = () => bytes ||= whole('data/hammas.bin').then(read).catch(e => {bytes = null; throw e;});

/* What there is at a place of the cut. The shader below holds the same rules. */
export function region(D, x, y) {
  const {H, F} = D, u = clamp((x - H.x)/H.h, 0, H.nx - 1.001), v = clamp((y - H.y)/H.h, 0, H.ny - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j*H.nx + i, g = k => {const f = F[k]; return (f[o]*(1 - a) + f[o+1]*a)*(1 - b) + (f[o+H.nx]*(1 - a) + f[o+H.nx+1]*a)*b;};
  if (x < H.x || y < H.y || x > H.x + (H.nx - 1)*H.h || y > H.y + (H.ny - 1)*H.h) return ''; const [W, T, N, P, B, G, L, Q] = [0, 1, 2, 3, 4, 5, 6, 7].map(g), up = y - (H.cej[0]*x + H.cej[1]*H.z + H.cej[2]);
  if (P < 0 && T < .06) return y < (x < .8 ? -12.1 : -10.4) ? 'juurenkarki' : P > -.1 ? 'odontoblastit' : y < -3.3 ? 'juurikanava' : 'ydin';
  if (W < 0) return T > 0 ? 'kiille' : N > 0 && up < .05 ? 'sementti' : P < .07 ? 'esihammasluu' : 'hammasluu';
  if (L < 0 && up < -1.55) return 'juurikalvo'; if (B < 0) return Q < 0 && L > 0 ? 'hermokanava' : L < .32 || Q < .22 ? 'kuoppaluu' : B > -1.5 ? 'tiivisluu' : 'hohkaluu';
  return G > 0 ? '' : up > .42 && W < .42 ? 'ienuurre' : up > -.62 && W < .16 ? 'kiinnitysepiteeli' : G > -.3 ? 'ienepiteeli' : 'ien';
}

/* tileable noise: soft noise, walls of cells, distance to the middle of a cell, tone of a cell */
function noise(T) {
  const N = 256, K = 16, d = new Uint8Array(N*N*4); let s = 9; const r = () => {s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296;};
  const oct = [4, 8, 16, 32, 64].map(p => [p, Float32Array.from({length:p*p}, r)]), cell = Array.from({length:K*K}, () => [r(), r(), r()]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let v = 0, k = .5; for (const [p, g] of oct) {const x = i/N*p, y = j/N*p, a = x | 0, b = y | 0; let u = x - a, w = y - b; u *= u*(3 - 2*u); w *= w*(3 - 2*w); const A = (a + 1)%p, B = (b + 1)%p; v += k*((g[b*p + a]*(1 - u) + g[b*p + A]*u)*(1 - w) + (g[B*p + a]*(1 - u) + g[B*p + A]*u)*w); k *= .5;}
    const cx = i/N*K, cy = j/N*K, a = cx | 0, b = cy | 0; let d1 = 9, d2 = 9, id = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {const c = cell[(b + q + K)%K*K + (a + p + K)%K], e = Math.hypot(a + p + .1 + .8*c[0] - cx, b + q + .1 + .8*c[1] - cy); if (e < d1) {d2 = d1; d1 = e; id = c[2];} else if (e < d2) d2 = e;}
    d.set([v/.97*255, Math.min(1, d2 - d1)*255, Math.min(1, d1)*255, id*255], (j*N + i)*4);
  }
  const t = new T.DataTexture(d, N, N); Object.assign(t, {wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping, magFilter:T.LinearFilter, minFilter:T.LinearMipmapLinearFilter, generateMipmaps:true, anisotropy:4, needsUpdate:true}); return t;
}
const twice = (f, w, h) => { // a field at double density through a smooth curve, so that the borders do not show the steps of the grid
  const W = 2*w - 1, H = 2*h - 1, a = new Float32Array(W*h), o = new Float32Array(W*H), m = (g, n, i, at) => (9*(g(at + i) + g(at + Math.min(n - 1, i + 1))) - g(at + Math.max(0, i - 1)) - g(at + Math.min(n - 1, i + 2)))/16;
  for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) a[y*W + x] = x & 1 ? m(i => f[i], w, x >> 1, y*w) : f[y*w + (x >> 1)]; for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) o[y*W + x] = y & 1 ? m(i => a[i*W + x], h, y >> 1, 0) : a[(y >> 1)*W + x]; return o;
};
function pack(T, L, w, h, half) {const n = w*h, d = half ? new Uint16Array(n*4) : new Float32Array(n*4); L.forEach((f, c) => {for (let i = 0; i < n; i++) d[i*4 + c] = half ? T.DataUtils.toHalfFloat(f[i]) : f[i];}); const t = new T.DataTexture(d, w, h, T.RGBAFormat, half ? T.HalfFloatType : T.FloatType); t.magFilter = t.minFilter = half ? T.LinearFilter : T.NearestFilter; t.needsUpdate = true; return t;}

/* ---------- shaders ---------- */
const COMMON = `uniform vec3 uOff[8]; uniform float uSt[${IDS.length}],uSel; varying vec3 vP,vN; varying float vId,vS;`;
const FRAG = (H, W2, H2) => `
uniform highp sampler2D uF0,uF1,uS,uSide; uniform sampler2D uNo; uniform mat3 normalMatrix;
vec4 no(vec2 p){return texture2D(uNo,p);}
float ce(vec2 p){return ${H.cej[0].toFixed(5)}*p.x+(${(H.cej[1]*H.z + H.cej[2]).toFixed(5)});}
vec2 at(vec2 p){return ((p-vec2(${H.x.toFixed(4)},${H.y.toFixed(4)}))/${(H.h/2).toFixed(4)}+.5)/vec2(${W2}.,${H2}.);}
// the ways of tubules and prisms: a jump in the way is not smoothed over
vec4 way(vec2 p){vec2 g=(p-vec2(${H.x.toFixed(4)},${H.y.toFixed(4)}))/${H.h.toFixed(4)},i=floor(g),f=g-i; ivec2 k=ivec2(i),m=ivec2(${H.nx - 2},${H.ny - 2}); k=clamp(k,ivec2(0),m); vec4 a=texelFetch(uS,k,0),b=texelFetch(uS,k+ivec2(1,0),0),c=texelFetch(uS,k+ivec2(0,1),0),d=texelFetch(uS,k+ivec2(1,1),0),r=f.x+f.y<.5?a:f.x>f.y?(f.y<.5?b:d):(f.x<.5?c:d);
  vec4 o=vec4(${H.ymp[0]}.,1e4,${H.ymp[1]}.,1e4); a=r+mod(a-r+o*.5,o)-o*.5; b=r+mod(b-r+o*.5,o)-o*.5; c=r+mod(c-r+o*.5,o)-o*.5; d=r+mod(d-r+o*.5,o)-o*.5; // the way round the tooth closes on itself
  b=mix(b,r,step(vec4(.9,2.,.9,2.),abs(b-r))); c=mix(c,r,step(vec4(.9,2.,.9,2.),abs(c-r))); d=mix(d,r,step(vec4(.9,2.,.9,2.),abs(d-r))); a=mix(a,r,step(vec4(.9,2.,.9,2.),abs(a-r))); return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float mm; // size of a pixel
float wd(float x){float w=fwidth(x); return w<1e3?w:1.;} // beside a border the neighbour may have no value
// lines f to a millimetre, 0-1, which melt into their mean when they are too fine for the picture
float ln(float s,float f){float x=s*f,w=wd(x); return mix(.5+.5*cos(6.2832*x),.5,smoothstep(.22,.55,w));}
// the same, but the lines divide where they run apart, as the tubules do
float fork(float s,float f){float g=min(wd(s)/max(mm,1e-5)*.75,99.),k=clamp(-log2(max(g,1e-3)),-2.,3.),l=floor(k),p=f*exp2(l),w=g*mm*p; return g>8.?.5:mix(mix(.5+.5*cos(6.2832*s*p),.5,smoothstep(.22,.55,w)),mix(.5+.5*cos(12.5664*s*p),.5,smoothstep(.22,.55,w*2.)),smoothstep(.3,.7,k-l));}
float thin(float s,float f,float k){float x=s*f,w=wd(x),d=abs(fract(x)-.5)*2.; return mix(smoothstep(1.-k,1.,d),k*.5,smoothstep(.25,.6,w));}
float near(float s){return 1.-smoothstep(s*.25,s*.6,mm);} // 1 when things of this size can be seen
void spongy(vec2 q,inout vec3 col,inout float h,inout float ao,inout float wet){ // plates of bone round spaces full of marrow
  vec2 w=(vec2(no(q*.05).r,no(q*.05+.37).r)-.5)*1.4; vec4 a=no((q+w)*vec2(.066,.058)),b=no((q+w)*.026+.3); float t=min(a.g*1.25+.0,b.g*2.2),k=.17+.12*no(q*.09+.6).r,e=max(.02,mm*.09),bo=smoothstep(k+e,k-e,t);
  float dp=smoothstep(k,k+.42,t),fat=no(q*.46).g,n=no(q*.21).r; vec3 mar=mix(${C('#7d2116')},${C('#c9682f')},smoothstep(.35,.7,n)); float fc=smoothstep(.04,.3,fat); mar=mix(mar,mix(${C('#c98a3a')},${C('#ecc06a')},mix(.6,fc,near(.1))),smoothstep(.36,.56,n+.05)*.8);
  vec3 bn=mix(${C('#cfae7c')},${C('#f3e2bd')},smoothstep(k,k*.15,t)*.7+.3*n); float la=thin(t+n*.1,14.,.3)*near(.05); bn*=1.-.13*la; float lac=smoothstep(.16,.05,no(q*.75).b)*near(.05); bn=mix(bn,${C('#8a5f38')},lac*.5);
  col=mix(mar,bn,bo); ao=mix(mix(1.,.62,smoothstep(k+.22,k,t))*mix(.9,1.,dp),1.,bo); h=mix(-.10*smoothstep(0.,.25,t-k)+.004*fc*near(.12),.0,bo); wet=mix(1.,.25,bo);
}
void dense(vec2 q,inout vec3 col,inout float h){ // compact bone: rings of lamellae round the canals of the vessels
  vec4 a=no(q*.115); float r=a.b,c=smoothstep(.12,.07,r); col=mix(${C('#dcc196')},${C('#f2e1be')},a.a*.55+.45*no(q*.2).r); float rg=thin(r,17.,.35)*near(.07); col*=1.-.13*rg; col*=1.-.22*smoothstep(.09,.0,a.g)*near(.2);
  float lac=smoothstep(.17,.06,no(q*.7+.2).b)*near(.05); col=mix(col,${C('#8d6540')},lac*.45); col=mix(col,${C('#8f2a1e')},c*.85); h=-.03*c+.002*rg;}
void gum(vec2 q,float g,float w,float up,inout vec3 col,inout float h,inout float wet,inout float sid){
  float n=no(q*.13).r,pg=no(vec2(q.x+q.y*.8,3.)*vec2(.17,.1)).r,th=.2+.17*smoothstep(.25,.8,.5+.5*sin(6.2832*(q.x+q.y)*2.7+6.*pg)),e=max(.01,mm);
  float dd=-g; vec2 b=(q+vec2(n,no(q*.1+.4).r)*.8)*vec2(.11,.5); float f1=no(b).r,f2=no(vec2(b.y*.6,b.x*2.2)+.2).r; vec3 c1=mix(${C('#c9756c')},${C('#f3c3b3')},smoothstep(.3,.72,f1)*.7+.3*f2); c1*=1.-.16*ln(q.y*1.1+f1*1.3+q.x*.25,7.)*near(.12);
  float ca=smoothstep(.13,.06,no(q*.19+.7).b); c1=mix(c1,${C('#a52a25')},ca*.6);
  float E=smoothstep(th+e,th-e,dd); vec4 cz=no(q*.95); vec3 c2=mix(${C('#a94a5c')},${C('#e79a9c')},smoothstep(th,.02,dd)); c2=mix(c2,c2*.72,smoothstep(.12,.02,cz.g)*near(.045)); c2=mix(c2,${C('#6d2c52')},smoothstep(.3,.16,cz.b)*near(.045)*smoothstep(.03,.1,dd)*.7);
  c2=mix(c2,${C('#f6d3c4')},smoothstep(.055,.03,dd)*.75); c2*=1.-.3*smoothstep(.035,.0,abs(dd-th))*near(.08); col=mix(c1,c2,E); h=mix(.02*f1,.012*cz.g,E); wet=mix(.75,.9,E); if(E>.5||dd<.3)sid=${ID.ienepiteeli}.;
  float je=.15*smoothstep(-.62,.3,up); if(w<.42&&up>.42){sid=${ID.ienuurre}.;} else if(w<je+.01&&up>-.62&&up<=.42){sid=${ID.kiinnitysepiteeli}.; col=mix(${C('#8e4a6e')},${C('#d99aa8')},cz.r*.6+.4*w/je); col=mix(col,${C('#5b2a55')},smoothstep(.3,.16,cz.b)*near(.045)*.6);}
}`;
const CUT = H => `
  vec2 p=vP.xy; vec4 a=texture2D(uF0,at(p)),b=texture2D(uF1,at(p)); float W=a.x,D=a.z,P=a.w,B=b.x,G=b.y,L=b.z,Q=b.w,up=p.y-ce(p),so=0.; vec4 s=way(p); vec4 n=no(p*.09); mm=length(vec2(fwidth(p.x),fwidth(p.y)))*.7;
  float T=a.y+.012*(ln(s.z,5.5)-.5)*step(0.,up); // the border of enamel and dentine is scalloped
  if(P<0.&&T<.06)discard;
  if(W<0.){
    if(T>0.){so=1.; sid=${ID.kiille}.; float th=T/(T-W+1e-4),z=s.z+.05*sin(T*9.+s.z*2.)+.03*sin(T*23.),pr=ln(z,11.),pf=ln(z+.01*sin(T*60.),52.),re=thin(s.w+.03*n.r,6.6,.42),rf=thin(s.w,33.,.4)*near(.03),hs=smoothstep(.8,.3,th)*(.5+.5*sin(z*8.5+3.*sin(T*2.6)));
      col=mix(${C('#f6ead0')},${C('#fbfaf6')},smoothstep(0.,.45,th)); col=mix(col,${C('#eef3f6')},smoothstep(.55,1.,th)*.6); col*=1.05-.06*(1.-pr)-.06*(1.-pf)*near(.03); col=mix(col,${C('#a98253')},(re*.24+rf*.1)*smoothstep(.02,.2,T)); col*=.93+.12*hs;
      float tu=smoothstep(.56,.8,no(vec2(s.z*.9,T*.35+.1)).r)*smoothstep(.34,.0,T); col=mix(col,${C('#7b5a35')},tu*.55); col=mix(col,${C('#b58d57')},smoothstep(max(.03,mm*1.4),0.,T)*.75); h=.0022*pr*near(.1)+.0008*pf*near(.025); rough=.2; wet=1.; ao=mix(.88,1.,smoothstep(0.,.05,-W)); glow=col*.05;}
    else if(D>0.&&up<.05){so=4.; sid=${ID.sementti}.; float tc=D-T,ce=smoothstep(.16,.3,tc); vec4 c=no(p*.85); col=mix(${C('#b98a52')},${C('#dcb780')},n.r*.6+.4*D/(tc+.001)); col*=1.-.2*thin(T+.02*n.r,13.,.35)*near(.08); col*=1.-.1*ln(s.z,17.)*near(.06); float la=smoothstep(.2,.1,c.b)*ce*step(.45,c.a); col=mix(col,${C('#5e3d22')},la*.75); h=-.01*la; rough=.5; wet=.35; col*=1.-.3*smoothstep(max(.02,mm),0.,min(-T,D));}
    else {so=2.; sid=${ID.hammasluu}.; float cr=smoothstep(-1.,1.5,up),u=s.y,z=s.x+cr*.42*sin(u*6.2832)+.05*sin(u*26.+s.x*1.3)+.012*sin(u*90.),t1=fork(z,8.),t2=fork(z+.008*n.r,41.);
      col=mix(${C('#d9a65c')},${C('#efd3a0')},smoothstep(.0,.75,u)); col*=.95+.1*n.r; col*=1.-.17*(1.-t1)*(1.-.35*u)-.15*(1.-t2)*near(.045); col*=1.-.1*thin(u+.02*n.r,7.,.25); col=mix(col,${C('#c08a48')},.35*smoothstep(.05,.0,abs(P-.42))*smoothstep(-6.,-1.,p.y));
      col=mix(col,${C('#f4dfb4')},smoothstep(-.16,-.05,D)*.55*cr); float ig=smoothstep(.2,.08,no(p*.62).g)*smoothstep(.5,.68,no(p*.12+.3).r)*smoothstep(-.5,-.3,D)*smoothstep(-.12,-.22,D)*cr; col=mix(col,${C('#8a5a2c')},ig*.6);
      float to=smoothstep(.36,.12,no(p*.8).b)*smoothstep(-.17,-.1,D)*smoothstep(.0,-.03,D)*(1.-cr); col=mix(col,${C('#6d4522')},to*.75); h=.004*t1*near(.12)+.0015*t2*near(.03); rough=.42; wet=.45;
      if(P<.07){sid=${ID.esihammasluu}.; col=mix(${C('#f4cdb0')},${C('#f7dcc0')},t2);} col=mix(col,${C('#a4713a')},smoothstep(max(.025,mm),0.,abs(P-.07))*.5); ao=mix(.72,1.,smoothstep(.0,.22,P));}
  } else if(L<0.&&up<-1.55){so=5.; sid=${ID.juurikalvo}.; float wp=T-L,v=clamp(T/wp,0.,1.),e=.12,sg=clamp((way(p+vec2(0.,e)).z-way(p-vec2(0.,e)).z)/(2.*e),-1.,1.),q=-up,sl=mix(-.9,mix(0.,1.35,smoothstep(3.4,4.6,q)),smoothstep(1.7,2.7,q)); float z=s.z-sg*sl*wp*(v-.5)+.02*sin(v*9.+s.z*7.),f=ln(z,8.),g=ln(z,34.);
      col=mix(${C('#a8483e')},${C('#f0c2a4')},smoothstep(.12,.75,f)*.85+.15*g); float ve=smoothstep(.17,.09,no(vec2(s.z*.13,.5+v*.06)).b); col=mix(col,${C('#8e1d1a')},ve*.8*smoothstep(.2,.4,v)*smoothstep(.95,.7,v)); h=.006*f*near(.12)+.0015*g*near(.03); rough=.45; wet=.5; ao=mix(.7,1.,smoothstep(0.,.05,min(T,-L)));}
  else if(B<0.){so=6.; float sp=0.; if(Q<0.&&L>0.)discard; dense(p,col,h); sid=${ID.tiivisluu}.; rough=.55; wet=.25; float d=min(L-.32,Q-.22); d=min(d,-B-1.5+.9*(n.r-.5)); d+=.12*(no(p*.2).r-.5);
      if(d>0.){vec3 c=col; float hh=h,o=1.,w=.25; spongy(p,c,hh,o,w); float k=smoothstep(0.,.1,d); col=mix(col,c,k); h=mix(h,hh,k); ao=mix(1.,o,k); wet=mix(wet,w,k); sid=${ID.hohkaluu}.;}
      if(L<.32||Q<.22){sid=${ID.kuoppaluu}.; float m=min(L,Q+.1); col=mix(col,${C('#f8ecd0')},.6*smoothstep(.32,.1,m)); col*=1.-.13*thin(m,11.,.3)*near(.07); col*=1.-.12*ln(s.z,14.)*near(.06)*step(L,.2);} ao*=mix(.6,1.,smoothstep(0.,.12,min(L,Q)));}
  else if(G<0.){so=7.; sid=${ID.ien}.; gum(p,G,W,up,col,h,wet,sid); rough=.36; ao=mix(.6,1.,smoothstep(0.,.1,W));}
  else discard;
  if(vS>.5&&abs(vS-so)>.5)discard;`;
const PULP = `
  vec2 p=vP.xy; vec4 a=texture2D(uF0,at(p)); float P=-a.w,up=p.y-ce(p); if(P<-.004||a.y>.06)discard; vec4 s=way(p),n=no(p*.17); mm=length(vec2(fwidth(p.x),fwidth(p.y)))*.7; vec4 c=no(p*.62); so=3.;
  sid=p.y<(p.x<.8?-12.1:-10.4)?${ID.juurenkarki}.:P<.1?${ID.odontoblastit}.:p.y<-3.3?${ID.juurikanava}.:${ID.ydin}.;
  float f=ln(p.y*.9+p.x*.2+n.r*2.6,5.); col=mix(${C('#a83e3c')},${C('#e59a88')},n.r*.65+.35*f); col=mix(col,${C('#6b2440')},smoothstep(.2,.08,c.b)*step(.35,c.a)*near(.06)*.6);
  col=mix(col,col*.82+${C('#7b3352')}*.18,smoothstep(.42,.3,P)*smoothstep(.17,.2,P)*(.4+.6*step(c.b,.28))); col=mix(col,${C('#eeb3a4')},smoothstep(.19,.165,P)*.7);
  float od=smoothstep(.108,.098,P),pa=ln(s.x+.004*c.r,19.),nu=smoothstep(.022,.008,abs(P-.075+.012*(c.a-.5)))*smoothstep(.35,.75,pa); vec3 o=mix(${C('#94405c')},${C('#e2a0a6')},pa); o=mix(o,${C('#4d1c4c')},nu*near(.06)); col=mix(col,o,od); h=.004*pa*od*near(.05)+.02*n.r; rough=.4; wet=.45; ao=mix(.62,1.,smoothstep(.0,.3,P)); glow=col*vec3(.05,.015,.012);`;
const SIDE = H => `
  bool low=vN.y<-.5; vec2 q=low?vP.xz:vP.zy; vec4 f=texture2D(uSide,vec2(vP.x>0.?.5:0.,0.)+vec2(((max(vP.z,${(H.z0 + H.h).toFixed(4)})-(${H.z0.toFixed(4)}))/${H.h.toFixed(4)}+.5)/${2*H.nz}.,((vP.y-(${H.y.toFixed(4)}))/${H.h.toFixed(4)}+.5)/${H.ny}.)); if(low)f.z=9.; mm=length(fwidth(q))*.7; float B=f.x,G=f.y,Q=f.z; q+=low?vec2(3.,7.):vec2(11.,0.);
  if(B<0.){so=6.; if(Q<0.)discard; dense(q,col,h); sid=${ID.tiivisluu}.; rough=.55; wet=.25; float d=min(Q-.22,-B-1.5+.9*(no(q*.09).r-.5)); if(d>0.){vec3 c=col; float hh=h,o=1.,w=.25; spongy(q,c,hh,o,w); float k=smoothstep(0.,.1,d); col=mix(col,c,k); h=mix(h,hh,k); ao=mix(1.,o,k); wet=mix(wet,w,k); sid=${ID.hohkaluu}.;} if(Q<.22)sid=${ID.kuoppaluu}.;}
  else if(G<0.){so=7.; sid=${ID.ien}.; gum(q,G,9.,-9.,col,h,wet,sid); rough=.36;} else discard;
  if(abs(vS-so)>.5)discard; if(!low){col*=vec3(1.,.86,.72); wet*=.4;}`; // the light from behind is cool and would turn the side green
const SKIN = `
  vec3 w=pow(abs(nrm),vec3(4.)); w/=w.x+w.y+w.z; vec4 n=no(vP.zy*.1)*w.x+no(vP.xz*.1)*w.y+no(vP.xy*.1)*w.z,m=no(vP.zy*.42)*w.x+no(vP.xz*.42)*w.y+no(vP.xy*.42)*w.z; float up=vP.y-(ce(vP.xy)+.06*(vP.z+.4)); mm=length(fwidth(vP))*.6;
  if(sid<1.5){if(nrm.z>2.){} col=mix(${C('#e6cf9f')},${C('#f2ecdf')},smoothstep(-.2,2.6,up)); col=mix(col,${C('#e6ecef')},smoothstep(4.2,6.6,up)*.5); float pk=ln(vP.y+.06*n.r,9.)*smoothstep(4.5,2.5,up)*near(.12); col*=.97+.05*n.r-.035*pk; h=.004*pk+.006*n.r; rough=.16; wet=1.; ao=mix(.75,1.,smoothstep(.9,1.6,up));}
  else if(sid<2.5){col=mix(${C('#e2b56d')},${C('#efd09a')},n.r); float d=smoothstep(.22,.08,m.b)*near(.08); col*=1.-.25*d; h=.02*n.r-.004*d; rough=.42; wet=.5;}
  else if(sid<7.5){col=mix(${C('#b04742')},${C('#e39a8a')},n.r); h=.03*n.r; rough=.3; wet=1.;}
  else if(sid<8.5){col=mix(${C('#bb8d55')},${C('#dcb985')},n.r*.7+.3*m.r); h=.03*m.r; rough=.5; wet=.4;}
  else if(sid<9.5){float f=no(vec2(atan(vP.z,vP.x-(vP.x<.8?-1.6:3.2))*.7,vP.y*.06)).r; col=mix(${C('#a9493f')},${C('#efbfa4')},smoothstep(.3,.75,f)*.7+.3*m.r); float v=smoothstep(.07,.02,m.g*n.g*1.6); col=mix(col,${C('#97231f')},v*.5); h=.05*f; rough=.4; wet=.9;}
  else if(sid<10.5){float po=smoothstep(.24,.12,m.b); col=mix(${C('#dcc093')},${C('#f0dfb9')},n.r); col=mix(col,${C('#7a2f20')},po*.7); h=-.05*po+.02*m.r; rough=.6; wet=.25;}
  else if(sid<12.5){float po=smoothstep(.16,.08,n.b)*step(.5,n.a); col=mix(${C('#d9bd8e')},${C('#f0e0bc')},m.r*.6+.4*n.r); col=mix(col,${C('#7a3a26')},po*.7); h=-.05*po+.02*m.r; rough=.6; wet=.25;}
  else if(sid<13.5){col=mix(${C('#b98f66')},${C('#e6c795')},m.r); h=.02*m.r; rough=.5; wet=.5; ao=.7;}
  else {float st=smoothstep(.35,.1,m.b)*smoothstep(-9.,-3.,vP.y)*smoothstep(.9,-.6,up); col=mix(${C('#cf7370')},${C('#e89d94')},n.r*.7+.3*smoothstep(-8.,0.,up)); col=mix(col,${C('#b6413f')},smoothstep(-6.,-11.,vP.y)*.45); float v=smoothstep(.035,.0,abs(n.r-.5)); col=mix(col,${C('#a63238')},v*.35*smoothstep(-5.,-10.,vP.y)); col*=1.-.07*st; h=-.045*st+.05*n.r; rough=.32; wet=1.;}`;
const TUBE = `
  float k=vT.x,l=vT.y; mm=length(fwidth(vP))*.6; if(sid<18.5){col=${C('#c4201c')}; col*=.9+.14*ln(l,4.)*near(.2);} else if(sid<19.5){col=${C('#4a4fa0')};} else {col=mix(${C('#e8bf3a')},${C('#ffe88a')},ln(k*1.2+.08*sin(l*2.),4.)*.8);} rough=.3; wet=1.; glow=col*.05; h=0.; so=0.;`;

function material(T, uni, paint, frag, {tube, two} = {}) {
  const vs = COMMON + 'attribute float aId,aS;' + (tube ? 'attribute vec2 aT; varying vec2 vT;' : ''), head = `vP=position; vN=normal; vId=aId; vS=aS; ${tube ? 'vT=aT;' : ''} vec3 transformed=position+uOff[int(aS+.5)];`, m = new T.MeshPhysicalMaterial({color:'#fff', roughness:.5, clearcoat:1, clearcoatRoughness:.2, specularIntensity:.8, side:two ? T.DoubleSide : T.FrontSide});
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vs).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal;').replace('#include <begin_vertex>', head);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + (tube ? 'varying vec2 vT;' : '') + frag)
      .replace('#include <normal_fragment_maps>', `vec3 col=vec3(.5),nrm=normalize(vN),glow=vec3(0.); float rough=.5,wet=.5,ao=1.,sid=vId,so=vS,h=0.; {${paint}}
        if(uSt[int(sid+.5)]<.5)discard; if(uSel>.5){bool me=abs(sid-uSel)<.5; col*=me?1.12:.42; glow=me?glow+col*.28:glow*.4;}
        diffuseColor.rgb=col; roughnessFactor=rough; totalEmissiveRadiance+=glow; normal=normalize(normalMatrix*nrm); vec3 vd=normalize(vViewPosition);
        {vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),r1=cross(Y,normal),r2=cross(normal,X); float de=dot(X,r1),lm=length(X)+length(Y),k=length(dFdx(vP))/max(length(X),1e-7); vec2 g=vec2(dFdx(h),dFdy(h))/k; g=clamp(g,-lm*.35,lm*.35); normal=normalize(abs(de)*normal-sign(de)*(g.x*r1+g.y*r2)*1.2);} // relief from the height h, in millimetres
        {float nv=dot(normal,vd); if(nv<.12)normal=normalize(normal+vd*(.12-nv));}`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.7));').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=wet;')
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse*=mix(.5,1.,ao); reflectedLight.indirectDiffuse*=ao; reflectedLight.indirectSpecular*=ao; reflectedLight.directSpecular*=ao; clearcoatSpecularIndirect*=ao; clearcoatSpecularDirect*=mix(.3,1.,ao);');
  };
  const key = paint.length + (tube ? 't' : '') + (two ? '2' : ''); m.customProgramCacheKey = () => 'hammaspala' + key; const d = new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  d.onBeforeCompile = s => {Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vs).replace('#include <begin_vertex>', head + 'if(uSt[int(aId+.5)]<.5)transformed=vec3(0.,-900.,0.);');}; /* a hidden one casts no shadow */ d.customProgramCacheKey = () => 'hammaspalaD' + (tube ? 't' : ''); return [m, d];
}

/* ---------- the block ---------- */
export const lataa = async () => {const D = await data(); return {lohko:(T, o) => build(T, D, o)};}; // the shapes come first
export function build(T, D, {small = false} = {}) {
  const {H, F, S, M} = D, W2 = 2*H.nx - 1, H2 = 2*H.ny - 1, group = new T.Group(), trash = []; group.name = 'hammaspala'; const X0 = H.x, X1 = H.x + (H.nx - 1)*H.h, Y0 = H.y, Y1 = H.y + (H.ny - 1)*H.h, ZC = H.z, ZB = H.z0 + H.h;
  const t0 = F.slice(0, 8).map(f => twice(f, H.nx, H.ny)), side = [0, 1, 2].map(c => {const f = new Float32Array(2*H.nz*H.ny); for (let e = 0; e < 2; e++) for (let y = 0; y < H.ny; y++) f.set(S[e*3 + c].subarray(y*H.nz, (y + 1)*H.nz), y*2*H.nz + e*H.nz); return f;});
  const tex = {uF0:pack(T, t0.slice(0, 4), W2, H2, true), uF1:pack(T, t0.slice(4), W2, H2, true), uS:pack(T, F.slice(8), H.nx, H.ny, false), uSide:pack(T, side, 2*H.nz, H.ny, true), uNo:noise(T)}, uni = {uOff:{value:PULL.map(() => new T.Vector3(...BASE))}, uSt:{value:IDS.map(() => 1)}, uSel:{value:0}}; for (const k in tex) {uni[k] = {value:tex[k]}; trash.push(tex[k]);}
  const frag = FRAG(H, W2, H2), mats = {cut:material(T, uni, CUT(H), frag), pulp:material(T, uni, PULP, frag), side:material(T, uni, SIDE(H), frag, {two:1}), skin:material(T, uni, SKIN, frag), tube:material(T, uni, TUBE, frag, {tube:1})}; for (const k in mats) trash.push(...mats[k]);
  const add = (name, kind, p, n, ix, id, s, more = {}) => {const g = new T.BufferGeometry(), v = p.length/3, own = a => typeof a === 'number' ? new Float32Array(v).fill(a) : new Float32Array(a); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n), 3)); g.setAttribute('aId', new T.BufferAttribute(own(id), 1)); g.setAttribute('aS', new T.BufferAttribute(own(s), 1)); if (more.t) g.setAttribute('aT', new T.BufferAttribute(new Float32Array(more.t), 2)); g.setIndex(new T.BufferAttribute(new Uint32Array(ix), 1));
    const m = new T.Mesh(g, mats[kind][0]); m.customDepthMaterial = mats[kind][1]; m.name = 'hammaspala-' + name; m.receiveShadow = true; m.castShadow = kind === 'skin' || kind === 'tube'; m.frustumCulled = false; group.add(m); trash.push(g); return m;};
  const quad = (a, b, c, d) => [...a, ...b, ...c, ...d], Q6 = [0, 1, 2, 0, 2, 3];

  // the surfaces. Those between two solids show only when the block is open
  const last = {}, sheets = M.map(q => {const n = last[q.id] = (last[q.id] || 0) + 1, id = q.id === 'luu' ? [0, 'tiivisluu', 'kuoppaluu', 'hermokanava'][n] : q.id, s = q.id === 'luu' ? 6 : IDS[ID[id]][1], out = q.id === 'kiille' && n === 1 || q.id === 'ien' && n === 1 || id === 'hermokanava'; return {o:add(q.id + n, 'skin', q.p, q.n, q.ix, ID[id], s), id, s, out, q};});
  const cutAt = s => ({o:add('leikkaus' + s, 'cut', quad([X0, Y0, ZC], [X1, Y0, ZC], [X1, Y1, ZC], [X0, Y1, ZC]), [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], Q6, 0, s), s}), cuts = [0, 1, 2, 4, 5, 6, 7].map(cutAt);
  const sides = [6, 7].map(s => add('sivu' + s, 'side', [...quad([X0, Y0, ZB], [X0, Y0, ZC], [X0, 3.6, ZC], [X0, 3.6, ZB]), ...quad([X1, Y0, ZC], [X1, Y0, ZB], [X1, 3.6, ZB], [X1, 3.6, ZC]), ...quad([X0, Y0, ZB], [X1, Y0, ZB], [X1, Y0, ZC], [X0, Y0, ZC])], [[-1, 0, 0], [1, 0, 0], [0, -1, 0]].flatMap(n => [n, n, n, n]).flat(), [0, 4, 8].flatMap(k => Q6.map(i => i + k)), 0, s));
  // the pulp lies a little lower than the cut, so that its vessels and nerves have room
  const deep = P => {const t = clamp(-P/.38, 0, 1); return ZC - .5*t*t*(3 - 2*t);}, pp = [], pn = [], pi = [], idx = new Int32Array(H.nx*H.ny).fill(-1), PF = F[3], z = (i, j) => deep(PF[clamp(j, 0, H.ny - 1)*H.nx + clamp(i, 0, H.nx - 1)]);
  for (let j = 1; j < H.ny - 1; j++) for (let i = 1; i < H.nx - 1; i++) if (PF[j*H.nx + i] < .16) {idx[j*H.nx + i] = pp.length/3; pp.push(X0 + i*H.h, Y0 + j*H.h, z(i, j)); pn.push(...nor([z(i - 1, j) - z(i + 1, j), z(i, j - 1) - z(i, j + 1), 2*H.h]));} for (let k = 0; k < idx.length - H.nx - 1; k++) {const [a, b, c, d] = [idx[k], idx[k+1], idx[k+1+H.nx], idx[k+H.nx]]; if (Math.min(a, b, c, d) >= 0) pi.push(a, b, c, a, c, d);}
  const pulp = add('ydin', 'pulp', pp, pn, pi, ID.ydin, 3);

  // vessels and nerves
  const dots = [], tb = {p:[], n:[], ix:[], id:[], s:[], t:[]}, tubes = H.tubes.map(([k, r0, r1, L]) => {const P = []; for (let i = 0; i < L.length; i += 3) P.push([L[i], L[i+1], L[i+2]]); const low = Math.max(...P.map(p => p[1])) < -11 || Math.abs(P[0][0] - P.at(-1)[0]) > 14, s = k === 3 ? 5 : low ? 6 : 3, id = k === 3 ? ID.valtimo : ID.valtimo + k, m = small ? 6 : r0 > .15 ? 14 : 8; let u = [0, 0, 1], len = 0;
    P.forEach((c, i) => {const d = nor(sub(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)])), a = nor(cross(u, d)), b = cross(d, a), r = r0 + (r1 - r0)*i/(P.length - 1), base = tb.p.length/3; if (i) len += Math.hypot(...sub(c, P[i-1])); dots.push({c, r, id, s});
      for (let j = 0; j <= m; j++) {const f = j/m*6.2832, n = a.map((v, k) => v*Math.cos(f) + b[k]*Math.sin(f)); tb.p.push(...c.map((v, k) => v + n[k]*r)); tb.n.push(...n); tb.id.push(id); tb.s.push(s); tb.t.push(j/m, len); if (i && j) tb.ix.push(base + j - m - 2, base + j - m - 1, base + j - 1, base + j - m - 1, base + j, base + j - 1);}}); return {id, s, P, r0, r1};});
  const pipes = add('putket', 'tube', tb.p, tb.n, tb.ix, tb.id, tb.s, {t:tb.t});

  /* ---- names ---- */
  const L = (id, n, x, y, zz = ZC + .05) => ({id, n, anchor:new T.Vector3(), rest:[x, y, zz], s:IDS[ID[id]][1]}), find = (id, x, y) => {let b = null, e = 1e9; for (let j = 0; j < H.ny; j++) for (let i = 0; i < H.nx; i++) {const X = X0 + i*H.h, Y = Y0 + j*H.h, d = Math.hypot(X - x, Y - y); if (d < e && region(D, X, Y) === id) {e = d; b = [X, Y];}} return b;}, on = (id, n, x, y) => L(id, n, ...find(id, x, y)), tube = (id, n, x, y) => {const c = dots.filter(d => d.id === ID[id] && d.s === 3).reduce((a, d) => Math.hypot(d.c[0] - x, d.c[1] - y) < Math.hypot(a.c[0] - x, a.c[1] - y) ? d : a); return Object.assign(L(id, n, ...c.c), {s:3});};
  const parts = [on('kiille', 'Kiille', 3.9, 6.6), on('hammasluu', 'Hammasluu', -3.2, 1.2), on('ydin', 'Hammasydin', -.2, -1.6), on('sementti', 'Juurisementti', -2.9, -10.6), on('juurikalvo', 'Juurikalvo', 5.6, -2.4), on('ien', 'Ien', -6.9, -.6), on('hohkaluu', 'Hohkaluu', -5.6, -11.4), on('juurikanava', 'Juurikanava', -1.2, -7), tube('hermo', 'Hampaan hermo', .9, .4), tube('valtimo', 'Hampaan valtimo', -1.5, -4.2), tube('laskimo', 'Hampaan laskimo', 2.6, -3.4), L('hermokanava', 'Alaleuan kanava: hermo ja suonet', -4.4, -17.9, ZC),
    on('kuoppaluu', 'Hammaskuopan seinämä', 5.9, -6.5), on('juurenkarki', 'Juuren kärjen aukko', -1.9, -12.9), on('odontoblastit', 'Odontoblastit', 2.4, 2.6), on('esihammasluu', 'Esihammasluu', -2.2, 1.2), on('ienuurre', 'Ienuurre', 5, 2.6), on('kiinnitysepiteeli', 'Liitosepiteeli', -5.2, .2), on('ienepiteeli', 'Ikenen epiteeli', 6.7, 2.2), on('tiivisluu', 'Tiivis luu', 6.6, -1.8)];
  const P = {rajahdys:0}, goal = {rajahdys:0}, off = s => PULL[s].map((v, k) => BASE[k] + v*P.rajahdys), shows = id => uni.uSt.value[id] > .5, open = () => P.rajahdys > .01 || uni.uSt.value.some(v => v < .5);
  function arrange() {PULL.forEach((_, s) => uni.uOff.value[s].set(...off(s))); const ap = P.rajahdys > .001, op = open(); for (const q of cuts) q.o.visible = ap === q.s > 0; for (const q of sheets) q.o.visible = (q.out || op) && shows(ID[q.id]); for (const p of parts) p.anchor.set(...off(p.s).map((v, k) => v + p.rest[k]));}

  /* ---- picking. ray: start and unit direction in the space of the group, tol: extra width per millimetre of distance ---- */
  const FINE = [...THIN, 'hermo', 'valtimo', 'laskimo']; // met exactly, these win over a neighbour that is only near
  function pick(o, d, tol = 0) {
    let best = null, thin = null; const hit = (t, id) => {if (t > 0 && id && shows(ID[id]) && (!best || t < best.t)) best = {t, id};}, from = s => sub(o, off(s));
    for (const q of dots) {if (!shows(q.id)) continue; const v = sub(q.c, from(q.s)), t = dot(v, d); if (t < 0) continue; const m = Math.sqrt(Math.max(0, dot(v, v) - t*t)) - q.r; if (m < 0) hit(t - q.r, IDS[q.id][0]); else if (m < Math.min(tol*t*.6, .25) && (!thin || m < thin.m)) thin = {m, t:t - q.r, id:IDS[q.id][0]};}
    if (d[2] < 0) for (let s = 1; s < 8; s++) {const a = from(s), t = (ZC - a[2])/d[2], x = a[0] + d[0]*t, y = a[1] + d[1]*t; if (t < 0) continue; let id = region(D, x, y); if (id && IDS[ID[id]][1] !== s) id = ''; const fine = small || tol > 1/200; // thin layers are met a little beside them too
      if (!THIN.includes(id)) {const w = tol*t*(fine ? .5 : 1); for (let j = 0; j < 8; j++) {const n = region(D, x + w*Math.cos(j*.785), y + w*Math.sin(j*.785)); if (THIN.includes(n) && IDS[ID[n]][1] === s && shows(ID[n])) {id = n; break;}}} if (id !== 'hermokanava') hit(t, id);}
    for (const m of sheets) {if (!m.o.visible) continue; const a = from(m.s), {p, ix} = m.q; for (let i = 0; i < ix.length; i += 3) {const A = ix[i]*3, B = ix[i+1]*3, K = ix[i+2]*3, e1 = [p[B] - p[A], p[B+1] - p[A+1], p[B+2] - p[A+2]], e2 = [p[K] - p[A], p[K+1] - p[A+1], p[K+2] - p[A+2]], h = cross(d, e2), det = dot(e1, h); if (det < 1e-9) continue; const q = [a[0] - p[A], a[1] - p[A+1], a[2] - p[A+2]], u = dot(q, h)/det; if (u < 0 || u > 1) continue; const r = cross(q, e1), v = dot(d, r)/det; if (v < 0 || u + v > 1) continue; hit(dot(e2, r)/det, m.id);}}
    {const a = from(6); for (const [e, x] of [[0, X0], [1, X1]]) {if (d[0]*(e ? 1 : -1) >= 0) continue; const t = (x - a[0])/d[0], y = a[1] + d[1]*t, zz = a[2] + d[2]*t; if (zz > ZC || zz < ZB || y < Y0 || y > 3.6) continue; const k = Math.round((y - Y0)/H.h)*H.nz + Math.round((zz - H.z0)/H.h), b = S[e*3][k], g = S[e*3 + 1][k]; hit(t, b < 0 ? S[e*3 + 2][k] < 0 ? '' : b > -1.5 ? 'tiivisluu' : 'hohkaluu' : g < 0 ? g > -.3 ? 'ienepiteeli' : 'ien' : '');}}
    return thin && (!best || !FINE.includes(best.id) && thin.t < best.t + .3) ? thin.id : best ? best.id : null;
  }
  let flat = null; const boxes = () => {if (flat) return flat; flat = {}; const grow = (id, x, y) => {const b = flat[id] ||= [1e9, 1e9, -1e9, -1e9]; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);}; for (let j = 0; j < H.ny; j++) for (let i = 0; i < H.nx; i++) {const x = X0 + i*H.h, y = Y0 + j*H.h, id = region(D, x, y); if (id) grow(id, x, y);} for (const q of dots) grow(IDS[q.id][0], q.c[0], q.c[1]); return flat;};
  function bounds(ids) {const B = boxes(), a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const id of ids) {const q = B[id]; if (!q) continue; const s = off(IDS[ID[id]][1] || 3), big = SHEET[id] || /luu$/.test(id), lo = [q[0], q[1], big ? id === 'ien' || /tiivis|hohka/.test(id) ? ZB : -5 : ZC - .6], hi = [q[2], q[3], ZC + .1]; for (let k = 0; k < 3; k++) {a[k] = Math.min(a[k], lo[k] + s[k] - .3); b[k] = Math.max(b[k], hi[k] + s[k] + .3);}} return a[0] > b[0] ? null : [a, b];}
  function view({only = null, hidden = [], sel = ''} = {}) {IDS.forEach(([n], i) => {uni.uSt.value[i] = !i || (only ? only.includes(n) : !hidden.includes(n) && !hidden.includes(INSIDE[n])) ? 1 : 0;}); uni.uSel.value = ID[sel] || 0; for (const p of parts) p.hidden = !shows(ID[p.id]); api.chosen = sel; arrange();}
  function set(q = {}, dt = 0) {if (Number.isFinite(q.rajahdys)) goal.rajahdys = clamp(q.rajahdys, 0, 1); const d = goal.rajahdys - P.rajahdys, e = dt > 0 ? 1 - Math.exp(-dt*5) : 1; if (!d) return false; P.rajahdys = Math.abs(d) < 5e-4 ? goal.rajahdys : P.rajahdys + d*e; arrange(); return P.rajahdys !== goal.rajahdys;}
  const api = {group, parts, set, pick, view, bounds, box:[[X0 + BASE[0], Y0 + BASE[1], -5], [X1 + BASE[0], Y1 + BASE[1], ZC + BASE[2]]], pull:8.5, dir:[.28, .16, 1], order:parts.map(p => p.id), koko:.12, dispose() {group.removeFromParent(); trash.forEach(t => t.dispose());}}; view(); arrange(); return api;
}

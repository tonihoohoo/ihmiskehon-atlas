/* Ihopala: procedural cross-section block of human skin for three.js (WebGL2).
   Scale: 1 unit = 1 mm. Real sizes (typical body skin) and what is drawn:
     epidermis 0.05-0.15 mm   -> 0.19-0.36, thickness exaggerated about 3x so its strata can be read
     dermis 1-2 mm            -> 1.6      hypodermis: a 2 mm slice of what can be 1-50 mm
     terminal hair 0.07 mm    -> 0.08     bulb 3-4 mm deep -> 3.2
     sebaceous gland 0.3-1 mm -> 0.6      eccrine coil 0.4-0.5 mm -> 0.7
     Pacinian 1 x 0.5 mm      -> 0.85 x 0.5     Meissner 0.1 x 0.04 mm -> x2
     capillary 0.008 mm       -> 0.03, vessels and nerves widened 2-4x for legibility
   All parameters are uniforms: geometry is built once and never touched again. Only the growing hair (grow) is built anew for every step. */

import REITIT from './ihopala-reitit.js';

const X = 3, Z = 1.6, TOP = 2, BOT = -2;            // half width, half depth, skin surface, underside
const PERI = 4*(X + Z), LES = .65, ACNE = 1.95;     // perimeter, lesion centre, x of the follicle that gets plugged

const ways = () => {const b = atob(REITIT), u = Uint8Array.from(b, c => c.charCodeAt(0)), L = new Int16Array(u.buffer); L.at = 0; return L;};
// every structure that can be picked, hidden or shown alone; the first five are the layers from the surface down. The number behind is how far it moves out when the block is pulled apart (mm).
export const IDS = [['', 0], ['sarveiskerros', 0], ['orvaskesi', 0], ['nystykerros', 0], ['verinahka', 0], ['ihonalaiskudos', 0], ['karva', 1.1], ['karvatuppi', 1.1], ['karvasipuli', 1.1], ['talirauhanen', 1.1], ['karvankohottajalihas', 1.1], ['hikirauhanen', 1.7], ['hikitiehyt', 1.7], ['hikihuokonen', 1.7],
  ['valtimo', .55], ['laskimo', .55], ['pintapunos', .55], ['hiussuonet', .55], ['hermo', 1.7], ['meissner', 1.7], ['pacini', 1.7], ['hermopaate', 1.7], ['karvanysty', 1.1], ['matriksi', 1.1], ['melanosyytit', 1.1], ['pullistuma', 1.1], ['arpi', 1.1]], ID = Object.fromEntries(IDS.map(([n], i) => [n, i])), LAY = [0, .05, .3, .72, 1.88]; // LAY: depth of the top of each layer in the picture

const INSIDE = {karvanysty:'karvasipuli', matriksi:'karvasipuli', melanosyytit:'karvasipuli', pullistuma:'karvatuppi'}; // painted on the cut of a larger one: hidden with it

/* ---------- small helpers ---------- */
const rng = s => () => {s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296;};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a)*t;
const sstep = (a, b, v) => {v = clamp((v - a)/(b - a)); return v*v*(3 - 2*v);};
// '#rrggbb' -> linear GLSL vec3
const C = h => 'vec3(' + [1, 3, 5].map(i => {const c = parseInt(h.substr(i, 2), 16)/255; return (c < .04045 ? c/12.92 : ((c + .055)/1.055)**2.4).toFixed(4);}) + ')';

/* The four cut faces are unrolled to one coordinate a: front -3..3, right 3..6.2, back, left. w = distance outward. */
function wall(a, y, w) {
  if (a < X) return [a, y, Z + w];
  if (a < X + 2*Z) return [X + w, y, Z - (a - X)];
  if (a < 3*X + 2*Z) return [X - (a - X - 2*Z), y, -Z - w];
  return [-X - w, y, -Z + (a - 3*X - 2*Z)];
}
/* rete ridge phase along a (same formula in the shader); a papilla sits where cos(phase) = -1 */
const phase = a => 6.2832*2.9*a + 1.1*Math.sin(a*1.7 + .5) + .8*Math.sin(a*4.1);

/* ---------- tileable noise, baked once to two half-float textures with hand made mips ---------- */
function bake(T, N) {
  const r = rng(7), A = new Float32Array(N*N*4), B = new Float32Array(N*N*4);
  const noise = seed => {
    const q = rng(seed), oct = [4, 8, 16, 32, 64].map(p => ({p, v:Float32Array.from({length:p*p}, q)}));
    return (x, y) => {let s = 0, k = .5; for (const {p, v} of oct) {
      const fx = x*p, fy = y*p, ix = Math.floor(fx), iy = Math.floor(fy); let u = fx - ix, w = fy - iy; u = u*u*(3 - 2*u); w = w*w*(3 - 2*w);
      const X0 = ((ix % p) + p) % p, Y0 = ((iy % p) + p) % p, X1 = (X0 + 1) % p, Y1 = (Y0 + 1) % p;
      s += k*mix(mix(v[Y0*p + X0], v[Y0*p + X1], u), mix(v[Y1*p + X0], v[Y1*p + X1], u), w); k *= .5;} return s/.97;};
  };
  const n1 = noise(3), n2 = noise(11), K = 14, cell = Array.from({length:K*K}, () => [r(), r(), r()]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i/N, y = j/N, o = (j*N + i)*4, f = n1(x, y), g = n2(x, y);
    A[o] = f; B[o + 2] = g;
    // cells: F2-F1 (walls), F1 (nuclei), id
    const cx = x*K, cy = y*K, ix = Math.floor(cx), iy = Math.floor(cy); let d1 = 9, d2 = 9, id = 0;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) {
      const c = cell[((iy + v + K) % K)*K + (ix + u + K) % K], dx = ix + u + .15 + .7*c[0] - cx, dy = iy + v + .15 + .7*c[1] - cy, d = Math.hypot(dx, dy);
      if (d < d1) {d2 = d1; d1 = d; id = c[2];} else if (d < d2) d2 = d;
    }
    A[o + 1] = d2 - d1; B[o] = d1; B[o + 1] = id;
    // skin micro-relief: three sets of crossing furrows (0 = furrow bottom, 1 = plateau)
    let h = 1; [[5, 2, .95], [-3, 5, 1], [7, -5, .75], [9, 10, .55]].forEach(([m, n, k], q) => {
      const t = m*x + n*y + (f - .5)*1.5 + (q & 1 ? 1 : -1)*(g - .5)*1.1, e = Math.abs(t - Math.round(t))/Math.hypot(m, n)*9; h = Math.min(h, 1 - k*(.8*Math.exp(-e*e*60) + .2*Math.exp(-e*e*6))*(.35 + 1.1*g));});
    B[o + 3] = clamp(h, -.3, 1);
  }
  // collagen: wavy round bundles laid over each other, the highest one wins, so they really interweave
  for (let k = 0; k < 760; k++) {
    let x = r()*N, y = r()*N, an = (r() - .5)*1.5 + (r() < .12 ? 1.3 : 0); const w = N/512*(5 + r()*r()*15), lv = r()*.62, tone = r(), L = N*(.25 + r()*.5), p = r()*6, st = .9;
    for (let s = 0; s < L; s += st) {
      const t = an + .42*Math.sin(s/N*21 + p) + .16*Math.sin(s/N*50 + p*3), dx = Math.cos(t), dy = Math.sin(t); x += dx*st; y += dy*st;
      const W = w*Math.sqrt(Math.sin(Math.PI*clamp(s/L, .02, .98)));
      for (let q = -W; q <= W; q += .7) {
        const c = q/W, h = lv + .38*Math.sqrt(1 - c*c) + .022*Math.cos(q*512/N*1.7 + p), o = ((((y + dx*q | 0) % N + N) % N)*N + ((x - dy*q | 0) % N + N) % N)*4;
        if (h > A[o + 2]) {A[o + 2] = h; A[o + 3] = tone;}
      }
    }
  }
  const tex = src => {
    const mips = []; let n = N, d = src;
    for (;;) {
      mips.push({data:Uint16Array.from(d, T.DataUtils.toHalfFloat), width:n, height:n}); if (n < 2) break;
      const m = n >> 1, e = new Float32Array(m*m*4);
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) for (let c = 0; c < 4; c++) e[(j*m + i)*4 + c] = (d[(2*j*n + 2*i)*4 + c] + d[(2*j*n + 2*i + 1)*4 + c] + d[((2*j + 1)*n + 2*i)*4 + c] + d[((2*j + 1)*n + 2*i + 1)*4 + c])/4;
      d = e; n = m;
    }
    const t = new T.DataTexture(mips[0].data, N, N, T.RGBAFormat, T.HalfFloatType);
    Object.assign(t, {mipmaps:mips, wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping, magFilter:T.LinearFilter, minFilter:T.LinearMipmapLinearFilter, anisotropy:4, needsUpdate:true}); return t;
  };
  return [tex(A), tex(B)];
}

/* ---------- GLSL shared by every material ---------- */
const COMMON = `
uniform float uAge,uHair,uEpi,uFlake,uInf,uAcne,uTum,uDeep,uBlis,uWheal; uniform vec3 uCol; uniform sampler2D uA,uB; uniform float uSt[${IDS.length}],uLv[${IDS.length}],uSel,uEx,uExt,uPig,uBurn,uGone,uDet,uScar; uniform vec4 uFol;
varying vec3 vP,vN; varying float vId;
float hump(vec2 d,float r){return exp(-dot(d,d)/(r*r));}
float lesR(vec2 p){vec2 d=p-vec2(${LES},${Z}); return length(d*vec2(1.,1.15))+.22*sin(p.x*3.1+p.y*2.)*.5+.1*sin(p.y*7.+p.x*4.);}
// the damaged area round the front follicle: skin surface, epidermis and dermis, narrower with depth
float scr(vec3 p){vec2 q=(p.xz-vec2(-1.7,${Z}))*vec2(1.,1.1); float r=length(q)+.1*sin(p.x*4.+p.z*2.)+.09*sin(p.y*5.+p.x*3.)+.05*sin(p.y*13.-p.x*7.),R=1.2-.3*clamp((2.-p.y)*.5,0.,1.); return smoothstep(R+.34,R-.34,r);} // a scar passes into the healthy skin without a clear line
float blis(vec2 p){float r=length((p-vec2(${LES}-.1,${Z}))*vec2(1.,1.12))/1.02; return uBlis*.66*pow(max(0.,1.-r*r),.62);}`;
const VERT = `
uniform vec3 uO[8]; attribute float aId;
// pulled apart: straight out of the cut face the structure belongs to
vec3 apart(vec3 c){return uEx*uLv[int(aId+.5)]*vec3(smoothstep(2.55,2.75,c.x),0.,smoothstep(1.,1.15,c.z));}
// height of the dermis side of the surface: undulation, furrows, wrinkles, wheal, nodule, papule, pores
float wrk(vec2 p){float n=textureLod(uA,p*.13,2.).r-.5,s=abs(sin(p.x*2.35+n*5.+.45*sin(p.y*1.3))),t=abs(sin(p.x*1.1+p.y*2.4+n*7.)); return -uAge*(.15*exp(-s*s*26.)+.05*exp(-s*s*4.)+.09*exp(-t*t*24.));}
float baseH(vec2 p){
  float n=textureLod(uA,p*.13,2.).r-.5, h=.05*sin(p.x*1.1+.6)+.035*sin(p.y*1.9+p.x*.5)+n*.12;
  h-=.02*(1.-textureLod(uB,p*.5,1.5).a);
  h+=wrk(p)-uAge*(.045-.05*n); if(uScar+uBurn>0.){float w=scr(vec3(p.x,2.,p.y)); h-=w*(.07*uScar+.03*uBurn*(.5+2.*n));}
  vec2 q=p-vec2(${LES}-.2,.9); float w=dot(q*vec2(.5,.72),q*vec2(.5,.72));
  h+=uWheal*.42*exp(-w*w*1.3)+(uEpi-1.)*.085;
  float l=lesR(p); h+=uTum*(.36*exp(-l*l*2.4)+.05*exp(-pow(l,4.)*.6));
  vec2 a=p-vec2(${ACNE},${Z}); float r=length(a); h+=uAcne*(.3*exp(-r*r*3.6)+.13*exp(-r*r*40.));
  for(int i=0;i<8;i++){vec2 d=p-uO[i].xy; float c=uO[i].z; float k=(i==1)?1.-uAcne:1.; h-=k*c*.95*exp(-dot(d,d)/(c*c));}
  return h;
}
float lift(vec3 p){float w=wrk(p.xz); return (baseH(p.xz)-w)*smoothstep(.1,1.6,p.y)+w*smoothstep(1.25,2.,p.y);}
// tissue pushed sideways by the plugged follicle
float push(vec3 p){float d=p.x-${ACNE}-.08; return p.z<.9?0.:uAcne*.34*d/sqrt(d*d+.002)*exp(-d*d*2.2)*smoothstep(.75,1.15,p.y);}
float soft(inout float v,float L,float m){float s=abs(v)-(L-m); if(s<0.)return 1.; float g=exp(-s/m); v=sign(v)*(L-m*g); return g;}`;
const FRAG = `
uniform mat3 normalMatrix;
vec3 bump(vec3 n,vec3 t,vec3 b,float h,float hx,float hy,float k){return normalize(n-k*((hx-h)*t+(hy-h)*b));}
float peg(float a){float c=.5+.5*cos(6.2832*2.9*a+1.1*sin(a*1.7+.5)+.8*sin(a*4.1)); return pow(c,1.25)*(.8+.2*sin(a*5.3+1.));}`;

/* Material factory: 'shape' moves the vertex, 'paint' sets col, rough, wet, ao, glow, nrm (object space). */
function skinMat(T, uni, {attr = '', shape, vary = '', paint, fh = '', side, mid, parts}) {
  const vs = COMMON + VERT + attr + vary + `void shape(inout vec3 p,inout vec3 n){vec3 ec=${mid || 'p'}; ${shape} vP=p;vN=n;vId=aId; p+=apart(ec); ${parts ? '\n#ifndef PARTS\n' : ''}if(uSt[int(aId+.5)]<.5)p=vec3(0.,-60.,0.);${parts ? '\n#endif\n' : ''}}`; // parts: the paint tells the structures apart, so the hidden ones are left out there
  const world = 'vec4 worldPosition=modelMatrix*vec4(transformed,1.);';
  const project = 'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;';
  const m = new T.MeshPhysicalMaterial({color:'#fff', roughness:.5, clearcoat:1, clearcoatRoughness:.22, side:side ?? T.FrontSide, specularIntensity:.8}); if (parts) m.defines.PARTS = 1;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vs)
      .replace('#include <beginnormal_vertex>', 'vec3 transformed=position,objectNormal=normal;shape(transformed,objectNormal);')
      .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*objectNormal;')
      .replace('#include <begin_vertex>', '').replace('#include <project_vertex>', project).replace('#include <worldpos_vertex>', world);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + FRAG + vary + fh)
      .replace('#include <normal_fragment_maps>', `vec3 col=vec3(.5),nrm=normalize(vN),glow=vec3(0.); float rough=.5,wet=.5,ao=1.,sid=vId; {${paint}}
        #if defined(HOLES)||defined(PARTS)
        if(uSt[int(sid+.5)]<.5)discard;
        #endif
        if(uSel>.5){bool me=abs(sid-uSel)<.5; col*=me?1.12:.5; glow=me?glow+col*.3:glow*.4;}
        diffuseColor.rgb=col; roughnessFactor=rough; totalEmissiveRadiance+=glow; normal=normalize(normalMatrix*nrm)${side ? '' : ''}; {vec3 vd=normalize(vViewPosition); float nv=dot(normal,vd); if(nv<.12)normal=normalize(normal+vd*(.12-nv));}`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.75));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=wet;')
      // cheap subsurface look: light leaks red past the terminator and lifts the shadows warmly
      .replace('#include <aomap_fragment>', `float lum=dot(reflectedLight.directDiffuse,vec3(.4)); reflectedLight.directDiffuse*=mix(vec3(1.4,.9,.78),vec3(1.),smoothstep(0.,.3,lum))*mix(.45,1.,ao);
        reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*ao+col*col*vec3(.2,.085,.06)*ao; reflectedLight.indirectSpecular*=ao; reflectedLight.directSpecular*=ao; clearcoatSpecularIndirect*=ao; clearcoatSpecularDirect*=mix(.3,1.,ao);`);
  };
  m.customProgramCacheKey = () => 'ihopala' + shape.length + '_' + paint.length + (m.defines.HOLES || '');
  const d = new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking, side:side ?? T.FrontSide});
  d.onBeforeCompile = s => {Object.assign(s.uniforms, uni); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vs)
    .replace('#include <begin_vertex>', 'vec3 transformed=position,_n=normal;shape(transformed,_n);').replace('#include <project_vertex>', project).replace('#include <worldpos_vertex>', world);};
  d.customProgramCacheKey = () => 'ihopalaD' + shape.length;
  return [m, d];
}

/* ---------- geometry buffer ---------- */
function buf(T, spec) {
  const d = {}, ix = []; for (const k in spec) d[k] = []; let n = 0;
  return {add(o) {for (const k in spec) d[k].push(...o[k]); return n++;}, tri(...i) {ix.push(...i);}, get n() {return n;}, get m() {return ix.length;},
    make() {const g = new T.BufferGeometry(); for (const k in spec) g.setAttribute(k, new T.Float32BufferAttribute(d[k], spec[k])); g.setIndex(ix); return g;}};
}
const V = {sub:(a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add:(a, b, k = 1) => [a[0] + b[0]*k, a[1] + b[1]*k, a[2] + b[2]*k], dot:(a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2],
  cross:(a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], nor:a => {const l = Math.hypot(...a) || 1; return a.map(v => v/l);}};

export function skinBlock(T, {small = false, fresh = false} = {}) {
  const group = new T.Group(), R = rng(42), trash = [], q = small ? .5 : 1; group.name = 'ihopala';
  const [tA, tB] = bake(T, small ? 256 : 512); trash.push(tA, tB);
  const P = {age:0, hair:1, orvaskesi:1, hilse:0, tulehdus:0, tukos:0, kasvain:0, syvyys:.3, rakkula:0, paukama:0, rajahdys:0};
  const NAME = {age:'uAge', hair:'uHair', orvaskesi:'uEpi', hilse:'uFlake', tulehdus:'uInf', tukos:'uAcne', kasvain:'uTum', syvyys:'uDeep', rakkula:'uBlis', paukama:'uWheal', rajahdys:'uEx'};
  const uni = {uA:{value:tA}, uB:{value:tB}, uCol:{value:new T.Color('#2a1712')}, uO:{value:[]}, uAO:{value:null}, uSt:{value:IDS.map(() => 1)}, uLv:{value:IDS.map(i => i[1])}, uSel:{value:0}, uExt:{value:1}, uPig:{value:1}, uBurn:{value:0}, uGone:{value:0}, uDet:{value:0}, uScar:{value:0}, uFol:{value:new T.Vector4(3, 1, 1, 0)}}, goal = {...P}, colGoal = uni.uCol.value.clone();
  for (const k in P) uni[NAME[k]] = {value:P[k]};

  /* ---- layout ---- */
  // sectioned follicles: opening a, bulb a, bulb y
  const FOL = [{a:-1.8, b:-1.28, y:-1.2, r:1}, {a:ACNE, b:2.32, y:-.75, r:.88}, {a:4.55, b:5.0, y:-1.0, r:.95}];
  const INNER = [[-.85, -.15], [.95, -.75], [-2.35, -.95]];           // whole hairs further back: x, z
  const PORE = -.28;                                                  // a of the sweat pore
  const open = [...FOL.map(f => {const p = wall(f.a, TOP, 0); return new T.Vector3(p[0], p[2], .13);}), ...INNER.map(p => new T.Vector3(p[0], p[1], .1)), new T.Vector3(PORE, Z, .05), new T.Vector3(1.4, .35, .05)];
  uni.uO.value = open;
  const shade = [];                                                   // contact shadow splats
  /* Everything that takes room is kept as a chain of spheres [x, y, z, r, id, front]. 'front' marks a body cut open at the face, which is empty in front of its cut. */
  const solid = [], CELL = .3, cells3 = new Map(), key3 = (x, y, z) => (x + 50)*10000 + (y + 50)*100 + z + 50, take = (c, r, id, tag, front) => {const o = {c, r, id, tag, front}, k = key3(...c.map(v => Math.floor(v/CELL))); solid.push(o); cells3.has(k) ? cells3.get(k).push(o) : cells3.set(k, [o]);};
  const near3 = (c, R, f) => {const lo = c.map(v => Math.floor((v - R)/CELL)), hi = c.map(v => Math.floor((v + R)/CELL)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) for (const o of cells3.get(key3(x, y, z)) || []) f(o);};
  const papillae = []; for (let a = -X + .1; a < X + 2*Z - .1; a += .004) if (Math.cos(phase(a)) < Math.cos(phase(a - .004)) && Math.cos(phase(a)) <= Math.cos(phase(a + .004))) papillae.push(a);

  /* ---- tubes: vessels, nerves, muscle, sweat gland (one mesh) ---- */
  let cur = 0, TAG = 0; const tb = buf(T, {position:3, normal:3, aC:3, aT:3, aI:4, aId:1});        // aI: kind, length, angle 0..1 (2+rho on end discs), radius
  function tube(pts, r, kind, {n = 0, m = 8, caps = false, raw = false} = {}) {
    const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...(raw ? p : wall(...p)))), false, 'centripetal'), len = cv.getLength();
    n = Math.max(4, Math.round((n || len*9)*(small ? .6 : 1))); m = small ? Math.max(5, m*.7 | 0) : m; cv.arcLengthDivisions = n*6; cv.updateArcLengths();
    let u = null, last, first; const rf = typeof r === 'function' ? r : () => r;
    for (let i = 0; i <= n; i++) {
      const t = i/n, c = cv.getPointAt(t).toArray(), d = cv.getTangentAt(t).toArray(), rr = rf(t);
      if (!u) u = V.nor(V.cross(d, Math.abs(d[1]) > .8 ? [0, 0, 1] : [0, 1, 0])); u = V.nor(V.add(u, d, -V.dot(u, d))); const v = V.cross(d, u);
      const sl = (rf(Math.min(1, t + .01)) - rf(Math.max(0, t - .01)))/(.02*len);
      if (c[1] > BOT + .1 && kind != 6 && !raw) shade.push([c, rr]);
      for (let j = 0; j <= m; j++) {
        const f = j/m*2*Math.PI, e = V.add(u.map(k => k*Math.cos(f)), v, Math.sin(f)), k = tb.add({position:V.add(c, e, rr), normal:V.nor(V.add(e, d, -sl)), aC:c, aT:d, aI:[kind, kind == 6 ? t : t*len, j/m, rr], aId:[cur]});
        if (i && j) tb.tri(k - m - 2, k - m - 1, k - 1, k - m - 1, k, k - 1);
      }
      if (i == 0) first = [c, d.map(k => -k), rr, u, v]; if (i == n) last = [c, d, rr, u, v];
    }
    if (caps) for (const [c, d, rr, a, b] of caps === 1 ? [first] : caps === 2 ? [last] : [first, last]) {
      const o = tb.add({position:c, normal:d, aC:c, aT:a, aI:[kind, 0, 2, rr], aId:[cur]});
      for (let j = 0; j <= m; j++) {const f = j/m*2*Math.PI, k = tb.add({position:V.add(V.add(c, a, rr*Math.cos(f)), b, rr*Math.sin(f)), normal:d, aC:c, aT:a, aI:[kind, 0, 3, rr], aId:[cur]}); if (j) d === last[1] ? tb.tri(o, k - 1, k) : tb.tri(o, k, k - 1);}
    }
  }
  /* Finding the ways takes over a second, so they are kept ready in ihopala-reitit.js, in the order they are asked for: number of points, then x, y, z in 1/4000 mm.
     When anything in this layout is changed: node testit/iho.mjs --reitit */
  const ready = fresh ? null : ways(), made = [], path = () => {if (!ready) return null; const n = ready[ready.at++], L = []; for (let i = 0; i < n; i++) L.push([ready[ready.at++]/4000, ready[ready.at++]/4000, ready[ready.at++]/4000]); return L;}, keep = L => {made.push(L.length, ...L.flat().map(v => Math.round(v*4000)));};
  /* A tube finds its own way past what is already there: its middle is pushed out of the others and smoothed, its ends stay. 'lean' turns it in front (1) of what it meets; 'over' takes it across cut follicles and their hairs; 'deep' is as far in as its middle may go: nothing sinks into the cut face; an end inside another tube narrows, so that its rim does not show; 'join': tubes it starts from or ends in. */
  const outward = c => {const x = sstep(2.7, 2.95, c[0]), z = sstep(1.1, 1.3, c[2]); return V.nor([x, 0, z || (x ? 0 : 1)]);};
  function route(name, pts, r, kind, {lean = 1, join = [], gap = .014, deep = 0, over = false, wide = false, step = .03, ...o} = {}) {
    const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...(o.raw ? p : wall(...p)))), false, 'centripetal'), n0 = Math.max(6, Math.round(cv.getLength()/step)), rf = typeof r === 'function' ? r : () => r, done = path(), Q = done || Array.from({length:n0 + 1}, (_, i) => cv.getPointAt(i/n0).toArray()), n = Q.length - 1, tag = ++TAG, id = ID[name];
    const free = (o, i) => o.tag === tag || join.includes(o.tag) && Math.min(i, n - i)*step < (rf(i/n) + o.r)*2.2; const last = done ? 0 : 90;
    let by = [];
    for (let k = 0; k < last; k++) {
      if (k % 12 == 0) by = Q.map((c, i) => {const L = []; if (i && i < n) near3(c, .55, o => {const x = c[0] - o.c[0], y = c[1] - o.c[1], z = c[2] - o.c[2], m = rf(i/n) + o.r + .13; if (x*x + y*y + z*z < m*m && !free(o, i)) L.push(o);}); return L;}); // neighbours, looked up again now and then
      let hit = 0; const M = [];
      for (let i = 1; i < n; i++) {if (!by[i].length) continue; const c = Q[i], ri = rf(i/n), m = [0, 0, 0]; let w = 0, u = null;
        for (const o of by[i]) {const x = c[0] - o.c[0], y = c[1] - o.c[1], z = c[2] - o.c[2], s = ri + o.r + gap, l2 = x*x + y*y + z*z; if (l2 >= s*s) continue; const l = Math.sqrt(l2) || 1e-6, need = s - l; u ||= outward(c); const h = x*u[0] + z*u[2]; if (o.front && h > ri + gap + (over ? .06 : 0)) continue; if (o.front && over) {const e = ri + gap + .06 - h; w = Math.max(w, e); m[0] += u[0]*e; m[2] += u[2]*e; continue;}
          const g = (o.front ? 0 : lean)*1.1, ex = x/l + u[0]*g, ey = y/l, ez = z/l + u[2]*g, e = need/(Math.hypot(ex, ey, ez) || 1); w = Math.max(w, need); m[0] += ex*e; m[1] += ey*e; m[2] += ez*e;}
        if (w) M.push([i, m, w]);
      }
      for (const [i, m, w] of M) {hit = 1; Q[i] = V.add(Q[i], V.nor(m), Math.min(w, .05)*Math.min(1, Math.min(i, n - i)/3)*1.05);}
      if (!hit && k > 3) break; const S = Q.map(c => c.slice()), a = k > last - 12 ? .06 : .3; for (let i = 1; i < n; i++) for (let q = 0; q < 3; q++) Q[i][q] = mix(S[i][q], (S[i-1][q] + S[i+1][q])/2, a);
      if (!o.raw) for (let i = 1; i < n; i++) {const u = outward(Q[i]), w = Math.max(Q[i][0] - X, Q[i][2] - Z); if (w < deep) Q[i] = V.add(Q[i], u, deep - w);}
    }
    if (!o.raw && kind != 6) Q.forEach((c, i) => {if (i % 2 && c[1] > BOT + .1) shade.push([c, rf(i/n)]);}); if (!done) keep(Q); Q.forEach((c, i) => take(c, rf(i/n), id, tag)); cur = id; const len = n*step, end = join.length ? o.caps ? [0, o.caps === 1] : [!wide, 1] : [0, 0]; tube(Q, t => rf(t)*Math.min(end[0] ? mix(.3, 1, clamp(t*len/.04)) : 1, end[1] ? mix(.3, 1, clamp((1 - t)*len/.04)) : 1), kind, {...o, raw:true}); return {tag, Q, at:(a, y = null) => {const p = wall(a, y ?? 0, 0); return Q.reduce((b, c) => {const d = Math.hypot(c[0] - p[0], c[2] - p[2], y == null ? 0 : c[1] - y); return d < b[0] ? [d, c] : b;}, [1e9])[1];}};
  }
  const flat = c => c[0] > X - .001 && c[2] < Z ? [X + Z - c[2], c[1], c[0] - X] : [c[0], c[1], c[2] - Z]; // back to a, y, w
  const ART = 0, VEN = 1, NER = 2, MUS = 3, COIL = 4, DUCT = 5, CAP = 6, MEI = 7;
  const END = X + 2*Z, side = a => a > X - .12 && a < X + .12 ? .05 : 0;
  /* the bodies the tubes have to go round come first: cut follicles, corpuscle, glands, hair muscles */
  const folLen = f => Math.hypot(f.b - f.a, TOP - f.y), folAxis = f => t => [f.a + (f.b - f.a)*(t*.75 + .25*t*t), TOP - (TOP - f.y + .2)*t, .04*sstep(.04, .2, t) + .004];
  const folR = f => (t, L) => {const e = folLen(f) + .2 - L; let r = .098 + .02*sstep(.5, 1, t) + .27*Math.exp(-((L/.2)**1.5)) + .03*Math.exp(-(((L - 1.5)/.13)**2)); // funnel, bulge
    r = mix(r, .2, sstep(.62, .3, e)); return Math.max(.004, f.r*(e < .2 ? .2*Math.sqrt(Math.max(0, 1 - (1 - e/.2)**2)) : r));};
  const folAt = (f, y) => {let lo = 0, hi = 1; const ax = folAxis(f); for (let i = 0; i < 20; i++) {const m = (lo + hi)/2; ax(m)[1] > y ? lo = m : hi = m;} return ax(lo)[0];};
  const PC = [1.62, -1.3], PL = .43, pacAxis = t => [PC[0] + (t - .5)*2*PL, PC[1] + (t - .5)*.3, .1], pacR = t => .005 + .255*Math.sqrt(Math.max(0, 1 - (2*clamp(t) - 1)**2))*(1 + .12*t);
  const chain = (ax, rf, id, n) => {const tag = ++TAG; let L = 0, was = null; for (let i = 0; i <= n; i++) {const p = ax(i/n); if (was) L += Math.hypot(p[0] - was[0], p[1] - was[1]); was = p; if (p[1] < TOP - .02) take(wall(...p), rf(i/n, L), id, tag, true);} return tag;};
  const fT = FOL.map(f => chain(folAxis(f), folR(f), ID.karvatuppi, 90)), pT = chain(pacAxis, pacR, ID.pacini, 24);
  const gi = [], G = (a, y, w, r, kind, sq = [1, 1, 1], fol = 0) => gi.push({p:wall(a, y, w), r, kind, sq, fol, a});
  // sebaceous glands lie in the corner between the follicle and its muscle, against the follicle they open into
  const acini = (f, y, s, dir, n, fol) => {const x = folAt(f, y) + dir*(.1*f.r + .13*s), tag = ++TAG; for (let i = 0; i < n; i++) {const q = i*2.4, d = Math.sqrt(i/n)*.17*s, a = x + dir*d*Math.cos(q)*.95, b = y + d*Math.sin(q)*1.2, w = .015 + .04*(1 - i/n), r = (.105 - .03*i/n)*s; G(a, b, w, r, 1, [1, 1.1, .85], fol); take(wall(a, b, w), r*1.36, ID.talirauhanen, tag); shade.push([wall(a, b, 0), .1]);} return [x, y];};
  const seb = acini(FOL[0], .93, .74, -1, 10, 0); acini(FOL[0], .95, .66, 1, 7, 0); acini(FOL[1], .93, .74, -1, 8, 1); acini(FOL[2], .93, .74, -1, 10, 0); acini(FOL[2], .95, .62, 1, 6, 0);
  // arrector pili: smooth muscle on the obtuse side, from the bulge to the papillary dermis, below the gland
  const muscle = (f, b, z) => {const y = .47, a = folAt(f, y) - .1*f.r; for (let k = 0; k < 4; k++) {const o = (k - 1.5)*.036; route('karvankohottajalihas', [[a + .02, y + o, .02], [mix(a, b, .3), mix(y, z, .24) + o*1.5, .045 - Math.abs(o)*.3], [mix(a, b, .7), mix(y, z, .66) + o*1.4, .035], [b - o*1.6, z + .05 - o*2, .015]], t => .004 + .04*Math.sin(Math.PI*mix(.1, .995, t))**.6, MUS, {n:20, m:8, join:[...fT, ...mT]}); mT.push(TAG);}}, mT = [];
  muscle(FOL[0], -2.8, 1.34); muscle(FOL[2], 3.5, 1.34);

  // eccrine gland: one long tangled tube at the dermis/fat border; its turns push each other apart until none runs through another
  const cc = wall(-.4, -.55, .07), RC = .043, coil = [], NC = 170;
  for (let i = 0; i <= NC; i++) {const t = .12 + i/NC*6.05; coil.push([cc[0] + .37*Math.sin(5*t + .4)*(.72 + .28*Math.cos(3*t)), cc[1] + .32*Math.sin(7*t + 1.2 + .4*Math.sin(t))*(.75 + .25*Math.sin(2*t)), cc[2] + .19*Math.sin(8*t + .6)]);}
  coil[0] = [cc[0] + .12, cc[1] + .42, cc[2] + .08]; const known = path(); if (known) coil.splice(0, coil.length, ...known); else for (let k = 0; k < 220; k++) {const P = coil.map(c => c.slice()); let far = 0; for (let i = 1; i <= NC; i++) {for (let j = 0; j <= NC; j++) if (Math.abs(i - j) > 4) {const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], dz = P[i][2] - P[j][2], l2 = dx*dx + dy*dy + dz*dz; if (l2 < .0121) {const l = Math.sqrt(l2) || 1e-5, m = (.11 - l)*.5/l; coil[i][0] += dx*m; coil[i][1] += dy*m; coil[i][2] += dz*m; far = 1;}}}
    if (!far && k > 20) break; const S = coil.map(c => c.slice()), a = k > 180 ? .04 : .22; for (let i = 1; i < NC; i++) for (let q = 0; q < 3; q++) coil[i][q] = mix(S[i][q], (S[i-1][q] + S[i+1][q])/2, a); for (const c of coil) c[2] = clamp(c[2], Z - .2, Z + .34);}
  if (!known) keep(coil); cur = ID.hikirauhanen; const cT = ++TAG; tube(coil, RC, COIL, {n:small ? 420 : 340, m:8, raw:true, caps:2}); coil.forEach(c => take(c, RC, ID.hikirauhanen, cT));
  // horizontal plexuses follow the front and right faces side by side and pass in front of the cut follicles and their hairs, so that they are never broken
  const run = (name, y, amp, f, ph, w0, r, kind, o) => {const p = []; for (let i = 0; i <= 120; i++) {const a = mix(-X - .02, END + .02, i/120); const b = y + amp*Math.sin(a*f + ph) + amp*.6*Math.sin(a*f*2.3 + ph), up = FOL.reduce((m, g) => Math.max(m, Math.exp(-(((a - folAt(g, b))/.27)**4))), 0); p.push([a, b, mix(w0 + side(a), .125 + r, up)]);} return route(name, p, r, kind, {caps:true, over:true, ...o});};
  const dA = run('valtimo', .22, .06, 1.7, .4, .03, .058, ART, {n:240, m:10}), dV = run('laskimo', .055, .06, 1.7, .4, .03, .072, VEN, {n:240, m:10}), sA = run('pintapunos', 1.3, .032, 2.5, 0, .02, .026, ART, {n:260, m:7}), sV = run('pintapunos', 1.2, .032, 2.5, 0, .02, .032, VEN, {n:260, m:7});
  const nose = V.add(coil[0], V.nor(V.sub(coil[0], coil[2])), .07), duct = [flat(coil[0]), flat(nose), [-.35, .06, .17], [-.29, .35, .05], [-.32, .7, .035], [-.24, 1.05, .03], [-.31, 1.35, .025], [PORE + .03, 1.6, .02]], screw = [];
  const dT = route('hikitiehyt', duct, t => .025 + .005*(1 - t) + (RC - .029)*sstep(.16, 0, t), DUCT, {n:90, m:8, join:[cT], wide:true}); for (let i = 0; i < 20; i++) screw.push([PORE + .032*Math.sin(i*1.25 + 1.4), 1.6 + i*.0195, .012 + .022*Math.cos(i*1.25 + 1.4)]);
  screw[0] = flat(dT.Q[dT.Q.length-1]); route('hikihuokonen', screw, .023, DUCT, {n:60, m:8, join:[dT.tag], step:.015});

  const inFol = (a, y, d) => FOL.some(f => Math.abs(folAt(f, y) - a) < d);
  // the vessels and the nerve that come up from the subcutis
  const on = (R, a, y) => flat(R.at(a, y));
  const bA = route('valtimo', [[.42, BOT, .03], [.5, -1.5, .06], [.36, -.95, .05], [.45, -.4, .06], on(dA, .42)], t => .07 - .03*t**5, ART, {n:44, m:12, caps:1, join:[dA.tag]});
  const bV = route('laskimo', [[.72, BOT, .03], [.74, -1.55, .05], [.62, -1, .04], [.72, -.5, .05], on(dV, .7)], t => .082 - .035*t**5, VEN, {n:44, m:12, caps:1, join:[dV.tag]});
  const trunk = route('hermo', [[1.02, BOT, .03], [1.0, -1.62, .06], [.95, -1.1, .07], [1.02, -.5, .1], [1.0, .1, .17], [.96, .45, .08], [.86, .7, .04], [.62, 1.05, .05], [.47, 1.25, .08], [.42, 1.36, .05]], t => .068*(1 - .72*t), NER, {n:80, m:10, caps:true, lean:1});
  const pn = route('hermo', [on(trunk, .98, -1.35), [1.1, -1.42, .1], [PC[0] - PL + .02, PC[1] - .145, .1]], t => .034 - .006*t, NER, {n:12, join:[trunk.tag, pT]});
  // side nerve of the right face, and thin branches to the follicles
  const nR = route('hermo', [[3.3, BOT, .03], [3.36, -1.4, .05], [3.3, -.7, .05], [3.34, -.1, .12], [3.4, .35, .06], [3.75, .42, .035], [4.15, .5, .03], [folAt(FOL[2], .42) - .1, .42, .03]], t => .046*(1 - .6*t), NER, {n:70, m:8, caps:true, lean:1, join:[fT[2]]});
  const nL = route('hermo', [on(trunk, .98, .3), [.3, .5, .05], [-.4, .68, .04], [-.9, .66, .03], [folAt(FOL[0], .5) + .1, .5, .03]], t => .026*(1 - .5*t), NER, {n:44, lean:1, join:[trunk.tag, fT[0]]});
  const nC = route('hermo', [on(nR, 3.36, .1), [3.1, .3, .05], [2.86, .5, .04], [2.78, .78, .03]], t => .022*(1 - .3*t), NER, {n:20, m:6, caps:true, lean:1, join:[nR.tag]});
  // Meissner corpuscle in the papilla nearest to a = .35; the other branches end freely between epidermal cells
  const near = x => papillae.reduce((b, a) => Math.abs(a - x) < Math.abs(b - x) ? a : b), mA = near(.36);
  cur = ID.meissner; const mei = [[mA, 1.45, .035], [mA, 1.55, .035], [mA + .005, 1.73, .035]], meiR = t => .064*Math.sqrt(Math.max(.004, Math.sin(Math.PI*clamp(t, .001, .999)))), mTag = ++TAG; tube(mei, meiR, MEI, {n:22, m:12}); for (let i = 0; i <= 12; i++) take(wall(mA + .0025*i/12, 1.45 + .28*i/12, .035), meiR(i/12), ID.meissner, mTag);
  route('hermo', [on(trunk, .45, 1.3), [mA + .05, 1.4, .05], [mA, 1.47, .035]], .015, NER, {n:10, m:6, lean:1, join:[trunk.tag, mTag]});
  const endAt = near(.72) + .17; for (const [from, x, y, ends] of [[trunk, .7, .98, [.1, .72, 1.2]], [trunk, .97, .42, [1.45]], [nL, -.9, .66, [-1.25, -.62]], [nC, 2.8, .75, [2.6]], [nR, 4.1, .5, [3.4, 3.95]], [nR, 3.45, .4, [3.2]]]) for (const e of ends) {
    const p = near(e) + .17, y0 = from.at(x, y), f = flat(y0), m1 = mix(f[0], p, .5); if (inFol(p, 1.7, .22)) continue;
    route('hermopaate', [f, [m1, mix(f[1], 1.1, .5), .05], [p - .03, 1.12, .07], [p - .02, 1.42, .06], [p + .02, 1.62, .02], [p - .03, 1.75, .01], [p + .01, 1.85, .008]], t => .0122*(1 - .6*t), NER, {n:30, m:6, lean:1, join:[from.tag]});
  }
  // ascending pairs between the plexuses
  for (const a of [-2.9, -.95, 1.2, 2.55, 3.28, 5.6]) for (const [k, name, D, S, r, o] of [[ART, 'valtimo', dA, sA, .03, 0], [VEN, 'laskimo', dV, sV, .037, .15]]) {
    const b = a + o, s = .05*Math.sin(a*7), p = on(D, b), q = on(S, b + .1), w = .03; route(name, [p, [b - .04 + s, mix(p[1], q[1], .3), w], [b + .06, mix(p[1], q[1], .6), w], [b + .02 - s, mix(p[1], q[1], .82), w], q], t => mix(r, r*.72, t), k, {n:34, m:8, join:[D.tag, S.tag]});
  }
  // capillary loops: one hairpin per dermal papilla, except where a follicle, the duct or the Meissner corpuscle takes the room
  papillae.forEach((a, i) => {
    if (Math.abs(a - X) < .1 || a === mA || Math.abs(a - PORE) < .09 || inFol(a, 1.6, .24)) return; const h = 1.71 + .04*Math.sin(i*2.4), s = .037, p = on(sA, a - .08), v = on(sV, a + .1);
    route('hiussuonet', [p, [a - s, 1.45, .012], [a - s*1.15, h - .1, .016], [a - s*.8, h - .025, .018], [a, h, .02], [a + s*.8, h - .025, .018], [a + s*1.15, h - .1, .014], [a + s*.9, 1.45, .012], v], t => .0125 + .003*t, CAP, {n:40, m:6, step:.02, join:[sA.tag, sV.tag], gap:.004});
  });
  // a fine net laid over the sweat gland: each vessel rests on the turns of the coil, is fed by the deep vessels and ends in a venule
  const lay = (a, y, r) => {const c = wall(a, y, 0); let z = -9; for (const e of coil) {const m = RC + r + .012, d2 = (c[0] - e[0])**2 + (c[1] - e[1])**2; if (d2 < m*m) z = Math.max(z, e[2] - Z + Math.sqrt(m*m - d2));} return z > -.5 ? [a, y, z] : null;};
  const net = (k, from, f, to, r) => {const p = [from]; for (let i = 0; i <= 26; i++) {const [x, y] = f(i/26), c = lay(cc[0] + x, cc[1] + y, .012); if (c) p.push(c);} p.push(to); return route('hiussuonet', p, r, k, {n:90, m:5, step:.022, gap:.006, join:[bA.tag, bV.tag, dA.tag, dV.tag, ...nets]});}, nets = [];
  {const wave = (y0, h, w, p) => t => [mix(.34, -.34, t), y0 + h*Math.sin(t*w + p)*Math.sqrt(1 - .8*(2*t - 1)**2)], v1 = net(VEN, on(bV, .7, -.5), wave(.04, .2, 9, .4), on(dV, -.86), .0125); nets.push(v1.tag);
    const v2 = net(VEN, on(bV, .7, -.72), wave(-.1, .15, 11, 2.2), on(v1, cc[0] - .33, cc[1] + .04), .0105); nets.push(v2.tag); nets.push(net(ART, on(bA, .4, -.42), wave(.1, .16, 10, 3.4), on(v1, cc[0] - .22, cc[1] + .06), t => .0115 - .003*t).tag); net(ART, on(bA, .4, -.66), wave(-.05, .2, 8, 5), on(v2, cc[0] - .2, cc[1] - .1), t => .0115 - .003*t);}
  // feeding vessels of the follicles: down beside the root and into the papilla at the bottom of the bulb
  FOL.forEach((f, i) => {const x = f.b, y = f.y - .2; for (const [k, name, D, d, r] of [[ART, 'valtimo', dA, -1, .017], [VEN, 'laskimo', dV, 1, .02]]) {const e = f.a > X && d > 0 ? .38 : .5; route(name, [on(D, x + d*e), [x + d*e*.9, mix(y, .1, .6), .02], [x + d*.36, y + .2, .03], [x + d*.2, y - .08, .04], [x + d*.06, y - .085, .04], [x + d*.02, y + .075, .035]], r, k, {n:44, m:6, join:[D.tag, fT[i]]});}});
  const [mTube, dTube] = skinMat(T, uni, {
    mid:'aC', attr:'attribute vec3 aC,aT;attribute vec4 aI;', vary:'varying vec4 vI;varying vec3 vT;',
    shape:`float k=aI.x,s=1.; vec3 c=aC; float cut=1.-smoothstep(0.,.08,blis(c.xz))*smoothstep(1.64,1.72,c.y);
      if(k<1.5)s=1.+uInf*.6; else if(k>5.5&&k<6.5){s=1.+uInf*.75; c.y=mix(c.y,min(c.y,1.38+(c.y-1.38)*.25),uAge*.85);} else if(k>2.5&&k<3.5)s=1.-.3*uAge; else if(k>6.5)s=1.-.45*uAge; else if(k>3.5&&k<4.5)s=1.-.18*uAge;
      if(uScar>0.&&k>5.5&&k<6.5){float w=uScar*scr(vec3(c.x,1.9,c.z)); c.y=mix(c.y,min(c.y,1.4+(c.y-1.4)*.15),w); s*=1.-.62*w;} if(k>2.5&&k<3.5&&c.z>1.3&&c.x<-1.3&&uScar>0.)s*=1.-uScar; if(k>1.5&&k<5.5)s*=cut; if(k>2.5&&k<3.5&&c.z>1.3&&c.x<-1.3){float w=uDet*smoothstep(1.05,.45,c.y); c.xy+=w*vec2(-.2,.17); p.xy+=w*vec2(-.2,.17); s*=1.-.45*w;} if(k<1.5)s*=1.-.93*(1.-uExt)*smoothstep(-.15,-.35,c.y)*step(c.x,-.65)*step(1.3,c.z)*step(-2.,c.x); p=c+(p-c)*s; p.x+=push(c); p.y+=lift(c); vI=aI; vT=aT;`,
    fh:`float th(vec2 u,float k){
      if(k<.5)return .6*texture(uA,vec2(u.x*1.6,u.y)).r+.05*sin(u.x*170.+5.*texture(uA,u).r);
      if(k<1.5||(k>5.5&&k<6.5))return .7*texture(uA,vec2(u.x*1.2,u.y)).r;
      if(k<2.5)return .55*texture(uA,vec2(u.x*.25,u.y*2.)).r+.2*sin(u.y*44.);
      if(k<3.5)return 1.5*texture(uA,vec2(u.x*.22,u.y*1.)).r+.25*sin(u.y*50.+u.x*2.);
      if(k<5.5)return .45*smoothstep(0.,.5,texture(uA,vec2(u.x*2.4,u.y)).g)+.25*texture(uA,u*vec2(2.,1.)).r;
      return .55*sin(u.x*190.+2.*sin(u.y*12.6))+.4*texture(uA,u*vec2(3.,1.)).r;}`,
    paint:`float k=vI.x,n=texture(uA,vP.xy*.7+vP.z).r; vec2 u=vec2(vI.y,vI.z);
      if(vI.z>1.5){ // cut end: wall and lumen
        float r=vI.z-2.,w=k<.5?.52:.74; col=k>1.5?mix(${C('#f3dc8a')},${C('#d9b04f')},smoothstep(.4,.6,texture(uA,vP.xz*6.).r)):mix(k<.5?${C('#3b0504')}:${C('#150a22')},k<.5?${C('#d8685a')}:${C('#8d86b4')},smoothstep(w-.06,w+.04,r)); rough=.3; wet=1.;
      } else {
        if(k<.5)col=mix(${C('#6e0c0b')},${C('#a92a1e')},n*.8+.35*(texture(uA,vec2(u.x*1.6,u.y)).r-.4)); else if(k<1.5)col=mix(${C('#2b2a58')},${C('#5d639c')},n*.8+.4*(texture(uA,vec2(u.x*1.2,u.y)).r-.4));
        else if(k<2.5)col=mix(${C('#d79b2c')},${C('#ffe08a')},n+.15*sin(u.y*44.)); else if(k<3.5)col=mix(${C('#7c231c')},${C('#c9685a')},n);
        else if(k<4.5)col=mix(${C('#a4666e')},${C('#e6b4ab')},n); else if(k<5.5)col=mix(${C('#b07a78')},${C('#eec4b4')},n);
        else if(k<6.5)col=mix(${C('#cc2417')},${C('#454f9c')},smoothstep(.42,.78,u.x)); else col=mix(${C('#c98d4d')},${C('#fbe3b0')},.5+.5*sin(u.x*190.+2.*sin(u.y*12.6)));
        float h=th(u,k),e=.006,ea=.006/(6.283*max(vI.w,.01)); vec3 b=normalize(cross(nrm,vT));
        nrm=bump(nrm,normalize(vT),-b,h,th(u+vec2(e,0.),k),th(u+vec2(0.,ea),k),k<2.5?.5:.95); rough=.34; wet=.9;
        if(k>3.5&&k<5.5)col*=.72+.28*smoothstep(.02,.3,texture(uA,vec2(u.x*2.4,u.y)).g);
      }
      float o=max(abs(vP.x)-${X}.,abs(vP.z)-${Z}); ao=mix(.35,1.,smoothstep(-.09,.03,o));`});

  /* ---- sectioned bodies: follicles and the Pacinian corpuscle. Back half is a shell, the front is a flat cut painted in the shader ---- */
  const spec = {position:3, normal:3, aC:3, aU:4, aB:4, aId:1}; let sb = buf(T, spec);        // aU: u (-1..1, 2 on the shell), length, radius, kind ; aB: pivot + weight
  function section(axis, rf, n, kind, pivot = [0, 0, 0], tb0 = 9, id = ID.pacini, low = 99) { // low: length from which the bulb begins
    const m = small ? 7 : 11, k2 = small ? 8 : 12; let L = 0, prev = null; n = Math.round(n*(small ? .6 : 1));
    for (let part = 0; part < 2; part++) {
      L = 0; prev = null; let base = null; const cols = part ? m : k2;
      for (let i = 0; i <= n; i++) {
        const t = i/n, [a, y, w] = axis(t), [a1, y1] = axis(t + .004), l = Math.hypot(a1 - a, y1 - y), s = [(y1 - y)/l*-1, (a1 - a)/l]; // in-plane normal, points to +a when going down
        if (prev) L += Math.hypot(a - prev[0], y - prev[1]); prev = [a, y]; const r = rf(t, L), c = wall(a, y, w), nn = V.sub(wall(a, y, w + 1), c);
        if (part && y < TOP - .3 && i % 2 == 0) shade.push([c, r*1.05]);
        const bulb = L > low, twice = bulb && base === null && id !== ID.pacini; if (twice) base = i; // the first ring of the bulb is laid twice: each half can be hidden alone
        for (let z = twice ? 0 : 1; z < 2; z++) for (let j = 0; j <= cols; j++) {
          let pos, nor, u; const j1 = j/cols;
          if (!part) {u = j1*2 - 1; pos = wall(a + s[0]*u*r, y + s[1]*u*r, w); nor = nn;}
          else {const f = j1*Math.PI, e = V.sub(wall(a + s[0], y + s[1], w), c); u = 2; pos = V.add(V.add(c, e, r*Math.cos(f)), nn, -r*Math.sin(f)); nor = V.nor(V.add(e.map(v => v*Math.cos(f)), nn, -Math.sin(f)));}
          const k = sb.add({position:pos, normal:nor, aC:c, aU:[u, L, r, kind], aB:[...pivot, t > tb0 ? 1 : 0], aId:[id === ID.pacini ? id : bulb && z ? ID.karvasipuli : id]});
          if (i && j && !(twice && z)) sb.tri(k - cols - 2, k - 1, k - cols - 1, k - cols - 1, k - 1, k);
        }
      }
    }
  }
  const specH = {position:3, normal:3, aC:3, aB:4, aH:3, aId:1}; let hb = buf(T, specH), first = null;         // hairs; aH: random, along, radius
  const hairs = []; function hairTube(cv, r, below, rnd, n, m, O, B) {                   // cv(t) -> xyz, 'below' = t where it leaves the skin
    let u = null; for (let i = 0; i <= n; i++) {
      const t = i/n, c = cv(t), d = V.nor(V.sub(cv(t + .01), c)); if (!u) u = V.nor(V.cross(d, [0, 0, 1])); u = V.nor(V.add(u, d, -V.dot(u, d))); const v = V.cross(d, u), rr = r*(t > below ? Math.max(.06, 1 - ((t - below)/(1 - below))**2.2) : 1);
      if (r > .02) hairs.push({c, r:rr, id:ID.karva, o:t > below ? O : null}); const pv = t > below ? [...O, 2] : B && c[1] < B[1] ? [...B, 1] : [...O, 0];
      for (let j = 0; j <= m; j++) {const f = j/m*6.2832, e = V.add(u.map(k => k*Math.cos(f)), v, Math.sin(f)), k = hb.add({position:V.add(c, e, rr), normal:e, aC:c, aB:pv, aH:[rnd, t, r], aId:[ID.karva]}); if (i && j) hb.tri(k - m - 2, k - m - 1, k - 1, k - m - 1, k, k - 1);}
    }
  }
  FOL.forEach((f, i) => {
    const bend = folAxis(f), B = bend(.42); section(bend, folR(f), 84, i == 1 ? 1 : 0, wall(...B), .42, ID.karvatuppi, folLen(f) - .28);
    // hair shaft: grows from the bulb, leaves the pore leaning over
    const O = wall(f.a, TOP, .045), tO = .56, H = [1.65, 1.25, 1.5][i];
    hairTube(t => {if (t < tO) {const [a, y, w] = bend((1 - t/tO)*.9); return wall(a, y, w + .012);} const s = (t - tO)/(1 - tO); return [O[0] + (i == 2 ? .12*s : (i ? -.22 : -.24)*s - .62*s*s), O[1] + H*(s - .22*s*s), O[2] + (i == 2 ? .15 : .1)*s + .22*s*s*(i == 1 ? 1 : .4)];}, .04*f.r, tO, i*.33 + .02, small ? 40 : 64, small ? 7 : 10, O, wall(...B)); first ||= [sb.m, hb.m, hairs.length];
  });
  INNER.forEach(([x, z], i) => {const O = [x, TOP, z]; hairTube(t => {const s = (t - .1)/.9; return [x - .25*s - (.5 + .15*i)*s*s, TOP + (1.75 - i*.15)*(s - .2*s*s), z + .25*s*(i - .6) + .2*s*s];}, .037, .1, .2 + i*.31, small ? 18 : 30, small ? 6 : 9, O);});
  for (let i = 0; i < 26; i++) {const x = R()*5.6 - 2.8, z = R()*2.9 - 1.45, an = 2.6 + R()*1.1, h = .16 + R()*.2, O = [x, TOP - .03, z]; hairTube(t => [x + Math.cos(an)*h*(t + .4*t*t), TOP - .03 + h*(1.1*t - .45*t*t), z + Math.sin(an)*h*t*.8], .0075, .02, .9 + R()*.1, 7, 4, O);} // vellus
  // Pacinian corpuscle: onion of lamellae around one nerve ending
  section(pacAxis, pacR, 40, 2);
  const [mSec, dSec] = skinMat(T, uni, {parts:1,
    mid:'aC', attr:'attribute vec3 aC;attribute vec4 aU,aB;', vary:'varying vec4 vU;varying vec3 vL;',
    shape:`vec3 c=aC,q=p-c; float mi=1.-uHair,s=1.;
      if(aU.w<1.5){s=mix(1.,.52,mi*smoothstep(.35,.9,aU.y)); s*=1.-.12*uAge; if(aB.w>.5)c=aB.xyz+(c-aB.xyz)*(1.-.62*mi);}
      if(aU.w>.5&&aU.w<1.5){float g=(aU.y-.62)/.4; s*=1.+uAcne*2.5*exp(-g*g)+uAcne*.25*exp(-aU.y*aU.y*9.);}
      p=c+q*s; if(aU.w<1.5)p.y=min(p.y,2.); p.y+=lift(p); vU=vec4(aU.x,aU.y,aU.z*s,aU.w); vL=vec3(aU.x*aU.z*s,aB.w,s);`,
    fh:`float ch(vec2 p,float s){return .5*smoothstep(0.,.3,texture(uA,p*s).g)+.25*texture(uA,p*s*2.).r;}`,
    paint:`float k=vU.w,x=abs(vL.x),l=vU.y,R0=vU.z; bool dy=k>.1&&k<.4; float bs=dy?uFol.y:1.,on=dy?uFol.z:1.,st=dy?uFol.w:0.,pg=dy?smoothstep(1.02-uPig,1.12-uPig,texture(uA,vec2(vL.x,l)*2.6).g*1.25+.1)*step(.02,uPig):1.; vec2 uv=vec2(vL.x,l); float n=texture(uA,uv*1.3).r,cw=smoothstep(.0,.25,texture(uA,uv*1.7).g),nu=1.-smoothstep(.12,.3,texture(uB,uv*1.7).r);
      vec3 tx=abs(nrm.z)>.5?vec3(1.,0.,0.):vec3(0.,0.,-1.); rough=.42; wet=.75;
      if(vU.x>1.5){col=mix(${C('#c67f70')},${C('#eebfa8')},n); if(k>1.5)col=mix(${C('#c9a98e')},${C('#efe0c6')},n); ao=.55;}
      else if(k>1.5){ // Pacinian section
        float e=length(vec2(vL.x/.262,(l-.44)/.45)); float ring=e*15.+(n-.5)*1.1, s=sin(ring*6.2832), g=smoothstep(.12,.3,e);
        col=mix(${C('#b98f78')},${C('#f6ead2')},smoothstep(-.6,.7,s)*.8+.2*n); col=mix(mix(${C('#e8c987')},${C('#d9a24a')},smoothstep(.1,.03,x)),col,g);
        nrm=normalize(nrm+normalMatrix[0]*0.+.42*cos(ring*6.2832)*g*(tx*sign(vL.x)*x/.262)/max(e,.05)+vec3(0.,-.42*cos(ring*6.2832)*g*(l-.44)/.45/max(e,.05),0.)*0.); col=mix(col,${C('#a9705c')},smoothstep(.95,1.,e)); rough=.3; wet=1.;
      } else {
        float fun=.036+.07*exp(-l*l*40.)+.02*exp(-l*2.), aw=k>.5?uAcne:0.; fun=mix(fun,R0*.8,aw*smoothstep(1.35,1.,l));
        float up=smoothstep(.95,.75,l), hr=.036;
        vec3 ors=mix(${C('#b9604f')},${C('#f0b096')},cw)*(1.-.4*nu), irs=mix(${C('#c98a4a')},${C('#f5d59c')},n+.2*sin(l*120.));
        col=ors; float t=smoothstep(R0*.62,R0*.56,x)*(1.-up); col=mix(col,irs,t);
        col=mix(col,${C('#7c4630')},smoothstep(.024,.006,abs(x-R0*.93+.018))*.55*smoothstep(0.,.3,l)); // basal cells
        col=mix(col,${C('#f3d3c0')},smoothstep(R0-.02,R0-.01,x)*smoothstep(.15,.5,l)); // fibrous sheath
        float lu=smoothstep(fun+.006,fun-.006,x)*up; vec3 sebum=mix(${C('#5a2a1c')},${C('#a86a3c')},n*smoothstep(.1,.5,l));
        // plug: laminated keratin and sebum, pus towards the tip
        float lam=.5+.5*sin((x*38.+(texture(uA,uv*.8).r-.5)*7.)*2.); vec3 pl=mix(${C('#c79b52')},${C('#fbeec2')},lam*.6+.4*n); pl=mix(pl,mix(${C('#e2cf7c')},${C('#fdf6cf')},texture(uA,uv*.9).r*1.3-.15),smoothstep(.75,.25,l)*.9);
        col=mix(col,mix(sebum,pl,aw),lu); col=mix(col,${C('#e9c7a4')},smoothstep(.02,.0,abs(x-fun-.008))*up*(1.-aw*.5));
        col=mix(col,mix(${C('#d9ab86')},${C('#f6e2c6')},n),aw*smoothstep(.06,.035,l)); // stretched roof of the pustule
        col=mix(col,mix(col,${C('#c02c1e')},.6),aw*(1.-lu)*smoothstep(1.7,.9,l));
        // bulb: matrix cells, pigment over the dermal papilla
        float bl=${'(vL.y>.5?1.:0.)'}; vec2 b=vec2(vL.x,(l-uBulb(k)))/vL.z/bs; float dp=length(b*vec2(1.,.62)-vec2(0.,.035)); float in1=bl*smoothstep(.3,.18,length(b*vec2(1.,.8)));
        col=mix(col,mix(${C('#7b3a4c')},${C('#d98e8c')},cw)*(1.-.45*nu),on*in1*smoothstep(R0-.005,R0-.03,x)); if(dy)col=mix(col,mix(${C('#4a2c20')},${C('#b8a08a')},n),uBurn*.8);
        col=mix(col,mix(${C('#24100c')},${C('#7a4a30')},uAge),bl*smoothstep(.045,.0,abs(dp-.105))*smoothstep(.06,-.02,b.y)*.85*uHair*on*pg);
        float ar=bl*smoothstep(.045,.0,abs(dp-.105))*smoothstep(.06,-.02,b.y),pa=bl*smoothstep(.085,.075,dp),bg=smoothstep(.2,.13,abs(l-1.5))*smoothstep(.5,.66,-vL.x/R0)*(1.-aw); col=mix(col,mix(${C('#c8453b')},${C('#f3a08c')},n),pa);
        col=mix(col,mix(${C('#6d4a86')},${C('#c9a6d6')},cw),bg*(.3+.65*st)); glow+=col*bg*st*.35; // bulge: tinted, stronger when its stem cells are at work
        if(pa>.5)sid=${ID.karvanysty}.; else if(on>.4&&ar>.35&&pg>.3)sid=${ID.melanosyytit}.; else if(on>.4&&in1>.5)sid=${ID.matriksi}.; else if(bg>.5)sid=${ID.pullistuma}.;
        if(abs(uSel-${ID.karvasipuli}.)<.5&&sid>${ID.karvanysty}.-.5&&sid<${ID.melanosyytit}.+.5||abs(uSel-${ID.karvatuppi}.)<.5&&sid>${ID.pullistuma}.-.5)sid=uSt[int(sid+.5)]>.5?uSel:sid;
        float e=.008,h=ch(uv,1.7); nrm=bump(nrm,tx,vec3(0.,-1.,0.),h,ch(uv+vec2(e,0.),1.7),ch(uv+vec2(0.,e),1.7),.55*(1.-lu*mix(.5,.93,aw)));
        nrm=normalize(nrm+tx*sign(vL.x)*(-.7*smoothstep(.03,.0,abs(x-fun))*up*(1.-aw)+.55*smoothstep(R0-.03,R0,x)+.5*smoothstep(.018,.0,abs(x-R0*.6))*(1.-up)));
        ao=mix(1.,.45,lu*(1.-aw)); ao*=mix(1.,.55,(1.-aw)*smoothstep(.05,.0,abs(x-hr-.012))); wet=mix(.7,1.,aw*lu);
      }`.replaceAll('uBulb(k)', '(dy?uFol.x:k>.5?' + (Math.hypot(FOL[1].b - FOL[1].a, TOP - FOL[1].y) + .02).toFixed(3) + ':(vP.x>2.99?' + (Math.hypot(FOL[2].b - FOL[2].a, TOP - FOL[2].y) + .02).toFixed(3) + ':' + (Math.hypot(FOL[0].b - FOL[0].a, TOP - FOL[0].y) + .02).toFixed(3) + '))')});

  const [mHair, dHair] = skinMat(T, uni, {
    mid:'aH.x>.85?vec3(0.):aB.xyz', attr:'attribute vec3 aC,aH;attribute vec4 aB;', vary:'varying vec3 vH;',
    shape:`vec3 c=aC,q=p-c; float mi=1.-uHair, hx=max(aH.x,0.),gone=aH.x>.85?.35*uAge:smoothstep(hx*.75,hx*.75+.3,mi*(1.+.001)+.45*uAge*(1.-aH.x*.3)-.3), s=mix(1.,.3,mi)*(1.-.35*uAge);
      if(aB.w>1.5)c=aB.xyz+(c-aB.xyz)*mix(1.,.1,clamp(max(gone,mi*.85),0.,1.)); else if(aB.w>.5)c=aB.xyz+(c-aB.xyz)*(1.-.62*mi);
      if(aH.x>.85)s=1.; p=c+q*s*(1.-.6*gone); p.y+=aB.w>1.5||aH.z<.01?baseH(aB.xz)+(aH.z<.01?blis(aB.xz):.095):lift(c); vH=aH;`,
    paint:`float n=texture(uA,vec2(vH.y*9.,vP.y*.3+vH.x)).r; float g=smoothstep(.1,.75,uAge*1.15-fract(vH.x*7.3)*.4);
      col=mix(mix(${C('#1d0f09')},${C('#5b3620')},n),mix(${C('#a9a6a1')},${C('#ece9e2')},n),g); col=mix(col,mix(${C('#8a6242')},${C('#cfae8a')},n),smoothstep(.45,1.,1.-uHair)*.75); if(vH.x>.85)col=mix(${C('#b98a63')},${C('#e8dfd0')},g);
      if(vH.x<0.)col=vH.x>-1.001?mix(col,mix(${C('#c9c6c0')},${C('#f7f5ef')},n),-vH.x):mix(col,mix(${C('#b98a63')},${C('#ecd6b8')},n),-vH.x-1.); if(vH.z>.1)col=vH.z>2.5?mix(${C('#c79a86')},${C('#ecd0bd')},n):mix(col,mix(${C('#e6d2b4')},${C('#fff8ea')},n),smoothstep(.1,.8,vH.z));
      float s=texture(uA,vec2(vP.y*2.5+vP.x,vH.x+atan(nrm.z,nrm.x)*.3)).r; nrm=normalize(nrm+vec3(0.,(s-.5)*.7,0.)); rough=.34; wet=.55;`});

  /* ---- fat lobules, sebaceous acini and tumour nodules: one instanced soft globule ---- */
  { // tumour nodules: aS.y (order) decides how deep the growth must be before the nodule appears
    for (let i = 0; i < 44; i++) {const t = i/44, d = t*1.62, sp = .62*Math.sqrt(Math.max(.06, 1 - (t*.96)**2)); G(LES + (R()*2 - 1)*sp, TOP - .28 - d, -.035 - R()*.03, .12 + .08*R()*(1 - t*.4), 2, [1.1, 1, .8], t);}
  }
  { // dart-throw packing over the unrolled hypodermis, large lobules first, gaps filled with small ones. A lobule gets smaller until it touches nothing but other fat.
    const put = [], S = .42, grid = new Map(), key = (i, j) => i*1000 + j, sizes = [[.25, 1100], [.2, 1500], [.155, 2400], [.115, small ? 900 : 3600], [.085, small ? 0 : 4200]];
    const clear = (a, y, w, r) => {const c = wall(a, y, w); let m = r; near3(c, r + .3, o => {m = Math.min(m, Math.hypot(c[0] - o.c[0], c[1] - o.c[1], c[2] - o.c[2]) - o.r - .008);}); return m;}, fits = (a, y, w, r, k, min) => {for (; r > min; r *= .93) if (clear(a, y, w(r), r*k) >= r*k) return r; return 0;};
    for (const [r0, tries] of sizes) for (let k = 0; k < tries; k++) {
      let r = r0*(.88 + R()*.24); const a = -X + R()*PERI; if (a > END && r0 < .18) continue; const y = BOT + .06 + R()*(2.12 - .02), gi0 = Math.floor(a/S), gj = Math.floor((y + 3)/S); let ok = y + r*.55 < .2 + .05*Math.sin(a*3.1) + .04*Math.sin(a*7.3 + 1);
      for (let i = -1; ok && i < 2; i++) for (let j = -1; ok && j < 2; j++) for (const p of grid.get(key(gi0 + i, gj + j)) || []) if (Math.hypot(p[0] - a, p[1] - y) < (p[2] + r)*.87) {ok = false; break;}
      if (!ok) continue; r = fits(a, y, r => .05 - r*.88, r, 1.34, Math.max(.07, r*.62)); if (!r) continue; const kk = key(gi0, gj); grid.has(kk) || grid.set(kk, []); grid.get(kk).push([a, y, r]); put.push([a, y, r]);
    }
    const back = []; for (let k = 0; k < 900; k++) {const a = -X + R()*PERI, y = BOT + .1 + R()*1.95; if (!back.some(p => Math.hypot(p[0] - a, p[1] - y) < .3)) back.push([a, y]);}
    for (const [a, y] of back) {const r = fits(a, y, r => -.14 - r, .22, 1.16, .08); if (r) G(a, y, -.14 - r, r, 3);}
    for (const [a, y, r] of put) G(a, y, .05 - r*.88, r*1.1, 0, [1 + R()*.12, 1 + R()*.1 - .05, 1]);
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), globMesh = (list, detail) => {
    const g = new T.IcosahedronGeometry(1, detail), o = new T.InstancedMesh(g, null, list.length), aS = new Float32Array(list.length*4), aI = new Float32Array(list.length);
    list.forEach((e, i) => {const f = e.a > X && e.a < X + 2*Z || e.a > 3*X + 2*Z, r = e.r; o.setMatrixAt(i, M.compose(new T.Vector3(...e.p), Q, new T.Vector3(r*e.sq[f ? 2 : 0], r*e.sq[1], r*e.sq[f ? 0 : 2]))); aS.set([e.kind % 3, e.fol, R(), r], i*4); aI[i] = e.kind == 1 ? ID.talirauhanen : e.kind == 2 ? 0 : ID.ihonalaiskudos;});
    g.setAttribute('aS', new T.InstancedBufferAttribute(aS, 4)); g.setAttribute('aId', new T.InstancedBufferAttribute(aI, 1)); return o;
  };
  const globs = globMesh(gi.filter(g => g.kind < 3), small ? 2 : 3), globs2 = globMesh(gi.filter(g => g.kind == 3), 1);
  const [mGlob, dGlob] = skinMat(T, uni, {
    mid:'instanceMatrix[3].xyz', attr:'attribute vec4 aS;', vary:'varying vec4 vG;varying vec3 vO;',
    shape:`vO=p; float s=1.; vec3 o=instanceMatrix[3].xyz,k=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);
      float l=.09*sin(p.x*3.1+aS.z*40.)*sin(p.y*2.7+aS.z*17.)+.06*sin(p.z*4.+aS.z*9.+p.y*2.); p*=1.+l;
      if(aS.x<.5)s=1.-.13*uAge; else if(aS.x<1.5){s=1.+(aS.y>.5?.22*uAcne:0.)+.08*uAge; if(aS.y>.5)o.x-=.2*uAcne; if(o.x<-1.&&o.z>1.)s*=1.-smoothstep(0.,.3,uGone); if(s<.01)o.y=-60.;}
      else {float d=.12+uDeep*.95; s=uTum*smoothstep(d+.06,d-.1,aS.y)*(.85+.4*uTum); }
      p=o+p*k*s; n=normalize(n/k); float m=aS.x<.5?.1:.07,L=aS.x<.5?.045:aS.x<1.5?.13:.035;
      float g=soft(p.x,${X}.+L,m); n.x/=max(g,.06); g=soft(p.z,${Z}+L,m); n.z/=max(g,.06); if(aS.x<.5){float h=p.y; g=soft(h,${-BOT}.,.08); if(p.y<0.){p.y=h; n.y/=max(g,.06);}} n=normalize(n);
      p.y+=lift(o); vG=aS;`,
    fh:`float cellH(vec3 p,vec3 w,float s,float o){vec3 h=vec3(texture(uA,p.zy*s+o).g,texture(uA,p.xz*s+o).g,texture(uA,p.xy*s+o).g); h=smoothstep(0.,.6,h); return dot(h,w);}`,
    paint:`vec3 w=pow(abs(nrm),vec3(6.)); w/=w.x+w.y+w.z; float k=vG.x,s=k<.5?1.15:1.7,e=.008,o=vG.z; float h=cellH(vP,w,s,o),n=texture(uA,vP.xy*.6+vP.zz+o).r;
      vec3 g=vec3(cellH(vP+vec3(e,0.,0.),w,s,o),cellH(vP+vec3(0.,e,0.),w,s,o),cellH(vP+vec3(0.,0.,e),w,s,o))-h; nrm=normalize(nrm-(k<.5?.5:.65)*(g-nrm*dot(g,nrm)));
      float d=max(abs(vP.x)-${X}.,abs(vP.z)-${Z}); ao=smoothstep(-.3,.02,d)*.7+.3;
      if(k<.5){col=mix(${C('#e79a1c')},${C('#ffd65c')},n*.7+.35*h+.25*(o-.5)); col=mix(col,${C('#c4581f')},(1.-smoothstep(-.24,-.02,d))*.5);
        float v=abs(texture(uB,vP.xy*.55+vP.zz*.4+o).b-.5); col=mix(col,${C('#c2412a')},smoothstep(.013,.0,v)*.5); col=mix(col,${C('#e8c07a')},uAge*.3); rough=.36; wet=1.; glow=col*vec3(.05,.03,.0)*ao;}
      else if(k<1.5){col=mix(${C('#c98a42')},${C('#f8dc9c')},h*.6+.4*n); float nu=1.-smoothstep(.1,.24,texture(uB,vP.xy*s+o).r); col=mix(col,${C('#b98458')},nu*w.z*.5); col=mix(col,${C('#d9604a')},uAcne*vG.y*.35); rough=.38; wet=.9; ao=mix(.4,1.,smoothstep(-.1,.03,d));}
      else {float pe=smoothstep(.02,.3,dot(uCol,vec3(.33))); col=uCol*(.7+.9*h*n+.5*o)+(1.-pe)*(${C('#8a4a28')}*.4*smoothstep(.45,1.,o*.6+n*.7)+${C('#59617c')}*.14*smoothstep(.4,0.,o))+${C('#7a3b2c')}*.12*n; col=mix(col,mix(${C('#a06a86')},${C('#f6d9d2')},h),pe*.45); rough=mix(.34,.22,pe); wet=1.; ao=mix(.45,1.,smoothstep(-.1,.02,d));}`});

  /* ---- free cells: lymphocytes round the vessels, neutrophils round the plugged follicle ---- */
  const ci = []; for (let i = 0; i < (small ? 130 : 240); i++) {
    const ac = i % 4 == 3, an = R()*6.283, rr = .46 + R()*.3, a = ac ? ACNE + .05 + Math.cos(an)*rr*1.05 : -X + .05 + R()*(END + X - .1), y = ac ? 1.38 + Math.sin(an)*rr*.95 : R() < .7 ? 1.62 - R()*R()*.62 : .1 + R()*.8;
    if (y < 1.72) ci.push([a, y, .004 + R()*.012, .021 + R()*.013, ac ? 1 : 0]);}
  const cg = new T.IcosahedronGeometry(1, 1), cells = new T.InstancedMesh(cg, null, ci.length), cS = new Float32Array(ci.length*2);
  ci.forEach(([a, y, w, r, k], i) => {cells.setMatrixAt(i, M.compose(new T.Vector3(...wall(a, y, w)), Q, new T.Vector3(r, r*(.8 + R()*.3), r))); cS.set([k, R()], i*2);}); cg.setAttribute('aId', new T.InstancedBufferAttribute(new Float32Array(ci.length), 1)); cg.setAttribute('aK', new T.InstancedBufferAttribute(cS, 2));
  const [mCell, dCell] = skinMat(T, uni, {
    mid:'vec3(0.)', attr:'attribute vec2 aK;', vary:'varying vec2 vK;varying vec3 vO;',
    shape:`vO=p; vK=aK; float f=aK.x>.5?uAcne:max(uInf,uTum*.35); float s=smoothstep(aK.y*.8,aK.y*.8+.2,f); vec3 o=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; p=o+(instanceMatrix*vec4(p,0.)).xyz*s; p.y+=lift(o);`,
    paint:`float n=texture(uA,vO.xy*.4+vK.y).r; col=mix(${C('#4b3b86')},${C('#a79ad0')},n); if(vK.x>.5)col=mix(${C('#7a5a86')},${C('#e9ddc6')},n); nrm=normalize(nrm+(vec3(texture(uA,vO.xy*.6+vK.y).r,texture(uA,vO.yx*.6).r,.5)-.5)*1.2); rough=.4; wet=.8;`});

  /* ---- scales: curled keratin flakes on the surface ---- */
  const fg = buf(T, {position:3, normal:3}); {const s = small ? 6 : 8, rg = 3; fg.add({position:[0, 0, 0], normal:[0, 1, 0]});
    for (let i = 1; i <= rg; i++) for (let j = 0; j < s; j++) {const f = j/s*6.2832, r = i/rg*(1 + .22*Math.sin(f*3 + 1) + .14*Math.sin(f*5)), h = .3*(i/rg)**2.4*(.7 + .6*Math.sin(f + .5)); fg.add({position:[Math.cos(f)*r, h, Math.sin(f)*r], normal:V.nor([-Math.cos(f)*.5*i/rg, 1, -Math.sin(f)*.5*i/rg])});
      const a = 1 + (i - 1)*s + j, b = 1 + (i - 1)*s + (j + 1) % s; i == 1 ? fg.tri(0, b, a) : fg.tri(a - s, b - s, a, b - s, b, a);}}
  const flG = fg.make(), nF = small ? 150 : 280, flakes = new T.InstancedMesh(flG, null, nF), fS = new Float32Array(nF*4);
  for (let i = 0; i < nF; i++) {const r = .07 + R()*R()*.2, x = (R()*2 - 1)*(X - .1), z = (R()*2 - 1)*(Z - .06); flakes.setMatrixAt(i, M.compose(new T.Vector3(0, 0, 0), new T.Quaternion().setFromEuler(new T.Euler((R() - .5)*.55, R()*6.28, (R() - .5)*.55)), new T.Vector3(r, r*(.4 + R()*.6), r*(.6 + R()*.4)))); fS.set([x, z, R(), .015 + R()*.05], i*4);}
  flG.setAttribute('aId', new T.InstancedBufferAttribute(new Float32Array(nF).fill(1), 1)); flG.setAttribute('aF', new T.InstancedBufferAttribute(fS, 4));
  const [mFlake, dFlake] = skinMat(T, uni, {side:T.DoubleSide,
    mid:'vec3(0.)', attr:'attribute vec4 aF;', vary:'varying vec3 vO;',
    shape:`vO=vec3(p.xz,aF.z); float s=smoothstep(aF.z*.75,aF.z*.75+.25,uFlake); n=normalize((instanceMatrix*vec4(n,0.)).xyz); vec3 o=vec3(aF.x,${TOP}.+baseH(aF.xy)+blis(aF.xy)+aF.w,aF.y); p=o+(instanceMatrix*vec4(p,0.)).xyz*s-vec3(0.,(1.-s)*.1,0.);`,
    paint:`float n=texture(uA,vO.xy*.23+vO.z).r,l=texture(uA,vec2(vO.x*.1+vO.z,vO.y*.8)).r; float r=length(vO.xy); col=mix(${C('#cdb7a4')},${C('#fbf6ee')},n*.6+.5*l); col=mix(col,${C('#e3a58d')},smoothstep(.6,.0,r)*.45); nrm=normalize(nrm+vec3(l-.5,0.,n-.5)*.9); rough=.62; wet=.25; glow=col*.03;`});

  /* ---- the block itself: top grid, four cut faces, recessed hypodermis backing, underside ---- */
  const bb = buf(T, {position:3, normal:3, aA:2, aId:1}), NX = small ? 120 : 190, NZ = small ? 64 : 100;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {const k = bb.add({position:[-X + 2*X*i/NX, TOP, -Z + 2*Z*j/NZ], normal:[0, 1, 0], aA:[0, 0], aId:[0]}); if (i && j) bb.tri(k - NX - 2, k - 1, k - NX - 1, k - NX - 1, k - 1, k);}
  for (let l = 2; l < 6; l++) {const nx = NX >> 1, nz = NZ >> 1; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {const k = bb.add({position:[-X + 2*X*i/nx, TOP, -Z + 2*Z*j/nz], normal:[0, 1, 0], aA:[0, l + 1], aId:[0]}); if (i && j) bb.tri(k - nx - 2, k - 1, k - nx - 1, k - nx - 1, k - 1, k);}} // tops of the deeper layers, drawn when the one above is hidden
  { // face rows: y, outward offset; the dermis ends in a wavy lip that rolls inwards over the fat
    const rows = [2, 1.8, 1.5, 1.2, .9, .6, .35, 0, -.02, -.12, -1, -2], seg = [[-X, NX], [X, NZ], [X + 2*Z, NX/2 | 0], [3*X + 2*Z, NZ/2 | 0]], len = [2*X, 2*Z, 2*X, 2*Z];
    seg.forEach(([a0, n], f) => rows.forEach((y, j) => {for (let i = 0; i <= n; i++) {
      const s = i/n, a = a0 + len[f]*clamp(s, 1e-5, 1 - 1e-5), lip = .13 + .05*Math.sin(a*3.1) + .04*Math.sin(a*7.3 + 1), yy = j > 6 && j < 10 ? y + lip : y, inn = j < 8 ? 0 : j == 8 ? -.05 : -.3;
      const p = wall(a, yy, 0), n0 = V.sub(wall(a, yy, 1), p), e = clamp(1 - Math.min(s, 1 - s)*len[f]/.3); // keep recessed corners closed
      const pp = V.add(p, n0, inn); if (inn < -.1 && e > 0) {const t = f % 2 ? 2 : 0; pp[t] = clamp(pp[t], t ? -Z + .3 : -X + .3, t ? Z - .3 : X - .3);}
      const k = bb.add({position:pp, normal:j == 8 ? V.nor(V.add(n0, [0, -1, 0])) : n0, aA:[a, 1], aId:[0]}); if (i && j) bb.tri(k - n - 2, k - 1, k - n - 1, k - n - 1, k - 1, k);}}));
    const o = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => bb.add({position:[x*(X - .02), BOT + .005, z*(Z - .02)], normal:[0, -1, 0], aA:[0, 2], aId:[0]})); bb.tri(o[0], o[1], o[2], o[0], o[2], o[3]);
  }
  // contact shadows of everything that stands out of the cut, unrolled to a small texture (a, y)
  const AW = 512, AH = 96, ao = new Float32Array(AW*AH), aoD = new Uint8Array(AW*AH*4);
  for (const [c, r] of shade) {
    const f = c[2] > Z - .3 && c[0] < X - .001 ? c[0] : c[0] > X - .3 ? X + Z - c[2] : null; if (f === null || c[1] < -.2) continue; const px = (f + X)/PERI*AW, py = c[1]/2.1*AH, s = r*1.25 + .035, sx = s/PERI*AW, sy = s/2.1*AH;
    for (let y = Math.max(0, py - sy*2.4 | 0); y < Math.min(AH, py + sy*2.4); y++) for (let x = Math.floor(px - sx*2.4); x < px + sx*2.4; x++) {const d = ((x + .5 - px)/sx)**2 + ((y + .5 - py)/sy + .25)**2, v = Math.exp(-d*d*.8), i = y*AW + (x + AW) % AW; if (v > ao[i]) ao[i] = v;}
  }
  ao.forEach((v, i) => {aoD[i*4] = v*255; aoD[i*4 + 3] = 255;});
  const tAO = new T.DataTexture(aoD, AW, AH); Object.assign(tAO, {magFilter:T.LinearFilter, minFilter:T.LinearFilter, wrapS:T.RepeatWrapping, needsUpdate:true}); trash.push(tAO); uni.uAO.value = tAO;

  const [mBody, dBody] = skinMat(T, uni, {
    attr:'attribute vec2 aA;', vary:'varying vec2 vA;varying vec3 vS;',
    shape:`vA=aA; vec2 q=p.xz; float b=${TOP}.+baseH(q),bl=blis(q); vS=vec3(b+bl,b,bl);
      if(aA.y<.5){float e=.022; vec2 c=vec2(baseH(q+vec2(e,0.))+blis(q+vec2(e,0.)),baseH(q+vec2(0.,e))+blis(q+vec2(0.,e)))-(b+bl-${TOP}.); p.y=b+bl; n=normalize(vec3(-c.x,e,-c.y));}
      else if(aA.y<1.5)p.y=p.y>1.99?b+bl:p.y+lift(p);
      else if(aA.y>2.5){int l=int(aA.y-.5); float d=l==2?${LAY[1]}:l==3?${LAY[2]}+.05:l==4?${LAY[3]}:${LAY[4]}; p.y-=d; p.y+=lift(p); vec2 g=l==3?.05*cos(vec2(q.x*18.2+1.1*sin(q.x*1.7+.5)+sin(q.y*3.),q.y*17.)):l==5?.04*cos(vec2(q.x*13.+sin(q.y*5.),q.y*12.+sin(q.x*4.))):vec2(0.);
        p.y-=g.x+g.y; n=normalize(vec3(-g.y*3.,1.,-g.x*3.)); if(uSt[l]<.5||uSt[l-1]>.5)p=vec3(0.,-60.,0.);}
      if(aA.y<.5&&uSt[1]<.5)p=vec3(0.,-60.,0.);`,
    fh:`uniform sampler2D uAO;
      float pore(vec2 p){vec2 q=p*.27+.3; return smoothstep(.13,.02,texture(uB,q).r)*step(.55,texture(uB,q).g);}
      float topB(vec2 p){float s=texture(uB,p*.5).a, f=texture(uA,p*1.9).g; return .95*s+.16*smoothstep(0.,.3,f)+.45*texture(uA,p*1.4).r-pore(p)*.6+uFlake*1.1*smoothstep(0.,.2,texture(uA,p*.4).g)*texture(uB,p*1.3).b;}
      // epidermis thickness at a: x = suprapapillary (thin) part, y = bottom of the ridge there
      float SC=0.,BU=0.; vec2 epi(float a){float E=.36*uEpi*(1.-.36*uAge)*(1.-.3*SC),t=min(.19*pow(uEpi,.35)*(1.-.15*uAge),E*.82); return vec2(t,mix(t,E,mix(mix(peg(a),.3,uAge*.88),.14,SC)));}
      float fib(vec2 u,float pap){float c=texture(uA,u*vec2(.5,.62)).b, f=texture(uA,vec2(u.y,u.x)*vec2(.9,1.5)).b; return mix(c,f*.7,pap)+.12*texture(uA,u*3.).r;}
      float lamH(float a,float d,float cn){float t=texture(uA,vec2(a*.7,d*3.)).r; return smoothstep(.3,.7,texture(uA,vec2(a*.55+d*2.,d*7.5+t*.25)).r)*.7+.3*(.5+.5*sin((d/cn*3.+t*4.)*6.2832));}
      float cellz(vec2 u){return smoothstep(0.,.28,texture(uA,u*vec2(1.55,1.9)).g);}
      float tumF(float a,float d){float W=.72+.18*uDeep, D=.42+uDeep*1.32; vec2 q=vec2((a-${LES})/W,d/D); float n=texture(uA,vec2(a,d)*.42).r-.5,m=texture(uB,vec2(a,d)*.95).b-.5; return uTum*1.25-(dot(q,q)+(n*1.5+m*.7)*min(1.,uTum*1.5)+(1.-uTum)*.25)-step(uTum,.001);}`,
    paint:`vec3 red=${C('#c4301f')};
      if(vA.y<.5){ // ---- skin surface
        sid=1.;
        vec2 p=vP.xz; float e=.01,h=topB(p),n=texture(uA,p*.31).r,m=texture(uB,p*.17).b,f=texture(uB,p*.5).a; nrm=bump(nrm,vec3(1.,0.,0.),vec3(0.,0.,1.),h,topB(p+vec2(e,0.)),topB(p+vec2(0.,e)),.4+.18*uAge+.3*uFlake);
        col=mix(${C('#d8987a')},${C('#efbfa2')},smoothstep(.2,.8,n*.6+m*.5)); col=mix(col,${C('#cf6f58')},smoothstep(.45,.8,texture(uB,p*.45+.2).b)*.45);
        col*=mix(vec3(.85,.74,.69),vec3(1.01),smoothstep(.1,1.,f)); col*=1.-.5*pore(p);
        col=mix(col,${C('#d9b48e')}*(.75+.4*n),uAge*.5); float ls=texture(uB,p*.13+.6).r+(n-.5)*.35; col=mix(col,${C('#94603c')}*(.8+.4*n),uAge*.8*smoothstep(.3,.2,ls)); col=mix(col,${C('#a83a30')},uAge*.5*smoothstep(.012,.0,abs(texture(uB,p*.24+.1).b-.47))*smoothstep(.4,.6,m));
        rough=mix(.5,.62,uAge); wet=mix(.24,.12,uAge);
        float inf=uInf*(.62+.5*smoothstep(.3,.6,m)); col=mix(col,col*vec3(1.05,.42,.36)+red*.14,clamp(inf,0.,1.));
        vec2 q=p-vec2(${LES}-.2,.9); float w=dot(q*vec2(.5,.72),q*vec2(.5,.72)); w=w*w*1.3+(n-.5)*.3; col=mix(col,${C('#f5d3bf')},uWheal*exp(-w*1.4)*.75); col=mix(col,red,uWheal*.55*exp(-pow((w-1.15)*1.6,2.)));
        float ar=length(p-vec2(${ACNE},${Z}))+(n-.5)*.12; col=mix(col,red,uAcne*.72*exp(-ar*ar*4.5)); col=mix(col,mix(${C('#f2dc8c')},${C('#fffbe2')},n),uAcne*smoothstep(.17,.09,ar)); wet=mix(wet,1.,uAcne*smoothstep(.5,.1,ar)); rough=mix(rough,.28,uAcne*smoothstep(.5,.1,ar));
        // lesion: irregular border, uneven pigment; light colours turn pearly with fine vessels
        float l=lesR(p)+(n-.5)*.9+(texture(uB,p*.8).b-.5)*.35, pe=smoothstep(.02,.3,dot(uCol,vec3(.33))), t=uTum*smoothstep(.98,.84,l/(.45+.55*uTum));
        vec3 pg=uCol*(.6+1.1*texture(uB,p*.5).b)+${C('#6b3a22')}*.5*smoothstep(.45,.7,n)*(1.-pe); pg=mix(pg,${C('#454a5c')},(1.-pe)*.35*smoothstep(.55,.7,m)); pg=mix(pg,mix(uCol,${C('#ffe9df')},.45),pe*.6); pg=mix(pg,red,pe*.75*smoothstep(.016,.0,abs(texture(uB,p*.33).b-.5)));
        pg+=(1.-pe)*${C('#8a4a28')}*(.25+.9*n)*smoothstep(.45,.85,l); col=mix(col,pg,t*mix(.96,.8,pe)); rough=mix(rough,mix(.55,.3,pe),t); wet=mix(wet,mix(.12,.85,pe),t);
        float bz=smoothstep(.02,.3,vS.z); col=mix(col,mix(${C('#e5a372')},${C('#f8d9a4')},n),bz*.62); col=mix(col,red,uBlis*.45*exp(-pow((length((p-vec2(${LES}-.1,${Z}))*vec2(1.,1.12))-1.1)*4.,2.))); rough=mix(rough,.2,bz); wet=mix(wet,1.,bz); nrm=normalize(mix(nrm,normalize(vN),bz*.55));
        if(uScar+uBurn>0.){float w=scr(vec3(p.x,2.,p.y)),S=uScar*w,B=uBurn*w*(1.-uScar); col=mix(col,mix(mix(${C('#4a1d15')},${C('#b9836a')},smoothstep(.35,.7,n)),red,.25*smoothstep(.5,.7,m)),B*.9); rough=mix(rough,.55,B);
          col=mix(col,mix(${C('#e3a491')},${C('#f7d9cb')},n*.7+.3*m),S*.92); nrm=normalize(mix(nrm,normalize(vN+vec3(.05*(n-.5),0.,.12*(texture(uA,vec2(p.x*.2,p.y*1.3)).r-.5))),S*.9)); rough=mix(rough,.3,S); wet=mix(wet,.55,S); f=mix(f,1.,S);}
        float sc=uFlake*smoothstep(.36,.6,n*.5+m*.55+.1*uFlake); col=mix(col,mix(${C('#cdb5a4')},${C('#fffaf2')},texture(uB,p*1.3).b*1.2),sc*.85); rough=mix(rough,.7,sc); wet*=1.-.8*sc; ao=.75+.25*smoothstep(0.,.5,f); glow=col*vec3(.03,.012,.008);
      } else if(vA.y>2.5){ // ---- top of a deeper layer
        sid=floor(vA.y-.5); vec2 p=vP.xz; float e=.01,n=texture(uA,p*.35).r; vec3 a1,a2; float h,hx,hy;
        if(sid<2.5){a1=${C('#c87462')};a2=${C('#eda68b')}; h=cellz(p);hx=cellz(p+vec2(e,0.));hy=cellz(p+vec2(0.,e));} else if(sid<4.5){a1=${C('#b9604f')};a2=${C('#f3bfa6')}; h=fib(p,.2);hx=fib(p+vec2(e,0.),.2);hy=fib(p+vec2(0.,e),.2);} else {a1=${C('#e79a1c')};a2=${C('#ffd65c')}; h=cellz(p*.8);hx=cellz(p*.8+vec2(e,0.));hy=cellz(p*.8+vec2(0.,e));}
        col=mix(a1,a2,.6*h+.5*n); nrm=bump(nrm,vec3(1.,0.,0.),vec3(0.,0.,1.),h,hx,hy,.8); rough=.45; wet=.6; }
      else if(vA.y>1.5){sid=5.; col=${C('#b98a4c')}; ao=.5; }
      else { // ---- cut faces: painted from the depth under the surface
        if(uScar+uBurn>0.){float w=scr(vP); SC=uScar*w; BU=uBurn*w*(1.-uScar);}
        float a=vA.x,y=vP.y,d=vS.x-y,db=vS.y-y,aa=max(fwidth(d),.002); vec2 u=vec2(a,y),ep=epi(a); float bl=smoothstep(.01,.07,vS.z),roof=mix(ep.y,ep.x,bl);
        float wob=(texture(uA,u*2.1).r-.5)*.03; float E=smoothstep(roof+aa+wob,roof-aa+wob,d), fl=(1.-E)*bl*smoothstep(ep.y+aa,ep.y-aa,db);
        float dd=db-ep.y,pap=smoothstep(.7,.05,dd-.1*peg(a)+(texture(uA,vec2(a,y)*.4).r-.5)*.8); vec2 fu=vec2(a,y-.4*(vS.y-2.)); float F=fib(fu,pap),tone=texture(uA,fu*vec2(.5,.62)).a,n=texture(uA,u*.45).r,cz=cellz(vec2(a,d)),nu=1.-smoothstep(.12,.27,texture(uB,vec2(a,d)*vec2(1.55,1.9)).r);
        // dermis: collagen bundles over a darker ground; ageing thins them, oedema pushes them apart
        float gap=smoothstep(.12+.24*uAge+.2*uWheal,.62+.2*uAge+.12*uWheal,F); vec3 co=mix(${C('#cf7c69')},${C('#f3bfa6')},tone*.7+.3*n); co=mix(co,${C('#e79a88')},pap*.5);
        vec3 gr=mix(${C('#7d2f2a')},${C('#a8503f')},n); gr=mix(gr,${C('#e9b7a4')},uWheal*.7); col=mix(gr,co,gap)*(.8+.3*F); col=mix(col,${C('#dcb189')}*(.6+.5*F),uAge*.38);
        if(SC>0.){float s1=texture(uA,vec2(a*.22,y*2.3+.12*sin(a*2.2))).b,s2=texture(uA,vec2(a*.5+.3,y*4.6+.08*sin(a*3.1))).r; // scar: dense collagen in sheets along the surface, few vessels, nothing of the skin's own structures
          col=mix(col,mix(${C('#c98a7c')},${C('#fbe3d8')},smoothstep(.2,.8,s1*.75+.35*s2-.05)),SC*.93);}
        if(BU>0.)col=mix(col,mix(${C('#35140f')},${C('#94604c')},n*.6+.4*F),BU*.85*smoothstep(-.1,.9,y+.4*n));
        float hy=smoothstep(.0,-.1,y-(.13+.05*sin(a*3.1)+.04*sin(a*7.3+1.))); 
        col=mix(col,col*vec3(1.1,.5,.45),uInf*.6*smoothstep(1.,.0,dd)); col=mix(col,${C('#f2c7b6')},uWheal*.3*smoothstep(1.3,.2,dd)); float ar=length((u-vec2(${ACNE}+.06,1.4))*vec2(1.,.8)); col=mix(col,col*vec3(1.1,.36,.3),uAcne*smoothstep(.95,.4,ar)*step(a,3.2));
        rough=.44; wet=.72;
        // epidermis, bottom up: basal row, spinous, granular, clear line, horny layer
        float bd=roof-d,cn=.05*(1.+1.5*uFlake+.35*(uEpi-1.))*(1.-.1*uAge)*(.85+.3*n); vec3 sp=mix(${C('#c87462')},${C('#eda68b')},cz); sp=mix(sp,${C('#8a3f52')},nu*.6);
        vec3 ec=mix(sp,mix(${C('#6d3122')},${C('#a85c42')},.35+.4*cz),smoothstep(.055,.012,bd)*.85); float gn=smoothstep(cn+.075,cn+.03,d); ec=mix(ec,mix(${C('#8c4a48')},${C('#dd9f86')},texture(uA,u*6.).r),gn*.75*(1.-.7*uFlake));
        float lam=lamH(a,d,cn); vec3 ho=mix(${C('#b98d6c')},${C('#fbe9d2')},lam*.65+.35*n); ec=mix(ec,${C('#f9dcc0')},smoothstep(.014,.0,abs(d-cn))*.7); float hs=smoothstep(cn+aa,cn-aa,d); ec=mix(ec,ho,hs);
        ec=mix(ec,ec*vec3(1.06,.62,.56),uInf*.45*(1.-hs)); ec=mix(ec,mix(${C('#1d0c09')},${C('#6e4030')},n),BU*.92); col=mix(col,ec,E); wet=mix(wet,mix(.75,.3,hs),E); rough=mix(rough,mix(.4,.6,hs),E);
        // blister fluid
        vec3 fc=mix(${C('#d98a45')},${C('#ffe3a0')},smoothstep(0.,.5,d-roof)*.6+.4*n); col=mix(col,fc,fl*.9); float fr=smoothstep(.09,.0,d-roof)*fl;
        // tumour nests
        float tf=a<3.6?tumF(a,db-.12):-1., tm=smoothstep(-.03,.09,tf)*(1.-hs), pe=smoothstep(.02,.3,dot(uCol,vec3(.33))); vec3 tc=mix(uCol*.6,uCol*1.5+${C('#7a3b2c')}*.12,cz*n*1.3)+(1.-pe)*${C('#8a4a28')}*.55*smoothstep(.42,.75,n*.6+cz*.25+.2*(1.-tf)); tc=mix(tc,mix(${C('#8d5a78')},${C('#f2cfcb')},cz),pe*.45); tc=mix(tc,mix(uCol*.4,${C('#6b3a62')},pe),smoothstep(.16,.02,tf)*.7); col=mix(col,tc,tm*.96); wet=mix(wet,1.,tm);
        float sh=texture(uAO,vec2((a+${X}.)/${PERI.toFixed(2)},y/2.1)).r*step(-.1,y)*(1.-E*.7)*(1.-fl)*(1.-.92*SC); 
        sid=hy>.5?5.:fl>.5?2.:E>.5?(hs>.5?1.:2.):dd<.42?3.:4.; if(SC>.5&&(sid==3.||sid==4.))sid=${ID.arpi}.;
        // relief: bundles, cells and the step where the epidermis stands proud of the dermis
        float ee=.009; vec3 tx=abs(nrm.z)>.5?vec3(sign(nrm.z),0.,0.):vec3(0.,0.,-sign(nrm.x)); vec2 ux=vec2(ee,0.),uy=vec2(0.,ee);
        float ka=(1.-E)*(1.-fl),h=fib(fu,pap),hx=fib(fu+ux,pap),hy2=fib(fu+uy,pap); vec3 nd=bump(nrm,tx,vec3(0.,1.,0.),h,hx,hy2,mix(2.3,1.3,uAge)*(1.-.8*SC));
        vec2 cu=vec2(a,d); float c0=cellz(cu),c1=cellz(cu+ux),c2=cellz(cu-uy); vec3 ne=bump(nrm,tx,vec3(0.,1.,0.),c0,c1,c2,.38); ne=mix(ne,normalize(nrm+vec3(0.,(lamH(a,d+.004,cn)-lam)*1.6,0.)),hs);
        float bx=mix(epi(a+.02).y,epi(a+.02).x,bl)-roof, st=smoothstep(.045,.0,abs(bd-.012)); ne=normalize(ne+.9*st*normalize(vec3(0.,-1.,0.)+tx*bx/.02)*(1.-bl*.4));
        nrm=normalize(mix(nrm,nd,ka)+ne*E*2.); nrm=mix(nrm,normalize(vN),fl*.9); nrm=normalize(mix(nrm,normalize(ne*.6+nd*.6),tm));
        ao=mix(1.,.38,sh)*mix(1.,mix(.5,1.,smoothstep(.1,.6,F)),ka*(1.-tm)); ao*=mix(1.,.55,(1.-E)*(1.-bl)*smoothstep(.075,.0,d-roof)); ao*=1.-.5*fr; wet=mix(wet,1.,fl); rough=mix(rough,.12,fl);
        if(hy>0.){col=mix(col,mix(${C('#a5561f')},${C('#e3a34e')},texture(uA,u*.7).b),hy); ao=mix(ao,.5,hy);} glow=col*vec3(.035,.014,.01)*ao+fc*fl*.1;
      }`});

  /* ---- meshes ---- */
  const gm = [[bb.make(), mBody, dBody], [tb.make(), mTube, dTube], [sb.make(), mSec, dSec], [hb.make(), mHair, dHair]].map(([g, m, d]) => {const o = new T.Mesh(g, m); o.customDepthMaterial = d; return o;});
  [[globs, mGlob, dGlob], [globs2, mGlob, dGlob], [cells, mCell, dCell], [flakes, mFlake, dFlake]].forEach(([o, m, d]) => {o.material = m; o.customDepthMaterial = d; gm.push(o);});
  gm.forEach((o, i) => {o.name = 'ihopala-' + ['lohko', 'putket', 'tupet', 'karvat', 'rasva', 'rasva-tausta', 'solut', 'hilse'][i]; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; group.add(o); trash.push(o.geometry, o.material, o.customDepthMaterial);});

  /* ---- the front follicle over the hair cycle. S comes from karvankasvu.js: ext, act, stem and the two hairs. Without S the ordinary follicle is back. ---- */
  const F0 = FOL[0], ax0 = folAxis(F0), way = [[0, ...ax0(0)]]; for (let i = 1; i <= 120; i++) {const p = ax0(i/120), w = way[i-1]; way.push([w[0] + Math.hypot(p[0] - w[1], p[1] - w[2]), ...p]);}
  const FULL = way[120][0], REST = .5, deep = d => {const i = way.findIndex(w => w[0] >= d); if (i < 1) return i ? way[120].slice(1) : way[0].slice(1); const a = way[i-1], b = way[i], t = (d - a[0])/(b[0] - a[0]); return [1, 2, 3].map(k => mix(a[k], b[k], t));}; // place on the axis at a depth along the follicle
  const dyn = [[mSec, dSec, 'tuppi'], [mHair, dHair, 'karva']].map(([m, d, n]) => {const o = new T.Mesh(new T.BufferGeometry(), m); o.customDepthMaterial = d; o.name = 'ihopala-kasvu-' + n; o.castShadow = o.receiveShadow = true; o.frustumCulled = o.visible = false; group.add(o); trash.push({dispose:() => o.geometry.dispose()}); return o;});
  const tiny = (f, k, bs, at) => {const ax = t => folAxis(f)(t*k), pts = []; let L = 0, was = ax(0); for (let i = 1; i <= 60; i++) {const p = ax(i/60); L += Math.hypot(p[0] - was[0], p[1] - was[1]); was = p; pts.push([L, p]);} const c = d => (pts.find(p => p[0] >= d) || pts[59])[1], [a, y] = c(L - .18*bs), [e, g] = c(1.5), q = bs*f.r;
    return [['karvanysty', a, y - .056*q, .07*q], ['melanosyytit', a - .01, y + .115*q, .04*q], ['matriksi', a - .135*q, y - .02*q, .045*q], ['pullistuma', e - .105*f.r, g, .05*f.r]].map(([id, a, y, r]) => ({id:ID[id], c:wall(a, y, .05), r, f:at}));}; // middle of the painted structures
  const spots = FOL.flatMap((f, i) => tiny(f, 1, 1, i)); let S0 = null, dynSolid = [], dynSpots = [];
  function strand(q0, q1, {r = .04, club = 0, sleeve = 0, side = 0, fall = 0, tone = 0} = {}) { // hair from q0 to q1, mm along the follicle from the skin, minus is down
    const O = wall(F0.a, TOP, .045), cv = q => {if (q <= 0) {const [a, y, w] = deep(-q); return wall(a + side*sstep(0, .4, -q), y, mix(.045, w + .012, sstep(0, .3, -q)));} const s = q/1.6, v = Math.min(s, .9), e = s - v; return [O[0] - .24*v - .62*v*v - 1.36*e, O[1] + 1.65*(v - .22*v*v) + e, O[2] + .1*v + .09*v*v + .26*e];};
    const n = small ? 34 : 56, m = small ? 7 : 10, drop = [-.35*fall, -1.5*fall*fall, .9*fall], thin = 1 - sstep(.55, 1, fall); let u = null; if (q1 - q0 < .02) return;
    for (let i = 0; i <= n; i++) {
      const E = Math.min(.3, (q1 - q0)/2), q = i < 12 ? q0 + E*i/12 : mix(q0 + E, q1, ((i - 12)/(n - 12))**(q1 - q0 > 5 ? 1.9 : 1)), l = q - q0, t = l/(q1 - q0), c = V.add(cv(q), drop), d = V.nor(V.sub(cv(q + .01), cv(q))); if (!u) u = V.nor(V.cross(d, [0, 0, 1])); u = V.nor(V.add(u, d, -V.dot(u, d))); const v = V.cross(d, u);
      const cap = Math.sqrt(1 - (1 - clamp(l/(club ? .07 : .02), .06))**2), tip = 1 - (1 - clamp((q1 - q)/.7))**2.2, sl = sleeve*sstep(1.15, .95, l), rr = thin*cap*Math.max(r*.06, r*Math.max(tip, .06)*(1 + club*Math.exp(-(((l - .07)/.07)**2)) + .75*sl)), code = Math.max(club*sstep(.24, .12, l), 2*sl), out = q > 0;
      hairs.push({c, r:rr, id:ID.karva, o:out ? O : null}); for (let j = 0; j <= m; j++) {const f = j/m*6.2832, e = V.add(u.map(k => k*Math.cos(f)), v, Math.sin(f)), k = hb.add({position:V.add(c, e, rr), normal:e, aC:c, aB:[...O, out ? 2 : 0], aH:[tone ? -tone : .02, t, r + code], aId:[ID.karva]}); if (i && j) hb.tri(k - m - 2, k - m - 1, k - 1, k - m - 1, k, k - 1);}
    }
  }
  function grow(S) {
    S0 = S; hairs.length = hairsAll; const [s, h] = first, on = !!S; gm[2].geometry.setDrawRange(on ? s : 0, Infinity); gm[3].geometry.setDrawRange(on ? h : 0, Infinity); for (const o of dyn) o.visible = on;
    dynSolid = []; const Z = S?.size ?? 1, gone = S?.gone || 0, scar = S?.scar || 0, E = (S?.ext ?? 1)*clamp((Z - .05)/.95), k = mix(REST, 1, E)*(1 - .96*gone), bs = (.5 + .5*E*E)*(1 - .6*gone)*mix(.75, 1, Z), slim = mix(.62, 1, Z)*(1 - .6*gone), u = Math.min(119, Math.floor(k*120)), len = mix(way[u][0], way[u+1][0], k*120 - u); uni.uExt.value = E; uni.uPig.value = S?.pig ?? 1; uni.uBurn.value = S?.burn || 0; uni.uGone.value = gone; uni.uScar.value = scar; uni.uDet.value = Math.max(scar, sstep(.6, .25, Z)); open[0].z = Math.max(.004, .13*mix(.6, 1, Z)*(1 - gone)); Object.assign(uni.uFol.value, {x:len - .18*bs, y:bs, z:S?.act ?? 1, w:S?.stem ?? 0});
    if (on) {
      const ax = t => ax0(t*k), rf = (t, L) => {const e = len - L; let r = (.098 + .02*sstep(.5, 1, t*k) + .03*Math.exp(-(((L - 1.5)/.13)**2)))*mix(1, slim, sstep(.1, .7, L)) + .27*Math.exp(-((L/.2)**1.5)); r = mix(r, .2*bs, sstep(.62*bs, .3*bs, e)); return (1 - .97*sstep(.6, 1, gone))*Math.max(.004, e < .2*bs ? .2*bs*Math.sqrt(Math.max(0, 1 - (1 - e/(.2*bs))**2)) : r);};
      sb = buf(T, spec); section(ax, rf, 84, .25, wall(...ax(.42)), 1 - .75*bs/len, ID.karvatuppi, len - .48*bs); hb = buf(T, specH); const bottom = -len + .34*bs;
      if (E < .97 && !scar) for (let h = 0; h < 1; h++) {const n = 26, r = scar > .02 ? .04 : .035*Math.sqrt(1 - E), sc = scar ? ID.arpi : ID.karvatuppi, up = scar > .02 ? 1.9 : Math.max(.16, len - .04), wd = scar*[0, -.075, .075, -.03, .04][h], ph = h*1.9; for (let i = 0; i <= n; i++) {const q = mix(up, FULL - .05 - (h ? .25*(h % 3) : 0), i/n), p = deep(q), taper = Math.sin(Math.PI*clamp(i/n, .08, .92))**.5, c = wall(p[0] + wd*taper + .02*Math.sin(q*9 + ph), p[1], .015 + .02*(h % 2)), w = r*(i && i < n ? 1 + .25*Math.sin(q*23 + ph) : .3)*(scar ? sstep(-.05, .22, i/n)*sstep(1.05, .85, i/n) : 1); dynSolid.push({c, r:w, id:sc}); for (let j = 0; j <= 7; j++) {const f = j/7*6.2832, e = [Math.cos(f), 0, -Math.sin(f)], m = hb.add({position:V.add(c, e, w), normal:e, aC:c, aB:[...c, 0], aH:[.02, i/n, 3], aId:[sc]}); if (i && j) hb.tri(m - 9, m - 1, m - 8, m - 8, m - 1, m);}}} // strand left behind, the way back down
      const o = S.old, w = S.neu, both = o && w ? 1 : 0; if (o) strand(mix(bottom, Math.max(bottom, -1.36), sstep(0, .8, o.club)) + o.up, o.tip + (o.up || 0), {...o, side:-.03*both}); if (w) strand(bottom, w.grown != null ? bottom*(1 - w.grown) + .001 : w.tip, {...w, side:.03*both});
      [sb, hb].forEach((b, i) => {dyn[i].geometry.dispose(); dyn[i].geometry = b.make();}); shade.length = 0; let L = 0, was = null; for (let i = 0; i <= 60; i++) {const p = ax(i/60); if (was) L += Math.hypot(p[0] - was[0], p[1] - was[1]); was = p; dynSolid.push({c:wall(...p), r:rf(i/60, L), id:L > len - .48*bs ? ID.karvasipuli : ID.karvatuppi});}
    }
    dynSpots = on ? tiny(F0, k, bs, 0) : []; const at = (id, c) => {const p = parts.find(p => p.id === id); p.rest.fromArray(c); p.anchor.fromArray(V.add(c, off(ID[id], c)));}, list = on ? dynSpots : spots.slice(0, 4); for (const s of list) {at(IDS[s.id][0], s.c); const p = parts.find(p => p.id === IDS[s.id][0]); p.gone = on && (S.act < .4 && /matriksi|melano/.test(p.id) || p.id === 'melanosyytit' && (S.pig ?? 1) < .1 || gone > .3); p.hidden = p.gone || !shows(s.id);}
    for (const id of ['karvatuppi', 'karvasipuli', 'talirauhanen', 'karvankohottajalihas']) {const p = parts.find(p => p.id === id); p.gone = gone > .3; p.hidden = p.gone || !shows(ID[id]);}
    {const i = parts.findIndex(p => p.id === 'arpi'); if (scar > .3 && i < 0) {const p = L('arpi', 'Arpikudos', wall(...deep(1.35).slice(0, 2), .08)); p.rest = p.anchor.clone(); p.hidden = !shows(ID.arpi); parts.push(p);} else if (!(scar > .3) && i >= 0) parts.splice(i, 1);}
    {const [a, y] = deep(Math.max(.1, len - .32*bs)); at('karvasipuli', wall(a + .13*bs, y, .08)); const t = deep(len > 2.7 ? 2.4 : Math.max(.1, Math.min(1.6, len - .3))); /* not at 1.8-2.1 mm, where the deep vessels cross the follicle */ at('karvatuppi', wall(t[0], t[1], .08)); const p = parts.find(p => p.id === 'karva'), h = on ? [...hairs.slice(hairsAll)].reverse().find(h => h.o && h.c[1] > TOP + .1 && h.c[1] < TOP + .8) : null; if (!on) at('karva', p.at0); else if (h) at('karva', h.c); p.gone = on && !h; p.hidden = p.gone || !shows(ID.karva);}
  }
  const hairsAll = hairs.length;

  /* ---- labels ---- */
  const L = (id, n, a, y, w = .05) => ({id, n, anchor:new T.Vector3(...(Array.isArray(a) ? a : wall(a, y, w)))}), pap = near(-.62), midOf = (id, a, y) => solid.reduce((b, o) => {if (o.id !== ID[id]) return b; const p = flat(o.c), d = Math.hypot(p[0] - a, p[1] - y); return d < b[0] ? [d, V.add(o.c, outward(o.c), o.r)] : b;}, [1e9])[1];
  const parts = [L('sarveiskerros', 'Sarveiskerros', .95, 1.98), L('orvaskesi', 'Orvaskesi', 1.3, 1.76), L('nystykerros', 'Verinahan nystykerros', pap, 1.55), L('verinahka', 'Verinahan verkkokerros', -.62, .6), L('ihonalaiskudos', 'Ihonalaiskudos (rasva)', -2.3, -1.1, .08),
    L('karva', 'Karva', -2.12, 2.75, .12), L('karvatuppi', 'Karvatuppi', folAt(FOL[0], -.4), -.4, .08), L('karvasipuli', 'Karvasipuli', -1.28, -1.15, .08), L('talirauhanen', 'Talirauhanen', ...seb, .14), L('karvankohottajalihas', 'Karvankohottajalihas', midOf('karvankohottajalihas', -2.3, 1.05)),
    L('hikirauhanen', 'Hikirauhanen', midOf('hikirauhanen', -.35, -.6)), L('hikitiehyt', 'Hikirauhasen tiehyt', midOf('hikitiehyt', -.3, .85)), L('hikihuokonen', 'Hikihuokonen', PORE, 1.97), L('valtimo', 'Syvä verisuonipunos: valtimo', midOf('valtimo', -2.6, .25)), L('laskimo', 'Syvä verisuonipunos: laskimo', midOf('laskimo', 2, .05)),
    L('pintapunos', 'Pinnallinen verisuonipunos', midOf('pintapunos', -1, 1.3)), L('hiussuonet', 'Nystyn hiussuonisilmukka', midOf('hiussuonet', 1.05, 1.68)), L('hermo', 'Ihohermo', midOf('hermo', .97, -.4)), L('meissner', 'Meissnerin keränen (kevyt kosketus)', mA, 1.6, .08), L('pacini', 'Pacinin keränen (värinä, paine)', PC[0], PC[1], .1), L('hermopaate', 'Vapaa hermopääte', midOf('hermopaate', endAt, 1.75)),
    ...[['pullistuma', 'Karvatupen pullistuma'], ['karvanysty', 'Karvanysty'], ['matriksi', 'Matriksisolut'], ['melanosyytit', 'Melanosyytit']].map(([id, n]) => {const c = spots.find(s => s.id === ID[id]).c; return L(id, n, c);})];
  for (const p of parts) {p.rest = p.anchor.clone(); if (p.id === 'karva') p.at0 = p.anchor.toArray();}


  /* ---- picking: which structure a ray meets. ray: start and unit direction in millimetres of the block, tol: extra width per millimetre of distance, for thin tubes under a finger ---- */
  const off = (id, c) => {const k = P.rajahdys*IDS[id][1]; return [k*sstep(2.55, 2.75, c[0]), 0, k*sstep(1, 1.15, c[2])];}, shows = id => uni.uSt.value[id] > .5, fat = gi.filter(g => g.kind == 0 || g.kind == 3).map(g => ({c:g.p, r:g.r*1.06, id:ID.ihonalaiskudos}));
  function pick(o, d, tol = 0) {
    let best = null, thin = null; const layer = deep => {for (let i = 4; i >= 0; i--) if (deep >= LAY[i]) return i + 1; return 1;};
    const test = (c, r, id) => {if (!shows(id)) return; const v = V.sub(c, o), t = V.dot(v, d); if (t < 0) return; const m2 = V.dot(v, v) - t*t, w = r + tol*t; if (m2 > w*w) return; if (m2 < r*r) {const h = t - Math.sqrt(r*r - m2); if (!best || h < best.t) best = {t:h, id};} else {const m = Math.sqrt(m2) - r; if (!thin || m < thin.m) thin = {t:t - r, id, m};}};
    if (S0) for (const s of dynSolid) test(V.add(s.c, off(s.id, s.c)), s.r, s.id); for (const s of solid) if (!(S0 && (s.tag === fT[0] || S0.gone > .9 && s.id === ID.talirauhanen && s.c[0] < -1 && s.c[2] > 1))) if (s.id !== ID.hiussuonet || s.c[1] > 0 || !shows(ID.hikirauhanen)) test(V.add(s.c, off(s.id, s.c)), s.r, s.id === ID.karvatuppi && flat(s.c)[1] < FOL.find(f => Math.abs(f.b - flat(s.c)[0]) < .4)?.y + .08 ? ID.karvasipuli : s.id); for (const [i, s] of hairs.entries()) if (!(S0 && i < first[2]) && (P.hair > .3 || !s.o)) test(V.add(s.c, off(s.id, s.o || s.c)), s.r, s.id); for (const s of fat) test(s.c, s.r, s.id);
    for (const s of [...dynSpots, ...spots]) {if (S0 && (s.f === 0 && !dynSpots.includes(s) || s.f === 0 && S0.gone > .3 || s.f === 0 && (S0.pig ?? 1) < .1 && s.id === ID.melanosyytit || s.f === 0 && S0.act < .4 && (s.id === ID.matriksi || s.id === ID.melanosyytit))) continue; const c = V.add(s.c, off(s.id, s.c)), v = V.sub(c, o), t = V.dot(v, d), w = s.r + tol*t*.5; if (t > 0 && shows(s.id) && V.dot(v, v) - t*t < w*w && (!best || t - .28 < best.t)) best = {t:t - .28, id:s.id};} // painted on the cut
    // the block: the top of the first layer shown, and the sides
    let top = 1; while (top < 6 && !shows(top)) top++; if (top < 6) {const yT = TOP - LAY[top-1], hit = (t, id) => {if (t > 0 && shows(id) && (!best || t < best.t)) best = {t, id};}; if (d[1] < 0) {const t = (yT - o[1])/d[1], x = o[0] + d[0]*t, z = o[2] + d[2]*t; if (Math.abs(x) < X && Math.abs(z) < Z) hit(t, top);}
      for (const [k, h, q, g] of [[0, X, 2, Z], [2, Z, 0, X]]) for (const e of [-1, 1]) if (d[k]*e < 0) {const t = (e*h - o[k])/d[k], y = o[1] + d[1]*t; if (y < yT && y > BOT && Math.abs(o[q] + d[q]*t) < g) hit(t, S0?.scar > .5 && y > .15 && y < 1.65 && Math.hypot(o[0] + d[0]*t + 1.7, (o[2] + d[2]*t - Z)*1.1) < 1.1 ? ID.arpi : layer(TOP - y));}}
    return thin && (!best || best.id < 6 && thin.t < best.t + .12) ? IDS[thin.id][0] : best ? IDS[best.id][0] : null;
  }
  const bounds = ids => {if (ids.some(n => ID[n] < 6)) return null; const a = [9, 9, 9], b = [-9, -9, -9]; for (const o of [...(S0 ? solid.filter(s => s.tag !== fT[0]).concat(dynSolid, dynSpots) : [...solid, ...spots]), ...(S0 ? hairs.slice(first[2]) : hairs)]) if (ids.includes(IDS[o.id][0]) || ids.includes('karvasipuli') && o.id === ID.karvatuppi && o.c[1] < 0) {const c = V.add(o.c, off(o.id, o.c)); for (let i = 0; i < 3; i++) {a[i] = Math.min(a[i], c[i] - o.r - .15); b[i] = Math.max(b[i], c[i] + o.r + .15);}} return a[0] > b[0] ? null : [a, b];}; // room the chosen ones take, none for the layers
  // which structures are drawn, and the one that is lit. Without a list everything is drawn.
  function view({only = null, hidden = [], sel = ''} = {}) {IDS.forEach(([n], i) => {uni.uSt.value[i] = (i ? only ? only.includes(n) : !hidden.includes(n) && !hidden.includes(INSIDE[n]) : !only || only.some(k => ID[k] < 6)) ? 1 : 0;}); uni.uSel.value = ID[sel] || 0; for (const p of parts) p.hidden = !!p.gone || !shows(ID[p.id]); api.chosen = sel; const whole = gm[0].castShadow = [1, 2, 3, 4, 5].every(shows); if (whole === !!mBody.defines.HOLES) {if (whole) delete mBody.defines.HOLES; else mBody.defines.HOLES = 1; mBody.needsUpdate = true;}}

  /* ---- state ---- */
  const col = new T.Color();
  function set(params = {}, dt = 0) {                                  // eases towards the goal, returns true while still moving
    for (const k in P) if (Number.isFinite(params[k])) goal[k] = clamp(params[k], k == 'orvaskesi' ? .5 : 0, k == 'orvaskesi' ? 4 : 1);
    if (params.vari != null) colGoal.copy(col.set(params.vari));
    const e = dt > 0 ? 1 - Math.exp(-dt*5) : 1; let move = false;
    for (const k in P) {const d = goal[k] - P[k]; if (Math.abs(d) < 5e-4) P[k] = goal[k]; else {P[k] += d*e; move ||= P[k] !== goal[k];} uni[NAME[k]].value = P[k];}
    const c = uni.uCol.value; c.lerp(colGoal, e); if (Math.abs(c.r - colGoal.r) + Math.abs(c.g - colGoal.g) + Math.abs(c.b - colGoal.b) > .003) move = true; else c.copy(colGoal);
    for (const p of parts) p.anchor.fromArray(V.add(p.rest.toArray(), off(ID[p.id], p.rest.toArray())));
    cells.visible = P.tulehdus > .01 || P.tukos > .01 || P.kasvain > .01; flakes.visible = P.hilse > .01; return move;
  }
  set();
  const api = {group, parts, set, pick, view, bounds, made, grow, dispose() {group.removeFromParent(); [globs, globs2, cells, flakes].forEach(m => m.dispose()); trash.forEach(o => o.dispose());}}; return api;
}

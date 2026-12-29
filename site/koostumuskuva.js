// Body composition in the model itself: fat under the skin, fat in the abdominal cavity and the size of the muscles.
// data/koostumus.muoto.json holds displacement fields on a 10 mm grid over the resting body (F fat, M muscle, V belly; MS, VS the same, smoother, for the skin; R share of eight regions, L how far the skin may sink before it meets a muscle, S share of the skin's movement taken by vessels and nerves in the fat) and a table of
// how much of each is needed at a given fat percentage, lean mass and belly fat. The fields are read by place, not by vertex, so the parts of the body can change without touching this file.
import {whole} from './muoto.js';
import * as T from 'three';
import {HEAD, U, vert, Batch} from './ydin.js';

const lerp = (a, b, t) => a + (b - a)*t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const HEIGHT = 1.76, RANGE = {fat:[5, 40], lean:[16.5, 28], belly:[-1.5, 2]};
/* The great muscle of the chest. Its field M was made with the full measured ratio of steroid users to untrained men (2.25, Fuchs 2026), but at rest the muscle of the model (475 cm³ a side) is already bigger than theirs at the same height: 458 cm³ at 1.81 m is 347 cm³ at the 1.65 m of the model.
   Brought to the height of the model, trained men have 641 cm³ (1.35 times the model) and steroid users 742 cm³ (1.56 times). chest() is the share of the growth that gives those volumes, pec() the place: 1 at the muscle, 0 at the shoulder, belly and back.
   Fat over a big chest muscle is an estimate: nothing measured was found, and with the full fat the chest hung over the belly. The fat fades out over a longer way down, so that no fold is left under the chest. */
const ease = (a, b, x) => {const t = clamp((x - a)/(b - a), 0, 1); return t*t*(3 - 2*t);};
export const chest = m => m > 0 ? {muscle:1/(1 + .95*m), fat:1 - .3*Math.min(1, m)} : {muscle:1, fat:1}, pec = (x, y, z, low = 1130, full = 1180) => (1 - ease(125, 165, Math.abs(x)))*(1 - ease(-95, -65, y))*ease(low, full, z)*(1 - ease(1350, 1400, z));
/* How much shows through the skin at a fat percentage and lean mass: x share of the relief of the muscles, y height of the veins (mm), z fibre bundles, w tint of the veins.
   No measured course was found: it follows general knowledge (muscles from 17 %, veins from 15 %, both clear at 8-10 % and strong below). */
export const show = ({fat, lean}) => {const at = L => {let i = 0; while (i < L.length - 2 && fat > L[i+1][0]) i++; const [a, b] = [L[i], L[i+1]]; return lerp(a[1], b[1], clamp((fat - a[0])/(b[0] - a[0]), 0, 1));}, m = clamp(1 + .05*(lean - 22), .7, 1.2), v = clamp(1 + .09*(lean - 22), .55, 1.45);
  return [m*at([[5, 1.1], [8, .88], [10, .66], [12, .42], [14.5, .14], [17, 0]]), v*at([[5, 1.55], [8, 1.2], [10, .8], [12, .4], [15, 0]]), m*at([[5, .4], [8, .22], [10, .08], [12, 0]]), Math.min(.7, v*at([[5, .62], [8, .5], [10, .36], [12, .2], [15, 0]]))];};
let made = null;
export const load = core => made ||= open(core).catch(e => {made = null; throw e;}); // fetched once, when the view is first opened

const weak = core => Math.min(innerWidth, innerHeight) < 600 || !core.gl.getContextAttributes()?.antialias; // a phone or a slow machine: a quarter of the texture and no fibre bundles
let drawn = null; // the pictures of the relief, fetched once; false when they could not be had, and then asked again
export const charts = core => drawn ||= whole('data/pinta.bin').then(b => { // relief of the muscles and veins, 2 mm between points: brought to 1 mm with a smooth curve, so that the light does not show the steps
  const light = weak(core), n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), G = 2, Q = h.k.reduce((s, c) => s + c.w + 2*G, 0), Hh = Math.max(...h.k.map(c => c.h)), W = Q*2, H = Hh*2, sh = light ? 1 : 0, dw = W >> sh, dh = H >> sh, F = new Float32Array(dw*dh*2), f = new Uint8Array(Q/2*Math.ceil(Hh/2)*2).fill(128); let at = 4 + n, x0 = G;
  const plane = (w, r) => {const s = new Uint8Array(b, at, w*r), o = new Uint8Array(w*r); at += w*r; for (let y = 0, i = 0; y < r; y++) for (let x = 0, v = 0; x < w; x++, i++) {v = v + s[i] - 128 & 255; o[i] = (y ? o[i - w] : 0) + v & 255;} return o;}, w4 = [[.0026042, .3151042, .6119792, .0703125], [.0703125, .6119792, .3151042, .0026042]], half = T.DataUtils.toHalfFloat;
  h.k.forEach((c, n) => {
    const {w, h:r} = c; [plane(w, r), plane(w, r)].forEach((A, ch) => {const m = w + 2*G, t = new Float32Array(m*2*r), [o, k] = ch ? [0, 1/255] : h.r;
      for (let y = 0; y < r; y++) for (let x = 0; x < m*2; x++) {const q = w4[x & 1], i = (x >> 1) - G - 1 - (x & 1 ? 0 : 1); let v = 0; for (let j = 0; j < 4; j++) v += q[j]*A[y*w + ((i + j) % w + w) % w]; t[y*m*2 + x] = o + k*v;}
      for (let y = 0; y < r*2; y++) {const q = w4[y & 1], i = (y >> 1) - 1 - (y & 1 ? 0 : 1); for (let x = 0; x < m*2; x++) {let v = 0; for (let j = 0; j < 4; j++) v += q[j]*t[Math.max(0, Math.min(r - 1, i + j))*m*2 + x]; F[((y >> sh)*dw + ((x0 - G)*2 + x >> sh))*2 + ch] += v/(1 << 2*sh);}}});
    const w2 = w >> 1, r2 = r >> 1; for (const ch of [0, 1]) {const A = plane(w2, r2); for (let y = 0; y < r2; y++) for (let x = -1; x <= w2; x++) f[(y*Q/2 + x0/2 + x)*2 + ch] = A[y*w2 + (x + w2) % w2];}
    U.uRc.value[n*3].set(...(c.cx || [c.x0, c.x1 - c.x0, 0]), c.z0); U.uRc.value[n*3 + 1].set(...(c.cy || [0, 0, 0]), c.z1 - c.z0); U.uRc.value[n*3 + 2].set(x0/Q, 0, w/Q, r/Hh); x0 += w + 2*G;});
  const tx = (a, w, r, type) => {const t = new T.DataTexture(a, w, r, T.RGFormat, type); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; t.onUpdate = () => {t.image.data = null;}; return t;}; U.tR.value = tx(Uint16Array.from(F, half), dw, dh, T.HalfFloatType); U.tF.value = tx(f, Q/2, Math.ceil(Hh/2), T.UnsignedByteType); return true;
}).catch(e => {console.warn('pinta', e); drawn = null; return false;});
/* the veins seen on any man: low and faint, gone under a thick fat. An estimate, not measured */
export const usual = (fat = 18) => {const k = clamp((34 - fat)/14, 0, 1); return [0, .3*k, 0, .85*k];};
const both = s => show(s).map((v, i) => Math.max(v, usual(s.fat)[i]));
// the relief alone, on the body in its usual shape: s as in show() for a lean man in a movement, 'usual' for the faint veins, null takes it away
export const lean = (core, s) => {U.uRel.value.set(...(s === 'usual' ? usual() : s ? both(s) : [0, 0, 0, 0])); if (weak(core)) U.uRel.value.z = 0;};

async function open(core) {
  const b = await whole('data/koostumus.bin'), hl = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))), [X, Y, Z] = h.n, N = X*Y*Z; let at = 4 + hl;
  const bits = new Uint8Array(b, at, Math.ceil(N/8)), ix = new Int32Array(h.m); at += bits.length; for (let i = 0, k = 0; i < N; i++) if (bits[i >> 3] >> (i & 7) & 1) ix[k++] = i;
  const f = {}; for (const [n, c, step] of h.k) {const o = f[n] = new Float32Array(h.m*c), lo = new Uint8Array(b, at, h.m*c), hi = new Uint8Array(b, at += h.m*c, h.m*c); at += h.m*c; for (let k = 0; k < c; k++) for (let i = 0, v = 0, j = k*h.m; i < h.m; i++, j++) {const z = lo[j] | hi[j] << 8; v += z >>> 1 ^ -(z & 1); o[i*c + k] = v*step;}}
  // regression on 1, F, L, F², L², F·L and age (NHANES men, evaluated at 40 years); F and L are kg of fat and of lean tissue per square metre of height
  const row = (F, L) => {const p = F - 7.5, q = L - 19; return [1, p, q, p*p, q*q, p*q, 0];}, dot = (a, r) => r.reduce((s, v, i) => s + v*a[i], 0);
  const reg = (k, F, L) => k === 'hip' ? (([a, m, w, r, y]) => a + m*reg('bmi', F, L) + w*reg('waist', F, L) + r*reg('arm', F, L) + y*4)(h.reg.hip) : dot(h.reg[k], row(F, L)), sd = k => h.reg[k].at(-1);
  const line = (x, a, b) => {if (x >= a.at(-1)) return b.at(-1); let i = 0; while (x > a[i + 1]) i++; return lerp(b[i], b[i + 1], (x - a[i])/(a[i + 1] - a[i]));}, f0 = h.fmi[0];
  const vat = F => F < f0 ? h.vat[0]*(F/f0)**1.5 : line(F, h.fmi, h.vat), vsd = F => F < f0 ? h.vsd[0]*F/f0 : line(F, h.fmi, h.vsd), LB = 20.5;
  function numbers({fat, lean, belly}) { // of a man of 176 cm
    let F = 5; for (let i = 0; i < 30; i++) F = fat/100*reg('bmi', F, lean); const q = HEIGHT**2, bmi = reg('bmi', F, lean), v3 = (HEIGHT/1.78)**3, r = k => ({v:reg(k, F, lean)*HEIGHT, sd:sd(k)*HEIGHT}), sm = .48*(lean < LB ? lean : LB*(1 + .6*.148*(lean - LB)));
    return {F, bmi, weight:bmi*q, fat:F*q, lean:(bmi - F)*q, muscle:sm*q, water:.73*(bmi - F)*q, belly:Math.max(.25, vat(F) + belly*vsd(F))*v3, bellySd:vsd(F)*v3, waist:r('waist'), hip:r('hip'), thigh:r('thigh'), calf:r('calf'), arm:r('arm'), odd:Math.abs(lean - 9.484 - 4.96*Math.log(F)) > 4.3};
  }
  function gains(s) { // from the table, linear between its points
    const g = (A, v) => {v = clamp(v, A[0], A.at(-1)); let i = 0; while (i < A.length - 2 && v > A[i + 1]) i++; return [i, (v - A[i])/(A[i + 1] - A[i])];}, [i, a] = g(h.v, s.belly), [j, c] = g(h.p, s.fat), [k, d] = g(h.l, s.lean), o = new Float32Array(12);
    for (let q = 0; q < 8; q++) {const I = i + (q & 1), J = j + (q >> 1 & 1), K = k + (q >> 2), w = (q & 1 ? a : 1 - a)*(q & 2 ? c : 1 - c)*(q & 4 ? d : 1 - d); if (w) h.t[(I*h.p.length + J)*h.l.length + K].forEach((v, n) => {o[n] += v*w;});} return o;
  }
  const D = new Float32Array(N*2*4), tex = new T.Data3DTexture(D, X, Y, Z*2); tex.format = T.RGBAFormat; tex.type = T.FloatType; tex.internalFormat = 'RGBA16F'; tex.minFilter = tex.magFilter = T.LinearFilter; tex.unpackAlignment = 4;
  U.uKel.value.set(...h.O, h.h); U.uKen.value.set(X, Y, Z); let far = 0;
  const zone = (...z) => Float32Array.from(ix, i => pec(h.O[0] + i%X*h.h, h.O[1] + (i/X | 0)%Y*h.h, h.O[2] + (i/(X*Y) | 0)*h.h, ...z)), pecs = zone(), fats = zone(1020, 1220);
  function fill(g) { // both halves of the texture: the skin, and all that lies under it
    far = 0; const c = chest(g[8]); for (let i = 0; i < h.m; i++) {let w = 0; for (let k = 0; k < 8; k++) w += f.R[i*8 + k]*g[k]; if (w > 0) w *= lerp(1, c.fat, fats[i]); const a = i*3; const o = ix[i]*4, p = o + N*4, m = g[8]*lerp(1, c.muscle, pecs[i]), v = g[9];
      const X_ = f.M[a]*m + f.V[a]*v, Y_ = f.M[a+1]*m + f.V[a+1]*v, Z_ = f.M[a+2]*m + f.V[a+2]*v; let x = f.F[a]*w + f.MS[a]*m + f.VS[a]*v, y = f.F[a+1]*w + f.MS[a+1]*m + f.VS[a+1]*v, z = f.F[a+2]*w + f.MS[a+2]*m + f.VS[a+2]*v;
      const l = Math.hypot(f.F[a], f.F[a+1], f.F[a+2]), u = l > 1e-3 ? Math.min(1, l/2)/l : 0, A = f.F[a]*u, B = f.F[a+1]*u, C = f.F[a+2]*u, e = -f.L[i] - ((x - X_)*A + (y - Y_)*B + (z - Z_)*C); if (e > 0) {x += A*e; y += B*e; z += C*e;} // the skin never sinks into a muscle
      if (m > 0) {const r = Math.hypot(f.M[a], f.M[a+1], f.M[a+2]), q = r > 1e-3 ? Math.min(1, r/2)/r : 0, A = f.M[a]*q, B = f.M[a+1]*q, C = f.M[a+2]*q, e = -f.L[i] - ((x - X_)*A + (y - Y_)*B + (z - Z_)*C); if (e > 0) {x += A*e; y += B*e; z += C*e;}} // nor does a growing muscle pass it: on the limbs fat moves the skin mostly along itself, so the way the muscle swells is looked at too
      D[o] = x; D[o+1] = z; D[o+2] = -y; far = Math.max(far, Math.abs(x), Math.abs(y), Math.abs(z)); D[p+3] = f.S[i]; D[p] = X_; D[p+1] = Z_; D[p+2] = -Y_;}
    tex.needsUpdate = true;
  }
  const at3 = (c, deep = 1) => {const q = [(c.x*100 - h.O[0])/h.h, (-c.z*100 - h.O[1])/h.h, (c.y*100 - h.O[2])/h.h], i = q.map((v, k) => clamp(Math.floor(v), 0, h.n[k] - 2)), r = q.map((v, k) => clamp(v - i[k], 0, 1)), o = [0, 0, 0]; // the same reading as in the shader, for the pins
    for (let k = 0; k < 8; k++) {const w = (k & 1 ? r[0] : 1 - r[0])*(k & 2 ? r[1] : 1 - r[1])*(k & 4 ? r[2] : 1 - r[2]), p = (((i[2] + (k >> 2))*Y + i[1] + (k >> 1 & 1))*X + i[0] + (k & 1) + deep*N)*4; for (let j = 0; j < 3; j++) o[j] += D[p + j]*w*.01;} return new T.Vector3(...o);};

  // the fat of the abdominal cavity: the space inside the wall of the belly, less the organs
  let solid = false; const skin = core.P.find(p => p.id === 'FMA7163'), mesh3 = (n, m) => {
    const xyz = new Int16Array(b.slice(at, at += n*6)), nn = new Int8Array(b, at, n*3); at += n*3; const tri = new Uint16Array(b.slice(at, at += m*2)), pa = new Float32Array(n*4), nt = new Uint8Array(n*4), one = new Uint8Array(n*4), geo = new T.BufferGeometry();
    for (let i = 0; i < n; i++) {for (let k = 0; k < 3; k++) {pa[i*4 + k] = (xyz[k*n + i]*.1 - core.lo[k])/core.sc*65535; nt[i*4 + k] = nn[k*n + i] & 255;} pa[i*4 + 3] = 65535; one[i*4] = 255;}
    for (const [k, a] of [['pa', pa], ['nt', nt], ['fb', new Uint8Array(n*4)], ['bi', new Uint8Array(n*4)], ['bw', one]]) geo.setAttribute(k, new T.BufferAttribute(a, 4)); geo.setAttribute('pid', new T.BufferAttribute(new Uint16Array(n).fill(skin.k), 1)); geo.setIndex(new T.BufferAttribute(tri, 1)); return geo;
  }, geo = mesh3(h.vn, h.fn*3), lid = mesh3(h.lv, h.lf*3); // lid: closes the opening of the skin round the genitals, never seen
  const envelope = s => '#define KSLAB 1.\n' + s.replace('if(sk&&uAn.y>0.', 'if(false&&uAn.y>0.'), VN = 'uniform highp sampler3D tN;\nfloat vn(vec3 x){vec3 i=floor(x),f=x-i;return texture(tN,(i+f*f*(3.-2.*f)+.5)/64.).r;}\n';
  const mat = new T.MeshStandardMaterial({roughness:.6, metalness:0, transparent:true}); mat.onBeforeCompile = s => { // the fat among the uncut organs: a see-through mass
    Object.assign(s.uniforms, U); s.vertexShader = envelope(vert(s.vertexShader));
    s.fragmentShader = ('centroid varying vec3 vRest;' + VN + s.fragmentShader).replace('#include <color_fragment>', 'float lob=vn(vRest*.22)*.6+vn(vRest*.6+7.)*.4;diffuseColor.rgb=mix(vec3(.70,.40,.10),vec3(.90,.62,.22),lob);')
      .replace('#include <opaque_fragment>', 'float rim=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),1.6);diffuseColor.a=.16+.62*rim;\n#include <opaque_fragment>');
  }; mat.customProgramCacheKey = () => 'vatsarasva';
  const put = (o, order) => {o.frustumCulled = false; o.matrixAutoUpdate = false; o.visible = false; o.renderOrder = order; core.scene.add(o); return o;}, mesh = put(new T.Mesh(geo, mat), 3);

  /* The cut face of the fat. How many parts hold the point where the ray meets the plane is counted in the stencil: beyond the plane every part that is left as often as entered was not cut there.
     Bits 0-5: parts cut there, bit 6: inside the cavity, bit 7: inside the skin. Fat is painted where no part is cut. */
  const none = new T.DataTexture(new Uint8Array(4), 1, 1, T.RedIntegerFormat, T.UnsignedByteType), tH = {value:none}; none.internalFormat = 'R8UI'; none.needsUpdate = true;
  const count = (g, side, op, mask, env) => {const m = new T.ShaderMaterial({uniforms:{...U, tH}, side, colorWrite:false, depthWrite:false, depthTest:false, vertexShader:(env ? envelope(HEAD) : HEAD) + '\nuniform highp usampler2D tH;varying float vIn;void main(){vec3 p,n;body(p,n);int hv=gl_VertexID;vIn=' + (g === core.geo ? 'float((texelFetch(tH,ivec2((hv>>3)&2047,hv>>14),0).r>>uint(hv&7))&1u)' : '0.') + ';gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader:'varying float vIn;centroid varying vec3 vW;uniform vec4 uPl;void main(){if(vIn>.999||dot(vW,uPl.xyz)>uPl.w)discard;gl_FragColor=vec4(0.);}', // the inner side of a hollow organ is not counted: its hollow belongs to the organ and is not filled with fat
    stencilWrite:true, stencilWriteMask:mask, stencilFunc:T.AlwaysStencilFunc, stencilFail:op, stencilZFail:op, stencilZPass:op}); m.forceSinglePass = true; return put(g !== core.geo ? new T.Mesh(g, m) : new Batch(g, m, core.P.length), 6);};
  const back = count(core.geo, T.BackSide, T.IncrementWrapStencilOp, 63), front = count(core.geo, T.FrontSide, T.DecrementWrapStencilOp, 63), coat = count(core.geo, T.DoubleSide, T.InvertStencilOp, 128), hole = count(geo, T.DoubleSide, T.InvertStencilOp, 64, 1), cap = count(lid, T.DoubleSide, T.InvertStencilOp, 128);
  front._multiDrawStarts = back._multiDrawStarts; front._multiDrawCounts = back._multiDrawCounts; Object.defineProperty(front, '_multiDrawCount', {get:() => back._multiDrawCount, set() {}});
  const quad = new T.BufferGeometry(); quad.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3)); quad.setIndex([0,1,2,0,2,3]);
  const zero = new T.Vector3(), open = {tF:{value:null}, uF0:{value:zero}, uF1:{value:zero}}; // the open spaces that leikkaus.js knows: the chambers of the heart are not filled with fat
  const face = (ref, mask, a, b, order) => put(new T.Mesh(quad, new T.ShaderMaterial({uniforms:{...U, ...open}, side:T.DoubleSide, vertexShader:'varying vec3 vP;uniform vec4 uPl;void main(){vec3 u=normalize(abs(uPl.y)>.9?vec3(1.,0.,0.):cross(vec3(0.,1.,0.),uPl.xyz)),v=cross(uPl.xyz,u);vP=uPl.xyz*(uPl.w-.002)+(u*position.x+v*position.y)*30.;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragmentShader:'varying vec3 vP;uniform vec4 uPl;uniform highp sampler3D tF;uniform vec3 uF0,uF1;' + VN + `void main(){vec3 R=vP*100.;if(uF1.x>0.&&R.y>1130.&&R.y<1400.&&textureLod(tF,(vec3(R.x,-R.z,R.y)-uF0)*uF1,0.).r>.5)discard;float a=vn(R*.42+3.),c=vn(R*1.15);c=mix(c,.5,smoothstep(.4,1.4,length(fwidth(R))));vec3 k=mix(vec3(${a}),vec3(${b}),a)*(.86+.28*c)*(.50+.38*max(0.,dot(uPl.xyz,normalize(vec3(-.75,.95,1.1)))));gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
    stencilWrite:true, stencilWriteMask:0, stencilFuncMask:mask, stencilRef:ref, stencilFunc:T.EqualStencilFunc})), order);
  const sub = face(128, 255, '.80,.60,.30', '.90,.74,.46', 7), vis = face(64, 127, '.72,.33,.05', '.86,.48,.10', 8), all = [back, front, coat, cap, hole, sub, vis];
  core.fatCut = {clear(cut) {back._multiDrawCount = coat._multiDrawCount = 0; const on = cut && U.uKeh.value.x > 0 && solid; for (const o of all) o.visible = on;}, hollows(u) {tH.value = u && u.tH.value || none; open.tF.value = u ? u.tF.value : null; open.uF0.value = u ? u.uF0.value : zero; open.uF1.value = u ? u.uF1.value : zero;}, add(p, light, cutThrough) {if (!solid || p.glass || p.kind === 4) return; if (p.en === 'skin') coat.add(p, light); else if (cutThrough) back.add(p, light);}};

  const light = weak(core), bare = await charts(core);
  const flag = p => p.s === 'bone' || p.s === 'tooth' ? /rib$|sternum|manubri|xiph/.test(p.en || '') ? 0 : -1 : ['digest', 'uro', 'endo', 'heart', 'resp'].includes(p.s) || p.en === 'spleen' ? 1 : /^(artery|vein|nerve|lymf)/.test(p.s) || /iliotibial tract/.test(p.en || '') ? .25 : 0; // bones stay, organs move whole and keep their size, what runs between the muscles and the skin takes its share of the movement of both, the rest follows from place to place
  return {
    numbers, at3,
    off_by:s => [...gains(s).slice(10)], /* mm: waist and upper arm of the model less what men of that build have */ get on() {return U.uKeh.value.x > 0;},
    set(s) {fill(gains(s)); if (!U.uKeh.value.x) {U.tK.value = tex; for (const p of core.P) core.set1(p, 6, 2, flag(p)); U.uKeh.value.set(1, 0, 0, 0);} U.uRel.value.set(...(bare ? both(s) : [0, 0, 0, 0])); if (light) U.uRel.value.z = 0; core.bulge = far*.01 + .02; this.show(this.fatOn);},
    fatOn:0, show(v) {this.fatOn = v; mesh.visible = this.on && v === 1; solid = v === 2;}, // 0 hidden, 1 see-through, 2 the cut face
    off() {if (!this.on) return; U.uKeh.value.set(0, 0, 0, 0); U.uRel.value.set(0, 0, 0, 0); core.bulge = 0; mesh.visible = solid = false; for (const o of all) o.visible = false; for (const p of core.P) core.set1(p, 6, 2, 0);},
  };
}

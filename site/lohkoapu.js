// Shared tools of the cross-sections listed in lohkot.js: a material painted in the shader, a surface grown from a function, tubes, and the state (names, choosing, hiding, pulling apart).
export const rng = s => () => {s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296;};
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a)*t, sstep = (a, b, v) => {v = clamp((v - a)/(b - a)); return v*v*(3 - 2*v);};
export const C = h => 'vec3(' + [1, 3, 5].map(i => {const c = parseInt(h.substr(i, 2), 16)/255; return (c < .04045 ? c/12.92 : ((c + .055)/1.055)**2.4).toFixed(4);}) + ')'; // '#rrggbb' -> linear GLSL vec3

const NOISE = `varying vec3 vP,vN; varying float vI; uniform float uSt[NID]; uniform float uSel;
float h1(vec3 p){p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){return .55*ns(p)+.3*ns(p*2.1+7.)+.15*ns(p*4.3+3.);}
float ln(float x,float w){float a=fwidth(x),d=abs(fract(x+.5)-.5); return (1.-smoothstep(w,w+a*1.2+1e-4,d))*clamp(1.3-a*1.6,0.,1.);} // a thin line at every whole number, gone before it would shimmer
`;
/* paint sets col, rough, wet, ao, sid (which structure), host (the structure that carries what is painted on it, and is hidden with it) and nrm (object space); every one has a value to begin with. move changes p and n of a vertex */
export function maali(T, uni, count, {paint, fns = '', vert = '', move = '', side}) {
  const m = new T.MeshPhysicalMaterial({color:'#fff', roughness:.6, clearcoat:1, clearcoatRoughness:.25, side:side ?? T.FrontSide, specularIntensity:.7}), N = NOISE.replace('NID', count);
  const place = `vec3 transformed=position,objectNormal=normal; vI=aId; {vec3 p=transformed,n=objectNormal; ${move} transformed=p; objectNormal=n;}
    #ifdef USE_INSTANCING
    vP=(instanceMatrix*vec4(transformed,1.)).xyz; vN=mat3(instanceMatrix)*objectNormal;
    #else
    vP=transformed; vN=objectNormal;
    #endif
    `;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aId;\n' + N.split('\n')[0] + '\n' + vert).replace('#include <beginnormal_vertex>', place).replace('#include <begin_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat3 normalMatrix;\n' + N + fns)
      .replace('#include <normal_fragment_maps>', `vec3 col=vec3(.5),nrm=normalize(vN); float rough=.6,wet=.3,ao=1.,sid=vI,host=-1.; {vec3 P=vP; ${paint}}
        if(uSt[int((host<0.?sid:host)+.5)]<.5)discard; vec3 glow=vec3(0.);
        if(uSel>.5){bool me=abs(sid-uSel)<.5; col*=me?1.12:.5; if(me)glow=col*.3;}
        diffuseColor.rgb=col; roughnessFactor=rough; totalEmissiveRadiance+=glow; normal=normalize(normalMatrix*nrm); if(!gl_FrontFacing)normal=-normal;`)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=wet;')
      .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse*=mix(.45,1.,ao); reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*ao+col*col*vec3(.12,.07,.05)*ao; reflectedLight.indirectSpecular*=ao; reflectedLight.directSpecular*=ao; clearcoatSpecularIndirect*=ao; clearcoatSpecularDirect*=ao;');
  };
  const key = [count, paint, fns, vert, move].join('|'); m.customProgramCacheKey = () => key; return m;
}
export const tunnus = (T, g, id) => {g.setAttribute('aId', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1)); return g;};

/* surface where f changes sign (inside f < 0), by surface nets on a grid with cells of about h. The normals come from f itself */
export function pinta(T, f, lo, hi, h) {
  const n = lo.map((v, k) => Math.ceil((hi[k] - v)/h) + 1), [X, Y, Z] = n, F = new Float32Array(X*Y*Z), at = (i, j, k) => i + X*(j + Y*k), pos = [], nor = [], ix = [], id = new Int32Array(X*Y*Z).fill(-1), P = (i, k) => lo[k] + i*h;
  for (let k = 0, o = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) F[o++] = f(P(i, 0), P(j, 1), P(k, 2));
  const E = []; for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) E.push([a, a | b]);
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const v = []; let m = 0; for (let c = 0; c < 8; c++) {const q = F[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; v.push(q); if (q < 0) m |= 1 << c;} if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) if (v[a] < 0 !== v[b] < 0) {const t = v[a]/(v[a] - v[b]); x += (a & 1) + t*((b & 1) - (a & 1)); y += (a >> 1 & 1) + t*((b >> 1 & 1) - (a >> 1 & 1)); z += (a >> 2) + t*((b >> 2) - (a >> 2)); c++;}
    const p = [P(i + x/c, 0), P(j + y/c, 1), P(k + z/c, 2)], e = h*.5, g = [f(p[0] + e, p[1], p[2]) - f(p[0] - e, p[1], p[2]), f(p[0], p[1] + e, p[2]) - f(p[0], p[1] - e, p[2]), f(p[0], p[1], p[2] + e) - f(p[0], p[1], p[2] - e)], l = Math.hypot(...g) || 1; id[at(i, j, k)] = pos.length/3; pos.push(...p); nor.push(g[0]/l, g[1]/l, g[2]/l);
  }
  const quad = (a, b, c, d, s) => {if (Math.min(a, b, c, d) < 0) return; s ? ix.push(a, b, c, a, c, d) : ix.push(a, c, b, a, d, c);};
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s);}
  // loose crumbs are left out: only the largest piece stays
  const up = Int32Array.from({length:pos.length/3}, (_, i) => i), root = i => {while (up[i] !== i) i = up[i] = up[up[i]]; return i;}, size = new Map(); for (let i = 0; i < ix.length; i += 3) {up[root(ix[i + 1])] = root(ix[i]); up[root(ix[i + 2])] = root(ix[i]);} for (let i = 0; i < up.length; i++) {const r = root(i); size.set(r, (size.get(r) || 0) + 1);} const big = [...size].sort((a, b) => b[1] - a[1])[0]?.[0], keep = []; for (let i = 0; i < ix.length; i += 3) if (root(ix[i]) === big) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(keep); return g;
}
/* tube through the points, r: radius or function of 0..1. umpi: rounded ends */
export function putki(T, pts, r, id, {n = 40, m = 10, umpi} = {}) {
  const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(c, n, 1, m), L = c.getLength(), P = g.attributes.position, N = g.attributes.normal, at = [];
  for (let i = 0; i <= n; i++) {const e = Math.min(i, n - i), w = umpi && e < 4 ? e/4*Math.PI/2 : 0, u = umpi && e < 4 ? Math.abs((i > e ? 1 : 0) - (1 - Math.cos(w))*r/L) : i/n, q = c.getPointAt(u), R = typeof r === 'function' ? r(i/n) : umpi && e < 4 ? r*Math.max(.02, Math.sin(w)) : r; at.push({c:q.toArray(), r:R, id}); for (let j = 0; j <= m; j++) {const k = i*(m + 1) + j; P.setXYZ(k, q.x + N.getX(k)*R, q.y + N.getY(k)*R, q.z + N.getZ(k)*R);}}
  return {g:tunnus(T, g, id), at};
}
/* joins geometries that have the same attributes */
export function yhdista(T, L) {
  const g = new T.BufferGeometry(), ix = []; let o = 0; for (const a of L) {const n = a.attributes.position.count, I = a.index?.array; if (I) for (const i of I) ix.push(i + o); else for (let i = 0; i < n; i++) ix.push(i + o); o += n;}
  for (const [k, s] of [['position', 3], ['normal', 3], ['aId', 1]]) {const d = new Float32Array(o*s); let i = 0; for (const a of L) {d.set(a.attributes[k].array, i); i += a.attributes[k].array.length;} g.setAttribute(k, new T.BufferAttribute(d, s));} g.setIndex(ix); L.forEach(a => a.dispose()); return g;
}

/* IDS: the structures, the number of each is its place, the first is empty. ryhmat: {name: [group, direction it moves when pulled apart]}. meshes: [mesh, ids]. parts: [id, name, place, group, extra].
   what(p, group) -> number of the structure at a place, 0 if none, asked along the ray. thin: {c, r, id, g} balls along thin tubes, easier to hit */
export function tila(T, {IDS, uni, group, ryhmat, meshes, parts:L, what, thin = [], box, reach, table}) {
  const no = Object.fromEntries(IDS.map((n, i) => [n, i])), names = Object.keys(ryhmat), parts = L.map(([id, n, p, g, extra]) => ({id, n, g, rest:new T.Vector3(...p), anchor:new T.Vector3(...p), hidden:false, ...extra})), shows = i => uni.uSt.value[i] > .5; let ex = 0, goal = 0;
  const off = g => ryhmat[g][1].map(v => v*ex), api = {group, parts, box};
  api.view = ({only = null, hidden = [], sel = ''} = {}) => {IDS.forEach((n, i) => {uni.uSt.value[i] = !i || (only ? only.includes(n) : !hidden.includes(n)) ? 1 : 0;}); uni.uSel.value = no[sel] || 0; api.chosen = sel; for (const [m, ids] of meshes) {m.visible = ids.some(n => shows(no[n])); m.castShadow = ids.every(n => shows(no[n]));} for (const p of parts) p.hidden = !shows(no[p.id]);};
  api.set = ({rajahdys} = {}, dt = 0) => {if (Number.isFinite(rajahdys)) goal = clamp(rajahdys); const d = goal - ex, e = dt > 0 ? 1 - Math.exp(-dt*5) : 1; if (Math.abs(d) < 5e-4) ex = goal; else ex += d*e; for (const n of names) ryhmat[n][0].position.set(...off(n)); for (const p of parts) p.anchor.copy(p.rest).add(new T.Vector3(...off(p.g))); return ex !== goal;};
  api.bounds = ids => {const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const id of ids) {const q = table[id]; if (!q) return null; const o = off(q[2]); for (let k = 0; k < 3; k++) {a[k] = Math.min(a[k], q[0][k] + o[k]); b[k] = Math.max(b[k], q[1][k] + o[k]);}} return a[0] > b[0] ? null : [a, b];};
  api.pick = (o, d, tol = 0) => {
    let best = null; for (const g of names) {const q = off(g), s = o.map((v, k) => v - q[k]); let t0 = 0, t1 = 1e9; for (let k = 0; k < 3; k++) {const u = (reach[0][k] - s[k])/d[k], v = (reach[1][k] - s[k])/d[k]; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v));}
      for (let t = t0; t < t1 && (!best || t < best.t); t += .02) {const id = what([0, 1, 2].map(k => s[k] + d[k]*t), g); if (id && shows(id)) {best = {t, id}; break;}}}
    let near = null; for (const b of thin) {if (!shows(b.id)) continue; const q = off(b.g), v = b.c.map((x, k) => x + q[k] - o[k]), t = v[0]*d[0] + v[1]*d[1] + v[2]*d[2], m = Math.sqrt(Math.max(0, v[0]**2 + v[1]**2 + v[2]**2 - t*t)) - b.r; if (t > 0 && m < tol*t && (!best || t - b.r < best.t + .06) && (!near || Math.max(0, m) < near.m || Math.max(0, m) === near.m && t < near.t)) near = {m:Math.max(0, m), t, id:b.id};}
    const r = near || best; return r ? IDS[r.id] : null;
  };
  api.view(); return api;
}

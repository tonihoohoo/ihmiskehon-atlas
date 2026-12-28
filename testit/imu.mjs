// Lymph nodes: is each one in the soft tissue where it belongs, and not inside the skull, a vessel, a bone, a nerve or another organ? Without a browser, in a few seconds.
// Nodes inside the parotid gland are right, so that gland is left out. node testit/imu.mjs [--sivusto kansio]
import {parts, finish} from './apu.mjs';
const {P, bad} = await parts(p => p.s !== 'fat'), OFF = new Set(['skin', 'fat', 'lymf']), nodes = [], C = 6;

/* ---------- the nodes one by one: connected pieces of the parts imu_* ---------- */
for (const p of P) {
  if (!p.id.startsWith('imu_') || !p.x) continue; const id = new Map(), at = [], pt = []; for (let i = 0; i < p.v; i++) {const q = [p.x[i*3], p.x[i*3+1], p.x[i*3+2]], k = q.join(); if (!id.has(k)) {id.set(k, pt.length); pt.push(q);} at.push(id.get(k));}
  const up = pt.map((_, i) => i), root = i => {while (up[i] !== i) i = up[i] = up[up[i]]; return i;}; for (let i = 0; i < p.f; i += 3) for (const j of [1, 2]) up[root(at[p.tri[i]])] = root(at[p.tri[i+j]]);
  const G = new Map(); pt.forEach((q, i) => {const r = root(i); (G.get(r) || G.set(r, []).get(r)).push(q);}); for (const q of G.values()) nodes.push({p, q, c:[0, 1, 2].map(k => q.reduce((s, v) => s + v[k], 0)/q.length), hit:new Map()});
}
if (nodes.length < 270) bad.push(`imusolmukkeita on ${nodes.length}, pitää olla noin 277`);

/* ---------- inside a part: signed crossings along three axes, two of three decide ---------- */
const test = (p, pts) => { // pts: [node, point]
  const f = p.tri, x = p.x, vote = new Uint8Array(pts.length);
  for (let ax = 0; ax < 3; ax++) {
    const a = (ax+1)%3, b = (ax+2)%3, M = new Map(), sum = new Int16Array(pts.length); pts.forEach(([, v], i) => {const k = Math.floor(v[a]/C)*4096 + Math.floor(v[b]/C), L = M.get(k); if (L) L.push(i); else M.set(k, [i]);});
    for (let t = 0; t < f.length; t += 3) {const q = f[t]*3, r = f[t+1]*3, s = f[t+2]*3, d = (x[r+a]-x[q+a])*(x[s+b]-x[q+b]) - (x[s+a]-x[q+a])*(x[r+b]-x[q+b]); if (!d) continue;
      const lo = k => Math.floor(Math.min(x[q+k], x[r+k], x[s+k])/C), hi = k => Math.floor(Math.max(x[q+k], x[r+k], x[s+k])/C); for (let i = lo(a); i <= hi(a); i++) for (let j = lo(b); j <= hi(b); j++) for (const n of M.get(i*4096 + j) || []) {
        const v = pts[n][1], A = v[a] + 1.7e-4, B = v[b] + 2.3e-4, u = ((A-x[q+a])*(x[s+b]-x[q+b]) - (x[s+a]-x[q+a])*(B-x[q+b]))/d, w = ((x[r+a]-x[q+a])*(B-x[q+b]) - (A-x[q+a])*(x[r+b]-x[q+b]))/d; if (u < 0 || w < 0 || u + w > 1) continue; if (x[q+ax] + u*(x[r+ax]-x[q+ax]) + w*(x[s+ax]-x[q+ax]) > v[ax]) sum[n] += Math.sign(d);}}
    sum.forEach((s, i) => {if (s) vote[i]++;});
  }
  return vote;
};
for (const p of P) {
  if (!p.x || p.n === 'Korvasylkirauhanen' || OFF.has(p.s) && p.id !== 'FMA7163') continue; const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.v*3; i++) {const k = i%3; if (p.x[i] < lo[k]) lo[k] = p.x[i]; if (p.x[i] > hi[k]) hi[k] = p.x[i];}
  const skin = p.s === 'skin', pts = []; for (const n of nodes) for (const v of [n.c, ...n.q]) if (skin || v.every((q, k) => q > lo[k] && q < hi[k])) pts.push([n, v]); if (!pts.length) continue;
  test(p, pts).forEach((v, i) => {if (v > 1 !== skin) {const [n, q] = pts[i], h = n.hit.get(p) || n.hit.set(p, {n:0, mid:false}).get(p); h.n++; if (q === n.c) h.mid = true;}});
}
const where = n => `${n.p.n}${n.p.e ? ' ' + n.p.e : ''}, solmuke kohdassa ${n.c.map(Math.round).join(', ')}`;
for (const n of nodes) for (const [p, h] of n.hit) if (h.mid || h.n/n.q.length > .08) bad.push(`${where(n)}: ${p.s === 'skin' ? 'ihon ulkopuolella' : `osan ${p.n} sisällä`} (${Math.round(h.n/(n.q.length + 1)*100)} % pisteistä${h.mid ? ', keskikohta' : ''})`);

/* ---------- the nodes of the mesentery lie along its vessels ---------- */
const V = P.filter(p => p.x && /^(Ylempi|Alempi) suolilieve(valtimo|laskimo)|^Haiman ja pohjukaissuolen valtimot|^Sisusvaltimorunko/.test(p.n)); if (V.length < 4) bad.push('suoliliepeen suonet puuttuvat');
for (const n of nodes) {if (n.p.id !== 'imu_suolilieve') continue; let m = 1e9; for (const p of V) for (let i = 0; i < p.v*3; i += 3) m = Math.min(m, Math.hypot(p.x[i]-n.c[0], p.x[i+1]-n.c[1], p.x[i+2]-n.c[2])); if (m > 12) bad.push(`${where(n)}: ${m.toFixed(0)} mm suoliliepeen suonista, raja 12 mm`);}
finish(bad, `${nodes.length} imusolmuketta kudosten välissä`);

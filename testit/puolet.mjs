// Left against right (issue 182): parts that come in pairs may not differ more than people's two sides do. Without a browser; nothing in the model changes.
// 1. koko: volume  2. paikka: the area of the cross-section at the same place on both sides, which finds a muscle that is pinched or swollen in one place although the whole is the same size
// Vessels, nerves and lymph nodes are not alike on the two sides in people either: they are only listed. Ligaments and capsules are so thin that their volume says little: they are listed as well.
// Limit 15 %: in 15 healthy men single leg muscles differed 12,6 % on average (abstract, repository.lboro.ac.uk/articles/9548105). One place may differ 20 %: our own estimate, not measured in people.
// Each side is cut at the same share of its own height, so a kidney that sits lower is not a fault.
// node testit/puolet.mjs [--paivita [--pakota]] [--sivusto kansio] [--lista [--rivit 40]]
import {parts, judge, finish, has, opt} from './apu.mjs';
const SOLID = new Set(['bone', 'tooth', 'cart', 'muscle', 'nerve', 'sense', 'uro']), SMALL = .5, LIMIT = 15, PLACE = 20, CUTS = 24; // cm³: smaller parts are not judged
const {P, bad} = await parts(p => p.s !== 'skin' && p.e), X = P.filter(p => p.tri && p.f > 9), pairs = new Map(); for (const p of X) {const k = p.s + '|' + p.n; (pairs.get(k) || pairs.set(k, []).get(k)).push(p);}

/* volume in cm³, by the same sum over the triangles that also works far from the origin, and the box */
const size = p => {const {x, tri} = p, o = [x[0], x[1], x[2]], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let V = 0; for (let t = 0; t < p.f; t += 3) {const [a, b, c] = [0, 1, 2].map(j => [0, 1, 2].map(k => {const v = x[tri[t+j]*3+k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; return v - o[k];}));
  V += a[0]*(b[1]*c[2] - b[2]*c[1]) + a[1]*(b[2]*c[0] - b[0]*c[2]) + a[2]*(b[0]*c[1] - b[1]*c[0]);} return {V:Math.abs(V)/6000, lo, hi};};
/* areas in mm² of the cross-sections at the places Z along the axis k */
const cuts = (p, k, Z) => {const {x, tri} = p, u = (k + 1)%3, v = (k + 2)%3, A = new Float64Array(Z.length); for (let t = 0; t < p.f; t += 3) {const q = [tri[t]*3, tri[t+1]*3, tri[t+2]*3], h = q.map(i => x[i+k]), lo = Math.min(...h), hi = Math.max(...h);
  for (let i = 0; i < Z.length; i++) {const z = Z[i]; if (z <= lo || z >= hi) continue; let s, e; for (let j = 0; j < 3; j++) {const a = q[j], b = q[(j+1)%3], up = h[j] < z, on = h[(j+1)%3] < z; if (up === on) continue; const w = (z - h[j])/(h[(j+1)%3] - h[j]), c = [x[a+u] + w*(x[b+u]-x[a+u]), x[a+v] + w*(x[b+v]-x[a+v])]; if (up) s = c; else e = c;}
    if (s && e) A[i] += (s[0]*e[1] - s[1]*e[0])/2;}} return A.map(Math.abs);};

const got = {}, note = {}, rows = [], cm = v => v.toFixed(v < 1 ? 2 : 1).replace('.', ',');
for (const L of pairs.values()) {
  if (L.length !== 2 || L[0].e === L[1].e) continue; const [l, r] = L[0].e === 'L' ? L : [L[1], L[0]], a = size(l), b = size(r), koko = Math.abs(a.V - b.V)/(a.V + b.V)*200, row = {s:l.s, n:l.n, a:a.V, b:b.V, koko}; rows.push(row);
  if (!SOLID.has(l.s) || Math.min(a.V, b.V) < SMALL) continue; const key = [l.id, r.id].sort().join('|');
  // the longest axis, but not the one that points sideways: that one is mirrored
  const k = b.hi[2] - b.lo[2] >= b.hi[1] - b.lo[1] ? 2 : 1, [Z, ZR] = [a, b].map(o => Array.from({length:CUTS}, (_, i) => o.lo[k] + (i + .5)/CUTS*(o.hi[k] - o.lo[k]) + 1.3e-3)), A = cuts(l, k, Z), B = cuts(r, k, ZR), top = Math.max(...A, ...B); let at = 0; A.forEach((v, i) => {if (Math.abs(v - B[i]) > Math.abs(A[at] - B[at])) at = i;});
  Object.assign(row, {paikka:Math.abs(A[at] - B[at])/top*100, z:Z[at], k, A:A[at], B:B[at]});
  got[key] = {koko, paikka:row.paikka}; const t = `${l.n}: vasen ${cm(a.V)} ja oikea ${cm(b.V)} cm³`; note[key] = {koko:t, paikka:`${t}; kohdassa ${'xyz'[k]} ${Math.round(Z[at])} mm poikkipinta ${Math.round(A[at])} ja ${Math.round(B[at])} mm²`};
}
if (has('--lista')) for (const [t, f] of [['Koko', o => o.koko], ['Yhden kohdan poikkipinta', o => o.paikka || 0]]) {console.log(t); for (const o of [...rows].sort((a, b) => f(b) - f(a)).slice(0, +opt('--rivit', 40))) console.log(`  ${Math.round(f(o))} %  ${o.s} ${o.n}: ${cm(o.a)} ja ${cm(o.b)} cm³${o.paikka && t !== 'Koko' ? `, ${'xyz'[o.k]} ${Math.round(o.z)}: ${Math.round(o.A)} ja ${Math.round(o.B)} mm²` : ''}`);}
const j = judge('puolet', got, {koko:{raja:LIMIT, vara:1, yks:'%', nimi:'puolten kokoero'}, paikka:{raja:PLACE, vara:2, yks:'%', nimi:'puolten poikkipinnan ero'}}, bad, note);
finish(bad, `${rows.length} paria, joista ${Object.keys(got).length} verrattu tarkasti, ${j.faults}`);

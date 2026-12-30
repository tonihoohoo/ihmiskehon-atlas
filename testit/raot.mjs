// Gaps that are too wide (issue 211): the overlaps are measured in kerros.mjs, here the other way round. Without a browser; nothing in the model changes.
// 1. puoli: two bones, teeth, cartilages or ligaments that are close to each other on one side and clearly apart on the other  2. irti: a part that does not reach any other of them
// 3. sauma: two bones of the skull that meet in a seam: the middle value of the gap between the places that face each other within 4 mm. Such places are also beside the seam, so the value is larger than the seam itself and is mainly there to tell when a seam opens
// Not measured here: the ends of vessels and nerves (kerros.mjs), the ends of ligaments (issue 185), and muscles and organs, which have fat between them.
// The limits are our own estimates, not measured in people. Reasons for the gaps that stay are in viat.json.
// node testit/raot.mjs [--paivita [--pakota]] [--sivusto kansio] [--lista [--kerros 1]]
import {parts, judge, finish, has, opt} from './apu.mjs';
const LAYER = {bone:1, tooth:1, cart:2, lig:2}, FAR = 4, STEP = 1.5, SIDE = .7, NEAR = 1.5, LOOSE = .5, SEAM = 3, cm = v => v.toFixed(1).replace('.', ','); // mm: beyond FAR the width is not told apart
const SEAMS = {Otsaluu:'Päälakiluu Kitaluu Poskiluu Yläleuka Nenäluu Kyynelluu Seulaluu', Päälakiluu:'Päälakiluu Takaraivoluu Ohimoluu Kitaluu', Ohimoluu:'Takaraivoluu Kitaluu Poskiluu', Kitaluu:'Takaraivoluu Poskiluu', Yläleuka:'Yläleuka Poskiluu Nenäluu Kyynelluu Suulakiluu', Nenäluu:'Nenäluu', Suulakiluu:'Suulakiluu', Seulaluu:'Kyynelluu'}; // general anatomical knowledge
const seam = (a, b) => (!a.e || !b.e || a.e === b.e || a.n === b.n) && [[a, b], [b, a]].some(([p, q]) => (SEAMS[p.n] || '').split(' ').includes(q.n)), SKULL = new Set(Object.entries(SEAMS).flatMap(([k, v]) => [k, ...v.split(' ')]));
const {P, bad} = await parts(p => LAYER[p.s]), X = P.filter(p => p.tri && p.f > 9), name = p => p.n + (p.e ? ' ' + p.e : '');

/* places on the surface, at most one for each STEP mm and direction, with the direction the surface faces */
for (const p of X) {
  const {x, tri} = p, seen = new Set(), o = []; p.box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < p.v*3; i++) {const c = i%3; if (x[i] < p.box[c]) p.box[c] = x[i]; if (x[i] > p.box[c+3]) p.box[c+3] = x[i];}
  for (let t = 0; t < p.f; t += 3) {
    const [a, b, c] = [tri[t]*3, tri[t+1]*3, tri[t+2]*3], u = [0, 1, 2].map(k => x[b+k] - x[a+k]), v = [0, 1, 2].map(k => x[c+k] - x[a+k]), n = [u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0]], l = Math.hypot(...n); if (l < 1e-9) continue;
    const m = Math.max(1, Math.ceil(Math.max(Math.hypot(...u), Math.hypot(...v), Math.hypot(...u.map((q, k) => q - v[k])))/STEP)), side = (n[0] > 0) + 2*(n[1] > 0) + 4*(n[2] > 0);
    for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) {const q = [0, 1, 2].map(k => x[a+k] + u[k]*i/m + v[k]*j/m), key = ((Math.floor(q[0]/STEP) + 2000)*4096 + Math.floor(q[1]/STEP) + 2000)*32768 + (Math.floor(q[2]/STEP) + 500)*8 + side; if (!seen.has(key)) {seen.add(key); o.push(...q, n[0]/l, n[1]/l, n[2]/l);}}
  }
  p.pts = Float64Array.from(o);
}
/* all places in cells of FAR mm, so that only neighbours are compared */
const cell = v => Math.floor(v/FAR) + 512, code = (a, b, c) => (a*1024 + b)*1024 + c, N = X.reduce((s, p) => s + p.pts.length/6, 0), who = new Uint32Array(N), all = new Float64Array(N*6), grid = new Map(); {let k = 0; X.forEach((p, i) => {all.set(p.pts, k*6); who.fill(i, k, k += p.pts.length/6);});}
for (let k = 0; k < N; k++) {const c = code(cell(all[k*6]), cell(all[k*6+1]), cell(all[k*6+2])); (grid.get(c) || grid.set(c, []).get(c)).push(k);}
const best = new Map(), face = new Map(), skull = X.map(p => p.s === 'bone' && SKULL.has(p.n));
for (const [c, L] of grid) {
  const z = c%1024, y = Math.floor(c/1024)%1024, w = Math.floor(c/1048576), M = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {const g = grid.get(code(w + i, y + j, z + k)); if (g) M.push(g);}
  for (const a of L) {
    const A = who[a], ax = all[a*6], ay = all[a*6+1], az = all[a*6+2], mine = new Map();
    for (const g of M) for (const b of g) {const B = who[b]; if (A === B || (B < A && !(skull[A] && skull[B]))) continue; const d = (all[b*6] - ax)**2 + (all[b*6+1] - ay)**2 + (all[b*6+2] - az)**2; if (d >= FAR*FAR) continue; if (B > A) {const k = A*4096 + B, o = best.get(k); if (o === undefined || d < o) best.set(k, d);}
      if (skull[A] && skull[B]) {const f = all[a*6+3]*all[b*6+3] + all[a*6+4]*all[b*6+4] + all[a*6+5]*all[b*6+5]; if (f < -.6) {const o = mine.get(B); if (o === undefined || d < o) mine.set(B, d);}}}
    for (const [B, d] of mine) {const k = Math.min(A, B)*4096 + Math.max(A, B); (face.get(k) || face.set(k, []).get(k)).push(Math.sqrt(d));}
  }
}
/* the exact distance, for the pairs where it matters: from the corners and places of each to the triangles of the other */
const far2 = (T, i, x, y, z) => { // squared distance from a point to a triangle
  const ax = T[i]-x, ay = T[i+1]-y, az = T[i+2]-z, ux = T[i+3]-T[i], uy = T[i+4]-T[i+1], uz = T[i+5]-T[i+2], vx = T[i+6]-T[i], vy = T[i+7]-T[i+1], vz = T[i+8]-T[i+2], uu = ux*ux+uy*uy+uz*uz, uv = ux*vx+uy*vy+uz*vz, vv = vx*vx+vy*vy+vz*vz, au = ax*ux+ay*uy+az*uz, av = ax*vx+ay*vy+az*vz, D = uu*vv - uv*uv, at = (s, t) => (ax+s*ux+t*vx)**2 + (ay+s*uy+t*vy)**2 + (az+s*uz+t*vz)**2, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  if (D > 1e-12) {const s = (uv*av - vv*au)/D, t = (uv*au - uu*av)/D; if (s >= 0 && t >= 0 && s + t <= 1) return at(s, t);}
  const s = uu ? cl(-au/uu) : 0, t = vv ? cl(-av/vv) : 0, w = uu + vv - 2*uv, r = w > 1e-12 ? cl((uu + au - uv - av)/w) : 0; return Math.min(at(s, 0), at(0, t), at(1 - r, r));};
const exact = (p, q, m) => {let d = m*m; for (const [a, b] of [[p, q], [q, p]]) {
  const T = [], near = (lo, hi, box) => lo[0] <= box[3] + m && hi[0] >= box[0] - m && lo[1] <= box[4] + m && hi[1] >= box[1] - m && lo[2] <= box[5] + m && hi[2] >= box[2] - m;
  for (let t = 0; t < b.f; t += 3) {const v = []; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) v.push(b.x[b.tri[t+j]*3+k]); const lo = [0, 1, 2].map(k => Math.min(v[k], v[k+3], v[k+6])), hi = [0, 1, 2].map(k => Math.max(v[k], v[k+3], v[k+6])); if (near(lo, hi, a.box)) T.push([v, lo, hi]);}
  const go = (x, y, z) => {const s = Math.sqrt(d); for (const [v, lo, hi] of T) if (x > lo[0] - s && x < hi[0] + s && y > lo[1] - s && y < hi[1] + s && z > lo[2] - s && z < hi[2] + s) {const e = far2(v, 0, x, y, z); if (e < d) d = e;}}, B = b.box, inn = (x, y, z) => x > B[0] - m && x < B[3] + m && y > B[1] - m && y < B[4] + m && z > B[2] - m && z < B[5] + m;
  for (let i = 0; i < a.pts.length; i += 6) if (inn(a.pts[i], a.pts[i+1], a.pts[i+2])) go(a.pts[i], a.pts[i+1], a.pts[i+2]); for (let i = 0; i < a.x.length; i += 3) if (inn(a.x[i], a.x[i+1], a.x[i+2])) go(a.x[i], a.x[i+1], a.x[i+2]);} return Math.sqrt(d);};

const got = {}, note = {}, rows = [], put = (k, m, v, t) => {(got[k] ||= {})[m] = v; (note[k] ||= {})[m] = t; rows.push({l:Math.max(...k.split('|').map(i => layer.get(i))), m, v, t});}, layer = new Map(X.map(p => [p.id, LAYER[p.s]]));
/* 1. left against right */
const twin = new Map(X.map((p, i) => [p.s + p.n + (p.e || ''), i])), other = i => {const p = X[i]; return p.e ? twin.get(p.s + p.n + (p.e === 'L' ? 'R' : 'L')) : i;}, done = new Set(), key = (a, b) => Math.min(a, b)*4096 + Math.max(a, b), wide = k => Math.sqrt(best.get(k) ?? FAR*FAR); let pairs = 0;
for (const k of best.keys()) {
  const a = Math.floor(k/4096), b = k%4096, c = other(a), d = other(b); if (c === undefined || d === undefined || c === d) continue; const q = key(c, d); if (q === k || done.has(k)) continue; done.add(k).add(q); pairs++;
  if (Math.abs(wide(k) - wide(q)) < SIDE - .4 || Math.min(wide(k), wide(q)) > NEAR + .8) continue; const u = exact(X[a], X[b], FAR), v = exact(X[c], X[d], FAR); if (Math.min(u, v) >= NEAR || Math.abs(u - v) < SIDE - .2) continue;
  const [i, j, w, n] = u > v ? [a, b, u, v] : [c, d, v, u]; put([X[i].id, X[j].id].sort().join('|'), 'puoli', w - n, `${name(X[i])} ja ${name(X[j])}: rako ${w >= FAR ? 'vähintään ' : ''}${cm(w)} mm, toisella puolella ${cm(n)} mm`);
}
/* 2. what reaches nothing */
const close = new Float64Array(X.length).fill(FAR), mate = []; for (const [k, d] of best) for (const [i, j] of [[Math.floor(k/4096), k%4096], [k%4096, Math.floor(k/4096)]]) if (Math.sqrt(d) < close[i]) {close[i] = Math.sqrt(d); mate[i] = j;}
X.forEach((p, i) => {if (close[i] < LOOSE) return; const v = mate[i] === undefined ? FAR : exact(p, X[mate[i]], FAR); if (v >= LOOSE - .2) put(p.id, 'irti', v, `${name(p)}: lähin osa ${v >= FAR ? 'yli ' : ''}${cm(v)} mm:n päässä`);});
/* 3. seams of the skull */
for (const [k, L] of face) {const a = X[Math.floor(k/4096)], b = X[k%4096]; if (L.length < 40 || !seam(a, b)) continue; L.sort((p, q) => p - q); const v = L[L.length >> 1]; put([a.id, b.id].sort().join('|'), 'sauma', v, `${name(a)} ja ${name(b)}: rako tyypillisesti ${cm(v)} mm`);}

if (has('--lista')) for (const o of rows.filter(o => !opt('--kerros') || o.l === +opt('--kerros')).sort((a, b) => a.m.localeCompare(b.m) || b.v - a.v)) console.log(`  ${o.l}  ${o.m.padEnd(6)} ${cm(o.v)}  ${o.t}`);
const j = judge('raot', got, {puoli:{raja:SIDE, vara:.15, yks:'mm', nimi:'rako vain toisella puolella', saa_kadota:1}, irti:{raja:LOOSE, vara:.15, yks:'mm', nimi:'osa irti muista', saa_kadota:1}, sauma:{raja:SEAM, vara:.2, yks:'mm', nimi:'kallon sauma auki'}}, bad, note);
finish(bad, `${best.size} vierekkäistä paria, joista ${pairs} verrattu toiseen puoleen, ${j.faults}`);

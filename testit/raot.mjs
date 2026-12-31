// Gaps that are too wide (issue 211): the overlaps are measured in kerros.mjs, here the other way round. Without a browser; nothing in the model changes.
// 1. puoli: two bones, teeth, cartilages or ligaments that are close to each other on one side and clearly apart on the other  2. irti: a part that does not reach any other of them
// 3. auki, nivel: the middle value of the gap on the whole surface where two bones face each other within 2 mm. Measures 1-2 do not see a seam that had opened by 1 mm and touched at one corner. Seams of the skull are closed; in joints there is cartilage, so there the accepted value only tells when a joint has opened more
// 4. reuna: the edge of the capsule of a finger or toe joint, all the way round at both ends: how far the edge is from the bone it should sit on (issue 226). Measures 1-2 see only the narrowest place, so a capsule that hangs like a cup passes them
// Not measured here: the ends of vessels and nerves (kerros.mjs), and muscles and organs, which have fat between them.
// The limits are our own estimates, not measured in people. Reasons for the gaps that stay are in viat.json.
// node testit/raot.mjs [--paivita [--pakota]] [--sivusto kansio] [--lista [--kerros 1]]
import {parts, judge, finish, has, opt} from './apu.mjs';
const LAYER = {bone:1, tooth:1, cart:2, lig:2}, FAR = 4, STEP = 1.5, SIDE = .7, NEAR = 1.5, LOOSE = .5, WIDE = 2, CLOSED = .4, EDGE = 2, cm = v => v.toFixed(1).replace('.', ','); // mm: beyond FAR the width is not told apart
const SEAMS = {Otsaluu:'Päälakiluu Kitaluu Poskiluu Yläleuka Nenäluu Kyynelluu Seulaluu', Päälakiluu:'Päälakiluu Takaraivoluu Ohimoluu Kitaluu', Ohimoluu:'Takaraivoluu Kitaluu Poskiluu', Kitaluu:'Takaraivoluu Poskiluu', Yläleuka:'Yläleuka Poskiluu Nenäluu Kyynelluu Suulakiluu', Nenäluu:'Nenäluu', Suulakiluu:'Suulakiluu', Seulaluu:'Kyynelluu'}; // general anatomical knowledge
const seam = (a, b) => (!a.e || !b.e || a.e === b.e || a.n === b.n) && [[a, b], [b, a]].some(([p, q]) => (SEAMS[p.n] || '').split(' ').includes(q.n));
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
const best = new Map();
for (const [c, L] of grid) {
  const z = c%1024, y = Math.floor(c/1024)%1024, w = Math.floor(c/1048576), M = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) {const g = grid.get(code(w + i, y + j, z + k)); if (g) M.push(g);}
  for (const a of L) {
    const A = who[a], ax = all[a*6], ay = all[a*6+1], az = all[a*6+2];
    for (const g of M) for (const b of g) {const B = who[b]; if (B <= A) continue; const d = (all[b*6] - ax)**2 + (all[b*6+1] - ay)**2 + (all[b*6+2] - az)**2; if (d >= FAR*FAR) continue; const k = A*4096 + B, o = best.get(k); if (o === undefined || d < o) best.set(k, d);}
  }
}
/* the exact distance, for the pairs where it matters: from the corners and places of each to the triangles of the other */
const far2 = (T, i, x, y, z) => { // squared distance from a point to a triangle
  const ax = T[i]-x, ay = T[i+1]-y, az = T[i+2]-z, ux = T[i+3]-T[i], uy = T[i+4]-T[i+1], uz = T[i+5]-T[i+2], vx = T[i+6]-T[i], vy = T[i+7]-T[i+1], vz = T[i+8]-T[i+2], uu = ux*ux+uy*uy+uz*uz, uv = ux*vx+uy*vy+uz*vz, vv = vx*vx+vy*vy+vz*vz, au = ax*ux+ay*uy+az*uz, av = ax*vx+ay*vy+az*vz, D = uu*vv - uv*uv, at = (s, t) => (ax+s*ux+t*vx)**2 + (ay+s*uy+t*vy)**2 + (az+s*uz+t*vz)**2, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  if (D > 1e-12) {const s = (uv*av - vv*au)/D, t = (uv*au - uu*av)/D; if (s >= 0 && t >= 0 && s + t <= 1) return at(s, t);}
  const s = uu ? cl(-au/uu) : 0, t = vv ? cl(-av/vv) : 0, w = uu + vv - 2*uv, r = w > 1e-12 ? cl((uu + au - uv - av)/w) : 0; return Math.min(at(s, 0), at(0, t), at(1 - r, r));};
const flat = new Map(), triangles = p => {let T = flat.get(p); if (!T) {T = new Float64Array(p.f*3); for (let t = 0; t < p.f; t++) for (let c = 0; c < 3; c++) T[t*3+c] = p.x[p.tri[t]*3+c]; flat.set(p, T);} return T;};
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
/* 3. joints that touch only at some place: how wide the gap is on the whole joint surface */
const open = (a, b) => { // the middle value of the exact gap from the places that face the other bone within WIDE mm
  const o = []; for (const [p, q] of [[a, b], [b, a]]) {
    const T = [], n = [], near = new Map(), B = p.box, s = v => Math.floor(v/WIDE); for (let t = 0; t < q.f; t += 3) {const v = []; for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) v.push(q.x[q.tri[t+j]*3+k]); const lo = [0, 1, 2].map(k => Math.min(v[k], v[k+3], v[k+6]) - WIDE), hi = [0, 1, 2].map(k => Math.max(v[k], v[k+3], v[k+6]) + WIDE); if ([0, 1, 2].some(k => lo[k] > B[k+3] || hi[k] < B[k])) continue;
      const x = [(v[4]-v[1])*(v[8]-v[2]) - (v[5]-v[2])*(v[7]-v[1]), (v[5]-v[2])*(v[6]-v[0]) - (v[3]-v[0])*(v[8]-v[2]), (v[3]-v[0])*(v[7]-v[1]) - (v[4]-v[1])*(v[6]-v[0])], l = Math.hypot(...x) || 1, i = T.push(v) - 1; n.push(x.map(c => c/l));
      for (let x = s(lo[0]); x <= s(hi[0]); x++) for (let y = s(lo[1]); y <= s(hi[1]); y++) for (let z = s(lo[2]); z <= s(hi[2]); z++) {const c = ((x + 2000)*4096 + y + 2000)*4096 + z; (near.get(c) || near.set(c, []).get(c)).push(i);}}
    for (let i = 0; i < p.pts.length; i += 6) {const [x, y, z] = p.pts.subarray(i, i + 3), L = near.get(((s(x) + 2000)*4096 + s(y) + 2000)*4096 + s(z)); if (!L) continue; let d = WIDE*WIDE, h = -1; for (const t of L) {const e = far2(T[t], 0, x, y, z); if (e < d) {d = e; h = t;}}
      if (h >= 0 && n[h][0]*p.pts[i+3] + n[h][1]*p.pts[i+4] + n[h][2]*p.pts[i+5] < -.6) o.push(Math.sqrt(d));}
  } o.sort((x, y) => x - y); return o;};
for (const [k, d] of best) {
  const a = X[Math.floor(k/4096)], b = X[k%4096]; if (d > 1 || a.s !== 'bone' || b.s !== 'bone') continue; const L = open(a, b); if (L.length < 20) continue;
  const v = L[L.length >> 1]; put([a.id, b.id].sort().join('|'), seam(a, b) ? 'auki' : 'nivel', v, `${name(a)} ja ${name(b)}: rako tyypillisesti ${v.toFixed(2).replace('.', ',')} mm, ${Math.round(100*L.filter(d => d > .5).length/L.length)} % pinnasta yli 0,5 mm`);
}

/* 4. the edge of a capsule: the outermost place at each end in SECT directions round the joint, and its exact distance to the bone at that end; the value is the one that a tenth of the directions exceed, at the worse end */
const SECT = 36, dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], unit = a => {const l = Math.hypot(...a) || 1; return a.map(c => c/l);}, cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], spots = p => Array.from({length:p.pts.length/6}, (_, i) => [...p.pts.subarray(i*6, i*6 + 3)]), mean = L => [0, 1, 2].map(c => L.reduce((s, q) => s + q[c], 0)/L.length), off = (a, b) => a.map((c, k) => c - b[k]);
for (const p of X) {
  if (p.s !== 'lig' || !/(varpaan|sormen|Nimettömän|Peukalon) (tyvi|keski|kärki)nivelen nivelkapseli$/i.test(p.n)) continue;
  const C = spots(p), m = mean(C), bones = X.filter(b => b.s === 'bone' && b.e === p.e && !/jänneluu/i.test(b.n) && [0, 1, 2].every(k => b.box[k] < m[k] + 25 && b.box[k+3] > m[k] - 25)).map(b => ({b, Q:spots(b).filter(q => Math.hypot(...off(q, m)) < 25)})).filter(o => o.Q.length).map(o => ({...o, d:Math.min(...o.Q.map(q => Math.hypot(...off(q, m))))})).sort((a, b) => a.d - b.d).slice(0, 2); if (bones.length < 2) continue;
  const ax = unit(off(mean(bones[1].Q), mean(bones[0].Q))), u = unit(cross(ax, Math.abs(ax[2]) < .8 ? [0, 0, 1] : [0, 1, 0])), w = cross(ax, u), ends = [];
  for (const [i, sign] of [[0, -1], [1, 1]]) {
    const far = Array(SECT).fill(null), T = triangles(bones[i].b); for (const q of C) {const v = off(q, m), k = Math.floor((Math.atan2(dot(v, w), dot(v, u))/Math.PI + 1)*SECT/2)%SECT, t = sign*dot(v, ax); if (!far[k] || t > far[k][0]) far[k] = [t, q];}
    ends.push(far.filter(f => f && f[0] > 0).map(f => {let d = 1e9; for (let t = 0; t < T.length; t += 9) d = Math.min(d, far2(T, t, ...f[1])); return Math.sqrt(d);}).sort((a, b) => a - b));
  }
  if (ends.some(L => L.length < SECT*.8)) {put(p.id, 'reuna', 99, `${name(p)}: kapselin rengas on auki`); continue;}
  const at = L => L[Math.floor(L.length*.9)], L = at(ends[0]) > at(ends[1]) ? ends[0] : ends[1]; put(p.id, 'reuna', at(L), `${name(p)}: ${L === ends[0] ? bones[0].b.n : bones[1].b.n}, reuna enintään ${cm(L.at(-1))} mm irti luusta, yli ${EDGE} mm ${Math.round(100*L.filter(d => d > EDGE).length/L.length)} % kehästä`);
}

if (has('--lista')) for (const o of rows.filter(o => !opt('--kerros') || o.l === +opt('--kerros')).sort((a, b) => a.m.localeCompare(b.m) || b.v - a.v)) console.log(`  ${o.l}  ${o.m.padEnd(6)} ${cm(o.v)}  ${o.t}`);
const j = judge('raot', got, {puoli:{raja:SIDE, vara:.15, yks:'mm', nimi:'rako vain toisella puolella', saa_kadota:1}, irti:{raja:LOOSE, vara:.15, yks:'mm', nimi:'osa irti muista', saa_kadota:1}, auki:{raja:CLOSED, vara:.1, yks:'mm', nimi:'sauma auki'}, nivel:{raja:WIDE, vara:.25, yks:'mm', nimi:'nivel auennut', saa_kadota:1}, reuna:{raja:EDGE, vara:.15, yks:'mm', nimi:'kapselin reuna irti luusta'}}, bad, note);
finish(bad, `${best.size} vierekkäistä paria, joista ${pairs} verrattu toiseen puoleen, ${j.faults}`);

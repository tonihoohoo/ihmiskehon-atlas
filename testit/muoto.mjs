// The shape of each part alone (issue 182): a change may not shrink, tear or fold a part, or pull a muscle off its bone, without anybody noticing. Without a browser; nothing in the model changes.
// 1. koko: the volume against the approved one in taso/koot.json, both ways. A change with a reason is right, and is approved with it: --hyvaksy "Suora reisilihas" --syy "…". The reason stays in the file
// 2. repeama: how many mm of sharp edges (the surface turns more than 100°) there are within one 10 mm cube. A thin rim gives 10-30 mm, a torn end over 60
// 3. taite: pairs of triangles of the same part that go through each other. Vessels and nerves are left out: their branches start inside the stem
// 4. kiinnitys: how far the muscle is from the area of the bone where it is attached (kiinnitykset.muoto.json), the middle value over the corners of the area. A tendon that is a part of its own lies between in some places, so only a change tells something
// 5. reuna: teeth in the rim of a ligament, a cartilage or a muscle: corners of the sharp edge that turn over 30° to one side next to a corner that turns to the other, within one 20 mm cube. The saw-like rims of the plantar aponeurosis have about 30
// 6. suunnat: the stored directions of the surface (they give the light) must point the same way as the triangles, else the part is spotted
// The limits are our own estimates. Old faults are in the approved level (taso/muoto.json) and may only get better. A wide, smooth dent is not found here: look at the pictures.
// node testit/muoto.mjs [--paivita [--pakota]] [--hyvaksy "nimi tai tunnus" --syy "…"] [--sivusto kansio] [--lista [--rivit 40]]
import fs from 'node:fs'; import path from 'node:path';
import {bytes, parts, judge, finish, has, opt} from './apu.mjs';
const TREE = new Set(['artery', 'vein', 'nervep', 'lymf']), CUBE = 10, SHARP = Math.cos(100*Math.PI/180), RIM = Math.cos(50*Math.PI/180), THIN = new Set(['lig', 'cart', 'muscle']), SIZE = 5, SMALL = .3, REACH = 10, FEW = 2**19; // mm; the volume may change 5 % and at least 0.3 cm³ before it is told
const {P, bad} = await parts(p => p.s !== 'skin'), X = P.filter(p => p.tri), by = new Map(P.map(p => [p.id, p])), name = p => p.n + (p.e ? ' ' + p.e : ''), got = {}, note = {}, put = (k, m, v, t) => {(got[k] ||= {})[m] = v; (note[k] ||= {})[m] = t;}, size = {}, cm = v => v.toFixed(v < 1 ? 2 : 1).replace('.', ',');
const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], E = 1e-6;
const far2 = (a, b, c, x) => { // squared distance from a point to a triangle
  const p = sub(a, x), u = sub(b, a), v = sub(c, a), uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), pu = dot(p, u), pv = dot(p, v), D = uu*vv - uv*uv, on = (s, t) => (p[0]+s*u[0]+t*v[0])**2 + (p[1]+s*u[1]+t*v[1])**2 + (p[2]+s*u[2]+t*v[2])**2, cl = q => q < 0 ? 0 : q > 1 ? 1 : q;
  if (D > 1e-12) {const s = (uv*pv - vv*pu)/D, t = (uv*pu - uu*pv)/D; if (s >= 0 && t >= 0 && s + t <= 1) return on(s, t);}
  const s = uu ? cl(-pu/uu) : 0, t = vv ? cl(-pv/vv) : 0, w = uu + vv - 2*uv, r = w > 1e-12 ? cl((uu + pu - uv - pv)/w) : 0; return Math.min(on(s, 0), on(0, t), on(1 - r, r));};
const pierce = (a, b) => {const e = sub(b[1], b[0]), f = sub(b[2], b[0]); for (let i = 0; i < 3; i++) {const d = sub(a[(i+1)%3], a[i]), h = cross(d, f), q = dot(e, h); if (Math.abs(q) < 1e-12) continue; const s = sub(a[i], b[0]), c = cross(s, e), u = dot(s, h)/q, v = dot(d, c)/q, t = dot(f, c)/q; if (u > E && v > E && u + v < 1 - E && t > E && t < 1 - E) return true;} return false;};

/* ---------- 1.-3. each part alone; corners in the same place are one ---------- */
for (const p of X) {
  const id = new Map(), at = new Uint32Array(p.v), V = []; for (let i = 0; i < p.v; i++) {const k = (p.u[i*8]*65536 + p.u[i*8+1])*65536 + p.u[i*8+2]; let j = id.get(k); if (j === undefined) {j = V.length; id.set(k, j); V.push([p.x[i*3], p.x[i*3+1], p.x[i*3+2]]);} at[i] = j;}
  const T = [], N = [], n = V.length, o = V[0], K = new Float64Array(p.f); let vol = 0, e = 0;
  for (let t = 0; t < p.f; t += 3) {
    const w = [at[p.tri[t]], at[p.tri[t+1]], at[p.tri[t+2]]]; if (w[0] === w[1] || w[1] === w[2] || w[0] === w[2]) continue; const c = w.map(i => V[i]), m = cross(sub(c[1], c[0]), sub(c[2], c[0])), l = Math.hypot(...m); vol += dot(sub(c[0], o), m); if (l < 1e-4) continue;
    N.push(m.map(v => v/l)); T.push({w, c, lo:[0, 1, 2].map(k => Math.min(c[0][k], c[1][k], c[2][k])), hi:[0, 1, 2].map(k => Math.max(c[0][k], c[1][k], c[2][k]))}); for (let j = 0; j < 3; j++) {const a = w[j], b = w[(j+1)%3]; K[e++] = (a < b ? a*n + b : b*n + a)*FEW + T.length - 1;}
  }
  size[p.id] = Math.abs(vol)/6000;
  const sb = v => (v > 127 ? v - 256 : v), dir = i => {const a = p.u[i*8+4], b = p.u[i*8+5]; return [sb(a & 255), sb(a >> 8), sb(b & 255)];}; let off = 0, all = 0; // the stored directions of the surface against the triangles: a mixed order of corners gives a spotted part
  for (let t = 0; t < p.f; t += 3) {const c = [0, 1, 2].map(k => {const i = p.tri[t+k]*3; return [p.x[i], p.x[i+1], p.x[i+2]];}), m = cross(sub(c[1], c[0]), sub(c[2], c[0])), l = Math.hypot(...m); if (l < 1e-4) continue; for (let k = 0; k < 3; k++) {const d = dir(p.tri[t+k]); all += l; if (dot(d, m) < 0) off += l;}}
  if (off/all > .1) put(p.id, 'suunnat', off/all*100, name(p));
  const next = new Map(), join = (a, b) => (next.get(a) || next.set(a, []).get(a)).push(b), G = new Map(), L = K.subarray(0, e).sort(), edge = i => Math.floor(L[i]/FEW); for (let i = 0, j; i < e; i = j) {const k = edge(i); for (j = i + 1; j < e && edge(j) === k;) j++; if (j - i !== 2) continue; const bend = dot(N[L[i]%FEW], N[L[i+1]%FEW]); if (bend < RIM && THIN.has(p.s)) {join(Math.floor(k/n), k%n); join(k%n, Math.floor(k/n));} if (bend >= SHARP) continue; // cubes at half steps too, so that the place of the grid does not matter
    const a = V[Math.floor(k/n)], b = V[k%n], l = Math.hypot(...sub(a, b)), m = Math.max(1, Math.ceil(l/3)); for (let i = 0; i < m; i++) for (let s = 0; s < 8; s++) {const q = [0, 1, 2].map(c => Math.floor((a[c] + (b[c]-a[c])*(i + .5)/m)/CUBE + (s >> c & 1)/2) - (s >> c & 1)/2), g = q.join(); G.set(g, (G.get(g) || 0) + l/m);}}
  let top = 0, where = ''; for (const [g, v] of G) if (v > top) {top = v; where = g;} if (top > 20) put(p.id, 'repeama', top, `${name(p)}, kohdassa ${where.split(',').map(v => Math.round((+v + .5)*CUBE)).join(', ')}`);
  const turn = (h, i, j) => {const a = sub(V[i], V[h]), b = sub(V[j], V[i]), l = Math.hypot(...a)*Math.hypot(...b); return [cross(a, b), dot(a, b)/l, Math.hypot(...a), Math.hypot(...b), l];}, teeth = new Map(); // along the rim, where it does not branch
  for (const [i, M] of next) {if (M.length !== 2) continue; const [c, cos, a, b] = turn(M[0], i, M[1]); if (cos > .866 || Math.min(a, b) < .3 || Math.max(a, b) > 6) continue;
    if (!M.some((j, k) => {const O = next.get(j); if (O.length !== 2) return false; const o = O[0] === i ? O[1] : O[0], [d, , , , l] = k ? turn(i, j, o) : turn(o, j, i); return dot(d, c) < 0 && Math.hypot(...d) > .3*l;})) continue;
    for (let s = 0; s < 8; s++) {const g = V[i].map((v, c) => Math.floor(v/20 + (s >> c & 1)/2) - (s >> c & 1)/2).join(); teeth.set(g, (teeth.get(g) || 0) + 1);}}
  let most = 0, there = ''; for (const [g, v] of teeth) if (v > most) {most = v; there = g;} if (most > 5) put(p.id, 'reuna', most, `${name(p)}, kohdassa ${there.split(',').map(v => Math.round((+v + .5)*20)).join(', ')}`);
  const S = Math.max(1.5, Math.sqrt(T.reduce((s, t) => s + Math.hypot(...sub(t.hi, t.lo))**2, 0)/T.length)), B = new Map(), cells = (t, f) => {const [a, b, c] = t.lo.map(v => Math.floor(v/S)), [d, e, g] = t.hi.map(v => Math.floor(v/S)); for (let x = a; x <= d; x++) for (let y = b; y <= e; y++) for (let z = c; z <= g; z++) f(((x + 2000)*4096 + y + 2000)*4096 + z + 100);};
  let folds = 0, spot = null; if (!TREE.has(p.s)) {const seen = new Int32Array(T.length).fill(-1); T.forEach((t, i) => {cells(t, k => {const L = B.get(k); if (!L) return void B.set(k, [i]); for (const j of L) {if (seen[j] === i || j === i) continue; seen[j] = i; const q = T[j]; if (t.lo[0] > q.hi[0] || t.hi[0] < q.lo[0] || t.lo[1] > q.hi[1] || t.hi[1] < q.lo[1] || t.lo[2] > q.hi[2] || t.hi[2] < q.lo[2] || t.w.some(v => q.w.includes(v))) continue; if (pierce(t.c, q.c) || pierce(q.c, t.c)) {folds++; spot ||= t.c[0];}} L.push(i);});});}
  if (folds) put(p.id, 'taite', folds, `${name(p)}, esim. kohdassa ${spot.map(Math.round).join(', ')}`);
}

/* ---------- 4. the areas of the bones and their muscles ---------- */
{
  const b = bytes('kiinnitykset'), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n)), nv = h.a.reduce((s, a) => s + a[3], 0), at = 4 + n, Q = [0, 1, 2].map(c => {const v = new Float64Array(nv); let i = 0; for (const a of h.a) {let q = 0; for (let j = 0; j < a[3]; j++, i++) {const z = b[at + c*nv*2 + i] | b[at + c*nv*2 + nv + i] << 8; q = q + (z >> 1 ^ -(z & 1)) & 65535; v[i] = h.lo[c] + q*h.q;}} return v;}); // packed as in kiinnitys.js
  let k = 0; const nth = {}; for (const a of h.a) {const M = a[2].map(i => by.get(i)).filter(p => p?.tri), Z = [], step = Math.max(1, Math.floor(a[3]/40)); for (let i = 0; i < a[3]; i++, k++) if (i%step === 0) Z.push(Q.map(v => v[k]));
    const lo = [0, 1, 2].map(c => Math.min(...Z.map(q => q[c])) - REACH), hi = [0, 1, 2].map(c => Math.max(...Z.map(q => q[c])) + REACH), T = []; for (const {x, tri, f} of M) for (let t = 0; t < f; t += 3) {const [a, b, d] = [tri[t]*3, tri[t+1]*3, tri[t+2]*3]; let near = true; for (let c = 0; near && c < 3; c++) near = Math.min(x[a+c], x[b+c], x[d+c]) < hi[c] && Math.max(x[a+c], x[b+c], x[d+c]) > lo[c]; if (near) T.push([a, b, d].map(i => [x[i], x[i+1], x[i+2]]));}
    const D = M.length ? Z.map(q => Math.sqrt(T.reduce((m, t) => Math.min(m, far2(...t, q)), REACH*REACH))) : []; const key = `${a[0]}|${a[1]}|${a[2].join('+')}`, i = nth[key] = (nth[key] || 0) + 1; if (D.length) put(`${key}|${i}`, 'kiinnitys', D.sort((x, y) => x - y)[D.length >> 1], `${M.map(name).join(', ')} | ${name(by.get(a[0]))}`);}
}

/* ---------- the sizes against the approved ones ---------- */
if (opt('--hyvaksy') && !opt('--syy')) finish(['--hyvaksy tarvitsee syyn: --syy "…"']);
const F = path.join(import.meta.dirname, 'taso', 'koot.json'), old = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {}, yes = opt('--hyvaksy'), why = opt('--syy'), was = id => Array.isArray(old[id]) ? old[id][0] : old[id], ok = p => yes && (yes === p.id || new RegExp(yes, 'i').test(name(p))), out = {}, done = [], r = v => Math.round(v*100)/100;
for (const p of X) {const a = was(p.id), b = size[p.id]; out[p.id] = old[p.id] ?? r(b); if (a === undefined) {if (!ok(p) && !has('--paivita')) bad.push(`${p.id} ${name(p)}: koko ${cm(b)} cm³ puuttuu luettelosta, aja --paivita`); continue;} if (ok(p)) {if (r(b) !== a) done.push(`${name(p)} ${cm(a)} → ${cm(b)} cm³`); if (a === undefined || r(b) !== a) out[p.id] = [r(b), why]; continue;}
  if (Math.abs(b - a) > Math.max(SMALL, a*SIZE/100)) bad.push(`${p.id} ${name(p)}: koko ${cm(a)} → ${cm(b)} cm³ (${b > a ? '+' : '−'}${Math.round(Math.abs(b/a - 1)*100)} %). Jos muutos on tarkoitettu, hyväksy se: --hyvaksy "${p.id}" --syy "…"`);}
for (const id in old) if (!by.has(id)) {if (has('--paivita')) continue; bad.push(`${id}: osa puuttuu mallista, mutta on tiedostossa taso/koot.json`);}
if (yes || has('--paivita')) {fs.writeFileSync(F, '{\n' + Object.keys(out).sort().map(k => `${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(',\n') + '\n}\n'); console.log(`Koot tallennettu. Hyväksytty ${done.length}: ${done.join('; ')}`);}

if (has('--lista')) for (const m of ['repeama', 'reuna', 'taite', 'suunnat', 'kiinnitys']) {console.log(m); for (const k of Object.keys(got).filter(k => got[k][m] !== undefined).sort((a, b) => got[b][m] - got[a][m]).slice(0, +opt('--rivit', 40))) console.log(`  ${cm(got[k][m]).padStart(7)}  ${note[k][m]}`);}
if (opt('--ulos')) fs.writeFileSync(opt('--ulos'), JSON.stringify({got, note, size}));
const j = judge('muoto', got, {repeama:{raja:1e9, uusi:60, vara:10, yks:'mm', nimi:'teräviä särmiä samassa kohdassa', saa_kadota:1}, reuna:{raja:1e9, uusi:12, vara:4, nimi:'sahalaitainen reuna, hampaita', saa_kadota:1}, taite:{raja:1e9, uusi:5, vara:5, nimi:'pinta menee itsensä läpi, kohtia', saa_kadota:1}, suunnat:{raja:1e9, uusi:15, vara:3, yks:'%', nimi:'pinnan suunnat eivät vastaa muotoa ja osa näkyy täplikkäänä, osuus pinnasta', saa_kadota:1}, kiinnitys:{raja:1e9, uusi:2, vara:.7, yks:'mm', nimi:'lihas irti kiinnityskohdastaan', saa_kadota:1}}, bad, note);
const torn = X.filter(p => !TREE.has(p.s) && got[p.id]?.repeama > 60).length, saw = X.filter(p => got[p.id]?.reuna > 12).length, loose = Object.keys(got).filter(k => got[k].kiinnitys > 2).length;
finish(bad, `${X.length} osan koko ja pinta, ${j.n} mittausta. Vanhoja korjattavia tai tarkistettavia: repeämiä ${torn} osassa, sahalaitainen reuna ${saw} osassa, lihas yli 2 mm kiinnityskohdastaan ${loose} kohdassa (--lista, issue 230)`);

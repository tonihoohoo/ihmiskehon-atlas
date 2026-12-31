// Does a part still touch its neighbours after a change? (issue 182) A repair of one part may leave the part next to it hanging in the air. Without a browser; nothing in the model changes.
// Bones, teeth, cartilages, ligaments, muscles, tendons and inner organs. For each pair: how many places, one for each 2 mm of the surface of the smaller one, lie within 1.5 mm of the other. The approved pairs are in taso/naapurit.json.
// A fault: a pair that touched at 10 places or more is now over 1 mm apart, or one that touched at 20 or more has less than a quarter of them left. The limits are our own estimates.
// Some neighbours touch only by chance. When a change is meant to part them: --hyvaksy "nimi tai tunnus" --syy "…" takes the present state of the pairs of that part, and the reason stays in the file.
// Vessels and nerves are not here: their ends and origins are in kerros.mjs. Gaps between bones, cartilages and ligaments are measured more exactly in raot.mjs, and muscles against their own areas of the bone in muoto.mjs.
// node testit/naapurit.mjs [--paivita] [--hyvaksy "nimi" --syy "…"] [--sivusto kansio] [--rivit 60]
import fs from 'node:fs'; import path from 'node:path';
import {parts, finish, has, opt} from './apu.mjs';
const SORT = new Set(['bone', 'tooth', 'cart', 'lig', 'muscle', 'digest', 'resp', 'heart', 'uro', 'endo']), STEP = 2, NEAR = 1.5, FAR = 3, MIN = 10, MANY = 20, APART = 1, LEFT = .25; // mm, places
const {P, bad} = await parts(p => SORT.has(p.s)), X = P.filter(p => p.tri && p.f > 9), name = p => p.n + (p.e ? ' ' + p.e : ''), yes = opt('--hyvaksy'), why = opt('--syy'); if (yes && !why) finish(['--hyvaksy tarvitsee syyn: --syy "…"']);
/* places on the surfaces, sorted by cubes of FAR mm */
let at = new Float32Array(3e6), n = 0; const from = [0]; for (const {x, tri, f} of X) {
  const seen = new Set(); for (let t = 0; t < f; t += 3) {const a = tri[t]*3, b = tri[t+1]*3, c = tri[t+2]*3, len = (i, j) => Math.hypot(x[i]-x[j], x[i+1]-x[j+1], x[i+2]-x[j+2]), m = Math.max(1, Math.ceil(Math.max(len(a, b), len(b, c), len(a, c))/STEP));
    for (let i = 0; i <= m; i++) for (let j = 0; i + j <= m; j++) {const q0 = x[a] + ((x[b]-x[a])*i + (x[c]-x[a])*j)/m, q1 = x[a+1] + ((x[b+1]-x[a+1])*i + (x[c+1]-x[a+1])*j)/m, q2 = x[a+2] + ((x[b+2]-x[a+2])*i + (x[c+2]-x[a+2])*j)/m, k = ((Math.floor(q0/STEP) + 500)*1024 + Math.floor(q1/STEP) + 500)*2048 + Math.floor(q2/STEP) + 100; if (seen.has(k)) continue; seen.add(k); if (n*3 + 3 > at.length) {const o = new Float32Array(at.length*2); o.set(at); at = o;} at[n*3] = q0; at[n*3+1] = q1; at[n*3+2] = q2; n++;}}
  from.push(n);
}
const who = new Uint16Array(n), key = new Float64Array(n), BIG = 2**23, cube = v => Math.floor(v/FAR) + 300; if (n > BIG) finish(['liikaa pisteitä, testi pitää sovittaa']); for (let p = 0; p < X.length; p++) who.fill(p, from[p], from[p+1]); for (let i = 0; i < n; i++) key[i] = ((cube(at[i*3])*1024 + cube(at[i*3+1]))*1024 + cube(at[i*3+2]))*BIG + i; key.sort();
const start = new Map(), ids = new Uint32Array(n); let last = -1; for (let i = 0; i < n; i++) {const k = Math.floor(key[i]/BIG); ids[i] = key[i]%BIG; if (k !== last) {start.set(k, i); last = k;}} const ends = new Map(); {let k0 = null; for (const [k, i] of start) {if (k0 !== null) ends.set(k0, i); k0 = k;} ends.set(k0, n);}
/* how many places of each part are near each other part */
const count = new Map(), mark = new Int32Array(X.length).fill(-1); for (const [k, s] of start) {
  const z = k%1024, y = Math.floor(k/1024)%1024, x = Math.floor(k/1048576), M = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {const g = ((x+a)*1024 + y + b)*1024 + z + c, i = start.get(g); if (i !== undefined) M.push([i, ends.get(g)]);}
  for (let i = s; i < ends.get(k); i++) {const I = ids[i], A = who[I], q0 = at[I*3], q1 = at[I*3+1], q2 = at[I*3+2]; for (const [u, v] of M) for (let j = u; j < v; j++) {const J = ids[j], B = who[J]; if (B === A || mark[B] === I) continue; const d = (at[J*3]-q0)**2 + (at[J*3+1]-q1)**2 + (at[J*3+2]-q2)**2; if (d > NEAR*NEAR) continue; mark[B] = I; const c = A*4096 + B; count.set(c, (count.get(c) || 0) + 1);}}
}
const now = {}; for (const [c, v] of count) {const a = Math.floor(c/4096), b = c%4096; if (from[a+1]-from[a] < from[b+1]-from[b] || a < b && from[a+1]-from[a] === from[b+1]-from[b]) if (v >= MIN) now[[X[a].id, X[b].id].sort().join('|')] = v;}
const by = new Map(X.map((p, i) => [p.id, i])), some = (a, b) => (count.get(a*4096 + b) || 0) + (count.get(b*4096 + a) || 0);
/* the least distance between the surfaces of two parts, for the pairs that seem to have parted */
const far2 = (T, i, x, y, z) => {
  const ax = T[i]-x, ay = T[i+1]-y, az = T[i+2]-z, ux = T[i+3]-T[i], uy = T[i+4]-T[i+1], uz = T[i+5]-T[i+2], vx = T[i+6]-T[i], vy = T[i+7]-T[i+1], vz = T[i+8]-T[i+2], uu = ux*ux+uy*uy+uz*uz, uv = ux*vx+uy*vy+uz*vz, vv = vx*vx+vy*vy+vz*vz, au = ax*ux+ay*uy+az*uz, av = ax*vx+ay*vy+az*vz, D = uu*vv - uv*uv, on = (s, t) => (ax+s*ux+t*vx)**2 + (ay+s*uy+t*vy)**2 + (az+s*uz+t*vz)**2, cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  if (D > 1e-12) {const s = (uv*av - vv*au)/D, t = (uv*au - uu*av)/D; if (s >= 0 && t >= 0 && s + t <= 1) return on(s, t);}
  const s = uu ? cl(-au/uu) : 0, t = vv ? cl(-av/vv) : 0, w = uu + vv - 2*uv, r = w > 1e-12 ? cl((uu + au - uv - av)/w) : 0; return Math.min(on(s, 0), on(0, t), on(1 - r, r));};
const gap = (a, b) => {let best = 100, spot = [0, 0, 0]; for (const [i, j] of [[a, b], [b, a]]) {const p = X[j], T = new Float64Array(9), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = from[i]*3; k < from[i+1]*3; k++) {const c = k%3; if (at[k] < lo[c]) lo[c] = at[k]; if (at[k] > hi[c]) hi[c] = at[k];}
  for (let t = 0; t < p.f; t += 3) {const m = Math.sqrt(best); for (let c = 0; c < 9; c++) T[c] = p.x[p.tri[t + (c/3 | 0)]*3 + c%3]; if ([0, 1, 2].some(c => Math.min(T[c], T[c+3], T[c+6]) > hi[c] + m || Math.max(T[c], T[c+3], T[c+6]) < lo[c] - m)) continue; for (let k = from[i]; k < from[i+1]; k++) {if (Math.abs(at[k*3] - T[0]) > 40 || Math.abs(at[k*3+2] - T[2]) > 40) continue; const d = far2(T, 0, at[k*3], at[k*3+1], at[k*3+2]); if (d < best) {best = d; spot = [at[k*3], at[k*3+1], at[k*3+2]];}}}} return [Math.sqrt(best), spot.map(Math.round).join(', ')];};

const F = path.join(import.meta.dirname, 'taso', 'naapurit.json'), old = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {}, mine = k => yes && k.split('|').some(i => i === yes || by.has(i) && new RegExp(yes, 'i').test(name(X[by.get(i)]))), out = {}; let apart = 0;
for (const k of new Set([...Object.keys(old), ...Object.keys(now)])) {
  const was = Array.isArray(old[k]) ? old[k][0] : old[k], is = now[k] || 0; if (was === undefined) {if (has('--paivita')) out[k] = is; continue;} out[k] = old[k]; // a new neighbour is no fault: too deep a contact is told by kerros.mjs
  if (mine(k)) {if (is < was*.5) out[k] = [is, why]; continue;} if (is > was && has('--paivita')) out[k] = is; if (is >= was*LEFT || was < MIN) continue;
  const [a, b] = k.split('|').map(i => by.get(i)); if (a === undefined || b === undefined) {bad.push(`${k}: osa puuttuu mallista, mutta on tiedostossa taso/naapurit.json`); continue;}
  const s = some(a, b); if (s && was < MANY) continue; const [d, q] = s ? [0, ''] : gap(a, b); if (!s && d <= APART) continue; apart++; bad.push(`${name(X[a])} ja ${name(X[b])} (${k}): ${s ? `kosketti ${was} kohdassa, nyt ${is < MIN ? 'alle ' + MIN : is}` : `irtosivat toisistaan, rako ${d >= 10 ? 'yli 10' : d.toFixed(1).replace('.', ',')} mm${d < 10 ? ', lähin kohta ' + q : ''}`}`);
}
if (yes || has('--paivita')) {fs.writeFileSync(F, '{\n' + Object.keys(out).sort().map(k => `${JSON.stringify(k)}:${JSON.stringify(out[k])}`).join(',\n') + '\n}\n'); console.log(`Naapurit tallennettu: ${Object.keys(out).length} paria.`);}
finish(bad, `${Object.keys(old).length} naapuriparia koskettaa yhä toisiaan, ${n} pistettä`);

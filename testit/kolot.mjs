// Has a hole opened between the muscles? (issue 260) Two muscles may still touch at one end while a gap opens between them higher up: naapurit.mjs does not see that. Without a browser; nothing in the model changes.
// The body is looked at from 12 sides without skin, fat, vessels and nerves. A hole is a place at least 8 mm deeper than the surface around it and at most 20 mm wide; its size is the empty space in it. Arms and legs are looked at one by one, so that one limb does not make a hole beside another.
// Many hollows belong to the body (the back of the knee, the armpit), so a hole is a fault only when it has grown: over 3 cm³, and more than 2 cm³ and a quarter larger than the approved hole within 30 mm of it. The approved ones are in taso/kolot.json. The limits are our own estimates.
// The external genitals and the pelvic floor are not measured here (suku.mjs, kerros.mjs).
// When the hole is right, look at it in a picture first: --hyvaksy "nimi tai tunnus" --syy "…" takes the present holes at the edges or the bottom of that part. With --vika they stay listed as known faults, also in osaluettelo.mjs.
// node testit/kolot.mjs [--paivita] [--hyvaksy "nimi" --syy "…" [--vika]] [--sivusto kansio] [--lista 30] [--rivit 60]
import fs from 'node:fs'; import path from 'node:path';
import {parts, finish, has, opt} from './apu.mjs';
const LAYER = new Set(['bone', 'tooth', 'cart', 'lig', 'muscle', 'digest', 'resp', 'heart', 'endo']), GENITAL = /penis|testis|scrotum|foreskin|spermatic|epididymis|pampiniform|cremaster|cavernosus|spongiosus|perine|urethra|suspensory ligament of/i;
const STEP = 2, VIEWS = 12, R = 10, DEEP = 8, LEAST = 3, MORE = 2, SHARE = 1.25, NEAR = 30, HIP = 950; // mm, sides, mm, mm, cm³, cm³, times, mm, mm
const {P, bad} = await parts(p => LAYER.has(p.s) && !GENITAL.test(p.en || '')), X = P.filter(p => p.tri && p.f > 9), name = p => p.n + (p.e ? ' ' + p.e : ''), yes = opt('--hyvaksy'), why = opt('--syy'); if (yes && !why) finish(['--hyvaksy tarvitsee syyn: --syy "…"']);
const mid = X.map(p => {const m = [0, 0]; for (let i = 0; i < p.v; i++) {m[0] += p.x[i*3]/p.v; m[1] += p.x[i*3+2]/p.v;} return m;}), arm = mid.map(([x, z]) => Math.abs(x) > 165 && z < 1400 && z > 550), leg = mid.map(([x, z]) => z < 960 && Math.abs(x) > 12);
const GROUPS = [[k => arm[k] && mid[k][0] > 0], [k => arm[k] && mid[k][0] < 0], [k => !arm[k], HIP, 2000], [k => !arm[k] && !(leg[k] && mid[k][0] < 0), 0, HIP], [k => !arm[k] && !(leg[k] && mid[k][0] > 0), 0, HIP]]; // who is seen, and between which heights the holes are counted

/* ---------- the depth of the surface from each side, and the places that lie deeper than what is around them ---------- */
const W = 1000/STEP, H = 1800/STEP, M = Math.ceil(R/STEP), NO = -1e6, N = W*H, disk = [], all = []; for (let a = -M; a <= M; a++) for (let b = -M; b <= M; b++) if (a*a + b*b <= M*M) disk.push(b*W + a);
for (const [sees, low = 0, high = 2000] of GROUPS) for (let q = 0; q < VIEWS; q++) {
  const an = q*2*Math.PI/VIEWS, c = Math.cos(an), s = Math.sin(an), y0 = Math.max(M, Math.ceil((low + 20)/STEP) - 3*M), y1 = Math.min(H - M, Math.floor((high + 20)/STEP) + 3*M), z = new Float32Array(N).fill(NO), id = new Int16Array(N).fill(-1); // 0 from the front, 3 from the left side of the body
  for (const [k, p] of X.entries()) {
    if (!sees(k)) continue; const n = p.v, u = new Float32Array(n), v = new Float32Array(n), d = new Float32Array(n); for (let i = 0; i < n; i++) {const a = p.x[i*3], b = p.x[i*3+1]; u[i] = (a*c + b*s + 500)/STEP; v[i] = (p.x[i*3+2] + 20)/STEP; d[i] = a*s - b*c;}
    for (let t = 0; t < p.f; t += 3) {
      const A = p.tri[t], B = p.tri[t+1], C = p.tri[t+2], x0 = Math.max(0, Math.ceil(Math.min(u[A], u[B], u[C]))), x1 = Math.min(W - 1, Math.floor(Math.max(u[A], u[B], u[C]))), y0 = Math.max(0, Math.ceil(Math.min(v[A], v[B], v[C]))), y1 = Math.min(H - 1, Math.floor(Math.max(v[A], v[B], v[C]))); if (x1 < x0 || y1 < y0) continue; const D = (u[B]-u[A])*(v[C]-v[A]) - (u[C]-u[A])*(v[B]-v[A]); if (Math.abs(D) < 1e-9) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {const g = ((x-u[A])*(v[C]-v[A]) - (u[C]-u[A])*(y-v[A]))/D, h = ((u[B]-u[A])*(y-v[A]) - (x-u[A])*(v[B]-v[A]))/D; if (g < -1e-6 || h < -1e-6 || g + h > 1 + 1e-6) continue; const w = d[A] + g*(d[B]-d[A]) + h*(d[C]-d[A]), i = y*W + x; if (w > z[i]) {z[i] = w; id[i] = k;}}
    }
  }
  const top = new Float32Array(N).fill(NO), shut = new Float32Array(N), used = z.reduce((a, v, i) => v === NO ? a : [Math.min(a[0], i%W), Math.max(a[1], i%W)], [W, 0]), inside = (y, f) => {for (let i = y*W + Math.max(M, used[0] - M); i <= y*W + Math.min(W - M - 1, used[1] + M); i++) f(i);}; // the surface with its narrow hollows filled
  for (let y = y0; y < y1; y++) inside(y, i => {let m = NO; for (const j of disk) if (z[i+j] > m) m = z[i+j]; top[i] = m;}); for (let y = y0; y < y1; y++) inside(y, i => {if (z[i] === NO) return; let m = 1e6; for (const j of disk) if (top[i+j] < m) m = top[i+j]; shut[i] = m - z[i];});
  const done = new Uint8Array(N); for (let i = Math.max(0, Math.ceil((low + 20)/STEP))*W; i < Math.min(H, Math.floor((high + 20)/STEP))*W; i++) {
    if (done[i] || shut[i] < DEEP) continue; const L = [i], rim = new Map(), floor = new Map(); done[i] = 1; let sum = 0, at = i; for (let h = 0; h < L.length; h++) {const a = L[h]; sum += shut[a]; if (shut[a] > shut[at]) at = a; floor.set(id[a], (floor.get(id[a]) || 0) + 1); for (const j of [1, -1, W, -W]) {const b = a + j; if (z[b] === NO) continue; if (shut[b] >= DEEP) {if (!done[b]) {done[b] = 1; L.push(b);}} else rim.set(id[b], (rim.get(id[b]) || 0) + 1);}}
    const v = sum*STEP*STEP/1000; if (v < 1) continue; const often = m => [...m].sort((a, b) => b[1] - a[1]).map(e => X[e[0]]), U = (at%W)*STEP - 500, V = z[at] + shut[at]; all.push({v, deep:shut[at], at:[U*c + V*s, U*s - V*c, Math.floor(at/W)*STEP - 20].map(Math.round), rim:often(rim).slice(0, 2), floor:often(floor)[0], q}); // the place is at the mouth of the hole
  }
}
const far = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]), holes = []; for (const o of all.sort((a, b) => b.v - a.v)) if (!holes.some(h => far(h.at, o.at) < NEAR)) holes.push(o); // the same hole is seen from many sides, the largest view stays

/* ---------- against the approved ones ---------- */
const F = path.join(import.meta.dirname, 'taso', 'kolot.json'), first = !fs.existsSync(F), old = !first ? JSON.parse(fs.readFileSync(F)) : [], SIDE = ['edestä', 'edestä vasemmalta', 'edestä vasemmalta', 'vasemmalta', 'takaa vasemmalta', 'takaa vasemmalta', 'takaa', 'takaa oikealta', 'takaa oikealta', 'oikealta', 'edestä oikealta', 'edestä oikealta'];
const say = o => `${o.rim.map(name).join(' ja ')}, pohjalla ${name(o.floor)}: ${o.v.toFixed(1).replace('.', ',')} cm³, syvyys ${Math.round(o.deep)} mm, kohdassa ${o.at.join(', ')}, näkyy ${SIDE[o.q]}`, mine = o => yes && [...o.rim, o.floor].some(p => p.id === yes || new RegExp(yes, 'i').test(name(p)));
const row = (o, more = {}) => ({n:o.rim.map(name).join(' | '), at:o.at, v:Math.round(o.v*10)/10, ...more}), before = o => old.filter(h => far(h.at, o.at) < NEAR).sort((a, b) => b.v - a.v)[0], out = has('--paivita') ? [] : [...old]; let grown = 0;
for (const o of holes) {
  const was = before(o), worse = !(first && has('--paivita')) && o.v > LEAST && o.v > (was?.v || 0)*SHARE + MORE; if (worse && !mine(o)) {grown++; bad.push(`${say(o)} (ennen ${was ? String(was.v).replace('.', ',') : 'alle 1'} cm³)`);}
  if (worse && mine(o)) {if (!has('--paivita')) for (const h of old) if (far(h.at, o.at) < NEAR && out.includes(h)) out.splice(out.indexOf(h), 1); out.push(row(o, {syy:why, ...has('--vika') && {vika:1, idt:[...new Set([...o.rim, o.floor].map(p => p.id))]}}));}
  else if (has('--paivita') && !worse) out.push(row(o, was ? {v:Math.min(was.v, Math.round(o.v*10)/10), ...was.syy && {syy:was.syy}, ...was.vika && o.v > LEAST && {vika:1, idt:was.idt}} : {})); else if (has('--paivita') && was && !out.includes(was)) out.push(was);
}
if (yes || has('--paivita')) {fs.writeFileSync(F, '[\n' + out.sort((a, b) => a.n.localeCompare(b.n, 'fi') || a.at[2] - b.at[2]).map(o => JSON.stringify(o)).join(',\n') + '\n]\n'); console.log(`Kolot tallennettu: ${out.length}.`);}
if (has('--lista')) console.log(holes.slice(0, +opt('--lista', 30)).map(o => '  ' + say(o)).join('\n'));
finish(bad, `${holes.length} koloa, yksikään ei ole kasvanut, tunnettuja vikoja ${old.filter(h => h.vika).length}`);

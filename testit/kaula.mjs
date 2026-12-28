// Neck: the external jugular vein and the superficial branches of the thyrocervical trunk run under the platysma, not on it or through it. Without a browser, in a few seconds.
// From each point of the vessel a line goes inwards, away from the nearest skin: if it meets the muscle, the point is on the wrong side. At rest both the fine and the light mesh of the muscle count, in turned poses the fine one. node testit/kaula.mjs [--sivusto kansio]
import {parts, finish, json, load} from './apu.mjs';
const PAIRS = [['FMA45740', ['ejv_L', 'Ze5923', 'Z7dcd3']], ['FMA45739', ['ejv_R', 'Z16440', 'Z8e1b0']]], WANT = new Set(['FMA7163', ...PAIRS.flat(2)]), REACH = 16; // mm; farther in the line meets another fold of the muscle
const {P, bad} = await parts(p => WANT.has(p.id)), by = id => P.find(p => p.id === id), skin = by('FMA7163'), sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], at = (p, i) => [p.x[i*3], p.x[i*3+1], p.x[i*3+2]];
/* at rest and with the head and the back turned as far as they go: muscle, vessels and skin follow their bones */
const L = await load('liike.js'), body = new L.Body(json('luusto'), json('lihasmalli')), D = Math.PI/180, pose = set => {Object.assign(body.q, body.rest); for (const k in set) body.set(k, set[k]*D); body.settle(body.q); return body.fk(body.q);};
const POSES = {lepo:null, 'pää eteen':{hN:-200}, 'pää taakse':{hN:200}, 'pää kiertyneenä vasemmalle':{hY:200}, 'pää kiertyneenä oikealle':{hY:-200}, 'pää kallellaan vasemmalle':{hT:200}, 'pää kallellaan oikealle':{hT:-200}}, WIDE = 1.5; // mm more in a turned pose, where the vessel and the muscle stretch a little differently; three points, less than one ring of the tube, may touch the back edge of the muscle
const bend = (p, G) => {if (!G) return p.x; const o = new Float64Array(p.v*3); for (let i = 0; i < p.v; i++) for (let j = 0; j < 4; j++) {const u = p.w[i*8+4+j]/255; if (!u) continue; const g = G[p.w[i*8+j]]; for (let c = 0; c < 3; c++) o[i*3+c] += u*(g[c*4]*p.x[i*3] + g[c*4+1]*p.x[i*3+1] + g[c*4+2]*p.x[i*3+2] + g[c*4+3]);} return o;};
let n = 0; for (const p of P) if (p.w) p.x0 = p.x;
for (const [pose_, set] of Object.entries(POSES)) {
const G = set && pose(set); for (const p of P) if (p.x0) {p.x = p.x0; p.x = bend(p, G);}
for (const [m, vessels] of PAIRS) {
  const M = by(m); if (!M?.x || !skin?.x) {bad.push(`${m} tai iho puuttuu`); continue;}
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < M.v*3; i++) {lo[i%3] = Math.min(lo[i%3], M.x[i]); hi[i%3] = Math.max(hi[i%3], M.x[i]);}
  const near = (q, e) => q.every((v, c) => v > lo[c] - e && v < hi[c] + e), S = []; for (let i = 0; i < skin.v; i++) {const q = at(skin, i); if (near(q, 40)) S.push(q);}
  const nets = [['tarkka', M.tri, .3], ['kevyt', M.tri1, 1]].slice(0, G ? 1 : 2).map(([name, f, tol]) => {const L = []; for (let i = 0; i < f.length; i += 3) {const a = at(M, f[i]); L.push([a, sub(at(M, f[i+1]), a), sub(at(M, f[i+2]), a)]);} return {name, L, tol};});
  for (const id of vessels) {
    const v = by(id); if (!v?.x) {bad.push(`${id} puuttuu`); continue;} const over = nets.map(() => [0, 0]);
    for (let i = 0; i < v.v; i++) {
      const q = at(v, i); if (!near(q, REACH)) continue; n++; let best = 1e9, s = null; for (const k of S) {const d = (k[0]-q[0])**2 + (k[1]-q[1])**2 + (k[2]-q[2])**2; if (d < best) {best = d; s = k;}} const l = Math.sqrt(best) || 1, dir = sub(q, s).map(c => c/l);
      nets.forEach(({L, tol}, j) => {let far = 0; for (const [a, b, c] of L) {const h = cross(dir, c), e = dot(b, h); if (Math.abs(e) < 1e-9) continue; const t = sub(q, a), u = dot(t, h)/e; if (u < 0 || u > 1) continue; const g = cross(t, b), w = dot(dir, g)/e; if (w < 0 || u + w > 1) continue; const d = dot(c, g)/e; if (d > far && d < REACH) far = d;} if (far > tol + (G ? WIDE : 0)) {over[j][0]++; over[j][1] = Math.max(over[j][1], far);}});
    }
    over.forEach(([k, d], j) => {if (k > (G ? 3 : 0)) bad.push(`${v.n} ${v.e} (${id}): ${k} pistettä leveän kaulalihaksen läpi tai päällä, enintään ${d.toFixed(1)} mm (${nets[j].name} lihas, ${pose_})`);});
  }
}
}
finish(bad, `kaulan pintasuonet ovat leveän kaulalihaksen alla, ${n} pistettä`);

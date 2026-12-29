// Vessels and nerves run between the muscles, not through muscles or bones (issue 95). Without a browser, in a few seconds.
// How deep is each vessel or nerve in each muscle, bone and cartilage at rest? Many places are right: a nerve ends in its muscle, bones have canals. They are in the approved level testit/taso/suonet.json; a new place or a deeper one is a fault.
// The skull and the teeth are left out: their canals are solid in the model. node testit/suonet.mjs [--paivita [--pakota]] [--sivusto kansio]
import {parts, judge, finish} from './apu.mjs';
const TUBE = new Set(['artery', 'vein', 'nervep']), HARD = new Set(['muscle', 'bone', 'cart']), HEAD = 1440, STEP = 2, C = 3, DEEP = 1.5, MAX = 12; // mm: a point for each 2 mm of the tube, columns of 3 mm, shallower than 1.5 mm is touching, deeper than 12 mm is not told apart
const {P, bad} = await parts(p => TUBE.has(p.s) || HARD.has(p.s) || p.l === 'Ren'), box = p => {const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < p.v*3; i++) {const c = i%3; b[c] = Math.min(b[c], p.x[i]); b[c+3] = Math.max(b[c+3], p.x[i]);} return b;};
const tubes = P.filter(p => p.x && TUBE.has(p.s)).map(p => {const seen = new Map(); for (let i = 0; i < p.v*3; i += 3) {const a = [p.x[i], p.x[i+1], p.x[i+2]]; if (a[2] > HEAD) continue; const k = a.map(v => Math.floor(v/STEP)).join(); const u = seen.get(k), rank = v => v[0] + v[1]*1.37 + v[2]*.73; if (!u || rank(a) < rank(u)) seen.set(k, a);} /* the same point whatever the order of the mesh */ return {p, q:[...seen.values()], b:box(p)};}).filter(t => t.q.length), got = {}, note = {}; let n = 0;
const far2 = (T, i, q) => { // squared distance from a point to a triangle
  const a = [T[i]-q[0], T[i+1]-q[1], T[i+2]-q[2]], u = [T[i+3]-T[i], T[i+4]-T[i+1], T[i+5]-T[i+2]], v = [T[i+6]-T[i], T[i+7]-T[i+1], T[i+8]-T[i+2]], dot = (x, y) => x[0]*y[0] + x[1]*y[1] + x[2]*y[2], uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), au = dot(a, u), av = dot(a, v), D = uu*vv - uv*uv, at = (s, t) => (a[0]+s*u[0]+t*v[0])**2 + (a[1]+s*u[1]+t*v[1])**2 + (a[2]+s*u[2]+t*v[2])**2, cl = x => Math.max(0, Math.min(1, x));
  if (D > 1e-12) {const s = (uv*av - vv*au)/D, t = (uv*au - uu*av)/D; if (s >= 0 && t >= 0 && s + t <= 1) return at(s, t);}
  const s = uu ? cl(-au/uu) : 0, t = vv ? cl(-av/vv) : 0, w = uu + vv - 2*uv, r = w > 1e-12 ? cl((uu + au - uv - av)/w) : 0; return Math.min(at(s, 0), at(0, t), at(1 - r, r));};
for (const s of P) {
  if (!s.x || !HARD.has(s.s)) continue; const b = box(s); if (b[2] > HEAD) continue; const near = tubes.filter(t => [0, 1, 2].every(c => t.b[c] < b[c+3] && t.b[c+3] > b[c])); if (!near.length) continue;
  const nx = Math.ceil((b[3]-b[0])/C) + 1, ny = Math.ceil((b[4]-b[1])/C) + 1, col = Array.from({length:nx*ny}, () => []), T = new Float64Array(s.f*3); for (let i = 0; i < s.f; i++) for (let c = 0; c < 3; c++) T[i*3+c] = s.x[s.tri[i]*3+c];
  for (let i = 0; i < T.length; i += 9) {const g = (c, f, m) => Math.floor((f(T[i+c], T[i+3+c], T[i+6+c]) - b[c])/C); for (let x = g(0, Math.min); x <= g(0, Math.max); x++) for (let y = g(1, Math.min); y <= g(1, Math.max); y++) col[y*nx + x].push(i);}
  for (const t of near) for (const q0 of t.q) {
    if (q0.some((v, c) => v <= b[c] || v >= b[c+3])) continue; n++; const q = [q0[0] + 1.3e-4, q0[1] + 2.1e-4, q0[2]], cx = Math.floor((q[0]-b[0])/C), cy = Math.floor((q[1]-b[1])/C); let up = 0;
    for (const i of col[cy*nx + cx]) {const ax = T[i+3]-T[i], ay = T[i+4]-T[i+1], bx = T[i+6]-T[i], by = T[i+7]-T[i+1], d = ax*by - ay*bx; if (!d) continue; const px = q[0]-T[i], py = q[1]-T[i+1], u = (px*by - py*bx)/d, v = (ax*py - ay*px)/d; if (u < 0 || v < 0 || u + v > 1) continue; if (T[i+2] + u*(T[i+5]-T[i+2]) + v*(T[i+8]-T[i+2]) > q[2]) up += Math.sign(d);}
    if (!up) continue; const key = `${t.p.id} ${t.p.n} | ${s.id} ${s.n}`, was = got[key]?.syvyys || 0; let best = MAX**2;
    for (let r = 0; r <= MAX/C + 1 && best > was**2; r++) {if (r > 1 && ((r-1)*C)**2 > best) break; for (let x = cx - r; x <= cx + r; x++) for (let y = cy - r; y <= cy + r; y++) {if (Math.max(Math.abs(x-cx), Math.abs(y-cy)) !== r || x < 0 || y < 0 || x >= nx || y >= ny) continue; for (const i of col[y*nx + x]) {const lo = Math.min(T[i+2], T[i+5], T[i+8]) - q[2], hi = q[2] - Math.max(T[i+2], T[i+5], T[i+8]), z = Math.max(lo, hi); if (z > 0 && z*z >= best) continue; const e = far2(T, i, q); if (e < best) best = e;}}}
    const deep = Math.sqrt(best); if (deep > DEEP && deep > was) {got[key] = {syvyys:deep}; note[key] = {syvyys:`kohdassa ${q0.map(Math.round).join(', ')}`};}
  }
}
// the branches of the renal artery end inside the kidney: on its outer half none comes out through the surface (issue 129)
for (const [art, ren] of [['Z5bfb8', 'FMA7204'], ['Za82db', 'FMA7205']]) {
  const a = P.find(p => p.id === art), k = P.find(p => p.id === ren), b = box(k), mid = Math.abs(b[0] + b[3])/2; let out = 0;
  for (let i = 0; i < a.v*3; i += 3) {const x = a.x[i] + 1.3e-4, y = a.x[i+1] + 2.1e-4, z = a.x[i+2]; if (Math.abs(x) < mid) continue; let up = 0;
    for (let f = 0; f < k.f; f += 3) {const [A, B, C] = [0, 1, 2].map(c => k.tri[f+c]*3), bx = k.x[B]-k.x[A], by = k.x[B+1]-k.x[A+1], cx = k.x[C]-k.x[A], cy = k.x[C+1]-k.x[A+1], d = bx*cy - by*cx; if (!d) continue; const px = x-k.x[A], py = y-k.x[A+1], u = (px*cy - py*cx)/d, v = (bx*py - by*px)/d; if (u >= 0 && v >= 0 && u + v <= 1 && k.x[A+2] + u*(k.x[B+2]-k.x[A+2]) + v*(k.x[C+2]-k.x[A+2]) > z) up++;}
    if (up%2 === 0) out++;}
  if (out) bad.push(`munuaisvaltimo ${art}: ${out} pistettä tulee munuaisen ulkoreunan läpi`);
}
const r = judge('suonet', got, {syvyys:{raja:99, uusi:DEEP + .5, vara:.5, yks:'mm', nimi:'suoni tai hermo toisen osan sisällä', saa_kadota:1}}, bad, note); finish(bad, `suonet ja hermot, ${n} pistettä, ${Object.keys(got).length} tunnettua kohtaa yli ${DEEP} mm syvällä`);

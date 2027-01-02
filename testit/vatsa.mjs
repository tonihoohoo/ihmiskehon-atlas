// The superficial epigastric vessels: do they run unbroken in front of the inguinal ligament and the muscles of the belly, from the femoral vessels up? Without a browser.
// The deep ones of the same parts run behind the rectus, so the pieces are told apart by whether they come in front of the muscles at all.
// node testit/vatsa.mjs [--sivusto kansio]
import {parts, finish} from './apu.mjs';
const VESSEL = ['Zbb30e', 'Z48e6d', 'Zec4dd', 'Z1f9be'], WALL = ['FMA13336', 'FMA13337', 'FMA13377', 'FMA13378', 'FMA21964', 'FMA21965'], IDS = [...VESSEL, ...WALL], MAX = .5, LOW = 806, HIGH = 985, CELL = 4; // mm: how far a wall may cover the vessel; the femoral end, and the top of the branches
const {P, bad:b0} = await parts(p => IDS.includes(p.id)), bad = [...b0], by = Object.fromEntries(P.filter(p => p.tri).map(p => [p.id, p])); let worst = 0, n = 0;
for (const id of IDS) if (!by[id]) bad.push(`osa puuttuu: ${id}`);
if (!bad.length) {
  const grid = new Map(); for (const id of WALL) {const p = by[id]; for (let i = 0; i < p.f; i += 3) {const t = [0, 1, 2].map(k => {const j = p.tri[i+k]*3; return [p.x[j], p.x[j+1], p.x[j+2]];}), X = t.map(q => q[0]), Z = t.map(q => q[2]); if (Math.max(...Z) < LOW || Math.min(...Z) > HIGH) continue;
    for (let a = Math.floor(Math.min(...X)/CELL); a <= Math.floor(Math.max(...X)/CELL); a++) for (let b = Math.floor(Math.min(...Z)/CELL); b <= Math.floor(Math.max(...Z)/CELL); b++) {const k = a + ',' + b; (grid.get(k) || grid.set(k, []).get(k)).push(t);}}}
  const front = (x, z) => {let y = 1e9; for (const [a, b, c] of grid.get(Math.floor(x/CELL) + ',' + Math.floor(z/CELL)) || []) {const d = (b[0]-a[0])*(c[2]-a[2]) - (c[0]-a[0])*(b[2]-a[2]); if (Math.abs(d) < 1e-9) continue; const m = ((x-a[0])*(c[2]-a[2]) - (c[0]-a[0])*(z-a[2]))/d, e = ((b[0]-a[0])*(z-a[2]) - (x-a[0])*(b[2]-a[2]))/d; if (m >= 0 && e >= 0 && m + e <= 1) y = Math.min(y, a[1] + m*(b[1]-a[1]) + e*(c[1]-a[1]));} return y;};
  for (const id of VESSEL) {
    const p = by[id], up = Array.from({length:p.v}, (_, i) => i), root = i => {while (up[i] !== i) i = up[i] = up[up[i]]; return i;}, at = new Map(); // pieces, over the seams of the surface
    for (let i = 0; i < p.v; i++) {const k = [0, 1, 2].map(c => p.x[i*3+c].toFixed(2)).join(); at.has(k) ? up[root(i)] = root(at.get(k)) : at.set(k, i);} for (let i = 0; i < p.f; i += 3) {up[root(p.tri[i+1])] = root(p.tri[i]); up[root(p.tri[i+2])] = root(p.tri[i]);}
    const piece = new Map(); for (let i = 0; i < p.v; i++) {const [x, y, z] = [0, 1, 2].map(c => p.x[i*3+c]); if (z < LOW || z > HIGH) continue; const f = front(x, z); if (f > 1e8) continue; const r = root(i), q = piece.get(r) || piece.set(r, {out:0, deep:0, n:0}).get(r); q.n++; if (y < f - .5) q.out++; if (y - f > q.deep) {q.deep = y - f; q.at = [x, y, z].map(Math.round);}}
    const own = [...piece.values()].filter(q => q.out > q.n*.2); if (!own.length) bad.push(`${p.n} ${p.e}: pinnallinen vatsanpeitesuoni puuttuu lihasten edestä`); n += own.length;
    for (const q of own) {worst = Math.max(worst, q.deep); if (q.deep > MAX) bad.push(`${p.n} ${p.e}: pinnallinen suoni on ${q.deep.toFixed(1)} mm lihaksen tai nivussiteen pinnan takana kohdassa ${q.at.join(', ')} (raja ${MAX})`);}
  }
}
finish(bad, `pinnalliset vatsanpeitesuonet (${n} kappaletta) kulkevat lihasten ja nivussiteen edessä, syvimmillään ${worst.toFixed(1)} mm pinnan takana`);

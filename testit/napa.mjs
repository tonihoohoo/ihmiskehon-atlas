// The navel: does the pit go in, is there no fat under its floor, does nothing under the skin come through it, and do the scar and the ligaments meet at the ring in the linea alba? Without a browser.
// node testit/napa.mjs [--sivusto kansio]
import {parts, finish} from './apu.mjs';
const CORD = {napa_maksaside:'FMA7197', napa_rakkoside:'FMA15900', napa_valtimoside_L:'Ze5d92', napa_valtimoside_R:'Z160f1'}, IDS = ['FMA7163', 'ihorasva_vartalo', 'FMA11336', 'napa_arpi', ...Object.keys(CORD), ...Object.values(CORD)], {P, bad:b0} = await parts(p => IDS.includes(p.id)), bad = [...b0], by = Object.fromEntries(P.filter(p => p.tri).map(p => [p.id, p])), r = v => v.toFixed(1), C = [-.7, 988];
for (const id of IDS) if (!by[id]) bad.push(`osa puuttuu: ${id}`);
/* where a line from the front at (x, z) goes through a part */
const cache = {}, near = p => cache[p.id] ||= (() => {const o = []; for (let i = 0; i < p.f; i += 3) {const t = [0, 1, 2].map(k => {const j = p.tri[i+k]*3; return [p.x[j], p.x[j+1], p.x[j+2]];}); if (t.some(q => Math.abs(q[0] - C[0]) < 45 && Math.abs(q[2] - C[1]) < 45 && q[1] < -150)) o.push(t);} return o;})();
const hits = (p, x, z) => {const o = []; for (const [a, b, c] of near(p)) {const d = (b[0]-a[0])*(c[2]-a[2]) - (c[0]-a[0])*(b[2]-a[2]); if (Math.abs(d) < 1e-9) continue; const m = ((x-a[0])*(c[2]-a[2]) - (c[0]-a[0])*(z-a[2]))/d, n = ((b[0]-a[0])*(z-a[2]) - (x-a[0])*(b[2]-a[2]))/d; if (m >= 0 && n >= 0 && m + n <= 1) o.push(a[1] + m*(b[1]-a[1]) + n*(c[1]-a[1]));} return o.sort((a, b) => a - b);};
let deep = 0, gap = 0, cords = 0; if (!bad.length) {
  const skin = by.FMA7163, rim = [[-16, 0], [16, 0], [0, 16], [0, -16]].reduce((s, [x, z]) => s + hits(skin, C[0] + x, C[1] + z)[0]/4, 0); for (let x = -4; x <= 4; x++) for (let z = -4; z <= 5; z++) deep = Math.max(deep, hits(skin, C[0] + x, C[1] + z)[0] - rim); if (deep < 8 || deep > 16) bad.push(`napa on ${r(deep)} mm syvä (rajat 8 ja 16)`);
  if (hits(by.ihorasva_vartalo, C[0], C[1] + 1).length) bad.push('navan pohjan alla on ihonalaista rasvaa'); if (hits(by.FMA11336, C[0], C[1] + .6).length) bad.push('jännesaumassa ei ole napa-aukkoa');
  /* the fat and the scar stay behind the skin: from the front the skin always comes first */
  gap = 1e9; for (const id of ['ihorasva_vartalo', 'napa_arpi']) for (let x = -14; x <= 14; x++) for (let z = -14; z <= 14; z++) {const a = hits(by[id], C[0] + x, C[1] + z)[0], b = hits(skin, C[0] + x, C[1] + z)[0]; if (a !== undefined) gap = Math.min(gap, a - b);} if (gap < .3) bad.push(`rasva tai arpi on ${r(gap)} mm:n päässä ihon pinnasta (raja 0.3)`);
  const dist = (p, q) => {let d = 1e9; for (let i = 0; i < p.v; i++) {const [x, y, z] = [0, 1, 2].map(c => p.x[i*3+c]); if (d < .5) break; for (let j = 0; j < q.v; j++) {const e = Math.abs(q.x[j*3] - x); if (e < d) d = Math.min(d, Math.hypot(e, q.x[j*3+1] - y, q.x[j*3+2] - z));}} return d;};
  for (const id in CORD) for (const [to, max] of [['napa_arpi', 2.5], [CORD[id], 4]]) {const d = dist(by[id], by[to]); cords = Math.max(cords, d); if (d > max) bad.push(`${id} on irti osasta ${to}: ${r(d)} mm`);}
}
finish(bad, `navan syvyys ${r(deep)} mm, rasva ja arpi vähintään ${r(gap)} mm ihon alla, siteiden päät enintään ${r(cords)} mm:n päässä`);

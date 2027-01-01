// Writes site/vartalo.js: how far the skin of trunk, head and thighs reaches round the axis of each, and how thick the arm is. Measured from the skin of this body.
// node tyokalut/vartalo.mjs   (again when the skin of trunk, head, thighs or arms changes)
import fs from 'node:fs'; import path from 'node:path'; import {parts, json, SITE} from '../testit/apu.mjs';
const N = 24, STEP = 20, g = json('luusto').groups, {P} = await parts(p => p.id === 'FMA7163'), s = P.find(p => p.id === 'FMA7163'), at = i => [...s.x.subarray(i*3, i*3 + 3)];
const bone = Array.from({length:s.v}, (_, i) => {let b = 0; for (let k = 1; k < 4; k++) if (s.w[i*8+4+k] > s.w[i*8+4+b]) b = k; return g[s.w[i*8+b]].n;});
const AREA = [['chest', /^(chest|clav|scap)/, 0, -95, 1040, 1400], ['L3', /^(L\d|chest|pelvis)/, 0, -95, 880, 1060], ['pelvis', /^(pelvis|L\d|thigh)/, 0, -90, 780, 920], ['head', /^(head|neck)/, 0, -95, 1400, 1640], ['thighL', /^thighL/, 90, -80, 440, 780], ['shinL', /^(shin|pat|foot|thigh)L/, 82, -60, 80, 440]];
const out = AREA.map(([n, re, x, y, lo, hi]) => {
  const rows = Math.round((hi - lo)/STEP) + 1, cell = Array.from({length:rows*N}, () => []);
  for (let i = 0; i < s.v; i++) {if (!re.test(bone[i])) continue; const [a, b, z] = at(i); if (n === 'pelvis' && Math.abs(a) < 44 && z < 830 && b < -90) continue; /* outer genitals are soft and move aside */ if (n === 'chest' && /^scap/.test(bone[i]) && Math.abs(a) > 120) continue; // the shoulder belongs to the arm
    const r = Math.round((z - lo)/STEP); if (r < 0 || r >= rows) continue; const t = Math.round((Math.atan2(b - y, a - x)/2/Math.PI + 1)*N)%N; cell[r*N + t].push(Math.hypot(a - x, b - y));}
  const R = cell.map(L => L.length ? L.sort((a, b) => a - b)[L.length >> 1] : 0);
  for (let r = 0; r < rows; r++) for (let t = 0; t < N; t++) if (!cell[r*N + t].length) {let v = 0; for (let d = 1; d < N/2 && !v; d++) {const L = [t + d, t - d].map(u => (u + N)%N).filter(u => cell[r*N + u].length).map(u => R[r*N + u]); if (L.length) v = Math.min(...L);} R[r*N + t] = v;}
  return {n, x, y, lo, r:R.map(Math.round)};
});
/* the arm: balls along its middle, as thick as the skin round them; the thinnest quarter, since the arm can turn */
const joint = d => g.find(q => q.n === d).j[0].p, sh = joint('humL'), el = joint('ulnaL'), wr = joint('handL'), a5 = joint('d2aL'), e5 = joint('d5aL'), mid = a5.map((v, i) => (v + e5[i])/2), tip = joint('d3cL'), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v)*t), arm = [];
for (const [b, p, d] of [...[.5, .65, .8, 1].map(t => ['humL', mix(sh, el, t), mix(el, sh, 2)]), ...[.25, .5, .75, 1].map(t => ['ulnaL', mix(el, wr, t), mix(el, wr, 2)]), ['handL', mix(wr, mid, .6), mid], ['handL', mid, tip], ['d3bL', tip, mix(mid, tip, 2)]]) {
  const u = d.map((v, i) => v - p[i]), l = Math.hypot(...u) || 1, L = []; for (let i = 0; i < s.v; i++) {if (!/^(hum|ulna|rad|hand|d\d).*L$/.test(bone[i])) continue; const v = at(i).map((c, k) => c - p[k]), h = v.reduce((a, c, k) => a + c*u[k]/l, 0); if (Math.abs(h) < 12) L.push(Math.sqrt(Math.max(0, v.reduce((a, c) => a + c*c, 0) - h*h)));}
  L.sort((a, b) => a - b); arm.push([b, p.map(v => Math.round(v)), Math.round(L[L.length >> 2])]);
}
for (const d of [1, 2, 4, 5]) {if (d === 2 || d === 5) arm.push(['handL', joint(`d${d}aL`).map(Math.round), 12]); const [m, e] = [joint(`d${d}bL`), joint(`d${d}cL`)]; arm.push([`d${d}cL`, mix(m, e, 1.6).map(Math.round), 9]);} // knuckles at the edges of the hand and finger tips
/* the leg: the middle and the thickness of the skin at each height, and the foot from heel to toes */
const ball = (n, L, across) => {const m = [0, 1, 2].map(c => {const v = L.map(p => p[c]).sort((a, b) => a - b); return (v[Math.floor(v.length*.02)] + v[Math.floor(v.length*.98)])/2;}), d = L.map(p => Math.hypot(...across.map(c => p[c] - m[c]))).sort((a, b) => a - b); return [n, m.map(Math.round), Math.round(d[d.length >> 2])];}, skin = Array.from({length:s.v}, (_, i) => i), near = (re, c, v, w) => skin.filter(i => re.test(bone[i]) && Math.abs(s.x[i*3+c] - v) < w).map(at);
const leg = [...[700, 640, 580, 520, 460].map(z => ball('thighL', near(/^(thigh|shin|pat|n[ei]\w+|j[ab]t)L/, 2, z, 15), [0, 1])), ...[400, 350, 300, 250, 200, 150, 105].map(z => ball('shinL', near(/^(thigh|shin|pat|n[ei]\w+|j[ab]t)L/, 2, z, 15), [0, 1])), ...[-20, -50, -85, -120, -155].map(y => ball('footL', near(/^footL/, 1, y, 12).filter(p => p[2] < 75), [0, 2])), ball('toesL', near(/^toesL/, 1, -195, 12), [0, 2])];
fs.writeFileSync(path.join(SITE, 'vartalo.js'), `// Made by tyokalut/vartalo.mjs from the skin of this body, do not edit by hand. mm in the rest pose.
// PINTA: distance of the skin from an upright axis (x, y) of a bone, ${N} directions from +x towards +y, a row every ${STEP} mm from height lo. KASI: balls inside the left arm [bone, middle, radius]; the right side is the mirror image.
export const N = ${N}, STEP = ${STEP};
export const PINTA = ${JSON.stringify(out).replaceAll('},{', '},\n  {')};
export const KASI = ${JSON.stringify(arm)};
// JALKA: balls inside the left leg, the same way: thigh, shin and foot
export const JALKA = ${JSON.stringify(leg)};
`); console.log(out.map(o => `${o.n}: ${Math.min(...o.r)}–${Math.max(...o.r)}`).join(', '), JSON.stringify(arm));
for (const o of out) console.log(o.n, o.r.slice(0, N).join(' '), '|', o.r.slice(-N).join(' '));

// The ear: is there a groove between the top of the auricle and the head, and is the skin in front of the ear even? Without a browser.
// node testit/korva.mjs [--sivusto kansio]
import {parts, finish} from './apu.mjs';
const {P, bad:b0} = await parts(p => p.id === 'FMA7163'), bad = [...b0], skin = P.find(p => p.id === 'FMA7163'), r = v => v.toFixed(1), near = {1:[], '-1':[]};
for (let i = 0; i < skin.f; i += 3) {const t = [0, 1, 2].map(k => {const j = skin.tri[i+k]*3; return [skin.x[j], skin.x[j+1], skin.x[j+2]];}); if (t.every(p => Math.abs(p[0]) > 50 && p[1] > -140 && p[1] < -70 && p[2] > 1470 && p[2] < 1580)) near[Math.sign(t[0][0])].push(t.map(p => [Math.abs(p[0]), p[1], p[2]]));}
/* the farthest point of the skin on a line along one axis, below `top` */
function hit(s, axis, a, b, top = 1e9) {const [u, v] = axis ? [0, 1] : [1, 2]; let best = -Infinity; for (const [p, q, w] of near[s]) {const d = (q[u]-p[u])*(w[v]-p[v]) - (w[u]-p[u])*(q[v]-p[v]); if (Math.abs(d) < 1e-9) continue; const m = ((a-p[u])*(w[v]-p[v]) - (w[u]-p[u])*(b-p[v]))/d, n = ((q[u]-p[u])*(b-p[v]) - (a-p[u])*(q[v]-p[v]))/d; if (m < -1e-9 || n < -1e-9 || m + n > 1 + 1e-9) continue; const h = p[axis] + m*(q[axis]-p[axis]) + n*(w[axis]-p[axis]); if (h < top && h > best) best = h;} return best;}
const out = [1, -1].map(s => {
  const side = s > 0 ? 'vasen' : 'oikea', groove = [-88, -90, -92, -94].map(y => {let top = 0, low = 1e9; for (let x = 77.5; x < 90; x += .5) {const z = hit(s, 2, x, y, 1553); top = Math.max(top, z); if (x < 82 && z > 1500) low = Math.min(low, z);} return top - low;}), g = Math.min(...groove);
  if (!(g > 2.5)) bad.push(`${side} korva: yläreunan takana ei ole uurretta, syvyys ${r(g)} mm (raja 2.5)`);
  let dent = 0; for (let z = 1500; z < 1536; z += 3) for (let y = -120; y < -107; y++) dent = Math.max(dent, (hit(s, 0, y - 5, z) + hit(s, 0, y + 5, z))/2 - hit(s, 0, y, z)); if (dent > .5) bad.push(`${side} korva: ihossa korvan edessä on poimu, ${r(dent)} mm (raja 0.5)`);
  return `${side}: uurre ${r(g)} mm, edustan poimu ${r(dent)} mm`;});
finish(bad, out.join('; '));

// The nose: is its skin even and alike on both sides, does it stay outside the cartilages, and do the nostrils go in? Without a browser.
// node testit/nena.mjs [--sivusto kansio]
import {parts, finish} from './apu.mjs';
const {P, bad:b0} = await parts(p => p.id === 'FMA7163'), bad = [...b0], skin = P.find(p => p.id === 'FMA7163'), MID = -.5, r = v => v.toFixed(2);
const near = []; for (let i = 0; i < skin.f; i += 3) {const t = [0, 1, 2].map(k => {const j = skin.tri[i+k]*3; return [skin.x[j], skin.x[j+1], skin.x[j+2]];}); if (t.every(p => Math.abs(p[0]) < 24 && p[1] < -165 && p[2] > 1478 && p[2] < 1545)) near.push(t);}
/* where a line along one axis first meets the skin: from = 1 seen from the front (y), 2 from below (z) */
function hit(axis, a, b, lo = -1e9, hi = 1e9) {const [u, v] = axis === 1 ? [0, 2] : [0, 1]; let best = Infinity; for (const [p, q, s] of near) {const d = (q[u]-p[u])*(s[v]-p[v]) - (s[u]-p[u])*(q[v]-p[v]); if (Math.abs(d) < 1e-9) continue; const m = ((a-p[u])*(s[v]-p[v]) - (s[u]-p[u])*(b-p[v]))/d, n = ((q[u]-p[u])*(b-p[v]) - (a-p[u])*(q[v]-p[v]))/d; if (m < -1e-9 || n < -1e-9 || m + n > 1 + 1e-9) continue; const h = p[axis] + m*(q[axis]-p[axis]) + n*(s[axis]-p[axis]); if (h > lo && h < hi && h < best) best = h;} return best;}
/* the ridge from the root to the tip has no dent: how much it bends inwards over 6 mm */
let dent = 0, where = 0; for (let z = 1500; z < 1528; z += .5) {const d = hit(1, MID, z) - (hit(1, MID, z - 3) + hit(1, MID, z + 3))/2; if (d > dent) {dent = d; where = z;}} if (dent > .3) bad.push(`nenänselässä on kuoppa ${r(dent)} mm korkeudella ${where} (raja 0.30)`);
/* both sides alike, seen from the front */
let sum = 0, n = 0; for (let z = 1490; z < 1530; z += 1) for (let x = 1; x < 11; x += 1) {const a = hit(1, MID + x, z), b = hit(1, MID - x, z); if (a > -172 || b > -172) continue; sum += (a - b)**2; n++;} const uneven = Math.sqrt(sum/n); if (!(uneven < .35)) bad.push(`nenän puolet eroavat ${r(uneven)} mm (raja 0.35)`);
/* the nostrils: seen from below the skin goes at least 7 mm deeper in the middle of the opening than on the septum beside it */
const deep = [1, -1].map(s => {const rim = hit(2, MID, -200, 1482); return hit(2, MID + s*6, -199.5, 1482) - rim;}); deep.forEach((d, i) => {if (!(d > 7)) bad.push(`${i ? 'oikea' : 'vasen'} sierain on vain ${r(d)} mm syvä (raja 7)`);});
finish(bad, `nenänselän kuoppa ${r(dent)} mm, puolten ero ${r(uneven)} mm, sierainten syvyys ${deep.map(r).join(' ja ')} mm`);

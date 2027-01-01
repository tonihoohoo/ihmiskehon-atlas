// Does a part go into another one and come out of it somewhere else? (issue 182) A vein that dips into a tendon, a nerve through a tendon, a tendon that breaks through the one on top of it. Without a browser; nothing in the model changes.
// kerros.mjs measures how deep a part is in another and counts only what is deeper than .5 mm. A thin part can go right through a thin tendon and stay under that. Here the depth does not matter: a hidden stretch of the surface should have one rim, like a part that ends in another or dips into it from the side (that is for kerros.mjs). With two rims the part goes in at one place and comes out at another.
// Counted: a rim where the surface goes on at least LONG mm and at least OUT mm away from the other part, within NEAR mm.
// The places there were when the test was made are in taso/lavistys.json. They are not approved as right: they wait for their layer. More places for a pair, or a new pair, is a fault.
// node testit/lavistys.mjs [--paivita [--pakota]] [--sivusto kansio] [--lista] [--luettelo tiedosto.json] [--syyt kerros.json] [--vain "osan nimi"] [--ytimet 4] [--osa 1/2]   (CI runs the halves side by side)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {parts, judge, finish, has, opt} from './apu.mjs'; import {Solid, box} from './kappale.mjs';
const CORES = isMainThread ? Math.max(1, Math.min(4, +opt('--ytimet', os.availableParallelism()))) : workerData.of, MINE = isMainThread ? 0 : workerData.i, [PART, PARTS] = (opt('--osa') || '1/1').split('/').map(Number);
const others = isMainThread ? Array.from({length:CORES - 1}, (_, i) => new Promise((ok, no) => {const w = new Worker(new URL(import.meta.url), {argv:process.argv.slice(2), workerData:{i:i + 1, of:CORES}}); w.on('message', ok); w.on('error', no);})) : [];
const LAYER = {bone:1, tooth:1, cart:2, lig:2, muscle:3, artery:6, vein:6, nervep:7}, TUBE = new Set(['artery', 'vein', 'nervep']), OUT = .1, LONG = {tube:1.5, other:1.2}, NEAR = 5, STEP = {tube:.6, other:1.1}; // mm; the limits are our own estimates
const SHEET = /nivelrusto/i;
const {P, bad} = await parts(p => LAYER[p.s]), name = p => p.n + (p.e ? ' ' + p.e : ''), only = opt('--vain') && new RegExp(opt('--vain'), 'i'), X = P.filter(p => p.x && p.f > 9), B = X.map(p => box(p.x));

if (PARTS > 1 && has('--paivita')) {console.error('--paivita tarvitsee koko mallin, ei osaa'); process.exit(1);}

/* the surface as a net of points: welded corners, and every edge longer than STEP halved until none is left */
function net(p) {
  const id = new Map(), at = new Uint32Array(p.v), x = [], S = (TUBE.has(p.s) ? STEP.tube : STEP.other)**2, mid = new Map(), link = [], seen = new Set(), M = 2**26; for (let i = 0; i < p.v; i++) {const k = (p.u[i*8]*65536 + p.u[i*8+1])*65536 + p.u[i*8+2]; let j = id.get(k); if (j === undefined) {j = x.length/3; x.push(p.x[i*3], p.x[i*3+1], p.x[i*3+2]); id.set(k, j);} at[i] = j;}
  const L = (a, b) => (x[a*3]-x[b*3])**2 + (x[a*3+1]-x[b*3+1])**2 + (x[a*3+2]-x[b*3+2])**2, key = (a, b) => a < b ? a*M + b : b*M + a, half = (a, b) => {const k = key(a, b); let m = mid.get(k); if (m === undefined) {m = x.length/3; for (let c = 0; c < 3; c++) x.push((x[a*3+c] + x[b*3+c])/2); mid.set(k, m);} return m;};
  const T = []; for (let t = 0; t < p.f; t += 3) {const a = at[p.tri[t]], b = at[p.tri[t+1]], c = at[p.tri[t+2]]; if (a !== b && b !== c && a !== c) T.push(a, b, c);}
  while (T.length) {let c = T.pop(), b = T.pop(), a = T.pop(); const ab = L(a, b), bc = L(b, c), ca = L(c, a); if (bc >= ab && bc >= ca) [a, b, c] = [b, c, a]; else if (ca >= ab) [a, b, c] = [c, a, b]; if (Math.max(ab, bc, ca) > S) {const m = half(a, b); T.push(a, m, c, m, b, c); continue;} for (const [i, j] of [[a, b], [b, c], [c, a]]) {const k = key(i, j); if (!seen.has(k)) {seen.add(k); link.push(i, j);}}}
  const n = x.length/3, from = new Uint32Array(n + 1), to = new Uint32Array(link.length); for (const i of link) from[i+1]++; for (let i = 0; i < n; i++) from[i+1] += from[i]; const w = from.slice(); for (let e = 0; e < link.length; e += 2) {to[w[link[e]]++] = link[e+1]; to[w[link[e+1]]++] = link[e];}
  return {x:Float64Array.from(x), from, to, n};
}

const solids = new Map(), found = [], order = X.map((_, i) => i).sort((a, b) => X[b].f - X[a].f);
for (const [o, k] of order.entries()) {
  if (o%PARTS !== PART - 1 || Math.floor(o/PARTS)%CORES !== MINE) continue; const a = X[k], A = B[k]; let N = null;
  for (const [j, s] of X.entries()) {
    const b = B[j]; if (j === k || [0, 1, 2].some(c => A[c] >= b[c+3] || A[c+3] <= b[c]) || only && !only.test(name(a)) && !only.test(name(s))) continue; if (!TUBE.has(a.s) && TUBE.has(s.s)) continue; if (a.s === 'bone' && SHEET.test(s.n) || s.s === 'bone' && SHEET.test(a.n)) continue; // a vessel is looked at from its own side; joint cartilage is a thin sheet on the bone, so the two surfaces weave (kerros.mjs measures how deep)
    N ||= net(a); const S = solids.get(j) || solids.set(j, new Solid(s)).get(j), {x, from, to} = N, hide = new Uint8Array(N.n), P3 = i => [x[i*3], x[i*3+1], x[i*3+2]], spots = [], In = [];
    for (let i = 0; i < N.n; i++) if (S.inside(x[i*3], x[i*3+1], x[i*3+2])) {hide[i] = 1; In.push(i);} if (!In.length) continue;
    for (const i0 of In) { // one hidden stretch at a time, and the surface up to NEAR mm around it: is that one rim, or more
      if (hide[i0] !== 1) continue; const Q = [i0], rim = new Set(); hide[i0] = 2; for (let q = 0; q < Q.length; q++) for (let e = from[Q[q]]; e < from[Q[q]+1]; e++) {const i = to[e]; if (hide[i] === 1) {hide[i] = 2; Q.push(i);} else if (!hide[i]) rim.add(i);}
      if (rim.size < 2) continue; const far = new Map([...rim].map(i => [i, 0])), R = [...rim]; for (let q = 0; q < R.length; q++) {const i = R[q], d = far.get(i); for (let e = from[i]; e < from[i+1]; e++) {const v = to[e]; if (hide[v] || far.has(v)) continue; const w = d + Math.hypot(x[i*3]-x[v*3], x[i*3+1]-x[v*3+1], x[i*3+2]-x[v*3+2]); if (w <= NEAR) {far.set(v, w); R.push(v);}}}
      const left = new Set(R), ends = []; for (const r of rim) {if (!left.delete(r)) continue; const g = [r]; for (let q = 0; q < g.length; q++) for (let e = from[g[q]]; e < from[g[q]+1]; e++) if (left.delete(to[e])) g.push(to[e]);
        const long = Math.hypot(...[0, 1, 2].map(c => {let lo = 1e9, hi = -1e9; for (const i of g) {const v = x[i*3+c]; if (v < lo) lo = v; if (v > hi) hi = v;} return hi - lo;})); if (long < (TUBE.has(a.s) ? LONG.tube : LONG.other)) continue; let out = 0; for (const i of g) {out = Math.max(out, S.depth(...P3(i), out, 2)); if (out >= OUT) break;} if (out >= OUT) ends.push([r, Math.hypot(...[0, 1, 2].map(c => {let lo = 1e9, hi = -1e9; for (const i of g) if (rim.has(i)) {const v = x[i*3+c]; if (v < lo) lo = v; if (v > hi) hi = v;} return hi - lo;}))]);} // where it goes in or comes out, and how wide it is there
      if (ends.length > 1) spots.push({n:ends.length - 1, mm:Math.round(Math.hypot(...[0, 1, 2].map(c => x[ends[0][0]*3+c] - x[ends[1][0]*3+c]))*10)/10, kohta:P3(ends[0][0]).map(Math.round), leveys:Math.round(Math.min(...ends.map(e => e[1]))*10)/10});
    }
    if (spots.length) found.push({a:k, b:j, spots});
  }
}
if (!isMainThread) parentPort.postMessage(found); else {
  for (const f of await Promise.all(others)) found.push(...f); const got = {}, note = {}, L = [];
  for (const {a, b, spots} of found) {const t = X[a].id + '|' + X[b].id; spots.sort((p, q) => q.n - p.n); got[t] = {kohtia:spots.reduce((s, p) => s + p.n, 0)}; note[t] = {kohtia:`${name(X[a])} menee osan ${name(X[b])} läpi, esim. kohdassa ${spots[0].kohta.join(', ')}`}; L.push({osa:name(X[a]), lapi:name(X[b]), kerros:Math.max(LAYER[X[a].s], LAYER[X[b].s]), lajit:[X[a].s, X[b].s], idt:[X[a].id, X[b].id], kohdat:spots});}
  if (opt('--syyt')) { // the reasons kerros.mjs has for the pairs (its --luettelo), and those of what goes right through: the list then shows what is left to mend
    const why = new Map(JSON.parse(fs.readFileSync(opt('--syyt'))).filter(r => r.laji === 'pari' && r.syy).map(r => [[...r.idt].sort().join('|'), r.syy])), RULES = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'kerros-luonnolliset.json'))).lavistykset.map(r => ({a:new RegExp(r.osa), b:new RegExp(r.lapi), syy:r.syy, ohuet:r.ohuet ?? 1e9}));
    for (const l of L) {const R = RULES.filter(r => r.a.test(l.osa) && r.b.test(l.lapi)), pair = why.get([...l.idt].sort().join('|')); for (const q of l.kohdat) {const syy = pair || R.find(r => q.leveys <= r.ohuet)?.syy; if (syy) q.syy = syy;} if (l.kohdat.every(q => q.syy)) l.syy = l.kohdat[0].syy;} // `ohuet`: the reason covers only the twigs, as wide as this (mm), not the trunk
    const n = (f, g) => L.reduce((s, l) => s + (g && !g(l) ? 0 : l.kohdat.filter(f).length), 0); console.log(`Syy tiedossa ${n(q => q.syy)} kohdassa, korjattavia ${n(q => !q.syy)}, niistä suonissa ja hermoissa ${n(q => !q.syy, l => TUBE.has(l.lajit[0]))}`);
  }
  L.sort((p, q) => p.kerros - q.kerros || q.kohdat.length - p.kohdat.length); if (opt('--luettelo')) fs.writeFileSync(opt('--luettelo'), JSON.stringify(L, null, 1)); if (has('--lista')) for (const l of L) {const q = l.kohdat.filter(k => !k.syy); if (q.length) console.log(`  ${l.kerros}  ${l.osa} osan ${l.lapi} läpi, kohtia ${q.length}, esim. ${q[0].kohta.join(', ')}`);}
  const sum = L.reduce((s, l) => s + l.kohdat.length, 0); if (only) finish(bad, `${sum} kohtaa, ${L.length} paria`);
  judge('lavistys', got, {kohtia:{raja:1e9, uusi:0, vara:0, yks:'kpl', nimi:'osa menee toisen läpi', saa_kadota:true}}, bad, note); finish(bad, `${X.length} osaa, läpi menee ${L.length} paria, ${sum} kohtaa, jotka odottavat kerroksensa korjausta (--lista)`);
}

// The body itself, without a browser: loose pieces of nerves and vessels, holes in solid organs, parts outside the skin, bone weights that differ from the surroundings, left and right, and everything the texts point at.
// node testit/rakenne.mjs [--paivita [--pakota [--syy "…"]]] [--sivusto kansio] [--taulu]
import fs from 'node:fs'; import path from 'node:path';
import {SITE, json, text, bytes, load, parts, judge, finish, has, VAIVAT} from './apu.mjs';
import {all as ZONES} from '../site/alueet.js'; import {TUBES, volume, flat} from '../tyokalut/ohut.mjs';
const got = {}, note = {}, {P, bad, m} = await parts(), byId = new Map(), put = (t, k, v, n) => {(got[t] ||= {})[k] = v; if (n) (note[t] ||= {})[k] = n;}, name = p => `${p.id} ${p.n}${p.e ? ' ' + p.e : ''}`;
const RULE = {
  osia:{raja:1, vara:0, alas:1, nimi:'osien määrä'}, ryhma:{raja:0, vara:0, nimi:'irrallisten palojen määrä'}, ryhmamm:{raja:0, vara:5, yks:'mm', nimi:'irrallisten palojen yhteispituus'}, irti:{raja:0, vara:0, nimi:'irrallisia paloja', saa_kadota:1}, omat:{raja:1e9, uusi:1, vara:0, nimi:'erillisiä haaroja samassa hermossa tai suonessa', saa_kadota:1},
  merkki:{raja:1e9, vara:2, yks:'mm', nimi:'sairauden tai vamman merkki on kaukana osastaan', saa_kadota:1, ohi:!VAIVAT},
  lapi:{raja:1e9, uusi:3, vara:1, nimi:'läpi meneviä reikiä', saa_kadota:1}, reuna:{raja:0, vara:0, yks:'särmää', nimi:'aukko pinnassa, avoimia', saa_kadota:1}, ulkona:{raja:10, vara:5, yks:'%', nimi:'ihon ulkopuolella', saa_kadota:1}, keski:{raja:0, vara:0, nimi:'keskikohta ihon ulkopuolella', saa_kadota:1},
  koko:{raja:1.25, uusi:1.13, vara:.03, nimi:'vasemman ja oikean koon suhde', saa_kadota:1}, peili:{raja:15, uusi:7.5, vara:1.5, yks:'mm', nimi:'vasen ja oikea eri paikassa', saa_kadota:1}, sidonta:{raja:15, vara:2, yks:'%', nimi:'pisteitä, jotka seuraavat eri luita kuin ympäristö', saa_kadota:1}, tyhja:{raja:0, vara:0, nimi:'viittaus, jota ei löydy', saa_kadota:1},
  ohut:{raja:35, vara:0, yks:'%', nimi:'kevyt malli litistynyt, tilavuudesta puuttuu', saa_kadota:1}, nauha:{raja:30, vara:0, yks:'%', nimi:'kevyen mallin ohuita haaroja litistynyt nauhaksi', saa_kadota:1}};

/* ---------- parts, ids, contacts ---------- */
const sys = {}; for (const p of P) {if (byId.has(p.id)) bad.push(`tunnus ${p.id} on kahdella osalla: ${byId.get(p.id).n}, ${p.n}`); byId.set(p.id, p); sys[p.s] = (sys[p.s] || 0) + 1; for (const c of p.c || []) if (!P[Array.isArray(c) ? c[0] : c]) bad.push(`${name(p)}: kosketus osaan numero ${c[0]}, jota ei ole`);}
put('koko keho', 'osia', P.length); for (const s in sys) put('järjestelmä ' + s, 'osia', sys[s]);
const X = P.filter(p => p.x?.length), SOLID = new Set(['bone', 'tooth', 'cart', 'muscle', 'heart', 'resp', 'digest', 'uro', 'endo', 'nerve', 'lymf']); // ligaments and the membranes of the skin may be open sheets

/* ---------- a thin vessel or nerve whose light mesh is flat is seen from afar as a broken line (issue 311): node tyokalut/kevyt.mjs makes it anew ---------- */
for (const p of X) if (TUBES.has(p.s) && p.tri1?.length) {const d = Math.round(100 - 100*volume(p.x, p.tri1)/volume(p.x, p.tri)); if (d > 35) put(name(p), 'ohut', d); const b = Math.round(100*flat(p.x, p.tri, p.tri1)); if (b > 30) put(name(p), 'nauha', b);} // a thick stem hides in the volume that its thin branches are flat, so they are measured apart

/* ---------- welded points, connected pieces, open edges ---------- */
for (const p of X) {
  const u = p.u, id = new Map(), at = new Uint32Array(p.v), first = []; for (let i = 0; i < p.v; i++) {const k = (u[i*8]*65536 + u[i*8+1])*65536 + u[i*8+2]; let j = id.get(k); if (j === undefined) {j = first.length; first.push(i); id.set(k, j);} at[i] = j;}
  const n = first.length, up = new Int32Array(n).map((_, i) => i), root = i => {while (up[i] !== i) i = up[i] = up[up[i]]; return i;}; const thin = p.s === 'lig' || p.s === 'cart', E = (SOLID.has(p.s) || thin) && new Float64Array(p.f); let e = 0;
  for (let i = 0; i < p.f; i += 3) {const a = at[p.tri[i]], b = at[p.tri[i+1]], c = at[p.tri[i+2]]; up[root(a)] = root(b); up[root(b)] = root(c); if (E && a !== b && b !== c && a !== c) for (const [x, y] of [[a, b], [b, c], [c, a]]) E[e++] = x < y ? x*n + y : y*n + x;}
  p.first = first; p.at = at; p.root = first.map((_, i) => root(i));
  if (E) {const L = E.subarray(0, e).sort(); let open = 0, edges = 0; const rim = new Map(), end = i => {while (rim.get(i) !== i) i = rim.get(i); return i;}; for (let i = 0; i < e;) {let j = i + 1; while (j < e && L[j] === L[i]) j++; edges++; if (j - i === 1) {open++; const a = Math.floor(L[i]/n), b = L[i]%n; for (const q of [a, b]) if (!rim.has(q)) rim.set(q, q); rim.set(end(a), end(b));} i = j;} if (open && !thin) put(name(p), 'reuna', open);
    if (thin) { // tunnels through a ligament, a capsule or a cartilage, from its corners, edges and triangles: a cut against a bone may leave holes that no overlap shows (issue #185)
      const used = new Set(); let tri = 0; for (let i = 0; i < p.f; i += 3) {const a = at[p.tri[i]], b = at[p.tri[i+1]], c = at[p.tri[i+2]]; if (a !== b && b !== c && a !== c) {tri++; used.add(a); used.add(b); used.add(c);}} const pieces = new Set([...used].map(root)).size, rims = [...rim.keys()].filter(i => rim.get(i) === i).length, g = Math.round((2*pieces - (used.size - edges + tri) - rims)/2); if (g > 0) put(name(p), 'lapi', g);}}
}

/* ---------- loose pieces: pieces closer than 1.5 mm belong together, the largest group is the tree, the rest are loose ---------- */
for (const [title, S] of [['hermot', ['nerve', 'nervep']], ['valtimot', ['artery', 'heart']], ['laskimot', ['vein', 'heart']]]) {
  const TOL = 1.5, pc = [], idx = [], xs = []; for (const p of X) {if (!S.includes(p.s)) continue; const my = new Map(); p.first.forEach((i, j) => {const r = p.root[j]; let k = my.get(r); if (k === undefined) {k = pc.length; my.set(r, k); pc.push({p, lo:[1e9,1e9,1e9], hi:[-1e9,-1e9,-1e9], up:k, own:k});} for (let c = 0; c < 3; c++) {const v = p.x[i*3+c]; pc[k].lo[c] = Math.min(pc[k].lo[c], v); pc[k].hi[c] = Math.max(pc[k].hi[c], v); xs.push(v);} idx.push(k);});
    // long triangles: points along their edges too, a branch may start from the middle of one
    const seen = new Set(), j0 = p.at; for (let t = 0; t < p.f; t++) {const a = p.tri[t], b = p.tri[t%3 === 2 ? t - 2 : t + 1], u = j0[a], w = j0[b]; if (u === w) continue; const e = u < w ? u*p.first.length + w : w*p.first.length + u; if (seen.has(e)) continue; seen.add(e); const d = [0, 1, 2].map(c => p.x[b*3+c] - p.x[a*3+c]), n = Math.ceil(Math.hypot(...d)/2), k = my.get(p.root[u]); for (let i = 1; i < n; i++) {for (let c = 0; c < 3; c++) xs.push(p.x[a*3+c] + d[c]*i/n); idx.push(k);}}}
  const root = (i, up = 'up') => {while (pc[i][up] !== i) i = pc[i][up] = pc[pc[i][up]][up]; return i;}, cell = new Map(), key = (a, b, c) => ((a + 1000)*4096 + b + 1000)*4096 + c + 1000;
  for (let i = 0; i < idx.length; i++) {const a = Math.floor(xs[i*3]/TOL), b = Math.floor(xs[i*3+1]/TOL), c = Math.floor(xs[i*3+2]/TOL);
    for (let d = -1; d < 2; d++) for (let e = -1; e < 2; e++) for (let f = -1; f < 2; f++) for (const j of cell.get(key(a+d, b+e, c+f)) || []) {const u = idx[i], w = idx[j], r = root(u), q = root(w), kin = pc[u].p === pc[w].p, o = kin ? root(u, 'own') : 0, z = kin ? root(w, 'own') : 0; if ((r !== q || o !== z) && (xs[i*3]-xs[j*3])**2 + (xs[i*3+1]-xs[j*3+1])**2 + (xs[i*3+2]-xs[j*3+2])**2 < TOL*TOL) {pc[r].up = q; if (kin) pc[o].own = z;}}
    const k = key(a, b, c), L = cell.get(k); if (!L) cell.set(k, [i]); else if (!L.some(j => idx[j] === idx[i])) L.push(i); else if (L.length < 12) L.push(i);}
  const G = new Map(); pc.forEach((q, i) => {const r = root(i), g = G.get(r) || G.set(r, {lo:[1e9,1e9,1e9], hi:[-1e9,-1e9,-1e9], big:null, s:-1}).get(r); for (let c = 0; c < 3; c++) {g.lo[c] = Math.min(g.lo[c], q.lo[c]); g.hi[c] = Math.max(g.hi[c], q.hi[c]);} const s = Math.max(...q.hi.map((v, c) => v - q.lo[c])); if (s > g.s) {g.s = s; g.big = q.p;}});
  const L = [...G.values()].map(g => ({...g, len:Math.max(...g.hi.map((v, c) => v - g.lo[c]))})).sort((a, b) => b.len - a.len).slice(1).filter(g => g.len >= 4), by = {}; for (const g of L) (by[name(g.big)] ||= []).push(g);
  const own = new Map(); pc.forEach((q, i) => {const r = root(i, 'own'), g = own.get(r) || own.set(r, {p:q.p, lo:[1e9,1e9,1e9], hi:[-1e9,-1e9,-1e9]}).get(r); for (let c = 0; c < 3; c++) {g.lo[c] = Math.min(g.lo[c], q.lo[c]); g.hi[c] = Math.max(g.hi[c], q.hi[c]);}}); const cnt = {}; for (const g of own.values()) if (g.p.s !== 'heart' && Math.max(...g.hi.map((v, c) => v - g.lo[c])) >= 4) cnt[name(g.p)] = (cnt[name(g.p)] || 0) + 1; for (const t in cnt) if (cnt[t] > 1) put(t, 'omat', cnt[t]); // a cut in the middle of a nerve whose ends still touch other nerves
  put(title, 'ryhma', L.length); put(title, 'ryhmamm', Math.round(L.reduce((s, g) => s + g.len, 0))); for (const t in by) put(t, 'irti', by[t].length, by[t].slice(0, 3).map(g => `${Math.round(g.len)} mm kohdassa ${g.lo.map((v, c) => Math.round((v + g.hi[c])/2)).join(', ')}`).join('; '));
}

/* ---------- inside the skin: how many surfaces a ray meets, along three axes, two of three decide; signed, as the skin overlaps itself in the armpits and between the toes ---------- */
{
  const skin = X.find(p => p.en === 'skin'); if (!skin) bad.push('iho puuttuu'); else {
    const f = skin.tri, x = skin.x, Q = 8, bins = [0, 1, 2].map(ax => {const a = (ax+1)%3, b = (ax+2)%3, M = new Map(); for (let i = 0; i < f.length; i += 3) {const [p, q, r] = [f[i]*3, f[i+1]*3, f[i+2]*3], mn = k => Math.floor(Math.min(x[p+k], x[q+k], x[r+k])/Q), mx = k => Math.floor(Math.max(x[p+k], x[q+k], x[r+k])/Q); for (let c = mn(a); c <= mx(a); c++) for (let d = mn(b); d <= mx(b); d++) {const k = (c+500)*4096 + d + 500, L = M.get(k); if (L) L.push(i); else M.set(k, [i]);}} return {a, b, M};});
    const inside = v => {let n = 0; for (let ax = 0; ax < 3; ax++) {const {a, b, M} = bins[ax], A = v[a] + 1.7e-4, B = v[b] + 2.3e-4; let up = 0; for (const i of M.get((Math.floor(A/Q)+500)*4096 + Math.floor(B/Q) + 500) || []) {const p = f[i]*3, q = f[i+1]*3, r = f[i+2]*3, d = (x[q+a]-x[p+a])*(x[r+b]-x[p+b]) - (x[r+a]-x[p+a])*(x[q+b]-x[p+b]); if (!d) continue; const s = ((A-x[p+a])*(x[r+b]-x[p+b]) - (x[r+a]-x[p+a])*(B-x[p+b]))/d, t = ((x[q+a]-x[p+a])*(B-x[p+b]) - (A-x[p+a])*(x[q+b]-x[p+b]))/d; if (s < 0 || t < 0 || s + t > 1) continue; if (x[p+ax] + s*(x[q+ax]-x[p+ax]) + t*(x[r+ax]-x[p+ax]) > v[ax]) up += Math.sign(d);} n += up !== 0;} return n > 1;};
    for (const p of X) {if (p.s === 'skin') continue; const c = [0, 0, 0]; for (let i = 0; i < p.v*3; i++) c[i%3] += p.x[i]/p.v; let best = 0, bd = 1e9; for (let i = 0; i < p.v; i++) {const d = Math.hypot(p.x[i*3]-c[0], p.x[i*3+1]-c[1], p.x[i*3+2]-c[2]); if (d < bd) {bd = d; best = i;}}
      const V = i => [p.x[i*3], p.x[i*3+1], p.x[i*3+2]], N = Math.min(60, p.v); if (!inside(V(best))) put(name(p), 'keski', 1, `kohta ${V(best).map(Math.round).join(', ')}`); let out = 0; for (let i = 0; i < N; i++) if (!inside(V(Math.floor(i*p.v/N)))) out++; if (out/N > .05) put(name(p), 'ulkona', out/N*100);}
  }
}

/* ---------- bone weights: a point has to follow the same bones as the other parts within the same 25 mm, or it stays behind when the body moves ---------- */
{
  const G = new Map(), L = []; for (const p of X) for (let i = 0; i < p.v; i += Math.max(1, Math.floor(p.v/150))) {const W = {}; for (let k = 0; k < 4; k++) {const b = p.w[i*8+k], v = p.w[i*8+4+k]/255; if (v) W[b] = (W[b] || 0) + v;} const c = [0, 1, 2].map(k => Math.round(p.x[i*3+k]/25)).join(), q = [p, W, c]; (G.get(c) || G.set(c, []).get(c)).push(q); L.push(q);}
  const R = new Map(); for (const [p, W, c] of L) {const N = G.get(c).filter(q => q[0] !== p); if (N.length < 3) continue; let s = 0; for (const [, V] of N) {let o = 0; for (const k in W) o += Math.min(W[k], V[k] || 0); if (o > s) s = o; if (s >= .05) break;} const r = R.get(p) || R.set(p, [0, 0, '']).get(p); r[0]++; if (s < .05) {r[1]++; r[2] ||= `esim. noin ${c.split(',').map(v => v*25).join(', ')}`;}}
  for (const [p, [n, e, w]] of R) if (e/n > .05) put(name(p), 'sidonta', e/n*100, w);
}

/* ---------- the capsules of the middle and end joints of the toes lie around their own joints (issue #87) ---------- */
{
  const TOE = ['Isovarpaan', '2. varpaan', '3. varpaan', '4. varpaan', 'Pikkuvarpaan'], pts = p => Array.from({length:p.v}, (_, i) => [p.x[i*3], p.x[i*3+1], p.x[i*3+2]]), mean = L => [0, 1, 2].map(c => L.reduce((s, q) => s + q[c], 0)/L.length), dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
  const near = (A, B) => mean(A.map(q => [Math.min(...B.map(r => dist(q, r))), q]).sort((a, b) => a[0] - b[0]).slice(0, 25).map(a => a[1])); // the middle of the surface that faces the other bone
  for (const e of ['L', 'R']) for (let t = 0; t < 5; t++) for (const j of t ? ['keski', 'karki'] : ['karki']) {
    const bone = n => X.find(p => p.s === 'bone' && p.e === e && p.n === `${TOE[t]} ${n}`), id = `varvas${t+1}_${j}_kapseli_${e}`, c = byId.get(id), a = bone(t && j === 'karki' ? 'keskijäsen' : 'tyvijäsen'), b = bone(j === 'karki' ? 'kärkijäsen' : 'keskijäsen'); if (!c?.x || !a || !b) {bad.push(`${id}: nivelkapseli tai sen luu puuttuu`); continue;}
    const A = pts(a), B = pts(b), d = dist(mean(pts(c)), mean([near(A, B), near(B, A)])); if (d > 3) bad.push(`${id} ${c.n}: kapselin keskikohta on ${d.toFixed(1)} mm nivelestä, raja 3 mm`);
  }
}

/* ---------- the capsules of the base joints of the toes go around the joint: at the joint, all the way round, the capsule lies outside the bones (issue #185) ---------- */
{
  const TOE = ['Isovarpaan', '2. varpaan', '3. varpaan', '4. varpaan', 'Pikkuvarpaan'], pts = p => Array.from({length:p.v}, (_, i) => [p.x[i*3], p.x[i*3+1], p.x[i*3+2]]), mean = L => [0, 1, 2].map(c => L.reduce((s, q) => s + q[c], 0)/L.length), dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
  const near = (A, B) => mean(A.map(q => [Math.min(...B.map(r => dist(q, r))), q]).sort((a, b) => a[0] - b[0]).slice(0, 25).map(a => a[1])), dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], sub = (a, b) => a.map((v, k) => v - b[k]), unit = a => a.map(v => v/Math.hypot(...a));
  const far = (p, o, d) => {let m = 0; for (let i = 0; i < p.f; i += 3) {const [a, b, c] = [0, 1, 2].map(k => {const j = p.tri[i+k]*3; return [p.x[j], p.x[j+1], p.x[j+2]];}), e = sub(b, a), f = sub(c, a), h = cross(d, f), g = dot(e, h); if (Math.abs(g) < 1e-9) continue; const s = sub(o, a), u = dot(s, h)/g, q = cross(s, e), v = dot(d, q)/g; if (u >= 0 && v >= 0 && u + v <= 1) m = Math.max(m, dot(f, q)/g);} return m;}; // the outermost surface in the direction d
  for (const e of ['L', 'R']) for (let t = 0; t < 5; t++) {
    const id = `varvas${t+1}_tyvi_kapseli_${e}`, c = byId.get(id), a = X.find(p => p.s === 'bone' && p.e === e && p.n === `${t+1}. jalkapöydänluu`), b = X.find(p => p.s === 'bone' && p.e === e && p.n === `${TOE[t]} tyvijäsen`); if (!c?.x || !a || !b) {bad.push(`${id}: nivelkapseli tai sen luu puuttuu`); continue;}
    const A = pts(a), B = pts(b), j = mean([near(A, B), near(B, A)]), ax = unit(sub(mean(B), mean(A))), u = unit(cross(ax, [0, 0, 1])), w = cross(ax, u); let worst = 0;
    for (const s of [-2, 0, 2]) {const o = j.map((v, k) => v + ax[k]*s); let bare = 0; for (let i = 0; i < 48; i++) {const r = i/24*Math.PI, d = u.map((v, k) => v*Math.cos(r) + w[k]*Math.sin(r)); if (far(c, o, d) < Math.max(far(a, o, d), far(b, o, d))) bare++;} worst = Math.max(worst, bare/48);}
    if (worst > .1) bad.push(`${id} ${c.n}: kapseli ei peitä luuta nivelen kohdalla, paljaana ${Math.round(worst*100)} % ympäryksestä, raja 10 %`);
  }
}

/* ---------- the skin as a closed body for the X-ray: every ray that goes in must come out (an open hole made one eye socket dark, 29.12.2026) ---------- */
{
  const src = text('kuvaus.js'), i = src.indexOf('export function seal'), p = X.find(p => p.id === 'FMA7163'); if (i < 0 || !p) bad.push('röntgenin ihon sulkeva seal() tai iho puuttuu'); else {
    const seal = new Function(src.slice(i + 7, src.indexOf('\n}', i) + 2) + '\nreturn seal;')(), open = ix => seal(p.u, ix).length/3, c = seal(p.u, p.tri), all = new Uint32Array(p.tri.length + c.length); all.set(p.tri); all.set(c, p.tri.length);
    if (!c.length) bad.push('ihon suu ja sieraimet: aukkoja ei löytynyt'); if (open(all)) bad.push(`iho ei sulkeudu röntgenkuvaa varten: ${open(all)} avointa reunaa`);
    let v = 0; for (let k = 0; k < c.length; k += 3) for (let j = 0; j < 3; j++) if (p.x[c[k+j]*3+2] < 1450 || p.x[c[k+j]*3+2] > 1500) v++; if (v) bad.push(`ihossa on aukko muualla kuin suussa ja sieraimissa: ${v} pistettä`);
  }
}

/* ---------- left and right ---------- */
{
  const T = new Map(); for (const p of P) if (p.e) {const k = p.s + '|' + p.n; (T.get(k) || T.set(k, {L:[], R:[]}).get(k))[p.e]?.push(p);}
  const box = p => {const a = [1e9,1e9,1e9], b = [-1e9,-1e9,-1e9]; for (let i = 0; i < p.v*3; i++) {const c = i%3; if (p.x[i] < a[c]) a[c] = p.x[i]; if (p.x[i] > b[c]) b[c] = p.x[i];} return [a, b];};
  for (const [k, {L, R}] of T) {const n = k.split('|')[1]; if (L.length !== R.length) {bad.push(`pari ei täsmää: ${n}, vasemmalla ${L.length}, oikealla ${R.length}`); continue;}
    L.forEach((l, i) => {const r = R[i]; if (!l.x?.length || !r.x?.length) return; const [a, b] = box(l), [c, d] = box(r), s = Math.hypot(...a.map((v, i) => b[i] - v))/Math.hypot(...c.map((v, i) => d[i] - v)), q = Math.max(s, 1/s), e = Math.hypot((a[0]+b[0]+c[0]+d[0])/2, (a[1]+b[1]-c[1]-d[1])/2, (a[2]+b[2]-c[2]-d[2])/2); if (q > 1.1) put(name(l), 'koko', q); if (e > 6) put(name(l), 'peili', e);});}
}

/* ---------- everything the texts point at ---------- */
const HIDDEN = f => !VAIVAT && /^(vammat|sairaudet|kuvat)$/.test(f); // apu.mjs
const lost = (w, x) => {put(`${w} → ${x}`, 'tyhja', 1);}, J = Object.fromEntries(['vammat','sairaudet','piilossa','luunkohdat','hermotus','iho','liikkeet','virheet','emg','kuvat','lihastiedot','tietoa','fysiologia','koostumus','ika','ruoansulatus'].map(f => [f, json(f)]));
{
  const ID = /^(FMA\d+|BP\d+|Z[0-9a-f]{5})$/, KEYS = /^(show|ghost|hot|nimet|osa|lahde|piilossa)$/, walk = (o, at, f, key) => {
    if (typeof o === 'string') {if ((ID.test(o) || KEYS.test(key) && /^[\w-]+$/.test(o) && f !== 'ruoansulatus') && !byId.has(o)) lost(at, o);} else if (Array.isArray(o)) o.forEach(v => walk(v, at, f, key)); else if (o && typeof o === 'object') for (const k in o) {if (k === 'nainen') continue; if (key === 'sav' ? !byId.has(k) : ID.test(k) && !byId.has(k)) lost(at, k); walk(o[k], o[k]?.id ? `${f} ${o[k].id}` : at, f, k);}};
  for (const f in J) if (!HIDDEN(f)) for (const k in J[f]) {const v = J[f][k]; if (Array.isArray(v)) v.forEach(x => walk(x, x?.id ? `${f} ${x.id}` : f, f, f === 'piilossa' ? f : k)); else if (ID.test(k) && !byId.has(k)) lost(f, k); else walk(v, f, f, f === 'piilossa' ? f : k);}
  const names = new Set(P.map(p => p.n)), H = J.hermotus; for (const k of ['h', 'hy', 'v', 'vy', 't']) for (const n in H[k]) {if (!names.has(n)) lost('hermotus', n); const v = H[k][n]; for (const x of typeof v === 'string' ? [v] : k === 'h' || k === 'v' ? v[0] : []) if (x && x !== '*' && !names.has(x)) lost(`hermotus ${n}`, x);}
  for (const n in J.lihastiedot) if (n[0] !== '_' && !names.has(n)) lost('lihastiedot', n);
  for (const f of fs.readdirSync(SITE).filter(f => f.endsWith('.js') && f !== 'nainen.js')) for (const [, s] of text(f).matchAll(/['"`](FMA\d{3,}|BP\d+|Z[0-9a-f]{5})['"`]/g)) if (!byId.has(s)) lost(f, s);
  const b = bytes('kiinnitykset'), n = b.readUInt32LE(0), h = JSON.parse(b.subarray(4, 4 + n)); for (const a of h.a) for (const x of [a[0], ...a[2]]) if (!byId.has(x)) lost('kiinnitykset', x); if (4 + n + h.a.reduce((s, a) => s + a[3]*6 + a[4]*6, 0) !== b.length) bad.push('kiinnitykset: pisteiden määrä ei täsmää tiedoston pituuteen');
  const clip = new Set(J.liikkeet.klipit.map(c => c.id)), sick = new Set([...J.vammat.vammat, ...J.sairaudet.sairaudet, ...J.iho.taudit].map(c => c.id)); if (VAIVAT) for (const k in J.kuvat) {if (!sick.has(k)) lost('kuvat', k); for (const q of J.kuvat[k]) if (!fs.existsSync(path.join(SITE, 'kuvat', q.f))) lost(`kuvat ${k}`, q.f);} for (const k of J.emg.klipit) if (!clip.has(k.id)) lost('emg', k.id);
  if (VAIVAT) {const sport = new Set(J.vammat.lajit.map(l => l.id)); for (const v of J.vammat.vammat) for (const l of v.laj || []) if (!sport.has(l.id)) lost(`vammat ${v.id}`, l.id); for (const [f, L] of [['vammat', [...J.vammat.vammat]], ['sairaudet', J.sairaudet.sairaudet]]) for (const v of L) for (const s of v.src || []) if (s?.u && !/^https?:\/\/\S+$/.test(s.u)) lost(`${f} ${v.id}`, 'lähde ' + s.u);}
  if (VAIVAT && new Set(sick).size !== J.vammat.vammat.length + J.sairaudet.sairaudet.length + J.iho.taudit.length) bad.push('vammat, sairaudet ja ihotaudit: sama tunnus kahdesti');

  const at = text('atlas.js'), VB = at.slice(at.indexOf('const VIEWS = {'), at.indexOf('\n};', at.indexOf('const VIEWS = {'))), views = new Set([...[...VB.matchAll(/(?:^|[\s,{])(\w+):\['/g)].map(x => x[1]), ...ZONES.map(a => a.k)]), todo = text('toiminnot.js'), nm = todo.match(/names = \{([^}]*)\}/)?.[1] || '', tabs = new Set([...nm.matchAll(/(\w+):/g)].map(x => x[1])); if (views.size < 15 || tabs.size < 4) bad.push(`näkymien tai välilehtien luetteloa ei löydy koodista (${views.size}, ${tabs.size}), testi pitää sovittaa`);
  const demos = new Set([...todo.matchAll(/(?:^|[\s,{])(\w+):\{n:'/g)].map(x => x[1])), about = new Set(J.tietoa.osiot.map(o => o.id)), slug = s => s.replace(/[^A-Za-z0-9]+/g, '-'), plain = {liike:[...clip, 'vapaa'], vaivat:[...sick], tietoa:[...about], osa:[...byId.keys()], keho:[...demos, ...J.koostumus.kehot.map(k => 'koostumus-' + k.id), ...J.koostumus.kehot.map(k => k.id)]};
  /* search words that stand for parts */
  const {LAY, SYN} = await load('haku.js'), fold = s => s.toLowerCase().replace(/–/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, ''), F = P.map(p => fold(p.n)); for (const [r, L] of LAY || []) if (!F.some(n => L.some(w => n.startsWith(w)))) lost('haku', String(r)); const code = todo + text('lepotila.js') + text('ilmeet.js') + JSON.stringify(J.fysiologia); for (const k in SYN) if (![...Object.values(plain).flat(), ...views].includes(k) && !new RegExp(`\\b${k}\\b`).test(code)) lost('haku', k);
  /* links #… in the page, the code and the data */
  const files = [...fs.readdirSync(SITE).filter(f => /\.(js|html)$/.test(f) && f !== 'nainen.js').map(f => [f, text(f)]), ...Object.keys(J).filter(f => !HIDDEN(f)).map(f => [f + '.json', JSON.stringify(J[f])]), ...['README.md'].map(f => path.join(SITE, '..', f)).filter(f => fs.existsSync(f)).map(f => ['README.md', fs.readFileSync(f, 'utf8')])];
  for (const [f, s] of files) for (const [, h] of s.matchAll(/(?:href=\\?["']|ihmiskehon-atlas\/|["'(])#([a-z][\w-]*)(?=\\?["')\s])/g)) {const i = h.indexOf('-'), k = i < 0 ? h : h.slice(0, i), id = i < 0 ? '' : h.slice(i + 1).replace(/-liitos$/, ''); if (views.has(h) || i < 0 && (tabs.has(k) || k === 'tietoa') || plain[k] && (!id || plain[k].some(x => slug(x) === id)) || !f.endsWith('.json') && !/^(osa|liike|vaivat|tietoa|keho)-./.test(h) || h.endsWith('-') || /^([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(h)) continue; lost(f, '#' + h);}
  if (has('--taulu')) console.log(`näkymiä ${views.size}, välilehtiä ${tabs.size}: ${[...tabs].join(', ')}, toimintoja ${demos.size}`);
}
/* small faults that were repaired once: dark patches stored in the bowel (#89), a flap under the pulmonary trunk (#65) */
for (const id of ['FMA7207', 'FMA7208']) {const p = P.find(q => q.id === id); let n = 0; for (let i = 0; i < p.tri.length; i += 3) {const a = p.u[p.tri[i]*8+3], b = p.u[p.tri[i+1]*8+3]; if (Math.abs((a & 255) - (b & 255)) > 60 || Math.abs((a >> 8) - (b >> 8)) > 60) n++;} const v = n/p.tri.length*300; if (v > 5) bad.push(`${id} ${p.n}: jyrkkiä varjon reunoja ${v.toFixed(1)} %, raja 5`);}
{const p = P.find(q => q.id === 'Ze742a'); let z = 1e9; for (const i of p.tri) z = Math.min(z, p.x[i*3+2]); if (z < 1264) bad.push(`Ze742a ${p.n}: alareuna roikkuu ${(1267.5 - z).toFixed(1)} mm läppärenkaan alle, raja 3.5`);}
/* a disease or an injury shows no gaps: a disc between two shown vertebrae, and the vessel that joins two shown ones (#132) */
if (VAIVAT) {
  const V = new Map(), D = []; for (const p of P) {const v = /nikama \(([CTL]\d+)\)$/.exec(p.n), d = /^Välilevy ([CTL]\d+)–([CTL]\d+)$/.exec(p.n); if (v) V.set(v[1], p.id); if (d) D.push([d[1], d[2], p]);} const DISC = D.filter(d => V.has(d[0]) && V.has(d[1])).map(([a, b, p]) => [[V.get(a)], [V.get(b)], p.id]); if (DISC.length < 20) bad.push(`välilevyjä löytyi vain ${DISC.length}`);
  const RENAL = ['Z5bfb8', 'Za82db'], ILIAC = ['Z7328a', 'Z80fe9'], AORTA = 'Z41700', LINK = [...DISC, [['Z8007e'], RENAL, AORTA], [['FMA7274'], RENAL, AORTA], [RENAL.slice(0, 1), RENAL.slice(1), AORTA], [['Z8007e'], ILIAC, AORTA], [['Zbd059'], ['Z6402c', 'Z41c7d'], 'Z0f172']];
  for (const c of [...J.vammat.vammat, ...J.sairaudet.sairaudet]) {const s = new Set([...c.show || [], ...c.ghost || []]); for (const [a, b, x] of LINK) if (a.some(i => s.has(i)) && b.some(i => s.has(i)) && !s.has(x)) bad.push(`${c.id}: näkymästä puuttuu ${byId.get(x)?.n || x}, joka yhdistää näkyvät osat`);}
}
/* the mark of a disease or an injury stays by its part when the part gets a new shape (#328): mm from the mark to the surface, compared with the approved value, because some marks belong inside the part or beside it */
const reach = (p, [qx, qy, qz]) => {
  const x = p.x, t = p.tri; let best = 1e18;
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i]*3, b = t[i+1]*3, c = t[i+2]*3, ux = x[b]-x[a], uy = x[b+1]-x[a+1], uz = x[b+2]-x[a+2], vx = x[c]-x[a], vy = x[c+1]-x[a+1], vz = x[c+2]-x[a+2], wx = qx-x[a], wy = qy-x[a+1], wz = qz-x[a+2], uu = ux*ux+uy*uy+uz*uz, uv = ux*vx+uy*vy+uz*vz, vv = vx*vx+vy*vy+vz*vz, wu = wx*ux+wy*uy+wz*uz, wv = wx*vx+wy*vy+wz*vz, n = uu*vv - uv*uv;
    const at = (s, r) => {const d = (wx-s*ux-r*vx)**2 + (wy-s*uy-r*vy)**2 + (wz-s*uz-r*vz)**2; if (d < best) best = d;}, in01 = v => Math.min(1, Math.max(0, v || 0)), s = (vv*wu - uv*wv)/n, r = (uu*wv - uv*wu)/n;
    if (n > 0 && s >= 0 && r >= 0 && s + r <= 1) at(s, r); else {at(in01(wu/uu), 0); at(0, in01(wv/vv)); const k = in01((uu - uv - wu + wv)/(uu + vv - 2*uv)); at(1 - k, k);}
  }
  return Math.sqrt(best);
};
if (VAIVAT) for (const [J1, L] of [['vammat', J.vammat.vammat], ['sairaudet', J.sairaudet.sairaudet]]) for (const c of L) (c.marks || []).forEach((q, i) => {const p = byId.get(q.osa); if (p?.x?.length) put(`${J1}/${c.id} ${i + 1}`, 'merkki', reach(p, q.p), `${q.n || 'nimetön merkki'}, ${p.n}`);});
/* a clot drawn along its own line stays inside its vein, and a stretch that swells along a vessel or a nerve lies by its mark (#132, #138) */
if (VAIVAT) for (const c of [...J.vammat.vammat, ...J.sairaudet.sairaudet]) {
  for (const m of c.marks || []) if (m.polku && m.kasvaa) {const p = byId.get(m.osa), d = Math.max(...m.polku.map(q => {let b = 1e9; for (let i = 0; i < p.v; i++) b = Math.min(b, Math.hypot(p.x[i*3] - q[0], p.x[i*3+1] - q[1], p.x[i*3+2] - q[2])); return b;})); if (d > 6) bad.push(`${c.id}: hyytymä on ${d.toFixed(1)} mm suonesta ${p.n}, raja 6`);}
  for (const id in c.sav || {}) {const v = c.sav[id].vali, p = byId.get(id), M = (c.marks || []).filter(m => m.osa === id); if (!v || !M.length || !/^(vein|artery|nervep)$/.test(p.s)) continue; const a = [0, 0, 0]; let n = 0; for (let i = 0; i < p.v; i++) {const f = p.u[i*8+6]/10; if (f < v[0] || f > v[1]) continue; n++; for (let k = 0; k < 3; k++) a[k] += p.x[i*3+k];}
    const d = Math.min(...M.map(m => Math.hypot(...a.map((s, k) => s/n - m.p[k])))); if (!(d < 35)) bad.push(`${c.id}: turvonnut kohta on ${Math.round(d)} mm merkinnästä, raja 35`);}
}
if (has('--taulu')) for (const t in got) console.log(t.padEnd(60), JSON.stringify(got[t]), Object.values(note[t] || {}).join(' / ').slice(0, 200));
const r = judge('rakenne', got, RULE, bad, note); finish(bad, `${P.length} osaa, ${r.n} mittausta, ${r.faults}`);

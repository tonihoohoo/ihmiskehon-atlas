// Does the light mesh, which is drawn while the model moves, show the same parts as the fine one? (issue 323) A thin membrane that was made lighter may sink under what lies below it: then patches show through that are gone when the picture stops. Without a browser; nothing in the model changes.
// Both are looked at from 8 sides and from above, with and without muscles. A place is a fault when another part shows there in the light model over an area at least WIDE mm wide, MOST mm² in all; the limits are our own estimates. Wrong light is measured too. Thin vessels and nerves are measured in rakenne.mjs.
// node testit/kevyt.mjs [--sivusto kansio] [--lista] [--luettelo tiedosto.json]
import fs from 'node:fs'; import {parts, finish, has, opt, GENITAL} from './apu.mjs'; import {shade, dented} from '../tyokalut/ohut.mjs';
const A0 = new Set(['bone', 'tooth', 'cart', 'lig', 'muscle', 'digest', 'resp', 'heart', 'endo', 'uro']), DEEP = new Set(['bone', 'tooth', 'cart', 'lig']), STEP = 1, WIDE = 3, MOST = 25, W = 1000/STEP, H = 1840/STEP, N = W*H, NO = -1e6, LIMB = 165;
const {P, bad} = await parts(p => A0.has(p.s) && !GENITAL.test(p.en || '')), name = p => p.n + (p.e ? ' ' + p.e : ''), X = P.filter(p => p.tri && p.tri1?.length), mid = X.map(p => {const m = [0, 0]; for (let i = 0; i < p.v; i++) {m[0] += p.x[i*3]/p.v; m[1] += p.x[i*3+2]/p.v;} return m;}), arm = mid.map(([x, z]) => Math.abs(x) > LIMB && z < 1400 && z > 550 ? Math.sign(x) : 0), leg = mid.map(([x, z]) => z < 900 && Math.abs(x) > 12 && !(Math.abs(x) > LIMB) ? Math.sign(x) : 0);
function draw(p, [u, v, d], f, put) { // every point of the picture that a surface covers, with its depth
  for (let t = 0; t < f.length; t += 3) {
    const A = f[t], B = f[t+1], C = f[t+2], x0 = Math.max(0, Math.ceil(Math.min(u[A], u[B], u[C]))), x1 = Math.min(W - 1, Math.floor(Math.max(u[A], u[B], u[C]))), y0 = Math.max(0, Math.ceil(Math.min(v[A], v[B], v[C]))), y1 = Math.min(H - 1, Math.floor(Math.max(v[A], v[B], v[C]))); if (x1 < x0 || y1 < y0) continue; const D = (u[B]-u[A])*(v[C]-v[A]) - (u[C]-u[A])*(v[B]-v[A]); if (Math.abs(D) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {const g = ((x-u[A])*(v[C]-v[A]) - (u[C]-u[A])*(y-v[A]))/D, h = ((u[B]-u[A])*(y-v[A]) - (x-u[A])*(v[B]-v[A]))/D; if (g < -1e-6 || h < -1e-6 || g + h > 1 + 1e-6) continue; put(y*W + x, d[A] + g*(d[B]-d[A]) + h*(d[C]-d[A]));}
  }
}
function look(sees, cam) { // who is in front with the fine meshes, how deep is the light one of the same part there, and who of the others is nearest with either mesh: the page may draw one part light and its neighbour fine
  const z = new Float32Array(N).fill(NO), id = new Int16Array(N).fill(-1), l = new Float32Array(N).fill(NO), o = new Float32Array(N).fill(NO), who = new Int16Array(N).fill(-1), S = X.flatMap((p, k) => {if (!sees(k)) return []; const c = [0, 1, 2].map(() => new Float32Array(p.v)); for (let i = 0; i < p.v; i++) [c[0][i], c[1][i], c[2][i]] = cam(p.x[i*3], p.x[i*3+1], p.x[i*3+2]); return [[p, c, k]];});
  for (const [p, c, k] of S) draw(p, c, p.tri, (i, w) => {if (w > z[i]) {z[i] = w; id[i] = k;}});
  for (const [p, c, k] of S) {draw(p, c, p.tri1, (i, w) => {if (id[i] === k) {if (w > l[i]) l[i] = w;} else if (w > o[i]) {o[i] = w; who[i] = k;}}); draw(p, c, p.tri, (i, w) => {if (id[i] !== k && w > o[i]) {o[i] = w; who[i] = k;}});}
  return {z, id, l, o, who};
}
const cams = [...Array(8).keys()].map(q => {const c = Math.cos(q*Math.PI/4), s = Math.sin(q*Math.PI/4); return {cam:(x, y, z) => [(x*c + y*s + 500)/STEP, (z + 20)/STEP, x*s - y*c], back:(u, v, d) => [u*c + d*s, u*s - d*c, v]};}); cams.push({cam:(x, y, z) => [(x + 500)/STEP, (y + 500)/STEP, z], top:1, back:(u, v, d) => [u, v + 20 - 500, d]});
const got = {}, where = {}, R = (WIDE/STEP - 1)/2, FAR = 20;
for (const [deep, groups] of [[0, [k => arm[k] > 0, k => arm[k] < 0, k => !arm[k]]], [1, [k => arm[k] > 0, k => arm[k] < 0, k => !arm[k]]]]) for (const g of groups) for (const {cam, back, top} of cams) {
  if (top && arm.some((a, k) => a && g(k))) continue; const sees = k => g(k) && (!deep || DEEP.has(X[k].s)), a = look(sees, cam), off = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (a.who[i] >= 0 && a.o[i] > Math.min(a.l[i], a.z[i]) && a.z[i] - a.o[i] < FAR) off[i] = 1; // what is farther behind is the edge of a part, not a patch
  for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) {const i = y*W + x; if (!off[i]) continue; let all = true; for (let m = -R; all && m <= R; m++) for (let n = -R; n <= R; n++) if (!off[i + m*W + n]) {all = false; break;} if (!all) continue;
    const key = X[a.id[i]].id + '|' + X[a.who[i]].id; got[key] ||= {ala:0}; got[key].ala++; where[key] ||= back(x*STEP - 500, y*STEP - 20, a.z[i]).map(Math.round);}
}
const by = new Map(X.map(p => [p.id, p])), L = Object.entries(got).map(([k, v]) => {const [a, b] = k.split('|').map(i => by.get(i)); return {osa:a.id, alta:b.id, ala:v.ala, kohta:where[k], teksti:`osan ${name(a)} (${a.id}) kohdalla näkyy ${name(b)} (${b.id}) ${v.ala} mm²:n alalla, kohdassa ${where[k].join(', ')}`};}).sort((a, b) => b.ala - a.ala);
for (const l of L) if (l.ala > MOST) bad.push(`kevyt muoto: ${l.teksti}, saa olla ${MOST}. Tee tarkempi kevyt muoto: node tyokalut/kevyt.mjs ulos/ --tarkemmin=${l.osa}:5`);
/* a large triangle that takes its light from the rim of a membrane looks like a dent */
for (const p of X) {const n = new Int8Array(p.u.buffer, p.u.byteOffset); if (dented(p.x, n, p.tri, p.tri1)) {const [mm, part] = shade(p.x, n, p.tri1); bad.push(`kevyt muoto: osan ${name(p)} (${p.id}) pinnasta ${Math.round(part*100)} % (${Math.round(mm/100)} cm²) saa väärän valon ja näyttää kololta. Tee uusi: node tyokalut/kevyt.mjs ulos/`);}}
if (opt('--luettelo')) fs.writeFileSync(opt('--luettelo'), JSON.stringify(L, null, 1)); if (has('--lista')) for (const l of L) console.log('  ' + l.teksti);
finish(bad, `${X.length} osaa, kevyessä muodossa näkyy väärä osa ${L.length} kohdassa, suurin ${L[0]?.ala || 0} mm² (saa olla ${MOST})`);

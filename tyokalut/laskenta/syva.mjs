// node tyokalut/laskenta/syva.mjs site: makes data/syva.muoto.json, a bit for each point of the body: 1 when nothing sees it in the scanned pose (ydin.js: Core.deep). In a movement such a point is drawn deeper, so that a bone that was under the muscles stays behind them.
// Seen: at least MIN of 96 directions reach the point past the muscles, bones, ligaments, cartilages and organs. Vessels, nerves, fat, skin and the external genitals hide nothing, because a movement does not show them. About 15 s with four cores.
// When parts are put together from muutokset/ (osamuutos.mjs), carry() gives the points of a changed part the bit of the nearest old point, so that this need not be run for every change.
import fs from 'node:fs'; import path from 'node:path'; import {gzipSync, gunzipSync} from 'node:zlib'; import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'; import {fileURLToPath} from 'node:url';
const N = 96, MIN = 7, STEP = 1.5, NEAR = 1.5, W = 1500, CORES = 4, BLOCK = new Set(['muscle', 'bone', 'tooth', 'lig', 'cart', 'heart', 'resp', 'digest', 'sense', 'endo']); // STEP: mm to a pixel of the depth pictures; NEAR: mm a point may lie behind the nearest surface
const file = site => path.join(site, 'data', 'syva.muoto.json');
export function read(site) { // [bits of each part as an array of 0 and 1]
  const b = gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(file(site), 'utf8')).data, 'base64')), n = b.readUInt32LE(0), L = []; let o = 0; const at = 4 + n*4; for (let k = 0; k < n; k++) {const v = b.readUInt32LE(4 + k*4), a = new Uint8Array(v); for (let i = 0; i < v; i++, o++) a[i] = b[at + (o >> 3)] >> (o & 7) & 1; L.push(a);} return L;
}
export function write(site, L) {
  const V = L.reduce((s, a) => s + a.length, 0), at = 4 + L.length*4, b = Buffer.alloc(at + Math.ceil(V/8)); b.writeUInt32LE(L.length, 0); let o = 0; L.forEach((a, k) => {b.writeUInt32LE(a.length, 4 + k*4); for (let i = 0; i < a.length; i++, o++) if (a[i]) b[at + (o >> 3)] |= 1 << (o & 7);});
  fs.writeFileSync(file(site), JSON.stringify({selite:'Yksi bitti jokaisesta mallin pisteestä: 1, kun mikään ei näe pistettä perusasennossa. Liikkeissä piste piirretään syvemmälle. Alussa osien määrä ja pisteiden määrä osittain. Laskettu syva.mjs:llä.', koodaus:'gzip+base64', tavut:b.length, data:gzipSync(b, {level:9}).toString('base64')}) + '\n');
}
export function carry(old, x0, x1) { // bits of the old points x0, flat [x, y, z, …], for the new points x1: from the nearest old one
  const S = Math.max(1, Math.max(...[0, 1, 2].map(c => {let a = 1/0, b = -1/0; for (let i = c; i < x0.length; i += 3) {a = Math.min(a, x0[i]); b = Math.max(b, x0[i]);} return b - a;}))/40), key = (a, b, c) => `${a},${b},${c}`, g = new Map(), cell = (x, i, c) => Math.floor(x[i*3+c]/S), out = new Uint8Array(x1.length/3);
  for (let i = 0; i < old.length; i++) {const k = key(cell(x0, i, 0), cell(x0, i, 1), cell(x0, i, 2)); (g.get(k) || g.set(k, []).get(k)).push(i);}
  for (let i = 0; i < out.length; i++) {let d = 1/0, b = -1; const X = cell(x1, i, 0), Y = cell(x1, i, 1), Z = cell(x1, i, 2); for (let r = 0; r < 60 && !(d <= ((r - 1)*S)**2); r++) for (let a = -r; a <= r; a++) for (let e = -r; e <= r; e++) for (let f = -r; f <= r; f += Math.abs(a) === r || Math.abs(e) === r ? 1 : 2*r || 1) for (const j of g.get(key(X+a, Y+e, Z+f)) || []) {const q = (x0[j*3]-x1[i*3])**2 + (x0[j*3+1]-x1[i*3+1])**2 + (x0[j*3+2]-x1[i*3+2])**2; if (q < d) {d = q; b = j;}} out[i] = b < 0 ? 0 : old[b];}
  return out;
}
export async function look(P) { // P: the parts as testit/apu.mjs gives them -> how many directions see each point, and where the points of each part begin
  let V = 0, T = 0; const at = P.map(p => {const v = V; V += p.v; return v;}), B = P.filter(p => p.x?.length && BLOCK.has(p.s) && !p.suku && !p.kuori && p.taso !== 103 && p.taso !== 104), x = new Float32Array(new SharedArrayBuffer(V*12)); P.forEach((p, k) => p.x && x.set(p.x.subarray(0, p.v*3), at[k]*3)); for (const p of B) T += p.f;
  const tri = new Uint32Array(new SharedArrayBuffer(T*4)), seen = new Uint8Array(new SharedArrayBuffer(V)); let o = 0; for (const p of B) {const v = at[P.indexOf(p)]; for (let i = 0; i < p.f; i++) tri[o++] = p.tri[i] + v;}
  await Promise.all(Array.from({length:CORES}, (_, i) => new Promise((r, no) => new Worker(fileURLToPath(import.meta.url), {workerData:{syva:1, x, tri, seen, i}}).on('exit', r).on('error', no)))); return {seen, at};
}
if (!isMainThread && workerData?.syva) { // a depth picture from each direction, and which points lie on its surface
  const {x, tri, seen, i:me} = workerData, n = x.length/3, a = new Float32Array(n), b = new Float32Array(n), d = new Float32Array(n), Z = new Float32Array(W*W), cr = (p, q) => [p[1]*q[2]-p[2]*q[1], p[2]*q[0]-p[0]*q[2], p[0]*q[1]-p[1]*q[0]];
  for (let k = me; k < N; k += CORES) {
    const z = 1 - (2*k + 1)/N, r = Math.sqrt(1 - z*z), w = k*2.39996, D = [r*Math.cos(w), r*Math.sin(w), z], A0 = cr(Math.abs(z) > .9 ? [1,0,0] : [0,0,1], D), l = Math.hypot(...A0), A = A0.map(v => v/l), E = cr(D, A);
    for (let i = 0; i < n; i++) {const X = x[i*3], Y = x[i*3+1], Q = x[i*3+2] - 840; a[i] = (X*A[0] + Y*A[1] + Q*A[2])/STEP + W/2; b[i] = (X*E[0] + Y*E[1] + Q*E[2])/STEP + W/2; d[i] = X*D[0] + Y*D[1] + Q*D[2];} Z.fill(-1e9);
    for (let t = 0; t < tri.length; t += 3) {
      const p = tri[t], q = tri[t+1], s = tri[t+2], ax = a[p], ay = b[p], bx = a[q], by = b[q], cx = a[s], cy = b[s], x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5)), x1 = Math.min(W-1, Math.floor(Math.max(ax, bx, cx) - .5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5)), y1 = Math.min(W-1, Math.floor(Math.max(ay, by, cy) - .5)); if (x1 < x0 || y1 < y0) continue; const ar = (bx-ax)*(cy-ay) - (cx-ax)*(by-ay); if (Math.abs(ar) < 1e-9) continue;
      for (let y = y0; y <= y1; y++) for (let u = x0; u <= x1; u++) {const px = u + .5, py = y + .5, m = ((bx-ax)*(py-ay) - (px-ax)*(by-ay))/ar, e = ((px-ax)*(cy-ay) - (cx-ax)*(py-ay))/ar; if (m < 0 || e < 0 || m + e > 1) continue; const v = d[p]*(1 - m - e) + d[q]*e + d[s]*m, o = y*W + u; if (v > Z[o]) Z[o] = v;}
    }
    for (let i = 0; i < n; i++) {const X = Math.floor(a[i]), Y = Math.floor(b[i]); if (X < 0 || Y < 0 || X >= W || Y >= W || Z[Y*W+X] <= d[i] + NEAR) Atomics.add(seen, i, 1);}
  }
}
if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const site = path.resolve(process.argv[2] || 'site'); process.argv.push('--sivusto=' + site); const {parts} = await import('../../testit/apu.mjs'), {P} = await parts(), {seen, at} = await look(P), L = P.map((p, k) => Uint8Array.from({length:p.v}, (_, i) => p.x && seen[at[k] + i] < MIN ? 1 : 0)); write(site, L);
  console.log(`syva.muoto.json: ${Math.round(L.reduce((s, a) => s + a.reduce((x, y) => x + y, 0), 0)/L.reduce((s, a) => s + a.length, 0)*100)} % pisteistä piilossa, ${Math.round(fs.statSync(file(site)).size/1024)} kt`);
}

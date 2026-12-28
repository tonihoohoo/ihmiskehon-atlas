// alku.mjs <sivusto> <julkaisu> : makes data/alku.muoto.json, the whole body as light meshes in one small file for the first picture. Reads the shapes of <sivusto>/data, writes to <julkaisu>/data.
// Run it whenever a shape has changed, before leima.py. KIRJASTOT = folder of node modules with meshoptimizer. --koko=Mt: how large the file may be (default 2).
// Every part is there. Its vertices are a selection of its own, so place, normal and bones are right; how far a surface may be from the true one is chosen so that the file fits.
import fs from 'node:fs'; import path from 'node:path'; import {gunzipSync, gzipSync} from 'node:zlib'; import {pathToFileURL, fileURLToPath} from 'node:url';
const A = process.argv.slice(2).filter(a => !a.startsWith('--')), here = path.dirname(fileURLToPath(import.meta.url)), lib = process.env.KIRJASTOT || path.join(here, '..', 'npm', 'node_modules'), OUT = path.join(A[1] || A[0], 'data', 'alku.muoto.json'), LIMIT = 1e6*(+(process.argv.find(a => a.startsWith('--koko=')) || '').slice(7) || 2);
const {MeshoptDecoder:D, MeshoptEncoder:E, MeshoptSimplifier:Z} = await import(pathToFileURL(path.join(lib, 'meshoptimizer', 'index.js'))); await Promise.all([D.ready, E.ready, Z.ready]);
Z.useExperimentalFeatures = true; const read = f => gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(path.join(A[0], 'data', f))).data, 'base64')), m = JSON.parse(fs.readFileSync(path.join(A[0], 'data', 'osat.json'))), P = m.parts, seen = JSON.parse(fs.readFileSync(path.join(A[0], 'data', 'nakyvat.json'))), W = seen.n/8, va = Buffer.from(seen.a, 'base64');
const inView = k => {if (k >= seen.osia) return true; for (let j = 0; j < W; j++) if (va[k*W + j]) return true; return false;}; // can it be seen from any side of the standing body
const sign = P.reduce((a, p, k) => (a + (p.v*31 + p.f*7 + p.f1 + p.o)*(k + 1)) % 4294967291, 0); // tells the page that this file belongs to the present shapes
const parts = P.map((p, k) => ({p, k, see:inView(k)})), bins = m.chunks.map(c => read(path.basename(c.f).replace('.bin', '.muoto.json')));
for (const q of parts) {
  const {p} = q, b = bins[p.g], raw = q.raw = new Uint8Array(p.v*16), sk = q.sk = new Uint8Array(p.v*8), ix = q.ix = new Uint32Array(p.f1); let o = p.o; D.decodeVertexBuffer(raw, p.v, 16, b.subarray(o, o += p.b[0])); D.decodeVertexBuffer(sk, p.v, 8, b.subarray(o, o += p.b[1])); o += p.b[2]; D.decodeIndexBuffer(new Uint8Array(ix.buffer), p.f1, 4, b.subarray(o, o + p.b[3]));
  const u = new Uint16Array(raw.buffer), x = q.x = new Float32Array(p.v*3); for (let i = 0; i < p.v; i++) for (let j = 0; j < 3; j++) x[i*3+j] = u[i*8+j]/65535*m.sc; // mm
  const at = new Map(); for (let i = 0; i < ix.length; i++) {const v = ix[i], k = u[v*8] + u[v*8+1]*65536 + u[v*8+2]*4294967296, w = at.get(k); if (w === undefined) at.set(k, v); else ix[i] = w;} // seams of the normals are closed: they would keep the outline of every patch
}
/* The skin keeps its normals and its shade too: in the folds of the groin long triangles carried them from one side to the other, and the skin there showed dark red patches with sharp edges. A full change of a normal or a shade counts as LOOK millimetres. */
const LOOK = [2, 2, 2, 2, 2], look = (raw, v) => {const s = new Int8Array(raw.buffer), a = new Float32Array(v*5); for (let i = 0; i < v; i++) {for (let j = 0; j < 3; j++) a[i*5+j] = s[i*16+8+j]/127; for (let j = 3; j < 5; j++) a[i*5+j] = raw[i*16+9+j]/255;} return a;};
function pack(q, e) {
  const {p, raw, sk, x} = q, tol = e*(p.s === 'skin' ? 1.2 : q.see ? 1 : 3.5); let ix = q.ix; const n0 = ix.length; if (n0 > 36) {const min = 36; [ix] = p.s === 'skin' ? Z.simplifyWithAttributes(q.ix, x, 3, q.look ||= look(raw, p.v), 5, LOOK, null, min, tol, ['ErrorAbsolute']) : Z.simplify(q.ix, x, 3, min, tol, ['ErrorAbsolute', ...(q.see ? [] : ['Prune'])]); if (!ix.length) ix = q.ix;
  }
  ix = Uint32Array.from(ix); const [map, n] = E.reorderMesh(ix, true, true), v = new Uint8Array(n*16), s = new Uint8Array(n*8), v16 = new Uint16Array(v.buffer), r16 = new Uint16Array(raw.buffer);
  for (let i = 0; i < p.v; i++) {const t = map[i]; if (t === 0xffffffff) continue; for (let j = 0; j < 3; j++) v16[t*8+j] = Math.min(65535, r16[i*8+j] + 8 & 0xfff0); v16[t*8+3] = r16[i*8+3]; for (let j = 8; j < 16; j++) v[t*16+j] = j < 11 ? (raw[i*16+j] + (raw[i*16+j] === 127 ? 0 : 2)) & 0xfc : raw[i*16+j];
    let left = 255, big = 0; for (let j = 0; j < 4; j++) {s[t*8+j] = sk[i*8+j]; const w = Math.round(sk[i*8+4+j]/17)*17; s[t*8+4+j] = w; left -= w; if (sk[i*8+4+j] > sk[i*8+4+big]) big = j;} s[t*8+4+big] += left; for (let j = 0; j < 4; j++) if (!s[t*8+4+j]) s[t*8+j] = 0;}
  return {k:q.k, v:n, f:ix.length, b:[E.encodeVertexBuffer(v, n, 16), E.encodeVertexBuffer(s, n, 8), E.encodeIndexBuffer(new Uint8Array(ix.buffer), ix.length, 4)]};
}
let e = 1.5, best; for (let i = 0, lo = 0, hi = 0; i < 7; i++) {
  const L = parts.map(q => pack(q, e)), order = [...L].sort((a, b) => parts[b.k].see - parts[a.k].see || a.k - b.k), head = new Uint32Array(2 + L.length*6); head[0] = L.length; head[1] = sign; order.forEach((a, j) => head.set([a.k, a.v, a.f, ...a.b.map(x => x.length)], 2 + j*6)); const bytes = Buffer.concat([Buffer.from(head.buffer), ...order.flatMap(a => a.b)]), z = gzipSync(bytes, {level:9});
  console.log(`poikkeama ${e.toFixed(2)} mm: ${(z.length/1e6).toFixed(2)} Mt, ${Math.round(L.reduce((a, x) => a + x.f, 0)/3000)} t. kolmiota, ${Math.round(L.reduce((a, x) => a + x.v, 0)/1000)} t. pistettä`);
  if (z.length <= LIMIT) {if (!best || e < best.e) best = {e, z, n:bytes.length}; hi = e; if (z.length > LIMIT*.94) break;} else lo = e; e = hi && lo ? (lo + hi)/2 : hi ? e*.7 : e*1.5;
}
if (!best) throw Error('ei mahdu'); fs.writeFileSync(OUT, JSON.stringify({selite:'Koko keho kevyenä ensimmäistä kuvaa varten, tehty muista muototiedostoista (alku.mjs). Tarkat muodot korvaavat sen, kun ne ovat saapuneet.', koodaus:'gzip+base64', osia:P.length, poikkeama_mm:+best.e.toFixed(2), tavut:best.n, data:best.z.toString('base64')})); console.log('valmis', OUT, (fs.statSync(OUT).size/1e6).toFixed(2), 'Mt tekstinä');

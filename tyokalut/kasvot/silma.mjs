// node silma.mjs <julkaisu> <testit> [<site>]: (<site> = the folder with data/*.bin sources; leave it out when there is none)
// lids, eyeballs, caruncle and semilunar fold, their shaders, lashes and brows. All or nothing; a second run changes nothing.
// Afterwards: alku.mjs, leima.py and the cut data (vienti.sh does all three).
import fs from 'fs'; import path from 'path'; import {gzipSync, gunzipSync} from 'zlib'; import {fileURLToPath, pathToFileURL} from 'url'; import {TEKSTIT} from './tekstit.mjs';
const H = path.dirname(fileURLToPath(import.meta.url)) + '/', [J, TE, SI] = process.argv.slice(2).filter(Boolean).map(f => f.replace(/\/?$/, '/')), stop = t => {console.error('RISTIRIITA: ' + t + '. Mitään ei muutettu.'); process.exit(2);};
if (!TE) stop('käyttö: node asenna.mjs <julkaisu> <testit> [<site>]');
const lib = [process.env.KIRJASTOT, H + '../../npm/node_modules'].filter(Boolean).map(d => d + '/meshoptimizer/index.js').find(f => fs.existsSync(f)); if (!lib) stop('meshoptimizer puuttuu');
const {MeshoptEncoder:E, MeshoptDecoder:D} = await import(pathToFileURL(lib)); await Promise.all([E.ready, D.ready]);
const K = JSON.parse(fs.readFileSync(H + 'silma.json')), B = fs.readFileSync(H + 'silma.bin'), cut = ([o, n]) => new Uint8Array(B.buffer.slice(B.byteOffset + o, B.byteOffset + o + n)), u32 = a => new Uint32Array(cut(a).buffer), u8 = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
const W = []; // files to write at the end
/* scripts */
let had = 0, not = 0; const src = {}; for (const [f, a, b, n = 1] of TEKSTIT) {const p = (f.startsWith('testit/') ? TE + f.slice(7) : J + f), s = src[p] ??= {t:fs.readFileSync(p, 'utf8')}, k = s.t.split(a).length - 1; if (s.t.includes(b) && (!b.includes(a) || true) && k !== n) {had++; continue;} if (b.includes(a) && s.t.includes(b)) {had++; continue;} if (k !== n) stop(`${f}: ${k} kohtaa, piti olla ${n}: ${a.slice(0, 100)}`); s.t = s.t.split(a).join(b); not++;}
if (had && not) stop('koodi on asennettu vain osittain'); for (const p in src) W.push([p, src[p].t]);
/* shapes */
const m = JSON.parse(fs.readFileSync(J + 'data/osat.json')); if (JSON.stringify([m.lo, m.sc]) !== JSON.stringify([K.lo, K.sc])) stop('mallin rajat ovat muuttuneet');
if (SI && fs.readFileSync(J + 'data/osat.json', 'utf8') !== fs.readFileSync(SI + 'data/osat.json', 'utf8')) stop('julkaisun ja lähteen osat.json eroavat');
const open = c => {const b = new Uint8Array(gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(J + c.f.replace('.bin', '.muoto.json'))).data, 'base64'))); if (b.length !== c.n || SI && Buffer.compare(fs.readFileSync(SI + c.f), b)) stop(c.f + ': julkaisu ja lähde eroavat'); return b;};
const ix = new Map(m.parts.map((p, i) => [p.id, i])), G = new Set([m.parts[ix.get('FMA7163')].g, ...K.siirto.map(o => m.parts[ix.get(o.id)]?.g ?? stop('osa puuttuu: ' + o.id)), ...K.osat.filter(o => !o.uusi).map(o => m.parts[ix.get(o.id)].g), m.chunks.findIndex(c => c.f === 'data/lisat.bin')]), data = {}; for (const g of G) data[g] = open(m.chunks[g]);
const seg = p => {let a = p.o; return p.b.map(n => data[p.g].subarray(a, a += n));}, S = new Map(); m.parts.forEach((p, i) => {if (G.has(p.g)) S.set(i, seg(p));});
const enc = (v, w, n, f, l) => [E.encodeVertexBuffer(v, n, 16), E.encodeVertexBuffer(w, n, 8), E.encodeIndexBuffer(u8(f), f.length, 4), E.encodeIndexBuffer(u8(l), l.length, 4)];
// vertices are found by their place alone, never by number: rows of st bytes begin with the place (3 × u16). Of vertices on the same place the one whose other bytes are nearest is taken. null: some place is missing
const locate = (v, n, rows, st, m) => {
  const V = new Uint16Array(v.buffer, v.byteOffset, n*8), R = new DataView(rows.buffer, rows.byteOffset, rows.byteLength), key = (a, b, c) => (a*65536 + b)*65536 + c, by = new Map(), want = [], out = new Uint32Array(m), used = new Set();
  for (let j = 0; j < m; j++) {const k = key(R.getUint16(j*st, true), R.getUint16(j*st + 2, true), R.getUint16(j*st + 4, true)); want.push(k); by.set(k, []);}
  for (let i = 0; i < n; i++) by.get(key(V[i*8], V[i*8+1], V[i*8+2]))?.push(i);
  const far = (i, j) => {let d = 0; for (let q = 6; q < st; q++) d += v[i*16+q] !== rows[j*st+q]; return d;};
  for (let j = 0; j < m; j++) {let g = -1, d = 99; for (const i of by.get(want[j])) if (!used.has(i)) {const e = far(i, j); if (e < d) {d = e; g = i;}} if (g < 0) return null; used.add(g); out[j] = g;}
  return out;
};
{ // skin: the lids are laid into the places of the old ones
  const I = K.iho, k = ix.get(I.id), p = m.parts[k], s = S.get(k), v = new Uint8Array(p.v*16), w = new Uint8Array(p.v*8), f = new Uint32Array(p.f), l = new Uint32Array(p.f1); D.decodeVertexBuffer(v, p.v, 16, s[0]); D.decodeVertexBuffer(w, p.v, 8, s[1]); D.decodeIndexBuffer(u8(f), p.f, 4, s[2]); D.decodeIndexBuffer(u8(l), p.f1, 4, s[3]);
  const slot = u32(I.slot), old = cut(I.old), nw = cut(I.new), ww = cut(I.neww), at = new Map();
  if (locate(v, p.v, nw, 16, I.n)) {if (!had && not) stop('iho on jo vaihdettu, mutta koodi ei'); console.log('on jo asennettu'); process.exit(0);}
  if (had) stop('koodi on jo vaihdettu, mutta iho ei');
  const to = locate(v, p.v, old, 16, slot.length) ?? stop('silmän ympärys on muuttunut ihossa'); slot.forEach((n, j) => at.set(n, to[j])); // package number -> number in this skin
  const key = (a, b, c) => {const t = [a, b, c]; while (t[0] !== Math.min(...t)) t.push(t.shift()); return t.join();}, swap = (T, gone, add, name) => {const g = new Set(); for (let i = 0; i < gone.length; i += 3) g.add(key(at.get(gone[i]) ?? -1, at.get(gone[i+1]) ?? -1, at.get(gone[i+2]) ?? -1)); const o = []; let n = 0; for (let i = 0; i < T.length; i += 3) if (g.has(key(T[i], T[i+1], T[i+2]))) n++; else o.push(T[i], T[i+1], T[i+2]); if (n*3 !== gone.length) stop(`${name}: poistettavia kolmioita ${n}, piti olla ${gone.length/3}`); for (const i of add) o.push(at.get(i)); return new Uint32Array(o);};
  const f2 = swap(f, u32(I.rt), u32(I.nt), 'iho'), l2 = swap(l, u32(I.rt1), u32(I.nt1), 'kevyt iho'); for (let j = 0; j < I.n; j++) {v.set(nw.subarray(j*16, j*16 + 16), to[j]*16); w.set(ww.subarray(j*8, j*8 + 8), to[j]*8);}
  const e = enc(v, w, p.v, f2, l2); p.f = f2.length; p.f1 = l2.length; p.b = e.map(a => a.length); S.set(k, e);
}
for (const o of K.siirto) { // muscle, tarsal plates, tear ducts and fat move under the new lids; their triangles stay
  const k = ix.get(o.id), p = m.parts[k], e = S.get(k), v = new Uint8Array(p.v*16), a = cut(o.old), b = cut(o.new); D.decodeVertexBuffer(v, p.v, 16, e[0]);
  (locate(v, p.v, a, 11, a.length/11) ?? stop(o.id + ': osa on muuttunut')).forEach((n, j) => v.set(b.subarray(j*11, j*11 + 11), n*16)); e[0] = E.encodeVertexBuffer(v, p.v, 16); p.b[0] = e[0].length;
}
const head = m.parts[ix.get('Z0b363')], hw = new Uint8Array(head.v*8); D.decodeVertexBuffer(hw, head.v, 8, S.get(ix.get('Z0b363'))[1]);
for (const o of K.osat) {
  const v = cut(o.V), w = new Uint8Array(o.v*8), f = u32(o.F), l = u32(o.L); for (let i = 0; i < o.v; i++) w.set(hw.subarray(0, 8), i*8); const e = enc(v, w, o.v, f, l); let i = ix.get(o.id);
  if (o.uusi) {if (i !== undefined) stop(o.id + ' on jo'); i = m.parts.length; ix.set(o.id, i); m.parts.push({id:o.id, ...o.uusi, k:0, x:0, g:m.chunks.findIndex(c => c.f === 'data/lisat.bin'), o:0, mo:'mitoista', c:[]});} else if (i === undefined) stop('osa puuttuu: ' + o.id);
  const p = m.parts[i]; p.v = o.v; p.f = o.f; p.f1 = o.f1; p.b = e.map(a => a.length); S.set(i, e);
}
for (const o of K.osat) for (const [id, ...r] of o.c || []) {const a = ix.get(o.id), b = ix.get(id); for (const [x, y] of [[a, b], [b, a]]) if (!m.parts[x].c.some(q => q[0] === y)) m.parts[x].c.push([y, ...r]);}
for (const g of G) {const out = []; let pos = 0; m.parts.forEach((p, i) => {if (p.g !== g) return; p.o = pos; for (const s of S.get(i)) {out.push(s); pos += s.length;}}); const b = Buffer.concat(out), c = m.chunks[g]; c.n = b.length; const z = gzipSync(b, {level:9}); if (SI) W.push([SI + c.f, b]); W.push([J + c.f.replace('.bin', '.muoto.json'), JSON.stringify({selite:'Kehon muodot, ks. muoto.js', koodaus:'gzip+base64', tavut:b.length, data:z.toString('base64')})]);}
const ps = m.parts; delete m.parts; const js = JSON.stringify(m).slice(0, -1) + ',"parts":[\n' + ps.map(x => JSON.stringify(x)).join(',\n') + '\n]}'; W.push([J + 'data/osat.json', js]); if (SI) W.push([SI + 'data/osat.json', js]);
for (const [f, b] of W) fs.writeFileSync(f + '.uusi', b); for (const [f] of W) fs.renameSync(f + '.uusi', f); console.log('asennettu, tiedostoja', W.length, 'osia', ps.length);

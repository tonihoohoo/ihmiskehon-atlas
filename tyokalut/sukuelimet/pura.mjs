// Opens the parts whose region touches the pelvis (or all with --kaikki) for the Python scripts: node pura.mjs <site> <out folder>
// out: osat.json (list with offsets) + v.bin (16 bytes a point) + w.bin (8 bytes a point) + i.bin (fine triangles) + j.bin (light triangles)
import fs from 'node:fs'; import path from 'node:path'; import {gunzipSync} from 'node:zlib'; import {pathToFileURL} from 'node:url';
const [,, SITE, OUT] = process.argv, all = process.argv.includes('--kaikki'), D0 = path.join(SITE, 'data'), {MeshoptDecoder:D} = await import(pathToFileURL(path.resolve(SITE, 'meshopt-varalla.js')).href); await D.ready;
const m = JSON.parse(fs.readFileSync(path.join(D0, 'osat.json'))), B = m.chunks.map(c => gunzipSync(Buffer.from(JSON.parse(fs.readFileSync(path.join(SITE, c.f.replace(/\.bin$/, '.muoto.json')))).data, 'base64'))), out = [[], [], [], []], at = [0, 0, 0, 0], L = [];
m.parts.forEach((p, k) => {
  let o = p.o; const cut = i => B[p.g].subarray(o, o += p.b[i]), v = new Uint8Array(p.v*16), w = new Uint8Array(p.v*8), f = new Uint8Array(p.f*4), n = new Uint8Array(p.f1*4); D.decodeVertexBuffer(v, p.v, 16, cut(0)); const u = new Uint16Array(v.buffer);
  if (!all) {let hit = 0; for (let i = 0; i < p.v && !hit; i++) {const x = u[i*8]/65535*m.sc + m.lo[0], y = u[i*8+1]/65535*m.sc + m.lo[1], z = u[i*8+2]/65535*m.sc + m.lo[2]; hit = z > 640 && z < 900 && Math.abs(x) < 90 && y < 10;} if (!hit) return;}
  D.decodeVertexBuffer(w, p.v, 8, cut(1)); D.decodeIndexBuffer(f, p.f, 4, cut(2)); D.decodeIndexBuffer(n, p.f1, 4, cut(3));
  L.push({k, id:p.id, n:p.n, l:p.l, s:p.s, e:p.e, en:p.en, v:p.v, f:p.f/3, f1:p.f1/3, suku:p.suku, silta:p.silta, mi:p.mi, a:[...at]}); [v, w, f, n].forEach((b, i) => {out[i].push(b);}); at[0] += p.v; at[1] += p.v; at[2] += p.f/3; at[3] += p.f1/3;
});
fs.mkdirSync(OUT, {recursive:true}); ['v', 'w', 'i', 'j'].forEach((k, i) => fs.writeFileSync(path.join(OUT, k + '.bin'), Buffer.concat(out[i]))); fs.writeFileSync(path.join(OUT, 'osat.json'), JSON.stringify({lo:m.lo, sc:m.sc, osat:L})); console.log('osia', L.length);

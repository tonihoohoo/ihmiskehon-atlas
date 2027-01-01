// Writes the shapes the tooth tool needs out of the assembled model: node lue.mjs <site's repo> <folder>
import fs from 'node:fs'; import path from 'node:path';
const [,, R, OUT] = process.argv, {parts} = await import(path.resolve(R, 'testit/apu.mjs')), {P, m} = await parts(p => p.s === 'tooth' || /^hammas_/.test(p.id) || /gingiva/.test(p.en) || p.n === 'Kieli' || /^(maxilla|mandible|(left|right) maxilla)$/.test(p.en) || /^kasvot_viisaus/.test(p.id));
fs.mkdirSync(OUT, {recursive:true}); for (const p of P) if (p.w && p.tri) fs.writeFileSync(path.join(OUT, p.id + '.json'), JSON.stringify({id:p.id, n:p.n, e:p.e, d:p.d, s:p.s, lo:m.lo, sc:m.sc, x:Array.from(p.x, v => +v.toFixed(4)), t:Array.from(p.tri), w:[...p.w], u:[...new Uint8Array(p.u.buffer, p.u.byteOffset, p.v*16)]}));

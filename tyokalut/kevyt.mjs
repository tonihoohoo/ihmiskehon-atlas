// The light mesh of old vessels and nerves anew (issue 311). Writes the parts whose light mesh has lost over a fourth of the volume or the round shape of thin branches, and those that have far more triangles than they need; the fine shape stays.
// Also the light meshes of other parts whose light is wrong (calm in ohut.mjs). --tarkemmin=id:step,id:step makes those finer, step 0 to 8: for a membrane that sinks under its neighbour (testit/kevyt.mjs).
// ATLAS_NPM=<folder with node_modules> node tyokalut/kevyt.mjs ulos/ [--sivusto site], then node tyokalut/sukuelimet/asenna.mjs site ulos/ puts them into the site, and laskenta/laske.sh makes the rest.
import fs from 'node:fs'; import path from 'node:path'; import {createRequire} from 'node:module'; import {parts} from '../testit/apu.mjs'; import {TUBES, KEEP, FLAT, volume, flat, slim, dented, calm} from './ohut.mjs';
const need = createRequire(path.join(process.env.ATLAS_NPM || process.cwd(), 'x.js')), {MeshoptSimplifier:Q} = await import(path.join(path.dirname(need.resolve('meshoptimizer')), 'index.js')).then(m => m.MeshoptSimplifier ? m : m.default); await Q.ready; Q.useExperimentalFeatures = true;
const out = process.argv[2]; fs.mkdirSync(out, {recursive:true}); const {P} = await parts(p => p.s !== 'skin'), finer = Object.fromEntries((process.argv.find(a => a.startsWith('--tarkemmin=')) || '=').split('=')[1].split(',').filter(Boolean).map(a => a.split(':'))); let n = 0;
for (const p of P) {
  if (!p.tri1?.length || p.s === 'skin') continue;
  if (!TUBES.has(p.s)) { // wrong light in a light mesh
    const raw = new Uint8Array(p.u.buffer, p.u.byteOffset, p.v*16), from = finer[p.id]; if (p.suku || from === undefined && !dented(p.x, new Int8Array(raw.buffer, raw.byteOffset), p.tri, p.tri1)) continue; n++;
    fs.writeFileSync(path.join(out, p.id + '.json'), JSON.stringify({id:p.id, V:[...p.x], raw:[...raw], W:[...p.w], F:[...p.tri], F1:[...calm(Q, p.tri, Float32Array.from(p.x), raw, .5, +(from ?? 0))], jarj:1, virhe:[0, .5], t:{}})); continue;
  }
  const X = Float32Array.from(p.x), cut = p.suku ? p.f - p.suku[0] : p.f, [a, b] = [p.tri.slice(0, cut), p.tri.slice(cut)].map(f => f.length ? slim(Q, f, X, .4) : f); // the end of some lists belongs to the genital layer and stays last
  if (volume(p.x, p.tri1) > KEEP*volume(p.x, p.tri) && flat(p.x, p.tri, p.tri1) <= FLAT && p.f1 < 1.4*(a.length + b.length)) continue; n++;
  fs.writeFileSync(path.join(out, p.id + '.json'), JSON.stringify({id:p.id, V:[...p.x], raw:[...new Uint8Array(p.u.buffer)], W:[...p.w], F:[...p.tri], F1:[...a, ...b], jarj:1, virhe:[0, .4], t:p.suku ? {suku:[p.suku[0], b.length]} : {}}));
}
console.log(`${n} osaa, joiden kevyt malli on litistynyt tai turhan tiheä`);

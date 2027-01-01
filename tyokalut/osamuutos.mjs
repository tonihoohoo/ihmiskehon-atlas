// A change of shapes as one small file per part, so that two people can change different parts at the same time (muutokset/README.md).
//   node tyokalut/osamuutos.mjs tee [--pohja origin/main]   the parts of site/ that differ from the base -> muutokset/<part>.json; the big files go back to the base. Tells how far each part moved
//   node tyokalut/osamuutos.mjs kokoa [--poista]            muutokset/*.json -> site/. Stops if someone else has changed the same part; a second run changes nothing. --poista: takes the files away afterwards
//   node tyokalut/osamuutos.mjs lista                       what the files change, as a table for the pull request
// kokoa needs meshoptimizer: npm install --no-save meshoptimizer@0.25, or its node_modules folder in KIRJASTOT.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {createHash} from 'node:crypto'; import {execFileSync} from 'node:child_process'; import {gunzipSync} from 'node:zlib'; import {MeshoptDecoder as D} from '../site/meshopt-varalla.js'; import * as syva from './laskenta/syva.mjs';
await D.ready;
const ROOT = path.join(import.meta.dirname, '..'), A = process.argv.slice(2), opt = (k, d) => {const i = A.indexOf(k); return i < 0 ? d : A[i + 1];}, stop = t => {console.error(t); process.exit(1);};
const SITE = path.resolve(opt('--sivusto', path.join(ROOT, 'site'))), OUT = path.resolve(opt('--kansio', path.join(ROOT, 'muutokset'))), BASE = opt('--pohja', 'origin/main');
const PLACE = new Set(['id', 'o', 'b', 'v', 'f', 'f1', 'g', 'c']); // follow from the shape or are handled apart; every other field of a part is its text
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), git = (...a) => execFileSync('git', ['-C', ROOT, ...a], {maxBuffer:2**30, stdio:['ignore', 'pipe', 'pipe']});
// a contact that stood in the list of one part only and then in that of the other looks both gone and new: it is there
function settled(L) {const on = new Set(L.flatMap(z => (z.kosketukset || []).flatMap(([k]) => [z.id + ' ' + k, k + ' ' + z.id]))); for (const z of L) if (z.irti) z.irti = z.irti.filter(k => !on.has(z.id + ' ' + k)); return L;}
const files = () => settled(fs.existsSync(OUT) ? fs.readdirSync(OUT).filter(f => f.endsWith('.json')).sort().map(f => {const z = JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')); if (z.muoto !== 1 || f !== z.id + '.json' || !/^[\w-]+$/.test(z.id)) stop(`${f}: tiedoston nimi ei ole osan tunnus tai muoto on tuntematon`); return z;}) : []);

function body(read) { // read: name of a file in data/ -> text
  const m = JSON.parse(read('osat.json')), bins = m.chunks.map(c => gunzipSync(Buffer.from(JSON.parse(read(path.basename(c.f, '.bin') + '.muoto.json')).data, 'base64'))), num = new Map(m.parts.map((p, i) => [p.id, i]));
  return {m, num, part:id => m.parts[num.get(id)], cut:p => {let a = p.o; return p.b.map(n => bins[p.g].subarray(a, a += n));}, near:p => (p.c || []).map(([k, ...x]) => [m.parts[k].id, ...x])};
}
const siteBody = () => body(f => fs.readFileSync(path.join(SITE, 'data', f), 'utf8'));
function unpack(p, s) {s = s.map(q => Uint8Array.from(q)); /* the decoder writes over the end of a Buffer */ const v = new Uint8Array(p.v*16), w = new Uint8Array(p.v*8), f = [p.f, p.f1].map(n => new Uint32Array(n)); D.decodeVertexBuffer(v, p.v, 16, s[0]); D.decodeVertexBuffer(w, p.v, 8, s[1]); f.forEach((q, i) => {if (q.length) D.decodeIndexBuffer(new Uint8Array(q.buffer), q.length, 4, s[2 + i]);}); return {v, w, f};}
function mark({v, w, f}) { // of the opened shape: the packing may differ, and it may turn a triangle to begin from another corner
  const h = createHash('sha1').update(v).update(w); for (const q of f) {const t = q.slice(); for (let i = 0; i < t.length; i += 3) {const [a, b, c] = q.subarray(i, i + 3); if (b < a && b < c) t.set([b, c, a], i); else if (c < a && c < b) t.set([c, a, b], i);} h.update(new Uint8Array(t.buffer)).update('|');} return h.digest('hex').slice(0, 16);
}
const shape = (B, p) => mark(unpack(p, B.cut(p))), text = p => Object.fromEntries(Object.entries(p).filter(([k]) => !PLACE.has(k)));
const open = z => unpack(z, z.data.map(q => Buffer.from(q, 'base64')));
/* 'tehty': the site already has the change, 'pohja': the site is as it was before the change, otherwise what is in the way */
function state(B, z) {
  const p = B.part(z.id), c = p ? B.near(p) : [], has = !(z.kosketukset || []).some(q => !c.some(o => o[0] === q[0])) && !(z.irti || []).some(k => c.some(o => o[0] === k)); if (!p) return z.uusi ? 'pohja' : 'osaa ei enää ole';
  const now = z.data ? shape(B, p) : null, after = z.data ? mark(open(z)) : null, T = Object.keys(z.tiedot), done = now === after && T.every(k => same(p[k] ?? null, z.tiedot[k])); if (done && has) return 'tehty';
  if (z.uusi) return 'samalla tunnuksella on jo toinen osa'; if (now !== after && now !== z.pohja.muoto) return 'joku muu on muuttanut saman osan muotoa'; const k = T.find(k => !same(p[k] ?? null, z.tiedot[k]) && !same(p[k] ?? null, z.pohja.tiedot[k])); return k ? `joku muu on muuttanut saman osan kohtaa ${k}` : 'pohja';
}

// how far the points of a part went: [the farthest, how much the shape itself changed], mm; null if the points are not the same ones
function moved(sc, a, b) {
  if (a.v.length !== b.v.length || !same([...a.f[0]], [...b.f[0]])) return null; const n = a.v.length/16, p = new Uint16Array(a.v.buffer), q = new Uint16Array(b.v.buffer), k = sc/65535, mid = [0, 0, 0]; let far = 0, own = 0;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) mid[c] += (q[i*8+c] - p[i*8+c])*k/n; for (let i = 0; i < n; i++) {const d = [0, 1, 2].map(c => (q[i*8+c] - p[i*8+c])*k); far = Math.max(far, Math.hypot(...d)); own = Math.max(own, Math.hypot(...d.map((x, c) => x - mid[c])));} return [far, own].map(x => Math.round(x*100)/100);
}

function tee() {
  let ref; try {ref = String(git('merge-base', BASE, 'HEAD')).trim();} catch {stop(`Pohjaa ${BASE} ei löydy. Hae se (git fetch) tai anna toinen valinnalla --pohja.`);}
  const old = body(f => String(git('show', `${ref}:site/data/${f}`))), now = siteBody(), {parts:p0, chunks:c0, ...h0} = old.m, {parts:p1, chunks:c1, ...h1} = now.m;
  const pairs = B => new Set(B.m.parts.flatMap(p => B.near(p).flatMap(([k]) => [p.id + ' ' + k, k + ' ' + p.id]))), on = new Map([[old, pairs(old)], [now, pairs(now)]]), touch = (B, a, b) => on.get(B).has(a + ' ' + b); // some contacts are in the list of one part only: a pair is what counts
  const late = files().filter(z => state(now, z) === 'pohja'); if (late.length) stop(`Kansion muutokset osia ei ole koottu sivustoon: ${late.map(z => z.id).join(', ')}. Aja ensin kokoa.`);
  if (!same(h0, h1)) stop('osat.json:n yhteiset tiedot muuttuivat. Tällaisesta muutoksesta sovitaan issuessa.'); if (p0.some((p, i) => p1[i]?.id !== p.id)) stop('Osia on poistettu tai niiden järjestys on muuttunut. Uudet osat lisätään vain loppuun.');
  const out = new Map(), added = [], gone = [];
  for (const p of p1) {
    if (!/^[\w-]+$/.test(p.id)) stop(`${p.id}: tunnuksessa saa olla vain kirjaimia a–z, numeroita ja merkkejä _ ja -`);
    const q = old.part(p.id), z = {muoto:1, id:p.id, nimi:[p.n, p.e].filter(Boolean).join(' '), uusi:!q, pohja:{tiedot:{}}, tiedot:{}}, s = now.cut(p), t0 = q ? text(q) : {}, t1 = text(p); let any = !q;
    if (q && q.g !== p.g) stop(`${p.id}: osa on siirretty toiseen muototiedostoon`);
    for (const k of new Set([...Object.keys(t0), ...Object.keys(t1)])) if (!same(t0[k], t1[k])) {if (q) z.pohja.tiedot[k] = t0[k] ?? null; z.tiedot[k] = t1[k] ?? null; any = true;}
    if (!q || !same(q.b, p.b) || !old.cut(q).every((x, i) => x.equals(s[i]))) {const A1 = unpack(p, s), B1 = q && unpack(q, old.cut(q)), a = mark(A1), b = q && mark(B1); if (a !== b) {if (q) {z.pohja.muoto = b; z.siirto = moved(now.m.sc, B1, A1);} Object.assign(z, {v:p.v, f:p.f, f1:p.f1, data:s.map(x => x.toString('base64'))}); any = true;}}
    if (p.id === 'FMA7163' && z.data && p.v !== q.v) stop('Ihon pisteiden määrä muuttui. Muut tiedostot viittaavat ihon pisteisiin, joten tästä sovitaan issuessa.');
    const c = q ? old.near(q) : [], d = now.near(p); for (const x of c) if (!touch(now, p.id, x[0])) gone.push([p.id, x]); for (const x of d) if (c.some(y => y[0] === x[0]) ? !c.some(y => same(x, y)) : !touch(old, p.id, x[0])) added.push([p.id, x]);
    if (any) out.set(p.id, z);
  }
  // a contact belongs to two parts: it goes to the file of the one that changed, so that the other needs no file of its own
  const of = (id, to) => out.has(id) ? [out.get(id), to] : out.has(to) ? [out.get(to), id] : stop(`${id}: vain kosketus osaan ${to} muuttui. Tästä sovitaan issuessa.`);
  for (const [id, [to, ...x]] of added) {const [z, k] = of(id, to), L = z.kosketukset ||= []; if (!L.some(q => q[0] === k)) L.push([k, ...x]);} for (const [id, [to]] of gone) {const [z, k] = of(id, to), L = z.irti ||= []; if (!L.includes(k)) L.push(k);}
  if (!out.size) {console.log('Yksikään osa ei eroa pohjasta.'); return;}
  // parts that wait in the folder from before stay as they are, unless they were changed again
  const key = z => JSON.stringify([z.uusi, z.pohja, z.tiedot, z.data ? mark(open(z)) : null, z.kosketukset || [], z.irti || []]), kept = files().filter(z => out.has(z.id) && key(out.get(z.id)) === key(z)); for (const z of kept) out.delete(z.id); if (kept.length) console.log(`Ennallaan ${kept.length} osaa, jotka olivat kansiossa jo valmiiksi.`);
  fs.mkdirSync(OUT, {recursive:true}); for (const z of out.values()) fs.writeFileSync(path.join(OUT, z.id + '.json'), JSON.stringify(z, null, 1) + '\n');
  const MADE = [...c1.map(c => path.basename(c.f, '.bin') + '.muoto.json'), 'osat.json', 'alku.muoto.json', 'leikkaus.muoto.json', 'nakyvat.json', 'syva.muoto.json']; for (const f of MADE) fs.writeFileSync(path.join(SITE, 'data', f), git('show', `${ref}:site/data/${f}`)); marks();
  const rest = String(git('diff', '--name-only', ref, '--', 'site/data')).split('\n').filter(f => f.endsWith('.muoto.json')); if (rest.length) console.log(`Huom: nämä eivät mahdu osien tiedostoihin, ja niistä sovitaan issuessa: ${rest.join(', ')}`);
  lista([...out.values()]); console.log(`\nIsot muototiedostot palautettiin pohjaan. Saat muutoksen takaisin näkyviin komennolla: node tyokalut/osamuutos.mjs kokoa`);
}
function apart(L) { // contacts that are no more, both ways
  const F = path.join(SITE, 'data', 'osat.json'), m = JSON.parse(fs.readFileSync(F, 'utf8')), num = new Map(m.parts.map((p, i) => [p.id, i])); let n = 0; for (const z of L) for (const k of z.irti || []) for (const [a, b] of [[z.id, k], [k, z.id]]) {const p = m.parts[num.get(a)]; if (p?.c) {const c = p.c.filter(q => q[0] !== num.get(b)); n += p.c.length - c.length; p.c = c;}}
  if (n) {const {parts, ...h} = m; fs.writeFileSync(F, JSON.stringify(h).slice(0, -1) + ',"parts":[\n' + parts.map(x => JSON.stringify(x)).join(',\n') + '\n]}');}
}
function deep(B, L) { // which points nothing sees at rest: a changed part takes the answer of its nearest old point, a new part has none
  if (!fs.existsSync(path.join(SITE, 'data', 'syva.muoto.json'))) return; // an older version put together for comparison; testit/data.mjs sees to it that the site has the file
  const S = syva.read(SITE), m = JSON.parse(fs.readFileSync(path.join(SITE, 'data', 'osat.json'), 'utf8')), at = v => {const q = new Uint16Array(v.buffer), x = new Float64Array(v.length/16*3); for (let i = 0; i < x.length/3; i++) for (let c = 0; c < 3; c++) x[i*3+c] = q[i*8+c]; return x;}, now = new Map(L.filter(z => z.data).map(z => [z.id, z]));
  syva.write(SITE, m.parts.map((p, k) => {const z = now.get(p.id), o = B.part(p.id), s = S[k]; if (!z) return s?.length === p.v ? s : new Uint8Array(p.v); return o && s?.length === o.v ? syva.carry(s, at(unpack(o, B.cut(o)).v), at(open(z).v)) : new Uint8Array(p.v);}));
}
function marks() {execFileSync('python3', [path.join(ROOT, 'tyokalut', 'leima.py'), SITE], {stdio:'ignore'});}
function kokoa() {
  const L = files(), B = siteBody(), S = L.map(z => [z, state(B, z)]), bad = S.filter(([, s]) => s !== 'tehty' && s !== 'pohja'); if (bad.length) stop(`RISTIRIITA, sivustoa ei muutettu:\n  ${bad.map(([z, s]) => `${z.id} ${z.nimi}: ${s}`).join('\n  ')}`);
  const todo = S.filter(([, s]) => s === 'pohja').map(([z]) => z); if (todo.length) {
    const W = fs.mkdtempSync(path.join(os.tmpdir(), 'osat-')); try {
      for (const z of todo) {const p = B.part(z.id), {v, w, f} = z.data ? open(z) : unpack(p, B.cut(p)); fs.writeFileSync(path.join(W, z.id + '.json'), JSON.stringify({id:z.id, V:Array((z.v ?? p.v)*3).fill(0), raw:[...v], W:[...w], F:[...f[0]], F1:[...f[1]], jarj:1, virhe:[0, 0], t:z.tiedot, c:z.kosketukset}));} // jarj: the points and triangles stay as they are
      const npm = process.env.KIRJASTOT ? path.dirname(path.resolve(process.env.KIRJASTOT)) : ROOT; execFileSync(process.execPath, [path.join(ROOT, 'tyokalut', 'sukuelimet', 'asenna.mjs'), SITE, W], {stdio:'inherit', env:{...process.env, ATLAS_NPM:npm}}); apart(todo); deep(B, todo); marks();
    } finally {fs.rmSync(W, {recursive:true});}
    const N = siteBody(), off = L.filter(z => state(N, z) !== 'tehty'); if (off.length) stop(`Kokoaminen epäonnistui: ${off.map(z => `${z.id} (${state(N, z)})`).join(', ')}`);
  }
  if (A.includes('--poista')) for (const z of L) fs.rmSync(path.join(OUT, z.id + '.json')); console.log(`Koottu ${todo.length} osaa, ${L.length - todo.length} oli jo paikallaan.`);
}
function lista(L = files()) {
  console.log('| Osa | Muutos | Pisteet siirtyvät enintään | Kolmioita | Muuttuneet tiedot |\n|---|---|---|---|---|'); for (const z of L) console.log(`| ${z.nimi} (${z.id}) | ${z.uusi ? 'uusi osa' : !z.data ? 'vain tiedot' : z.siirto && z.siirto[1] < .3 ? 'siirto, muoto ennallaan' : 'muoto'} | ${z.siirto ? String(z.siirto[0]).replace('.', ',') + ' mm' : z.data && !z.uusi ? 'ei verrattavissa' : ''} | ${z.data ? z.f/3 : ''} | ${z.uusi ? '' : Object.keys(z.tiedot).join(', ')} |`);
}
({tee, kokoa, lista:() => lista()})[A[0]]?.() ?? (['tee', 'kokoa', 'lista'].includes(A[0]) || stop('Anna komento: tee, kokoa tai lista'));

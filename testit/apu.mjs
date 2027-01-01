// Shared by the tests: where the site is, the decoded body, and the comparison with the approved level.
// A level only gets stricter: --paivita keeps the better of the old and the new value, and takes a worse one only with --pakota.
import fs from 'node:fs'; import path from 'node:path'; import {pathToFileURL} from 'node:url'; import {gunzipSync} from 'node:zlib'; import {execFileSync} from 'node:child_process';
const A = process.argv.slice(2); export const has = k => A.includes(k), opt = (k, d) => {const e = A.find(a => a.startsWith(k + '=')); if (e) return e.slice(k.length + 1); const i = A.indexOf(k); return i >= 0 && A[i+1] !== undefined && !A[i+1].startsWith('--') ? A[i+1] : d;};
export const SITE = path.resolve(opt('--sivusto', path.join(import.meta.dirname, '..', 'site'))), json = f => JSON.parse(fs.readFileSync(path.join(SITE, 'data', f + '.json'))), text = f => fs.readFileSync(path.join(SITE, f), 'utf8'), load = f => import(pathToFileURL(path.join(SITE, f)).href);
/* Injuries and diseases are off the page (VAIVAT in site/index.html): what only they need is not tested while they are. When the page shows them again, the tests come back by themselves; VAIVAT=1 node testit/… runs them before that. */
export const VAIVAT = process.env.VAIVAT === '1' || !/\bVAIVAT = window\.VAIVAT === true;/.test(text('index.html'));
export const bytes = f => gunzipSync(Buffer.from(json(f + '.muoto').data, 'base64'));

export const GENITAL = /penis|testis|scrotum|foreskin|spermatic|epididymis|pampiniform|cremaster|cavernosus|spongiosus|perine|urethra|suspensory ligament of/i; // by the English name: left out of pictures of an area and of kolot.mjs

/* every part as millimetres (z up), triangles and bone weights. The decoder is the one the page itself falls back on. */
export async function parts(only = () => true) {
  const m = json('osat'), {MeshoptDecoder:D} = await load('meshopt-varalla.js'); await D.ready; const B = [], bad = [];
  const P = m.parts.map((p, k) => {
    const o = {...p, k}; if (!only(p)) return o; const g = B[p.g] ||= bytes(path.basename(m.chunks[p.g].f, '.bin')); let at = p.o; const cut = i => g.subarray(at, at += p.b[i]);
    try {
      const v = new Uint8Array(p.v*16), w = new Uint8Array(p.v*8), f = new Uint32Array(p.f), n = new Uint32Array(p.f1); D.decodeVertexBuffer(v, p.v, 16, cut(0)); D.decodeVertexBuffer(w, p.v, 8, cut(1)); D.decodeIndexBuffer(new Uint8Array(f.buffer), p.f, 4, cut(2)); if (p.f1) D.decodeIndexBuffer(new Uint8Array(n.buffer), p.f1, 4, cut(3));
      const u = new Uint16Array(v.buffer), x = new Float64Array(p.v*3); for (let i = 0; i < p.v; i++) for (let c = 0; c < 3; c++) x[i*3+c] = u[i*8+c]/65535*m.sc + m.lo[c]; for (const L of [f, n]) for (const i of L) if (i >= p.v) throw Error('kolmio osoittaa pisteeseen, jota ei ole');
      Object.assign(o, {u, x, w, tri:f, tri1:n});
    } catch (e) {bad.push(`${p.id} (${p.n}): muoto ei aukea: ${e.message}`);} return o;
  }); return {P, bad, m};
}

/* the model before: a folder, or a version in git put into the folder tmp, with the parts that wait in its muutokset/ (they are on the page too) */
export function before(base, tmp) {
  if (fs.existsSync(path.join(base, 'data', 'osat.json'))) return base; const repo = path.join(import.meta.dirname, '..'), tar = path.join(tmp, 'site.tar'), site = path.join(tmp, 'site'), wait = path.join(tmp, 'muutokset'); execFileSync('git', ['-C', repo, 'archive', '-o', tar, base, 'site', 'muutokset']); execFileSync('tar', ['-xf', tar, '-C', tmp]);
  if (fs.readdirSync(wait).some(f => f.endsWith('.json'))) execFileSync(process.execPath, [path.join(repo, 'tyokalut', 'osamuutos.mjs'), 'kokoa', '--sivusto', site, '--kansio', wait], {stdio:['ignore', 'ignore', 'inherit']}); return site;
}

/* got: {thing: {measure: number}}; RULE: {measure: {raja: general limit, beyond it a reason is needed in viat.json, uusi: limit for a thing without an approved value, if not the same, vara: tolerance to the approved value, yks, nimi, alas: a small value is the bad one}} */
export function judge(name, got, RULE, bad, note = {}) {
  const F = path.join(import.meta.dirname, 'taso', name + '.json'), V = path.join(import.meta.dirname, 'viat.json'), old = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {}, faults = fs.existsSync(V) ? JSON.parse(fs.readFileSync(V)) : {}, mine = faults[name] ||= [], force = has('--pakota'), save = has('--paivita');
  const r = v => Math.round(v*100)/100, over = (k, a, b, e = 0) => RULE[k].alas ? a < b - e - 1e-9 : a > b + e + 1e-9, say = (t, k) => `${t}: ${RULE[k].nimi}`, out = {}, worse = [], used = new Set(); let better = 0, n = 0;
  const known = (t, k) => {const i = mine.findIndex(f => new RegExp(f.kohde).test(t + '|' + k)); if (i >= 0) used.add(i); return i >= 0;}, U = k => RULE[k].yks ? ' ' + RULE[k].yks : '';
  for (const t of new Set([...Object.keys(old), ...Object.keys(got)])) for (const k of new Set([...Object.keys(old[t] || {}), ...Object.keys(got[t] || {})])) {
    if (!RULE[k]) continue; const a = got[t]?.[k] === undefined ? undefined : r(got[t][k]), b = old[t]?.[k], R = RULE[k]; const keep = v => {(out[t] ||= {})[k] = v;}; n++;
    if (a === undefined && R.ohi) {keep(b); continue;} // not measured this time: the approved value stays
    if (a === undefined) {if (R.saa_kadota) {better++; continue;} worse.push(`${say(t, k)} puuttuu mittauksesta (ennen ${b}${U(k)})`); if (!force) keep(b); continue;}
    if (!Number.isFinite(a)) {worse.push(`${say(t, k)} ei ole luku`); if (b !== undefined) keep(b); continue;}
    const x = note[t]?.[k] ? `, ${note[t][k]}` : '';
    if (b === undefined) {const lim = R.uusi ?? R.raja; if (over(k, a, lim)) {worse.push(`${say(t, k)} ${a}${U(k)}, raja ${lim}${x}`); if (force) keep(a);} else keep(a); continue;}
    if (over(k, a, b, R.vara)) {worse.push(`${say(t, k)} ${a}${U(k)}, hyväksytty ${b} (vara ${R.vara})${x}`); keep(force ? a : b);} else {if (over(k, b, a)) better++; keep(over(k, a, b) ? b : a);}
  }
  const L = save ? out : old, nude = []; for (const t in L) for (const k in L[t]) if (RULE[k] && over(k, L[t][k], RULE[k].raja) && !known(t, k)) nude.push([t, k, L[t][k]]);
  if (save) {
    const why = opt('--syy'); if (force && why) for (const [t, k] of nude.splice(0)) {mine.push({laji:'vika', kohde:'^' + (t + '|' + k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', syy:why}); used.add(mine.length - 1);}
    fs.mkdirSync(path.dirname(F), {recursive:true}); fs.writeFileSync(F, '{\n' + Object.keys(out).sort((a, b) => a.localeCompare(b, 'fi')).map(t => `${JSON.stringify(t)}:${JSON.stringify(out[t])}`).join(',\n') + '\n}\n'); fs.writeFileSync(V, JSON.stringify(faults, null, 1) + '\n');
    console.log(`Taso tallennettu: ${path.relative(process.cwd(), F)}. Parantui ${better}.`); if (worse.length) console.log(`${force ? 'Hyväksyttiin huonompi arvo' : 'EI hyväksytty huonompaa arvoa (vaatii --pakota)'}, ${worse.length} kpl:\n  ${worse.join('\n  ')}`);
  }
  for (const [t, k, v] of nude) bad.push(`${say(t, k)} ${v}${U(k)} on yli yleisen rajan ${RULE[k].raja}, eikä syytä ole tiedostossa viat.json`);
  if (!(save && force)) bad.push(...worse); const gone = mine.filter((_, i) => !used.has(i)); if (gone.length) console.log(`Vika on korjattu, poista se tiedostosta viat.json: ${gone.map(f => f.kohde).join(', ')}`);
  return {n, better, faults:`tunnettuja vikoja ${mine.filter((f, i) => used.has(i) && f.laji !== 'luonnollinen').length}, luonnollisia poikkeuksia ${mine.filter((f, i) => used.has(i) && f.laji === 'luonnollinen').length}`};
}
export function finish(bad, line, max = +opt('--rivit', 60)) {const s = `${(performance.now()/1000).toFixed(1)} s`; if (bad.length) {console.error(`HYLÄTTY, ${bad.length} vikaa (${s})\n  ` + bad.slice(0, max).join('\n  ') + (bad.length > max ? `\n  … ja ${bad.length - max} muuta` : '')); process.exit(1);} console.log(`Kunnossa: ${line} (${s})`); process.exit(0);}

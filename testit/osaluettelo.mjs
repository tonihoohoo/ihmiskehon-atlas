// Every part of the model layer by layer, and has it been looked at (issues 182 and 239). The list itself comes from the model, so no part can be forgotten; tarkistus.json holds only what somebody has found out.
// tarkistamatta: nobody has looked at it in its present shape  kunnossa: the tests pass and it has been looked at alone and with its neighbours  korjattava: a test or a person found a fault  odottaa: somebody else is reshaping it
// Each mark belongs to one shape (jalki, a print of the corners and triangles). When the shape changes, the part is tarkistamatta again, and the old mark is told as a hint.
// Without choices, as in the CI: is every part in a layer and the file sound; nothing is measured. The other commands measure first (about a minute, kept in the temporary folder until the model or the tests change).
// node testit/osaluettelo.mjs [--sivusto kansio]
//   --mittaa | --kerros 2 [--tila korjattava] [--alue polvi] [--rivit 60]   the numbers of each layer | the parts of one
//   --valmis 2                                                             fails until every part of the layer is kunnossa
//   --ulos luettelo.md                                                     the whole list as a file
//   --kunnossa "Haima; FMA7204" | "arkki:3" [--paitsi "…"] --naytto "what was seen" [--luonnollinen "why a sharp edge or a gap belongs there"]
//   --korjattava "…" --syy "…" [--issue 230]   --odottaa "…" --syy "…" [--issue 210]   --avaa "…"
// Parts are named by id or by the whole name, a regular expression, with or without the side: "Haima", "Kylkiluu.* L". A semicolon parts them. arkki:3 is the third sheet of tarkistuskuvat.mjs.
import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {execFile} from 'node:child_process'; import {promisify} from 'node:util';
import {SITE, parts, finish, has, opt} from './apu.mjs';
export const LAYER = {bone:1, tooth:1, cart:2, lig:2, muscle:3, nerve:4, sense:4, digest:5, resp:5, heart:5, uro:5, endo:5, artery:6, vein:6, nervep:7, lymf:7, fat:9, skin:9}, SHEETS = path.join(os.tmpdir(), 'atlas-tarkistuskuvat'); // 8 is the movement: it has no parts of its own
const TITLE = {1:'Luut ja hampaat', 2:'Rustot ja nivelsiteet', 3:'Lihakset ja jänteet', 4:'Aivot ja aistit', 5:'Sisäelimet', 6:'Valtimot ja laskimot', 7:'Hermot ja imukudos', 9:'Rasva ja iho'}, STATES = ['tarkistamatta', 'korjattava', 'odottaa', 'kunnossa'];
const HERE = import.meta.dirname, F = path.join(HERE, 'tarkistus.json'), run = promisify(execFile), read = f => JSON.parse(fs.readFileSync(f)), TREE = new Set(['artery', 'vein', 'nervep', 'lymf']);
export const name = p => p.n + (p.e ? ' ' + p.e : ''), print = p => {const q = new Uint16Array(p.v*3); for (let i = 0; i < p.v; i++) for (let c = 0; c < 3; c++) q[i*3+c] = p.u[i*8+c]; return crypto.createHash('sha1').update(q).update(new Uint8Array(p.tri.buffer)).digest('hex').slice(0, 10);};
export const area = p => {let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.x.length; i++) {const c = i%3; a[c] = Math.min(a[c], p.x[i]); b[c] = Math.max(b[c], p.x[i]);} const z = (a[2] + b[2])/2, x = Math.abs(a[0] + b[0])/2; return z > 1440 ? 'pää' : x > 150 && z > 700 ? 'yläraaja' : z > 1300 ? 'kaula ja hartia' : z > 1110 ? 'rinta' : z > 930 ? 'vatsa ja selkä' : z > 790 ? 'lantio' : z > 520 ? 'reisi' : z > 390 ? 'polvi' : 'sääri ja jalkaterä';}; // the limits of kerros.mjs, by the middle of the part

/* ---------- what the tests know of each part: {id: [{avain, teksti, muoto}]}. muoto: from muoto.mjs, may be explained here; the others in kerros-luonnolliset.json and viat.json ---------- */
const TESTS = ['muoto', 'kerros', 'naapurit', 'raot', 'puolet', 'rakenne'];
async function measure(P) {
  const h = crypto.createHash('sha1'); for (const p of P) h.update(p.id + p.jalki); for (const f of [...TESTS.map(t => t + '.mjs'), 'apu.mjs', 'viat.json', 'kerros-luonnolliset.json', 'kerros-suonet.json', ...TESTS.map(t => `taso/${t}.json`), 'taso/koot.json']) h.update(fs.readFileSync(path.join(HERE, f))); h.update(fs.readFileSync(path.join(SITE, 'data', 'kiinnitykset.muoto.json')));
  const file = path.join(os.tmpdir(), `atlas-mitat-${h.digest('hex').slice(0, 12)}.json`); if (fs.existsSync(file)) return read(file);
  console.log('Mitataan malli, noin minuutti …'); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-mitat-')), a = path.join(tmp, 'muoto.json'), b = path.join(tmp, 'kerros.json'), extra = {muoto:['--ulos', a], kerros:['--luettelo', b]}, failed = [];
  await Promise.all(TESTS.map(t => run(process.execPath, [path.join(HERE, t + '.mjs'), '--sivusto', SITE, ...extra[t] || []], {maxBuffer:1e8}).catch(e => {failed.push(`${t}.mjs: ${String(e.stderr || e.message).split('\n').slice(0, 4).join(' ')}`);})));
  if (!fs.existsSync(a) || !fs.existsSync(b)) finish(['mittaus ei onnistunut', ...failed]);
  const {got, note} = read(a), out = {}, by = new Map(P.map(p => [p.id, p])), mm = v => v.toFixed(1).replace('.', ','), put = (id, avain, teksti, muoto) => {if (by.has(id)) (out[id] ||= []).push({avain, teksti, muoto});};
  for (const k in got) {const g = got[k], p = by.get(k); if (p && g.repeama > 60 && !TREE.has(p.s)) put(k, 'repeama', `teräviä särmiä ${Math.round(g.repeama)} mm${note[k].repeama.slice(name(p).length)}`, true); if (p && g.reuna > 12) put(k, 'reuna', `sahalaitainen reuna, ${g.reuna} hammasta${note[k].reuna.slice(name(p).length)}`, true); // the same limits as in the last line of muoto.mjs
    if (g.kiinnitys > 2) for (const id of k.split('|')[2].split('+')) put(id, 'kiinnitys|' + k, `${mm(g.kiinnitys)} mm irti kiinnityskohdastaan: ${note[k].kiinnitys.split(' | ')[1]}`, true);}
  for (const o of read(b)) if (!o.syy && !(o.lepo >= 0)) for (const id of o.idt) if (LAYER[by.get(id).s] === o.kerros) put(id, `${o.laji}|${o.idt.join('|')}|${o.kohta}`, `${{pari:'sisäkkäin', irti:'pää irti', tylppa:'tylppä pää', siirtyma:'jatkos sivussa', vieras:'jatkuu väärään osaan', lahto:'lähtö puuttuu', side:'siteen pää irti'}[o.laji] || o.laji}${o.mm ? ' ' + mm(o.mm) + ' mm' : ''}: ${o.idt.length > 1 ? name(by.get(o.idt.find(i => i !== id))) : o.toinen || ''} (${o.kohta.join(', ')})`); // a contact belongs to the outer layer
  const V = read(path.join(HERE, 'viat.json')); for (const t of ['puolet', 'raot', 'rakenne']) {const T = read(path.join(HERE, 'taso', t + '.json')); for (const f of V[t]) if (f.laji === 'vika' && f.kohde.startsWith('^')) for (const k in T) for (const m in T[k]) if (new RegExp(f.kohde).test(k + '|' + m)) for (const id of k.split('|').map(s => s.split(' ')[0])) put(id, `${t}|${k}|${m}`, `${{puolet:'puoliero', raot:'rako', rakenne:'rakenne'}[t]} (${m} ${String(T[k][m]).replace('.', ',')}): ${f.syy}`);}
  const all = {loydot:out, failed}; if (!failed.length) fs.writeFileSync(file, JSON.stringify(all)); fs.rmSync(tmp, {recursive:true, force:true}); return all;
}

/* ---------- the list ---------- */
export async function list(test = true) {
  const {P, bad} = await parts(), S = fs.existsSync(F) ? read(F) : {}; for (const p of P) if (p.tri) p.jalki = print(p); const M = test ? await measure(P.filter(p => p.tri)) : {loydot:{}, failed:[]};
  for (const p of P) {if (!p.tri) continue; const e = S[p.id], mine = e?.jalki === p.jalki; p.kerros = LAYER[p.s]; p.loydot = M.loydot[p.id] || []; p.auki = p.loydot.filter(l => !(mine && l.muoto && e.luonnolliset?.includes(l.avain))); // the fault is told also when the part waits
    p.tila = mine && e.tila !== 'kunnossa' ? e.tila : p.auki.length ? 'korjattava' : mine ? 'kunnossa' : 'tarkistamatta'; p.merkinta = e; p.huom = [e && !mine ? `muoto on muuttunut, ennen: ${e.tila}${e.syy ? ', ' + e.syy : ''}` : e?.syy || (p.tila === 'kunnossa' ? e.naytto : ''), e?.issue ? '#' + e.issue : '', ...p.auki.map(l => l.teksti)].filter(Boolean);}
  return {P, S, bad, failed:M.failed};
}
export function pick(P, what) {const out = new Set(); for (let w of what.split(';').map(v => v.trim()).filter(Boolean)) {let L; if (w.startsWith('arkki:')) {const f = path.join(SHEETS, 'arkit.json'), ids = fs.existsSync(f) && read(f)[w.slice(6)]; L = ids ? P.filter(p => ids[p.id]) : [];} else {const r = new RegExp(`^(?:${w})$`, 'i'); L = P.filter(p => p.id === w); if (!L.length) L = P.filter(p => r.test(p.n) || r.test(name(p)));} if (!L.length) finish([`osaa ei löydy: ${w}`]); for (const p of L) out.add(p);} return [...out];}
const save = S => fs.writeFileSync(F, '{\n' + Object.keys(S).sort().map(k => `${JSON.stringify(k)}:${JSON.stringify(S[k])}`).join(',\n') + '\n}\n');

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const MARK = ['kunnossa', 'korjattava', 'odottaa', 'avaa'].filter(t => opt('--' + t)), K = +opt('--kerros', 0), V = +opt('--valmis', 0), OUT = opt('--ulos'), test = MARK[0] === 'kunnossa' || !!(K || V || OUT) || has('--mittaa'), {P, S, bad, failed} = await list(test);
  if (MARK.length > 1) finish(['yksi merkintä kerrallaan']); for (const k of [K, V]) if (k && !TITLE[k]) finish([`kerroksessa ${k} ei ole osia`]);
  const by = new Map(P.map(p => [p.id, p])); for (const p of P) if (!LAYER[p.s]) bad.push(`${p.id} ${name(p)}: osa ei kuulu mihinkään kerrokseen (${p.s})`);
  for (const id in S) {const e = S[id], say = t => bad.push(`tarkistus.json, ${id}${by.has(id) ? ' ' + name(by.get(id)) : ''}: ${t}`); if (!by.has(id)) say('osaa ei ole mallissa'); if (!STATES.includes(e.tila) || e.tila === 'tarkistamatta') say(`tuntematon tila ${e.tila}`); if (!/^[0-9a-f]{10}$/.test(e.jalki || '')) say('muodon jälki puuttuu'); if (!/^\d{4}-\d\d-\d\d$/.test(e.pvm || '')) say('päivä puuttuu'); if (e.tila === 'kunnossa' ? !e.naytto : !e.syy) say(e.tila === 'kunnossa' ? 'näyttö puuttuu' : 'syy puuttuu'); if (e.luonnolliset && !e.syy) say('luonnollisen kohdan syy puuttuu');}
  if (MARK.length) {
    if (bad.length) finish(bad); const t = MARK[0], not = new Set(opt('--paitsi') ? pick(P, opt('--paitsi')).map(p => p.id) : []), L = pick(P, opt('--' + t)).filter(p => !not.has(p.id)), pvm = new Date().toISOString().slice(0, 10), why = opt('--syy'), seen = opt('--naytto'), nat = opt('--luonnollinen'), issue = +opt('--issue', 0), no = [];
    if (t === 'kunnossa') {
      if (!seen) finish(['--kunnossa tarvitsee näytön: --naytto "mitä kuvasta katsottiin"']); if (failed.length) finish(['testit eivät mene läpi, joten mitään ei merkitä kunnossa olevaksi', ...failed]);
      const f = path.join(SHEETS, 'arkit.json'), shot = Object.assign({}, ...Object.values(fs.existsSync(f) ? read(f) : {}));
      for (const p of L) {if (p.kerros < 9 && shot[p.id] !== p.jalki) no.push(`${name(p)}: tästä muodosta ei ole kuvaa, aja tarkistuskuvat.mjs`); const rest = p.loydot.filter(l => !l.muoto || !nat); if (rest.length) no.push(`${name(p)}: ${rest.map(l => l.teksti).join('; ')}`);}
      if (no.length) finish([...no, 'Mitään ei merkitty. Korjaa kohdat, jätä osat pois (--paitsi) tai kirjaa syy: särmä, reuna ja kiinnitys --luonnollinen "…", muut tiedostoihin kerros-luonnolliset.json ja viat.json']);
    } else if (t !== 'avaa' && !why) finish([`--${t} tarvitsee syyn: --syy "…"`]);
    for (const p of L) {if (t === 'avaa') {delete S[p.id]; continue;} S[p.id] = {tila:t, jalki:p.jalki, pvm, ...(t === 'kunnossa' ? {naytto:seen, ...(p.loydot.length ? {luonnolliset:p.loydot.map(l => l.avain), syy:nat} : {})} : {syy:why}), ...(issue ? {issue} : {})};}
    save(S); finish([], `${L.length} osaa: ${t === 'avaa' ? 'merkintä poistettu' : t}. ${L.slice(0, 40).map(name).join('; ')}${L.length > 40 ? ' …' : ''}`);
  }
  if (bad.length) finish(bad); const num = L => STATES.map(t => `${t} ${L.filter(p => p.tila === t).length}`).join(', '), of = k => P.filter(p => p.kerros === k), done = L => L.every(p => p.tila === 'kunnossa'), order = L => [...L].sort((a, b) => STATES.indexOf(a.tila) - STATES.indexOf(b.tila) || a.n.localeCompare(b.n, 'fi') || a.e.localeCompare(b.e)), shown = new Set(order(P).filter(p => !opt('--tila') || p.tila === opt('--tila')).filter(p => !opt('--alue') || area(p) === opt('--alue')));
  if (failed.length) console.log(`HUOM: testi ei mene läpi: ${failed.join(' | ')}`);
  if (test) for (const k of Object.keys(TITLE).map(Number)) console.log(`${k}. ${TITLE[k]}: ${of(k).length} osaa, ${num(of(k))}`);
  if (K) {const L = order(of(K)).filter(p => shown.has(p)), n = +opt('--rivit', 60); for (const p of L.slice(0, n)) console.log(`  ${p.tila.padEnd(13)} ${name(p)}  ${p.id}  (${area(p)})${p.huom.length ? '  ' + p.huom.slice(0, 3).join('; ') + (p.huom.length > 3 ? ` … ja ${p.huom.length - 3} muuta` : '') : ''}`); console.log(`  yhteensä ${L.length}`);}
  if (OUT) {const cell = s => String(s).replaceAll('|', '\\|'), H = ['# Mallin osat ja niiden tarkistus', '', 'Tehty komennolla `node testit/osaluettelo.mjs --ulos`. Älä muokkaa käsin.', '', '| Kerros | Osia | ' + STATES.map(t => t[0].toUpperCase() + t.slice(1)).join(' | ') + ' |', '|---|---|---|---|---|---|']; for (const k of Object.keys(TITLE).map(Number)) H.push(`| ${k}. ${TITLE[k]} | ${of(k).length} | ${STATES.map(t => of(k).filter(p => p.tila === t).length).join(' | ')} |`);
    for (const k of Object.keys(TITLE).map(Number)) {H.push('', `## ${k}. ${TITLE[k]}`, '', '| Tila | Osa | Tunnus | Alue | Huomioita |', '|---|---|---|---|---|'); for (const p of order(of(k))) H.push(`| ${p.tila} | ${cell(name(p))} | \`${p.id}\` | ${area(p)} | ${cell(p.huom.slice(0, 4).join('; '))}${p.huom.length > 4 ? ` … ja ${p.huom.length - 4} muuta` : ''} |`);} fs.writeFileSync(OUT, H.join('\n') + '\n'); console.log(`Luettelo: ${OUT}`);}
  if (V && !done(of(V))) finish([`Kerros ${V} ei ole valmis: ${num(of(V))}. Luettelo: --kerros ${V}`]);
  finish([], V ? `kerros ${V} on tarkistettu: ${num(of(V))}` : test ? `${P.length} osaa, ${num(P)}` : `${P.length} osaa kerroksissa. Merkintöjä ${Object.keys(S).length}, joista muoto on muuttunut ${P.filter(p => p.merkinta && p.merkinta.jalki !== p.jalki).length} osassa (--mittaa kertoo tilat)`);
}

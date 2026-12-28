// Muscle cards, nerve and vessel tables and search words for the parts of this folder: node tekstit.mjs <site>. A second run changes nothing.
import fs from 'node:fs'; import path from 'node:path';
const S = process.argv[2], json = (f, fn) => {const p = path.join(S, 'data', f), t = fs.readFileSync(p, 'utf8'), o = JSON.parse(t); fn(o); const u = JSON.stringify(o); if (u !== t.trimEnd()) fs.writeFileSync(p, u);}, names = new Set(JSON.parse(fs.readFileSync(path.join(S, 'data/osat.json'))).parts.map(p => p.n));
{ // texts of old parts that said what was missing
  const p = path.join(S, 'data/osat.json'), t = fs.readFileSync(p, 'utf8'), put = (u, a, b) => {if (u.includes(b)) return u; if (u.split(a).length !== 2) throw Error('teksti ei löydy: ' + a); return u.replace(a, b);}; let u = t;
  u = put(u, 'Esinahkaa ei ole vielä mallinnettu, ja sen kuvaus perustuu yleiseen anatomiatietoon.', 'Esinahka ja sen jänne ovat omia osiaan, ja niiden muoto perustuu yleiseen anatomiseen tietoon.');
  u = put(u, 'Esinahka puuttuu vielä, ja kivespussin iho on yksinkertaistettu: siinä ei ole keskisaumaa eikä poimuja.', 'Kivespussin ja siittimen iho keskisaumoineen ja poimuineen on mallinnettu alla olevien osien ympärille yleisen anatomisen tiedon mukaan.');
  if (u !== t) fs.writeFileSync(p, u);
}
const M = 'Kiveksen kohottajalihas';
json('hermotus.json', o => {
  o.h[M] = [['Nivusseudun hermot'], 'Lihasta hermottaa genitofemoraalihermon sukuelinhaara.']; o.v[M] = [['Vatsanpeitteiden valtimot'], 'Ohut haara lihakseen (a. cremasterica) puuttuu mallista.', 'z']; o.t[M] = {a:'Vatsan sisemmän vinon lihaksen alareuna ja nivusside', k:'Kiveksen ja siemennuoran kalvot'};
  if (names.has('Välilihahermo')) {
    for (const n of ['Bulbospongiosus-lihas', 'Ischiocavernosus-lihas', 'Välilihan pinnallinen poikittaislihas']) {o.h[n] = [['Välilihahermo'], '']; if (n[0] !== 'V') o.v[n] = [['Välilihavaltimo'], '', 'z'];}
    o.hy['Välilihahermo'] = o.hy['Siittimen selkähermo'] = 'Häpyhermo'; o.vy['Sisempi häpyvaltimo'] ||= 'Sisempi lonkkavaltimo haaroineen';
    for (const n of ['Välilihavaltimo', 'Alempi peräsuolivaltimo', 'Virtsaputken paisuvaisen valtimo', 'Siittimen syvä valtimo', 'Siittimen selkävaltimo']) o.vy[n] = 'Sisempi häpyvaltimo';
  }
});
json('lihastiedot.json', o => {o[M] = {alku:'Vatsan sisemmän vinon lihaksen alareuna ja nivusside', kiinnitys:'Kiveksen ja siemennuoran kalvot', hermo:'Genitofemoraalihermon sukuelinhaara (L1–L2)', toiminta:'Vetää kivestä ylöspäin ja auttaa säätelemään sen lämpötilaa'};});

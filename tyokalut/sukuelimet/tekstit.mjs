// Muscle cards, nerve and vessel tables and search words for the parts of this folder: node tekstit.mjs <site>. A second run changes nothing.
import fs from 'node:fs'; import path from 'node:path';
const S = process.argv[2], json = (f, fn) => {const p = path.join(S, 'data', f), t = fs.readFileSync(p, 'utf8'), o = JSON.parse(t); fn(o); const u = JSON.stringify(o); if (u !== t.trimEnd()) fs.writeFileSync(p, u);}, names = new Set(JSON.parse(fs.readFileSync(path.join(S, 'data/osat.json'))).parts.map(p => p.n));
const M = 'Kiveksen kohottajalihas';
json('hermotus.json', o => {
  o.h[M] = [['Nivusseudun hermot'], 'Lihasta hermottaa genitofemoraalihermon sukuelinhaara.']; o.v[M] = [['Vatsanpeitteiden valtimot'], 'Ohut haara lihakseen (a. cremasterica) puuttuu mallista.', 'z']; o.t[M] = {a:'Vatsan sisemmän vinon lihaksen alareuna ja nivusside', k:'Kiveksen ja siemennuoran kalvot'};
});
json('lihastiedot.json', o => {o[M] = {alku:'Vatsan sisemmän vinon lihaksen alareuna ja nivusside', kiinnitys:'Kiveksen ja siemennuoran kalvot', hermo:'Genitofemoraalihermon sukuelinhaara (L1–L2)', toiminta:'Vetää kivestä ylöspäin ja auttaa säätelemään sen lämpötilaa'};});

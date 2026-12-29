// Takes away the contacts the shortened branches no longer have, both ways: node kosketukset.mjs <site>
import fs from 'node:fs'; import path from 'node:path';
const F = path.join(process.argv[2], 'data/osat.json'), src = fs.readFileSync(F, 'utf8'), m = JSON.parse(src), P = m.parts, GONE = /^(M\. (transversus|obliquus \w+) abdominis|Mm\. intercostales|Colon|T(a)?eni)/;
const at = c => Array.isArray(c) ? c[0] : c; let n = 0;
for (const id of ['Z5bfb8', 'Za82db']) {const me = P.findIndex(p => p.id === id); for (const k of P[me].c.map(at).filter(k => GONE.test(P[k].l))) {P[me].c = P[me].c.filter(c => at(c) !== k); P[k].c = P[k].c.filter(c => at(c) !== me); n++; console.log(id, 'ei enää kosketa:', P[k].n);}}
const {parts, ...h} = m, t = JSON.stringify(h).slice(0, -1) + ',"parts":[\n' + P.map(x => JSON.stringify(x)).join(',\n') + '\n]}'; if (t !== src) fs.writeFileSync(F, t); console.log('poistettu', n);

// node siivoa.mjs <site> : after asenna.mjs, takes away the contacts that other parts still have to nodes that moved. A second run changes nothing.
import fs from 'node:fs'; const F = process.argv[2] + '/data/osat.json', src = fs.readFileSync(F, 'utf8'), {parts:P, ...h} = JSON.parse(src), id = c => Array.isArray(c) ? c[0] : c; let n = 0;
P.forEach((p, i) => {if (p.id.startsWith('imu_')) return; const c = (p.c || []).filter(c => !P[id(c)].id.startsWith('imu_') || P[id(c)].c.some(q => id(q) === i)); if (p.c && c.length !== p.c.length) {n += p.c.length - c.length; p.c = c;}});
const t = JSON.stringify(h).slice(0, -1) + ',"parts":[\n' + P.map(x => JSON.stringify(x)).join(',\n') + '\n]}'; if (t !== src) fs.writeFileSync(F, t); console.log('poistettuja kosketuksia', n);

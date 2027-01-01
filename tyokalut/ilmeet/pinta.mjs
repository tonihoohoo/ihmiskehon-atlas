// The skin for tee.py: node tyokalut/ilmeet/pinta.mjs pinta.json [--sivusto kansio]
import fs from 'node:fs'; import {parts} from '../../testit/apu.mjs';
const {P} = await parts(p => p.id === 'FMA7163'), p = P.find(p => p.id === 'FMA7163'); fs.writeFileSync(process.argv[2], JSON.stringify({x:[...p.x].map(v => +v.toFixed(3)), t:[...p.tri]}));

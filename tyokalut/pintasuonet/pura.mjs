// The skin for piirra.py: node pura.mjs <folder>
import {parts} from '../../testit/apu.mjs'; import fs from 'node:fs';
const out = process.argv[2], {P} = await parts(p => p.id === 'FMA7163'), p = P.find(p => p.tri); fs.mkdirSync(out, {recursive:true}); fs.writeFileSync(out + '/FMA7163.v', Buffer.from(Float32Array.from(p.x).buffer)); fs.writeFileSync(out + '/FMA7163.f', Buffer.from(p.tri.buffer));

// The measured tooth of the body as plain triangles in millimetres: node tyokalut/hammas/hae.mjs <working folder>/hampaat.json
import fs from 'node:fs'; import {parts} from '../../testit/apu.mjs';
const {P} = await parts(p => /^hammas_first_molar_lower_(kiille|hammasluu|ydin)_L$/.test(p.id)), o = {}; for (const p of P) if (p.tri) o[p.id] = {x:[...p.x], t:[...p.tri]}; fs.writeFileSync(process.argv[2], JSON.stringify(o));

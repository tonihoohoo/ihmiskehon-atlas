// A whole area before and now from the same four sides, for looking at (issue 263): new gaps between the muscles, bones that came into sight, edges that came loose. osakuvat.mjs shows the changed parts alone, this one shows how they sit together.
// The rows of a picture: before, now, and now with the places coloured where the surface sank (blue) or rose (yellow) by over 4 mm. The columns: front, left, back, right. A leg or an arm is shown without the other one.
// Without skin, fat, vessels and nerves. The genitals and the anus are never drawn (rule 9 of AGENTS.md). No browser needed, some seconds an area; not in the CI, as someone has to look.
// node testit/aluekuvat.mjs --alue reisi[,lantio] [--pohja origin/main | kansio] [--ulos kansio] [--sivusto kansio]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {crc32, deflateSync} from 'node:zlib'; import {execFile, execFileSync} from 'node:child_process'; import {promisify} from 'node:util';
import {SITE, parts, finish, opt, GENITAL} from './apu.mjs';
const AREA = {paa:[1420, 1770], hartia:[1130, 1500], rinta:[1080, 1480], selka:[900, 1500], vatsa:[880, 1240], lantio:[720, 1090], olkavarsi:[1060, 1420, 1], kyynarvarsi:[760, 1140, 1], kasi:[560, 860, 1], reisi:[420, 960, 1], polvi:[360, 620, 1], saari:[50, 540, 1], jalka:[-10, 170, 1]}; // heights in mm, 1: a limb, a picture for each side
const HERE = import.meta.dirname, REPO = path.join(HERE, '..'), want = opt('--alue', '').split(',').filter(Boolean), raw = opt('--raaka'), LAYER = new Set(['bone', 'tooth', 'cart', 'lig', 'muscle', 'digest', 'resp', 'heart', 'endo']), NO = -1e6, GAP = 6;
if (!want.length || want.some(a => !AREA[a])) finish([`--alue: ${Object.keys(AREA).join(', ')}`]);
const SHEETS = want.flatMap(a => AREA[a][2] ? ['L', 'R'].map(e => [a, e]) : [[a, '']]), isArm = a => /varsi$|^kasi$/.test(a);

/* ---------- one model: the nearest surface in each picture. Runs as a process of its own for each model, as the folder is chosen at the start ---------- */
if (raw) {
  const {P, bad} = await parts(p => LAYER.has(p.s) && !GENITAL.test(p.en || '') && !/deferent duct|prostat|\banal\b/i.test(p.en || '')), X = P.filter(p => p.tri && p.f > 9), out = []; if (bad.length) finish(bad);
  const mid = X.map(p => {let x = 0, z = 0; for (let i = 0; i < p.v; i++) {x += p.x[i*3]/p.v; z += p.x[i*3+2]/p.v;} return [x, z];}), arm = mid.map(([x, z]) => Math.abs(x) > 165 && z < 1400 && z > 550), leg = mid.map(([x, z]) => z < 960 && Math.abs(x) > 12);
  for (const [a, e] of SHEETS) {
    const [low, high] = AREA[a], own = isArm(a) ? arm : leg, sees = X.map((p, k) => e ? (isArm(a) ? own[k] : !arm[k]) && (!own[k] || (mid[k][0] > 0) === (e === 'L')) : a === 'hartia' || !arm[k]);
    const B = [1e9, -1e9, 1e9, -1e9]; if (e) for (const [k, p] of X.entries()) if (sees[k] && own[k] && p.s === 'bone') for (let i = 0; i < p.v; i++) if (p.x[i*3+2] > low && p.x[i*3+2] < high) for (const c of [0, 1]) {B[c*2] = Math.min(B[c*2], p.x[i*3+c]); B[c*2+1] = Math.max(B[c*2+1], p.x[i*3+c]);} // the bones frame a limb, as they stay when the muscles change
    const round = v => Math.round(v/20)*20, cx = e ? round((B[0] + B[1])/2) : 0, cy = e ? round((B[2] + B[3])/2) : -60, half = e ? Math.max(isArm(a) ? 90 : 130, round(Math.max(B[1] - B[0], B[3] - B[2])/2) + 50) : a === 'paa' ? 130 : 260, step = (high - low)/520, W = Math.round(2*half/step), H = 520;
    for (let q = 0; q < 4; q++) {
      const an = q*Math.PI/2, c = Math.round(Math.cos(an)), s = Math.round(Math.sin(an)), z = new Float32Array(W*H).fill(NO), id = new Float32Array(W*H).fill(-1), off = cx*c + cy*s;
      for (const [k, p] of X.entries()) {
        if (!sees[k]) continue; const u = new Float32Array(p.v), v = new Float32Array(p.v), d = new Float32Array(p.v); for (let i = 0; i < p.v; i++) {const x = p.x[i*3], y = p.x[i*3+1]; u[i] = (x*c + y*s - off + half)/step; v[i] = (high - p.x[i*3+2])/step; d[i] = x*s - y*c;}
        for (let t = 0; t < p.f; t += 3) {const A = p.tri[t], B = p.tri[t+1], C = p.tri[t+2], x0 = Math.max(0, Math.ceil(Math.min(u[A], u[B], u[C]))), x1 = Math.min(W - 1, Math.floor(Math.max(u[A], u[B], u[C]))), y0 = Math.max(0, Math.ceil(Math.min(v[A], v[B], v[C]))), y1 = Math.min(H - 1, Math.floor(Math.max(v[A], v[B], v[C]))); if (x1 < x0 || y1 < y0) continue; const D = (u[B]-u[A])*(v[C]-v[A]) - (u[C]-u[A])*(v[B]-v[A]); if (Math.abs(D) < 1e-9) continue;
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {const g = ((x-u[A])*(v[C]-v[A]) - (u[C]-u[A])*(y-v[A]))/D, h = ((u[B]-u[A])*(y-v[A]) - (x-u[A])*(v[B]-v[A]))/D; if (g < -1e-6 || h < -1e-6 || g + h > 1 + 1e-6) continue; const w = d[A] + g*(d[B]-d[A]) + h*(d[C]-d[A]), i = y*W + x; if (w > z[i]) {z[i] = w; id[i] = p.k*4 + (/bone|tooth/.test(p.s) ? 1 : p.s === 'muscle' ? 0 : /cart|lig/.test(p.s) ? 2 : 3);}}}
      }
      out.push(Buffer.from(new Float32Array([W, H, step]).buffer), Buffer.from(z.buffer), Buffer.from(id.buffer));
    }
  }
  fs.writeFileSync(raw, Buffer.concat(out)); process.exit(0);
}

/* ---------- both models side by side ---------- */
const OUT = path.resolve(opt('--ulos', path.join(os.tmpdir(), 'atlas-aluekuvat'))), run = promisify(execFile); if (!path.relative(REPO, OUT).startsWith('..')) finish(['Kuvien kansio (--ulos) ei saa olla repossa.']); fs.mkdirSync(OUT, {recursive:true}); const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-pohja-'));
let base = opt('--pohja', 'origin/main'); if (!fs.existsSync(path.join(base, 'data', 'osat.json'))) {const tar = path.join(tmp, 'site.tar'); execFileSync('git', ['-C', REPO, 'archive', '-o', tar, base, 'site']); execFileSync('tar', ['-xf', tar, '-C', tmp]); base = path.join(tmp, 'site');}
const read = async (site, n) => {const f = path.join(tmp, n); await run(process.execPath, [import.meta.filename, '--alue', want.join(), '--raaka', f, '--sivusto', site]); const b = fs.readFileSync(f), L = []; for (let at = 0; at < b.length;) {const F = m => {const a = new Float32Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + at + m*4)); at += m*4; return a;}, [W, H, step] = F(3); L.push({W, H, step, z:F(W*H), id:F(W*H)});} return L;};
const [A, B] = await Promise.all([read(base, 'a'), read(SITE, 'b')]), COL = [[186, 74, 64], [232, 220, 188], [205, 200, 214], [206, 160, 120]], BACK = [51, 54, 60], files = [];
const paint = (o, w) => {const {W, H, step, z, id} = o, C = new Uint8Array(W*H*3), R = Math.round(25/step), most = (a, n, by) => {const m = new Float32Array(a.length); for (let i = 0; i < a.length; i++) {const at = Math.floor(i/by) % n; let v = NO; for (let j = Math.max(-R, -at); j <= Math.min(R, n - 1 - at); j++) if (a[i + j*by] > v) v = a[i + j*by]; m[i] = v;} return m;}, near = most(most(z, W, 1), H, W); // the nearest surface within 25 mm
  for (let i = 0; i < W*H; i++) {if (z[i] === NO) {C.set(BACK, i*3); continue;} const x = i % W, dz = (a, b) => a < 0 || b >= W*H || z[a] === NO || z[b] === NO ? 0 : (z[b] - z[a])/(2*step), nx = -dz(x ? i - 1 : i, x < W - 1 ? i + 1 : i), ny = dz(i - W, i + W), l = Math.max(0, (-.3*nx + .4*ny + .87)/Math.hypot(nx, ny, 1)), shade = (.3 + .7*l)*Math.min(1, Math.max(.3, 1.12 - (near[i] - z[i])/75)); // what lies deeper than its surroundings is darker
    let c = COL[id[i] % 4]; if (w) {const d = w.z[i] === NO ? 0 : z[i] - w.z[i]; if (Math.abs(d) > 4) c = d < 0 ? [70, 130, 240] : [240, 200, 60]; else c = c.map(v => v*.45 + 70);} for (let j = 0; j < 3; j++) C[i*3+j] = Math.min(255, c[j]*shade);} return C;};
const png = (W, H, D) => {const c = (t, d) => {const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, d.length + 8)), d.length + 8); return b;}, h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h.set([8, 2], 8); const r = Buffer.alloc(H*(W*3 + 1)); for (let y = 0; y < H; y++) r.set(D.subarray(y*W*3, (y + 1)*W*3), y*(W*3 + 1) + 1); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), c('IHDR', h), c('IDAT', deflateSync(r)), c('IEND', Buffer.alloc(0))]);};
for (const [n, [a, e]] of SHEETS.entries()) {
  const L = [0, 1, 2, 3].map(q => [A[n*4+q], B[n*4+q]]), {W, H} = L[0][1], TW = W*4 + GAP*3, TH = H*3 + GAP*2, D = new Uint8Array(TW*TH*3).fill(20); if (L.some(([o, p]) => o.W !== W || p.W !== W)) finish([`${a}: luut ovat siirtyneet niin, että kuvat eivät ole samasta kohdasta`]);
  for (const [q, [o, p]] of L.entries()) for (const [r, C] of [paint(o), paint(p), paint(p, o)].entries()) for (let y = 0; y < H; y++) D.set(C.subarray(y*W*3, (y + 1)*W*3), ((r*(H + GAP) + y)*TW + q*(W + GAP))*3);
  const f = path.join(OUT, `${a}${e && '-' + e}.png`); fs.writeFileSync(f, png(TW, TH, D)); files.push(f);
}
fs.rmSync(tmp, {recursive:true, force:true}); console.log(`Rivit: ennen, nyt, muutos (sininen painui sisään, keltainen nousi). Sarakkeet: edestä, vasemmalta, takaa, oikealta.\nEtsi uudet kolot, esiin tulleet luut ja irronneet reunat:\n  ${files.join('\n  ')}`);

// The light mesh of a vessel or a nerve: a tube as thin as the allowed error would become a flat ribbon, seen from afar as a broken line (issue 311). So the error gets smaller until three quarters of the volume are left. More would be rounder, but the light meshes of the whole body have a limit (data.mjs).
export const TUBES = new Set(['artery', 'vein', 'nervep']), KEEP = .75;
export const volume = (x, t) => {let s = 0; for (let i = 0; i < t.length; i += 3) {const a = t[i]*3, b = t[i+1]*3, c = t[i+2]*3; s += x[a]*(x[b+1]*x[c+2] - x[b+2]*x[c+1]) - x[a+1]*(x[b]*x[c+2] - x[b+2]*x[c]) + x[a+2]*(x[b]*x[c+1] - x[b+1]*x[c]);} return Math.abs(s/6);};
// The radius of the tube at every corner, from how fast the surface turns there: corners at the same place are one.
export function radius(x, f) {
  const n = x.length/3, id = new Map(), at = new Uint32Array(n); let m = 0; for (let i = 0; i < n; i++) {const k = Math.round(x[i*3]*200) + ',' + Math.round(x[i*3+1]*200) + ',' + Math.round(x[i*3+2]*200); let j = id.get(k); if (j === undefined) id.set(k, j = m++); at[i] = j;}
  const X = new Float64Array(m*3), N = new Float64Array(m*3), E = new Set(); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) X[at[i]*3+c] = x[i*3+c];
  for (let i = 0; i < f.length; i += 3) {const t = [at[f[i]], at[f[i+1]], at[f[i+2]]], [a, b, c] = t, u = [0,1,2].map(k => X[b*3+k] - X[a*3+k]), v = [0,1,2].map(k => X[c*3+k] - X[a*3+k]), q = [u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0]]; for (const j of t) for (let k = 0; k < 3; k++) N[j*3+k] += q[k]; for (const [p, r] of [[a,b],[b,c],[c,a]]) if (p !== r) E.add(p < r ? p*m + r : r*m + p);}
  for (let i = 0; i < m; i++) {const l = Math.hypot(N[i*3], N[i*3+1], N[i*3+2]) || 1; for (let k = 0; k < 3; k++) N[i*3+k] /= l;}
  const e = [...E].map(k => [Math.floor(k/m), k%m]), w = new Float64Array(m); for (const [a, b] of e) {let d = 0, s = 0; for (let k = 0; k < 3; k++) {d += (X[a*3+k] - X[b*3+k])**2; s += (N[a*3+k] - N[b*3+k])**2;} const g = d > 1e-4 ? Math.sqrt(s/d) : 0; w[a] = Math.max(w[a], g); w[b] = Math.max(w[b], g);}
  let r = w.map(g => Math.log(Math.min(20, 1/Math.max(g, .05)))); for (let turn = 0; turn < 8; turn++) {const s = r.slice(), c = new Float64Array(m).fill(1); for (const [a, b] of e) {s[a] += r[b]; s[b] += r[a]; c[a]++; c[b]++;} r = s.map((v, i) => v/c[i]);}
  return Float64Array.from(at, j => Math.exp(r[j]));
}
const signed = (x, t) => {let s = 0; for (let i = 0; i < t.length; i += 3) {const a = t[i]*3, b = t[i+1]*3, c = t[i+2]*3; s += x[a]*(x[b+1]*x[c+2] - x[b+2]*x[c+1]) - x[a+1]*(x[b]*x[c+2] - x[b+2]*x[c]) + x[a+2]*(x[b]*x[c+1] - x[b+1]*x[c]);} return s/6;};
const area = (x, t, r) => {let s = 0; for (let i = 0; i < t.length; i += 3) {const [a, b, c] = [t[i]*3, t[i+1]*3, t[i+2]*3], u = [0,1,2].map(k => x[b+k] - x[a+k]), v = [0,1,2].map(k => x[c+k] - x[a+k]); s += Math.hypot(u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0])/4*(r[t[i]] + r[t[i+1]] + r[t[i+2]])/3;} return s;}; // about the volume of a stretch of tube: half of the radius times the surface
// Thin and thick stretches apart, as a thick stem would hide that its thin branches are flat; their common border stays as it is, so the volume that is lost is exact.
function apart(Q, f, x, err) {
  const r = radius(x, f), L = [[], [], [], []], out = []; for (let i = 0; i < f.length; i += 3) {const m = (r[f[i]] + r[f[i+1]] + r[f[i+2]])/3; L[m < .5 ? 0 : m < 1 ? 1 : m < 2 ? 2 : 3].push(f[i], f[i+1], f[i+2]);}
  for (const l of L) {
    if (!l.length) continue; const t = Uint32Array.from(l), all = area(x, t, r), v = signed(x, t); let best = t;
    for (let e = err; e > .02; e *= .75) {const s = Q.simplify(t, x, 3, 0, e, ['ErrorAbsolute', 'LockBorder'])[0]; if (Math.abs(v - signed(x, s)) < (1 - KEEP)*all) {best = s; break;}}
    for (const i of best) out.push(i);
  }
  return Uint32Array.from(out);
}
// The distance from a point to a triangle (corner offsets a, b, c).
function away(p, x, a, b, c) {
  const s = (i, j) => [x[i] - x[j], x[i+1] - x[j+1], x[i+2] - x[j+2]], d = (u, v) => u[0]*v[0] + u[1]*v[1] + u[2]*v[2], cl = t => Math.min(1, Math.max(0, t)), from = i => [p[0] - x[i], p[1] - x[i+1], p[2] - x[i+2]];
  const u = s(b, a), v = s(c, a), w = s(c, b), q = from(a), A = d(u, u), B = d(u, v), D = d(v, v), e = d(u, q), f = d(v, q), n = A*D - B*B, i = (D*e - B*f)/n, j = (A*f - B*e)/n, at = (i, j) => Math.hypot(q[0] - i*u[0] - j*v[0], q[1] - i*u[1] - j*v[1], q[2] - i*u[2] - j*v[2]);
  if (n > 1e-12 && i >= 0 && j >= 0 && i + j <= 1) return at(i, j); const k = cl(d(w, from(b))/(d(w, w) || 1)); return Math.min(at(cl(e/(A || 1)), 0), at(0, cl(f/(D || 1))), at(1 - k, k));
}
// The share of thin stretches (radius under 1.2 mm) where the light mesh has lost the round shape: the old corners lie over .55 radii from it. About 600 corners of each part are measured.
export function flat(x, f, l, r = radius(x, f)) {
  const C = 3, H = new Map(), key = (a, b, c) => ((a + 2000)*4096 + b + 2000)*4096 + c + 2000, used = [...new Set(f)].filter(i => r[i] <= 1.2), step = Math.max(1, used.length/600); let n = 0, bad = 0;
  for (let t = 0; t < l.length; t += 3) {
    const [lo, hi] = [Math.min, Math.max].map((m, s) => [0, 1, 2].map(k => Math.floor((m(x[l[t]*3+k], x[l[t+1]*3+k], x[l[t+2]*3+k]) + (s ? 1 : -1))/C)));
    for (let a = lo[0]; a <= hi[0]; a++) for (let b = lo[1]; b <= hi[1]; b++) for (let c = lo[2]; c <= hi[2]; c++) {const k = key(a, b, c), h = H.get(k); h ? h.push(t) : H.set(k, [t]);}
  }
  for (let j = 0; j < used.length; j += step) {const i = used[Math.floor(j)], q = [x[i*3], x[i*3+1], x[i*3+2]]; let e = 9; for (const t of H.get(key(...q.map(v => Math.floor(v/C)))) || []) e = Math.min(e, away(q, x, l[t]*3, l[t+1]*3, l[t+2]*3)); n++; if (e > .55*r[i]) bad++;}
  return n > 20 ? bad/n : 0;
}
export const FLAT = .2;
// Q: MeshoptSimplifier. First the whole part at once, which takes the fewest triangles; when thin branches got flat, thin and thick apart, and then with a smaller error.
export function slim(Q, f, x, err) {
  const all = volume(x, f), r = radius(x, f); let one = f; for (let e = err; e > .02; e *= .75) {const l = Q.simplify(f, x, 3, Math.min(60, f.length), e, ['ErrorAbsolute'])[0]; if (volume(x, l) > KEEP*all) {one = l; break;}}
  let best = [flat(x, f, one, r), one]; for (const k of [1, .6, .35, .2]) {if (best[0] <= FLAT) break; const l = apart(Q, f, x, err*k), d = flat(x, f, l, r); if (d < best[0]) best = [d, l];} return best[1];
}

// How much of a surface has wrong light: [mm², share of the surface] where the normal of a corner points over 60 degrees away from its triangle. In a light mesh a large triangle that ends at the rim of a membrane gets the normal of the rim and looks like a dent, although there is no hole (issue 323). n: the bytes of the corners, 16 each, the normal in bytes 8 to 10.
export function shade(x, n, f) {
  let bad = 0, all = 0;
  for (let t = 0; t < f.length; t += 3) {
    const [a, b, c] = [f[t]*3, f[t+1]*3, f[t+2]*3], u = [0,1,2].map(k => x[b+k] - x[a+k]), v = [0,1,2].map(k => x[c+k] - x[a+k]), q = [u[1]*v[2] - u[2]*v[1], u[2]*v[0] - u[0]*v[2], u[0]*v[1] - u[1]*v[0]], l = Math.hypot(...q); if (!l) continue; all += l/2;
    for (const i of [f[t], f[t+1], f[t+2]]) {const w = [n[i*16+8], n[i*16+9], n[i*16+10]], h = Math.hypot(...w) || 1; if ((w[0]*q[0] + w[1]*q[1] + w[2]*q[2])/l/h < .5) {bad += l/2; break;}}
  } return [bad, all ? bad/all : 0];
}
export const dented = (x, n, f, l, least = 300, share = .1) => {const a = shade(x, n, f), b = shade(x, n, l); return b[0] - a[0] > least && b[1] - a[1] > share;}; // has the light mesh clearly more wrong light than the fine one
// The light mesh of everything else than vessels and nerves: as before, and when the light goes wrong, one that keeps the normals too. from: the first step of the ladder, for a membrane that sinks under its neighbour.
export function calm(Q, f, x, raw, err, from = -1) {
  const n = new Int8Array(raw.buffer, raw.byteOffset), plain = Q.simplify(f, x, 3, Math.min(60, f.length), err, ['ErrorAbsolute'])[0]; if (from < 0 && !dented(x, n, f, plain)) return plain;
  const N = new Float32Array(x.length), a = shade(x, n, f)[1]; for (let i = 0; i < x.length/3; i++) {const w = [n[i*16+8], n[i*16+9], n[i*16+10]], h = Math.hypot(...w) || 1; for (let k = 0; k < 3; k++) N[i*3+k] = w[k]/h;}
  let l = f; for (const [w, e] of [[.05, .5], [.1, .5], [.15, .5], [.2, .45], [.3, .4], [.4, .35], [.6, .3], [1, .15], [1, .08]].slice(Math.max(0, from))) {l = Q.simplifyWithAttributes(f, x, 3, N, 3, [w, w, w], null, 0, Math.min(e, err), ['ErrorAbsolute'])[0]; if (shade(x, n, l)[1] - a < .07) return l;} return l;
}

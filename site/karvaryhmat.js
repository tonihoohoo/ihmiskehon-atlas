// Hairs in small groups by place, so that only those in the picture are worked on: a close-up of the face leaves out the legs. No browser objects, so that testit/yksikko.mjs can run it.
/* Halves the longest side until a group is small enough. n hairs, x: their roots, three numbers each; wide: the largest side of a group in the same unit, few: a group this small is not split. Answers lists of numbers, each in rising order. */
export function groups(n, x, wide, few) {
  const out = [], go = L => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of L) for (let c = 0; c < 3; c++) {const v = x[i*3+c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v;}
    const s = hi.map((v, c) => v - lo[c]), a = s.indexOf(Math.max(...s)); if (s[a] <= wide || L.length <= few) {out.push(L); return;}
    const m = (lo[a] + hi[a])/2; go(L.filter(i => x[i*3+a] < m)); go(L.filter(i => x[i*3+a] >= m));
  }; if (n) go(Uint32Array.from({length:n}, (_, i) => i)); return out;
}
/* The box of a group in the pose of the bones. A root moves as an average of its bones, so it stays inside the boxes that each of its bones would carry it in. sub: [{g: bone, lo, hi}], d: the bones as in Core.bd, or null at rest; o: [x0, y0, z0, x1, y1, z1]. */
export function bounds(sub, d, o) {
  o[0] = o[1] = o[2] = 1e9; o[3] = o[4] = o[5] = -1e9;
  for (const {g, lo, hi} of sub) for (let r = 0; r < 3; r++) {
    let c = (lo[r] + hi[r])/2, h = (hi[r] - lo[r])/2; if (d) {const k = g*12 + r*4; c = d[k+3]; h = 0; for (let j = 0; j < 3; j++) {c += d[k+j]*(lo[j] + hi[j])/2; h += Math.abs(d[k+j])*(hi[j] - lo[j])/2;}}
    if (c - h < o[r]) o[r] = c - h; if (c + h > o[r+3]) o[r+3] = c + h;
  } return o;
}
/* how many of the rising numbers in a are at most k */
export function upTo(a, k) {let l = 0, h = a.length; while (l < h) {const m = l + h >> 1; if (a[m] <= k) l = m + 1; else h = m;} return l;}

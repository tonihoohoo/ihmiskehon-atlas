// Opens one part of the body from its file: decoding, lists of triangles for the graphics card, and the measures the page needs. Only numbers in and out, so that it runs both beside the page (purkaja.js) and in it (ydin.js).
export const RUN = 768;

/* boxes of every 256 triangles in a row; the files keep neighbours together */
export function runs(x, raw, sc, lo) {
  const q = new Uint16Array(raw.buffer), N = Math.ceil(x.length/RUN), o = new Float32Array(N*6), f = sc/65535*.01, X = lo[0]*.01, Y = lo[2]*.01, Z = -lo[1]*.01;
  for (let r = 0, i = 0; r < N; r++) {let a = 65535, b = 65535, c = 65535, d = 0, e = 0, g = 0; for (const end = Math.min(x.length, i + RUN); i < end; i++) {const k = x[i]*8, u = q[k], v = q[k+1], w = q[k+2]; if (u < a) a = u; if (u > d) d = u; if (v < b) b = v; if (v > e) e = v; if (w < c) c = w; if (w > g) g = w;}
    o[r*6] = a*f + X; o[r*6+1] = c*f + Y; o[r*6+2] = Z - e*f; o[r*6+3] = d*f + X; o[r*6+4] = g*f + Y; o[r*6+5] = Z - b*f;}
  return o;
}

/* box for each bone, middle, direction, length and width of a part, in the axes and units of the page */
export function gauge(raw, sk, v, sc, lo) {
  const q = new Uint16Array(raw.buffer), f = sc/65535*.01, X = lo[0]*.01, Y = lo[2]*.01, Z = -lo[1]*.01, bx = [], W = new Float64Array(256), st = Math.max(1, v/900|0), m = [0,0,0], S = []; let n = 0;
  for (let i = 0; i < v; i++) {
    const x = q[i*8]*f + X, y = q[i*8+2]*f + Y, z = Z - q[i*8+1]*f, b = bx[sk[i*8]] ||= [x,y,z,x,y,z]; if (x < b[0]) b[0] = x; if (x > b[3]) b[3] = x; if (y < b[1]) b[1] = y; if (y > b[4]) b[4] = y; if (z < b[2]) b[2] = z; if (z > b[5]) b[5] = z;
    if (i%st === 0) {m[0] += x; m[1] += y; m[2] += z; n++; S.push(x, y, z); for (let j = 0; j < 4; j++) W[sk[i*8+j]] += sk[i*8+4+j];}
  }
  const c = m.map(x => x/n), k = [0,0,0,0,0,0]; let near = 0, at = 1e9;
  for (let i = 0; i < S.length; i += 3) {const x = S[i] -= c[0], y = S[i+1] -= c[1], z = S[i+2] -= c[2]; const dd = x*x+y*y+z*z; if (dd < at) {at = dd; near = i;} k[0]+=x*x; k[1]+=x*y; k[2]+=x*z; k[3]+=y*y; k[4]+=y*z; k[5]+=z*z;}
  let ax = [.1,1,.12], l1 = 0; for (let i = 0; i < 24; i++) {const [x, y, z] = ax, a = k[0]*x+k[1]*y+k[2]*z, b = k[1]*x+k[3]*y+k[4]*z, d = k[2]*x+k[4]*y+k[5]*z; l1 = Math.sqrt(a*a + b*b + d*d); const s = 1/(l1 || 1); ax = [a*s, b*s, d*s];}
  let hi = .01, wd = 0; for (let i = 0; i < S.length; i += 3) {const x = S[i], y = S[i+1], z = S[i+2], d = x*ax[0]+y*ax[1]+z*ax[2]; hi = Math.max(hi, Math.abs(d)); wd += Math.sqrt(Math.max(0, x*x+y*y+z*z-d*d));}
  const sub = []; bx.forEach((b, g) => sub.push([g, ...b])); return {sub, dom:W.indexOf(Math.max(...W)), c, near:[S[near] + c[0], S[near+1] + c[1], S[near+2] + c[2]], ax, len:hi*100, wide:wd/n*100, slim:l1/Math.max(1e-9, k[0]+k[3]+k[5]-l1)};
}

/* j: what to open and where it goes on the graphics card (Core.job). own: the skin, whose fine list the hair needs even where it is not drawn */
export function unpack(j, D, buf, sc, lo) {
  const {k, v, v0, b, own} = j, raw = new Uint8Array(v*16), sk = new Uint8Array(v*8), ix = []; let o = j.o, whole = null; D.decodeVertexBuffer(raw, v, 16, buf.subarray(o, o += b[0])); D.decodeVertexBuffer(sk, v, 8, buf.subarray(o, o += b[1]));
  for (const [n, at, len, first] of [[j.fine, j.i0, b[2], true], [j.f1, j.i1, b[3], false]]) {if (first && j.lite && !own) {o += len; continue;} const x = new Uint32Array(n); D.decodeIndexBuffer(new Uint8Array(x.buffer), n, 4, buf.subarray(o, o += len)); if (own && first) {whole = x.slice(); if (j.lite) continue;}
    const r = n > RUN*2 ? runs(x, raw, sc, lo) : null; for (let i = 0; i < n; i++) x[i] += v0; ix.push({at, x, first, runs:r});}
  return {k, raw, sk, id:new Uint16Array(v*2).map((_, i) => i & 1 ? 0 : k), ix, whole, m:gauge(raw, sk, v, sc, lo)}; // id is the number of the part and a depth (Core.deepen), four bytes for each point: Metal has to rewrite anything narrower; and no "flat" in the shaders, for which it rewrites the triangles of every part in every picture
}
export const buffers = u => [u.raw, u.sk, u.id, u.whole, ...u.ix.flatMap(a => [a.x, a.runs])].filter(Boolean).map(a => a.buffer);
export const size = u => u.raw.length + u.sk.length + u.id.byteLength + u.ix.reduce((s, a) => s + a.x.byteLength, 0);

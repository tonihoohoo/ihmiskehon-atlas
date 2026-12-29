// Soft tissue gives way where the body rests on something: the floor, a step, a box, a ball or a bar. What would go through the surface is pressed flat against it, the pressing fades out a little way inside,
// and round the contact the tissue bulges a little. An illustration, not computed from forces. The same formulas run on the graphics card (yield in ydin.js) for the skin, the fat, the muscles, the shorts and the hairs alike,
// so the layers keep their order. Bones do not move, and the surface gives way under them instead: skin is never pressed thinner than SKIN over a bone.
export const FLOOR = -8, SKIN = 1.5; // mm: the soles of the scanned body reach 12 mm below its zero level and press 4 mm flat when it stands
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), KIN = {nel:['thigh', 'shin', 'pat'], niv:['neck', 'chest'], jat:['foot'], jbt:['foot']}; // knee, neck and ankle skin between bones: no bone of its own, the lowest of its neighbours decides

/* what stands in the room at frame x of a clip, mm, z up. A ball and a box run along the same curve as the body between the stored frames, except that a ball turns sharply where it bounces or is kicked (pallo.pomppu); its flight does not slow down at the last frame either */
export function things(c, x) {
  if (!c) return {}; const N = c.f; if (c.loop) x = ((x%N) + N)%N; x = cl(x, 0, c.loop ? N - 1e-9 : N - 1); const at = k => c.loop ? (k + N)%N : cl(k, 0, N - 1), i = Math.floor(x), w = x - i, o = {};
  const along = (q, n, kink) => Array.from({length:n}, (_, k) => {const v = f => q[at(f)*n+k], b = v(i), d = v(i + 1), end = !c.loop && !!kink, s = kink?.includes(i) || end && i === 0, e = kink?.includes(at(i + 1)) || end && i + 2 >= N, a = s ? e ? 2*b - d : 3*b - 3*d + v(i + 2) : v(i - 1), g = e ? s ? 2*d - b : 3*d - 3*b + v(i - 1) : v(i + 2); return b + .5*w*(d - a + w*(2*a - 5*b + 4*d - g + w*(3*(b - d) + g - a)));});
  if (c.askelmat) o.steps = c.askelmat; if (c.laatikko) {const p = along(c.laatikko.q, 4); o.box = {c:p.slice(0, 3), s:c.laatikko.s.map(v => v/2), yaw:p[3]*.001, r:0};}
  if (c.pallo) o.box = {c:along(c.pallo.q, 3, c.pallo.pomppu), s:[0, 0, 0], yaw:0, r:c.pallo.r}; if (c.vesi) o.none = true; return o;
}
/* distance to a box with round edges or to a ball, and the direction out of it */
export function away(b, p) {
  const co = Math.cos(b.yaw), si = Math.sin(b.yaw), dx = p[0] - b.c[0], dy = p[1] - b.c[1], q = [dx*co + dy*si, -dx*si + dy*co, p[2] - b.c[2]], d = q.map((v, i) => Math.abs(v) - b.s[i]), m = d.map(v => Math.max(v, 0)), l = Math.hypot(...m); let e, h;
  if (l > 1e-4) {h = l; e = m.map((v, i) => v/l*Math.sign(q[i]));} else {const k = d[0] > d[1] ? d[0] > d[2] ? 0 : 2 : d[1] > d[2] ? 1 : 2; h = d[k]; e = [0, 0, 0]; e[k] = Math.sign(q[k]) || 1;}
  return [h - b.r, [e[0]*co - e[1]*si, e[0]*si + e[1]*co, e[2]]];
}
export class Contact {
  constructor(names, d) {this.n = names.length; this.names = names; this.luu = d.luu; this.iho = d.iho; this.lv = new Float32Array(this.n*4); this.top = -1e9; this.rods = []; this.box = null;
    this.kin = names.map(n => {const k = KIN[n.slice(0, 3)], s = n.slice(-1); return k && !d.luu[names.indexOf(n)].length ? names.map((m, i) => k.some(q => m === q || m === q + s) ? i : -1).filter(i => i >= 0) : null;}); this.hand = names.map((n, i) => /^(hand|d\d|foot|toes|shin)/.test(n) ? i : -1).filter(i => i >= 0);}
  /* G: matrices of the bones, o: things(), rods: [{p, ax, r, l}] bars and handles (l: half length) */
  set(G, o = {}, rods = []) {
    const {lv, n} = this, at = (m, L, i) => [m[0]*L[i] + m[1]*L[i+1] + m[2]*L[i+2] + m[3], m[4]*L[i] + m[5]*L[i+1] + m[6]*L[i+2] + m[7], m[8]*L[i] + m[9]*L[i+1] + m[10]*L[i+2] + m[11]]; let top = -1e9; this.rods = o.none ? [] : rods; this.box = null;
    if (o.none) {this.top = top; return this;}
    for (let g = 0; g < n; g++) {
      const m = G[g], I = this.iho[g], B = this.luu[g], S = this.S ||= new Float64Array(3*Math.max(...this.iho.map(q => q.length))); let sk = 1e9, bo = 1e9, lx = 0, ly = 0, bx = 0, by = 0; for (let i = 0; i < B.length; i += 3) {const z = m[8]*B[i] + m[9]*B[i+1] + m[10]*B[i+2] + m[11]; if (z < bo) {bo = z; bx = m[0]*B[i] + m[1]*B[i+1] + m[2]*B[i+2] + m[3]; by = m[4]*B[i] + m[5]*B[i+1] + m[6]*B[i+2] + m[7];}} lv[g*4] = FLOOR; lv[g*4+1] = lv[g*4+2] = lv[g*4+3] = 0;
      const step = (x, y, z) => {let s = FLOOR; if (o.steps && x > o.steps.x[0] && x < o.steps.x[1]) for (const [y0, y1, h] of o.steps.a) if (y < y0 && y > y1 && h + FLOOR < z + 45) s = h + FLOOR; return s;};
      if (B.length && bo > step(bx, by, bo) + 110) continue; // far from everything
      for (let j = 0; j < I.length; j++) {const q = I[j], X = q[0], Y = q[1], Z = q[2]; let t = 0, x = 0, y = 0, z = 0; for (let k = 3; k < q.length; k += 2) {const v = G[q[k]], u = q[k+1]; t += u; x += u*(v[0]*X + v[1]*Y + v[2]*Z + v[3]); y += u*(v[4]*X + v[5]*Y + v[6]*Z + v[7]); z += u*(v[8]*X + v[9]*Y + v[10]*Z + v[11]);} x /= t; y /= t; z /= t; S[j*3] = x; S[j*3+1] = y; S[j*3+2] = z; if (z < sk) {sk = z; lx = x; ly = y;}} const s = step(lx, ly, sk); if (sk > s + 60 && !this.kin[g]) {lv[g*4] = s; continue;} const L = Math.min(s, bo - SKIN), a = Math.max(0, .6*(L - sk) + 1); lv[g*4] = L; lv[g*4+1] = a; if (!a) continue;
      let w = 0, x = 0, y = 0; for (let j = 0; j < I.length*3; j += 3) {const k = Math.max(0, L + 1.5*a - S[j+2]); w += k; x += k*S[j]; y += k*S[j+1];} lv[g*4+2] = w ? x/w : lx; lv[g*4+3] = w ? y/w : ly; /* just above the surface nothing presses yet, and 0/0 would tear the skin */ top = Math.max(top, L + 9*a);
    }
    for (let g = 0; g < n; g++) if (this.kin[g]) for (const k of this.kin[g]) if (lv[k*4] < lv[g*4]) lv[g*4] = lv[k*4];
    this.top = top;
    if (o.box) { // a bone that would go into the box or the ball lets the surface give way
      let d = 1e9; const b = o.box; for (const g of this.hand) if (this.luu[g].length && away(b, at(G[g], this.luu[g], 0))[0] < (/^shin/.test(this.names[g]) ? 420 : 130)) for (let i = 0, B = this.luu[g]; i < B.length; i += 3) d = Math.min(d, away(b, at(G[g], B, i))[0]); const k = cl(SKIN - d, 0, 40); this.box = {...b, r:b.r - k, a:4};
    }
    return this;
  }
  /* the twin of yield() in ydin.js for the tests. p: place in the pose, b, w: its bones and their weights (sum 1). Returns the pressed place */
  press(p, b, w) {
    let [x, y, z] = p;
    if (z < this.top) {let L = 0, a = 0, cx = 0, cy = 0; for (let i = 0; i < 4; i++) if (w[i]) {const o = b[i]*4, k = w[i]*this.lv[o+1]; L += w[i]*this.lv[o]; a += k; cx += k*this.lv[o+2]; cy += k*this.lv[o+3];}
      if (a > .01) {const h = z - L; if (h < 9*a) {const t = (h - a)/(2*a), dx = x - cx/a, dy = y - cy/a, f = .35*a/(1 + t*t)**2/(Math.hypot(dx, dy) + 30); x += dx*f; y += dy*f; z = L + flat(h, a);}}}
    for (const r of this.rods) {const q = [x - r.p[0], y - r.p[1], z - r.p[2]], s = q[0]*r.ax[0] + q[1]*r.ax[1] + q[2]*r.ax[2]; if (Math.abs(s) > r.l) continue; const e = q.map((v, i) => v - s*r.ax[i]), l = Math.hypot(...e), h = l - r.r; if (h > r.a || l < .01) continue; const k = (flat(h, r.a) - h)/l; x += e[0]*k; y += e[1]*k; z += e[2]*k;}
    if (this.box) {const [h, e] = away(this.box, [x, y, z]), a = this.box.a; if (h < a) {const k = 16 - 16*Math.exp((h - flat(h, a))/16); x += e[0]*k; y += e[1]*k; z += e[2]*k;}} // a ball that flies through a hand pushes it 16 mm at most
    return [x, y, z];
  }
}
/* height over the surface after the pressing: untouched from a up, 0 at -a, and below that all but 0, so that the layers keep their order */
export const flat = (h, a) => h >= a ? h : h > -a ? .98*(h + a)**2/(4*a) + .02*h : .02*h;

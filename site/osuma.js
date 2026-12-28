// The free pose: an arm stops at the skin of trunk, head and thighs, or slides along it. The skin is a table of distances measured from this body (vartalo.js), so that a check takes microseconds.
import {M, MID} from './liike.js'; import {N, STEP, PINTA, KASI} from './vartalo.js';
const SOFT = {hum:10, uln:4}, HAND = -5, D = Math.PI/180, ARM = ['aE', 'aP', 'aR', 'eF']; // mm that skin and fat give way (a thin hand stays outside the shorts); the joints that move the arm aside
const flip = n => n.replace(/L$/, 'R'), BODY = PINTA.flatMap(o => o.n === 'thighL' ? [o, {...o, n:'thighR', x:-o.x, r:o.r.map((_, i) => o.r[i - i%N + (N*1.5 - i%N)%N])}] : [o]);
const reach = (o, x, y, z) => { // distance of the skin from the axis in this direction, null above and below the table
  const h = (z - o.lo)/STEP, rows = o.r.length/N; if (h < 0 || h > rows - 1) return null; const t = (Math.atan2(y, x)/2/Math.PI + 1)*N, a = Math.min(rows - 2, Math.floor(h)), u = h - a, b = Math.floor(t), v = t - b, at = (r, c) => o.r[r*N + c%N];
  return (at(a, b)*(1 - v) + at(a, b + 1)*v)*(1 - u) + (at(a + 1, b)*(1 - v) + at(a + 1, b + 1)*v)*u;};
export class Osuma {
  constructor(body) {this.b = body; this.on = BODY.map(o => ({...o, g:body.ix[o.n]})); this.arm = {L:KASI.map(([n, p, r]) => ({g:body.ix[n], p, r})), R:KASI.map(([n, p, r]) => ({g:body.ix[flip(n)], p:[-p[0], p[1], p[2]], r}))};
    this.free = {}; const G = body.fk(body.rest); for (const s of 'LR') this.free[s] = this.raw(G, s).map((v, i) => Math.max(SOFT[KASI[i][0].slice(0, 3)] ?? HAND, v + 2));} // what touches in the basic pose is allowed
  raw(G, s) { // how deep each ball of the arm is in the body, mm
    const I = this.on.map(o => M.inv(G[o.g])); return this.arm[s].map(a => {const w = M.pt(G[a.g], a.p); let deep = -99; this.on.forEach((o, i) => {const [x, y, z] = M.pt(I[i], w), r = reach(o, x - o.x, y - o.y, z); if (r !== null) deep = Math.max(deep, r + a.r - Math.hypot(x - o.x, y - o.y));}); return deep;});
  }
  over(q, s) {return this.raw(this.b.fk(q), s).map((v, i) => Math.max(0, v - this.free[s][i]));}
  hit(q, s) {return Math.max(...this.over(q, s));}
  /* moves the arm out along the shortest way in joint angles; keep: a joint that stays. True when the arm is free */
  clear(q, s, keep) {
    const b = this.b, own = b.q; b.q = q; try {
      for (let it = 0; it < 12; it++) {const d = this.over(q, s); if (Math.max(...d) < .5) return true; const K = ARM.map(k => k + s).filter(k => k !== keep), J = K.map(k => {const v = q[k]; q[k] = v + .01; const e = this.over(q, s); q[k] = v; return e.map((x, i) => (x - d[i])/.01);});
        const i = d.indexOf(Math.max(...d)), n = J.reduce((a, j) => a + j[i]*j[i], 0) + 400; K.forEach((k, c) => b.set(k, q[k] - Math.max(-.12, Math.min(.12, J[c][i]*(d[i] + 1)/n)))); b.settle(q);}
      return this.hit(q, s) < 2;} finally {b.q = own;}
  }
  /* takes joints from where they are towards new angles in small steps, so that nothing jumps through the body: stops where the arm can no longer give way. Returns the angles reached */
  go(q, to) {
    const n = Math.max(1, Math.ceil(Math.max(...Object.keys(to).map(k => Math.abs(to[k] - q[k])))/(3*D))), from = {...q}; let ok = {...q};
    for (let i = 1; i <= n; i++) {const t = {...ok}; for (const k in to) t[k] = from[k] + (to[k] - from[k])*i/n; this.b.settle(t); let free = true; for (const s of 'LR') {const moved = Object.keys(to).find(k => k.endsWith(s) && ARM.includes(k.slice(0, -1))); const was = this.hit(ok, s); if (this.hit(t, s) > Math.max(.5, was) && !this.clear(t, s, moved)) free = false;} if (!free) break; ok = t;}
    return ok;
  }
}

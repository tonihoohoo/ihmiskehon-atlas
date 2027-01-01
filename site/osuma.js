// The free pose: no part of the body goes into another. An arm stops at the skin of trunk, head, legs and the other arm, or slides along it; a leg stops at the other leg and at the trunk; a weight in the hand stops like the hand.
// The skin is a table of distances measured from this body (vartalo.js), so that a check takes microseconds.
import {M, MID, DOF} from './liike.js'; import {N, STEP, PINTA, KASI, JALKA} from './vartalo.js'; import {hold, hang, handle, dumbbell, grips, oneBar, BAR} from './ote.js';
const SOFT = {hum:10, uln:4, thi:14, shi:3, foo:2, toe:2}, HAND = -5, D = Math.PI/180, ARM = ['aE', 'aP', 'aR', 'eF'], LEG = ['hF', 'hA', 'hR', 'kF']; // mm that skin and fat give way (a thin hand stays outside the shorts); the joints that move a limb aside
const flip = n => n.replace(/L$/, 'R'), mirror = s => ([n, p, r]) => s === 'L' ? [n, p, r] : [flip(n), [-p[0], p[1], p[2]], r];
const BODY = PINTA.flatMap(o => /L$/.test(o.n) ? [o, {...o, n:flip(o.n), x:-o.x, r:o.r.map((_, i) => o.r[i - i%N + (N*1.5 - i%N)%N])}] : [o]);
const reach = (o, x, y, z) => { // distance of the skin from the axis in this direction, null above and below the table
  const h = (z - o.lo)/STEP, rows = o.r.length/N; if (h < 0 || h > rows - 1) return null; const t = (Math.atan2(y, x)/2/Math.PI + 1)*N, a = Math.min(rows - 2, Math.floor(h)), u = h - a, b = Math.floor(t), v = t - b, at = (r, c) => o.r[r*N + c%N];
  return (at(a, b)*(1 - v) + at(a, b + 1)*v)*(1 - u) + (at(a + 1, b)*(1 - v) + at(a + 1, b + 1)*v)*u;};
const inChain = (C, p, r) => { // how deep a ball is in a limb of another side: a chain of balls with the room between them filled
  let deep = -99; for (let i = 1; i < C.length; i++) {const [a, ra] = C[i-1], [b, rb] = C[i], x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], t = Math.max(0, Math.min(1, (px*x + py*y + pz*z)/(x*x + y*y + z*z || 1))); deep = Math.max(deep, r + ra + (rb - ra)*t - Math.hypot(px - x*t, py - y*t, pz - z*t));} return deep;};
const RIM = [[0, 0], ...Array.from({length:6}, (_, i) => [.5, i*60*D]), ...Array.from({length:14}, (_, i) => [1, i*360/14*D])];
export class Osuma {
  constructor(body) {
    this.b = body; this.load = null; const ix = body.ix, own = (L, s) => L.map(mirror(s)).map(([n, p, r]) => ({g:ix[n], n, p, r})); this.on = BODY.map(o => ({...o, g:ix[o.n]})); this.limb = {};
    for (const s of 'LR') {const o = s === 'L' ? 'R' : 'L'; this.limb['arm' + s] = {s, K:ARM, balls:own(KASI, s), tables:this.on, chains:['arm' + o, 'footL', 'footR']}; this.limb['leg' + s] = {s, K:LEG, balls:own(JALKA, s), tables:this.on.filter(t => t.n === 'thigh' + o || t.n === 'shin' + o || t.n === 'chest' || t.n === 'L3'), chains:['foot' + o]};}
    this.chain = {}; for (const s of 'LR') {this.chain['arm' + s] = own(KASI, s).slice(0, 11); this.chain['foot' + s] = own(JALKA, s).slice(-6);}
    this.free = {}; const G = body.fk(body.rest); for (const k in this.limb) this.free[k] = this.raw(G, k).map((v, i) => Math.max(SOFT[this.limb[k].balls[i].n.slice(0, 3)] ?? HAND, v + 2)); // what touches in the basic pose is allowed
  }
  /* what is in the hands: kg, where (hand, handL, handR), the set of the grip, and the joints the visitor has set. Null: nothing */
  weigh(w) {this.load = w && w.kg > 0 && /^hand/.test(w.at) ? {...w, sides:w.at === 'hand' ? 'LR' : w.at.slice(-1)} : null; return this;}
  dress(q) {const w = this.load; if (w) {q = {...q}; hold(q, w.view, w.sides, false); hang(this.b, q, w.sides, w.view, w.own);} return q;} // as it is drawn: the hand closed and a hanging arm a little out
  frame(q) {return this.b.fk(this.dress(q));}
  raw(G, k) { // how deep each ball of the limb is in the rest of the body, mm
    const L = this.limb[k], I = L.tables.map(o => M.inv(G[o.g])), C = L.chains.map(c => this.chain[c].map(a => [M.pt(G[a.g], a.p), a.r]));
    return L.balls.map(a => {const w = M.pt(G[a.g], a.p); return Math.max(this.skin(L.tables, I, w, a.r), ...C.map(c => inChain(c, w, a.r)));});
  }
  skin(T, I, w, r) {let deep = -99; T.forEach((o, i) => {const [x, y, z] = M.pt(I[i], w), d = reach(o, x - o.x, y - o.y, z); if (d !== null) deep = Math.max(deep, d + r - Math.hypot(x - o.x, y - o.y));}); return deep;}
  /* the heads of a dumbbell, or the bar, as points: in the skin of the body, in the arms or in the other dumbbell */
  weight(G, s, near = this.near(s)) {
    const w = this.load; if (!w || !w.sides.includes(s)) return []; const ix = this.b.ix, h = e => {const o = handle(w.view, e, false), m = G[ix['hand' + e]], p = M.pt(m, o.p), a = M.pt(m, o.p.map((v, i) => v + o.ax[i])); return {p, u:a.map((v, i) => v - p[i])};}, me = h(s), o = s === 'L' ? 'R' : 'L', I = this.on.map(t => M.inv(G[t.g])), C = e => this.chain['arm' + e].map(a => [M.pt(G[a.g], a.p), a.r]), P = [];
    const feet = ['footL', 'footR'].map(c => this.chain[c].map(a => [M.pt(G[a.g], a.p), a.r])); if (w.sides.length === 2 && w.kg >= 20 && oneBar(grips(this.b, G, w.view))) {const e = h(o), d = e.p.map((v, i) => v - me.p[i]), l = Math.hypot(...d); for (let t = 20; t < l - 15; t += 35) {const p = me.p.map((v, i) => v + d[i]*t/l); P.push(Math.max(this.skin(this.on, I, p, BAR.r), ...feet.map(c => inChain(c, p, BAR.r))) - 1);} return P;}
    const B = dumbbell(w.kg/w.sides.length), e = Math.abs(me.u[2]) < .9 ? [0, 0, 1] : [1, 0, 0], x = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]], n = x(me.u, e), l = Math.hypot(...n), a = n.map(v => v/l), b = x(me.u, a), mine = C(s).slice(0, 8).map(([p, r]) => [p, r + 8]), arms = [C(o).map(([p, r]) => [p, r + 8]), ...feet] /* the balls lie inside the arm, 8 mm under the skin on its thick side */, other = w.sides.length === 2 ? h(o) : null;
    for (const c of [-B.a, B.a]) for (const f of [-B.w, B.w]) for (const [r, t] of RIM) {const ca = Math.cos(t)*r*B.r, sa = Math.sin(t)*r*B.r, p = me.p.map((v, i) => v + me.u[i]*(c + f) + a[i]*ca + b[i]*sa); let d = Math.max(this.skin(this.on, I, p, 0), ...arms.map(c => inChain(c, p, 0)), inChain(mine, p, 0) - near);
      if (other) {const v = p.map((q, i) => q - other.p[i]), h = v[0]*other.u[0] + v[1]*other.u[1] + v[2]*other.u[2], q = Math.sqrt(Math.max(0, v[0]*v[0] + v[1]*v[1] + v[2]*v[2] - h*h)); d = Math.max(d, Math.min(B.r - q, B.w - Math.abs(Math.abs(h) - B.a)));} P.push(d - 1);}
    return P;
  }
  /* big heads lie against the forearm already when the wrist is straight: that much is allowed */
  near(s) {const w = this.load; if (!w || !w.sides.includes(s)) return 0; const key = s + w.kg/w.sides.length + w.view; this.by ||= {}; if (this.by[key] === undefined) {const b = this.b, q = {...b.rest, ['aE' + s]:1.2}, B = {...w, sides:s, kg:w.kg/w.sides.length, own:{}}, was = this.load; this.load = B; const G = this.frame(q); this.by[key] = 0; this.by[key] = Math.max(0, ...this.weight(G, s, 0)) ; this.load = was;} return this.by[key];}
  over(q, k) {const G = this.frame(q), d = this.raw(G, k).map((v, i) => Math.max(0, v - this.free[k][i])); return k.startsWith('arm') ? [...d, ...this.weight(G, k.slice(-1)).map(v => Math.max(0, v))] : d;}
  hit(q, k) {return this.over(q, k).reduce((a, b) => Math.max(a, b), 0);}
  /* moves the limb out along the shortest way in joint angles; keep: a joint that stays. True when the limb is free */
  clear(q, k, keep) {
    const b = this.b, own = b.q, {s, K:all} = this.limb[k]; b.q = q; try {
      for (let it = 0; it < 16; it++) {const d = this.over(q, k), top = d.reduce((a, v) => Math.max(a, v), 0); if (top < .5) return true; const i = d.indexOf(top), K = all.map(j => j + s).filter(j => j !== keep), J = K.map(j => {const v = q[j]; q[j] = v + .01; const e = this.over(q, k); q[j] = v; return ((e[i] ?? 0) - d[i])/.01;}); // when the bar turns into dumbbells, the points change too
        const n = J.reduce((a, j) => a + j*j, 0) + 400; K.forEach((j, c) => b.set(j, q[j] - Math.max(-.12, Math.min(.12, J[c]*(d[i] + 1)/n)))); b.settle(q);}
      return this.hit(q, k) < 2;} finally {b.q = own;}
  }
  /* an arm that did not come free by sliding, for example with a weight that grew inside the body: the nearest free place is looked for further out */
  away(q, k, both) {
    const b = this.b, own = b.q, s = this.limb[k].s, pair = () => {if (both) for (const j of ARM) q[j + 'R'] = q[j + 'L'];}; if (both) {const t = {...q}; for (let n = 0; n < 4; n++) {if (!this.clear(t, k)) break; for (const j of ARM) t[j + 'R'] = t[j + 'L']; if (this.hit(t, k) < .5) {Object.assign(q, t); return true;}}} else if (this.clear(q, k)) return true; const q0 = {...q}; b.q = q; try {for (let u = 6; u <= 90; u += 6) for (const [e, p, f] of [[1, 0, 0], [1, .5, 0], [1, -.3, 0], [.7, 0, -1], [0, 1, 0], [0, 0, -1]]) {Object.assign(q, q0); b.set('aE' + s, q0['aE' + s] + u*e*D); b.set('aP' + s, q0['aP' + s] + u*p*D); b.set('eF' + s, q0['eF' + s] + u*f*D); pair(); b.settle(q); if (this.hit(q, k) < .5) return true;}} finally {b.q = own;} Object.assign(q, q0); return false;
  }
  /* every limb out of the others: for a pose that was given at once */
  all(q) {
    if (this.load) {const d = this.dress(q); for (const s of this.load.sides) q['aE' + s] = d['aE' + s];}
    const two = (K, e = 1e-6) => K.every(k => Math.abs(q[k + 'L'] - q[k + 'R']) < e), even = two([...ARM, ...LEG, 'pS', 'wF', 'wD']) && Math.abs(q.sLB) + Math.abs(q.sAR) + Math.abs(q.hY) + Math.abs(q.hT) < .01 && (!this.load || this.load.sides.length === 2); // the same on both sides stays the same
    if (even && this.hit(q, 'armL') >= .5) {const t = {...q}; if (this.away(t, 'armL', true)) {Object.assign(q, t); return this.hit(q, 'armR') < 2;}}
    for (let n = 0; n < 3; n++) {let ok = true; for (const k of ['legL', 'legR', 'armL', 'armR']) if (this.hit(q, k) >= .5) {ok = false; k.startsWith('arm') ? this.away(q, k) : this.clear(q, k);} if (ok) return true;} return false;}
  /* takes joints from where they are towards new angles in small steps, so that nothing jumps through the body: a leg stops when it meets something, an arm gives way as long as it can. Returns the angles reached */
  go(q, to) {
    const n = Math.max(1, Math.ceil(Math.max(...Object.keys(to).map(k => Math.abs(to[k] - q[k])))/(2*D))), from = {...q}; let ok = {...q};
    for (let i = 1; i <= n; i++) {const t = {...ok}; for (const k in to) t[k] = from[k] + (to[k] - from[k])*i/n; this.b.settle(t); let free = true;
      for (const k in this.limb) {const was = this.hit(ok, k); if (this.hit(t, k) <= Math.max(.5, was)) continue; if (k.startsWith('leg')) {free = false; break;} const s = k.slice(-1), moved = Object.keys(to).find(j => j.endsWith(s) && ARM.includes(j.slice(0, -1))); if (!this.clear(t, k, moved)) {free = false; break;}}
      if (!free) break; ok = t;}
    return ok;
  }
}

// Movement and muscle-force model. Units: mm, degrees in the UI, radians inside. Axes: +x body left, -y front, +z up.
// Joint axes, couplings, masses, muscle paths and strengths come from MyoSim (Apache-2.0), registered onto this body.
export const G9 = 9.81;
export const BACK = [0,28,1360]; // where a bar carried on the back presses on the trunk (rest pose, mm)
const M = { // 3x4 row-major affine helpers
  id: () => [1,0,0,0, 0,1,0,0, 0,0,1,0],
  mul(a, b) {const o = new Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r*4+c] = a[r*4]*b[c] + a[r*4+1]*b[4+c] + a[r*4+2]*b[8+c] + (c === 3 ? a[r*4+3] : 0); return o;},
  pt: (a, p) => [a[0]*p[0]+a[1]*p[1]+a[2]*p[2]+a[3], a[4]*p[0]+a[5]*p[1]+a[6]*p[2]+a[7], a[8]*p[0]+a[9]*p[1]+a[10]*p[2]+a[11]],
  inv(a) {const t = [a[3],a[7],a[11]], r = [a[0],a[4],a[8],a[1],a[5],a[9],a[2],a[6],a[10]]; return [r[0],r[1],r[2],-(r[0]*t[0]+r[1]*t[1]+r[2]*t[2]), r[3],r[4],r[5],-(r[3]*t[0]+r[4]*t[1]+r[5]*t[2]), r[6],r[7],r[8],-(r[6]*t[0]+r[7]*t[1]+r[8]*t[2])];},
  rot([x,y,z], th, [px,py,pz]) {
    const c = Math.cos(th), s = Math.sin(th), k = 1-c, r = [c+x*x*k, x*y*k-z*s, x*z*k+y*s, y*x*k+z*s, c+y*y*k, y*z*k-x*s, z*x*k-y*s, z*y*k+x*s, c+z*z*k];
    return [r[0],r[1],r[2],px-r[0]*px-r[1]*py-r[2]*pz, r[3],r[4],r[5],py-r[3]*px-r[4]*py-r[5]*pz, r[6],r[7],r[8],pz-r[6]*px-r[7]*py-r[8]*pz];
  }};
export {M};
const poly = (c, x) => {let v = 0; for (let i = c.length; i--;) v = v*x + c[i]; return v;};
const D = Math.PI/180;
export const DOF = { // name, limits (deg), sign shown to the user
  aE:['Käden nosto', 1, 145], aP:['Noston suunta: sivulle – eteen', -11, 108], aR:['Olkavarren kierto', -80, 57], eF:['Kyynärpään koukistus', 0, 130], pS:['Kämmenen kääntö', -88, 80], wF:['Ranteen koukistus', -45, 45], wD:['Ranteen taivutus sivulle', -10, 25], fF:['Sormet nyrkkiin', 0, 1],
  hF:['Lonkan koukistus', -30, 115], hA:['Lonkan loitonnus', -28, 45, -1], hR:['Lonkan kierto', -40, 40], kF:['Polven koukistus', -2, 120], nF:['Nilkan koukistus', -40, 30], tF:['Varpaat', -30, 30],
  sFE:['Selän taivutus eteen', -25, 75, -1], sLB:['Selän taivutus sivulle', -30, 30], sAR:['Selän kierto', -20, 20], hN:['Pään nyökkäys', -45, 45], hY:['Pään kierto', -75, 75], hT:['Pään kallistus', -35, 35]};
// Measured range of young men (about 18-39 years), mean and SD (deg) at each end, in the signs of DOF; both sides averaged where given. Mostly Moromizato 2016 (42 men, moved by the examiner); forearm Zwerus 2019 (60 men 18-39, moved by the examiner, SD from the 95 % CI), hip rotation Han 2015 (117 men, sitting, moved by the examiner), wrist to the side PMC6692155 (15 men, forearm neutral), neck PMC5808011 (10 men, own movement), lower back Dreischarf 2014 (79 men 20-39), elbow bending stays with the 42 men: Zwerus gives 151 instead of 141, but then the forearm sinks 10 mm into the biceps of this body; big toe PMC4512018 (32 people, 15 of them men). Trunk rotation (sAR) has no entry: the chest is one rigid piece here, so the limit is the model's own.
export const ROM = {aE:[null, [174.7,6.5]], aP:[[-54.3,8.3], [130.7,8.6]], aR:[[-91.5,10.1], [58.4,10.9]], eF:[[-3.2,4.6], [141,5.1]], pS:[[-93.1,6.6], [84.7,6.1]], wF:[[-79,9.6], [87,8.5]], wD:[[-35.1,11.5], [23.4,10]],
  hF:[[-17.9,3.9], [126.7,5.1]], hA:[[-13.7,7.7], [32.1,4.1]], hR:[[-43.2,8.6], [41.4,7.5]], kF:[[-2,3.7], [147.1,6.4]], nF:[[-50.1,6.1], [22.3,6.8]], tF:[null, [82.8,12.2]], sFE:[[-24.9,9.4], [54.8,9.1]], sLB:[[-24.8,4.4], [24.8,4.4]], hN:[[-66,6], [61,8]], hY:[[-65.5,8], [65.5,8]], hT:[[-44.5,8.5], [44.5,8.5]]};
const LOOSE = {eF:-12, kF:-13.4}; // hyperextension measured in hypermobile people, men and women together: elbow PMC11795088 (median of 11, 6 men), knee PMC13661152 (Beighton 6 or more, 13 people, under anaesthesia)
/* The free pose stops earlier than a real joint, where the skin and the muscles of this model still keep a natural shape: how much skin is crushed or overstretched was measured over the whole range, and the ends were looked at (testit/yksikko.mjs keeps the shoulder and the neck within this). The model's own, not a measurement of people. A stiff or flexible person gets 5 % less or more for each SD. */
export const TIGHT = {aE:[null, 110], aP:[-25, 100], aR:[-60, 45], eF:[null, 130], pS:[null, 60], wF:[-45, 45], wD:[-15, 20], hF:[-12, 105], hA:[-10, 25], hR:[-25, 25], kF:[null, 125], nF:[-35, 25], tF:[-25, 40], sFE:[-20, 40], sLB:[-16, 16], sAR:[-12, 12], hN:[-30, 22], hY:[-45, 45], hT:[-25, 25]};
const TOP = [[-25, 60], [0, 85], [45, 95], [80, 110]], TURN = [[-25, -45], [0, -30], [45, -12], [90, 0]]; // direction of the arm, deg: how high it goes, and the middle of its turn when it is level
const along = (L, x) => {let i = 1; while (i < L.length - 1 && x > L[i][0]) i++; const [a, b] = L[i-1], [c, d] = L[i], t = Math.max(0, Math.min(1, (x - a)/(c - a))); return b + (d - b)*t;};
export function range(k, mob) { // limits shown to the user, deg. mob.z: how many SDs from the mean, mob.loose: hypermobile, mob.tight: the free pose
  const [, a, b] = DOF[k], m = ROM[k] || [null, null]; if (!mob || !ROM[k] && !mob.tight) return [a, b]; let lo = m[0] ? m[0][0] - mob.z*m[0][1] : a, hi = m[1] ? m[1][0] + mob.z*m[1][1] : b; if (k === 'eF' || k === 'kF') lo = Math.min(lo, k === 'eF' ? 5 : 3); if (mob.loose && LOOSE[k]) lo = Math.min(lo, LOOSE[k]); if (k === 'aE') hi = Math.min(hi, 180); const t = mob.tight && TIGHT[k], e = 1 + .05*mob.z; if (t) {if (t[0] !== null) lo = Math.max(lo, t[0]*e); if (t[1] !== null) hi = Math.min(hi, t[1]*e);} return [Math.round(lo), Math.round(hi)];
}
export const MID = ['sFE','sLB','sAR','hN','hY','hT'];
const CH = {arm:['aP','aE','aR','eF','pS','wD','wF','fF'], leg:['hF','hA','hR','kF','nF'], trunk:['sFE','sLB','sAR']};
const TS = [1/1.875, 1/1.8645, 1/1.1356]; // MyoSim spreads one lumbar coordinate over five coupled joints

export class Body {
  constructor(rig, mus) {
    // a positive toe angle lifts the toes, as in a heel raise; the source file has it the other way round
    this.g = rig.groups.map(g => /^toes/.test(g.n) ? {...g, j:g.j.map(j => ({...j, c:j.c.map(v => -v), z:-j.z}))} : g); this.ix = Object.fromEntries(this.g.map((g, i) => [g.n, i])); this.mus = mus; this.rest = {};
    for (const k of Object.keys(DOF)) for (const s of MID.includes(k) ? [''] : ['R','L']) this.rest[k+s] = rig.rest[k] || 0; this.rest.ote = null; // no grip
    this.q = {...this.rest}; const tot = this.g.reduce((a, g) => a + g.m, 0); this.g.forEach(g => {g.m *= 70/tot; g.j.forEach(j => {j.z = poly(j.c, this.rest[j.d]);});}); this.mass = 70;
    this.load = 0; this.at = 'hand'; this.root = M.id(); this.stand = true; this.balance = true; this.G = this.fk(this.q); this.prep();
  }
  lim(k) {const e = DOF[k] ? k : k.slice(0, -1), s = DOF[e][3], [a, b] = range(e, this.mob), f = k[0] === 'f' ? 1 : D; return s < 0 ? [-b*f, -a*f] : [a*f, b*f];}
  set(k, v) {const b = DOF[k] ? k : k.slice(0, -1); if (!DOF[b]) return; const [lo, hi] = this.lim(k); this.q[k] = Math.min(Math.max(hi, this.rest[k]), Math.max(Math.min(lo, this.rest[k]), v));}
  settle(q) { // an arm goes less high the further back it points: overhead in front, 90 degrees at the back end of the sideways swing
    if (this.mob) for (const s of 'RL') {const back = range('aP', this.mob)[0]*D, top = this.lim('aE' + s)[1], P = Math.min(0, q['aP' + s]); q['aE' + s] = Math.min(q['aE' + s], top + (Math.PI/2 - top)*Math.min(1, P/back));}
    if (!this.mob?.tight) return; const e = 1 + .05*this.mob.z; // joints that share the same skin: the further one goes, the less is left for the others
    for (const s of 'RL') {const P = q['aP' + s]/D, E = q['aE' + s] = Math.min(q['aE' + s], along(TOP, P)*e*D), u = Math.max(0, Math.min(1, (E/D - 45)/45)), w = u*u*(3 - 2*u), c = along(TURN, P)*w, h = (w*-8 + 45)*e, [lo, hi] = this.lim('aR' + s); q['aR' + s] = Math.max(Math.max(lo, (c - h)*D), Math.min(Math.min(hi, (c + h)*D), q['aR' + s]));}
    for (const [K, most] of [[['hN', 'hY', 'hT'], 1.15], [['sFE', 'sLB', 'sAR'], 1.15], [['hAR', 'hRR'], 1.2], [['hAL', 'hRL'], 1.2]]) {const n = Math.hypot(...K.map(k => {const [a, b] = this.lim(k); return q[k]/(q[k] < 0 ? a : b);})); if (n > most) for (const k of K) q[k] *= most/n;}
  }
  fk(q, girdle) { // girdle: joint angles for collar bone and shoulder blade, when these are held still
    const o = [], all = q;
    for (const g of this.g) {q = girdle && /^(clav|scap)/.test(g.n) ? girdle : all;
      let t = g.p < 0 ? this.root : o[g.p];
      const own = all.ote?.[g.n]; if (own) { // a grip solved beforehand (ote.js): a finger bone gets its own angle, collar bone and thumb root an extra turn
        if (own.t) t = M.mul(t, M.rot(own.x, own.t, g.j[0].p)); if (own.a !== undefined) {o.push(M.mul(t, M.rot(g.j[0].a, own.a, g.j[0].p))); continue;}}
      for (const j of g.j) {const v = poly(j.c, q[j.d]) - j.z; if (Math.abs(v) < 1e-7) continue; t = M.mul(t, j.t === 'r' ? M.rot(j.a, v, j.p) : [1,0,0,j.a[0]*v, 0,1,0,j.a[1]*v, 0,0,1,j.a[2]*v]);}
      o.push(t);
    } return o;
  }
  prep() {
    this.kids = this.g.map((_, i) => {const s = new Set([i]); this.g.forEach((g, k) => {if (s.has(g.p)) s.add(k);}); return s;});
    this.sole = {}; for (const [s, x] of [['R',-1],['L',1]]) this.sole[s] = [[78*x,-18,-3],[70*x,-165,-1],[95*x,-150,-1]];
    this.unit = []; this.raw = {}; /* strength of the source model: training and the fit above change how hard an arm muscle pulls, not how tightly it stretches */ const rs = this.rest;
    for (const [c, t] of Object.entries(this.mus)) for (const s of c === 'trunk' ? [''] : ['R','L']) for (const m of t.m) {
      const u = {...m, co:m.c, s: s || (m.n.endsWith('_l') ? 'L' : 'R'), ch: c + s, k:m.d.map(i => CH[c][i] + s), mid:m.d.map(i => t.mid[i]), half:m.d.map(i => t.half[i]), sc:m.d.map(i => c === 'trunk' ? TS[i] : 1), ex:m.e.map(e => [...e].map(Number))}; this.raw[m.n.replace(/_[rl]$/, '')] = m.F; u.F *= (STRENGTH.find(([re]) => re.test(m.n)) || [0, 1.6])[1];
      {const tendon = Math.max(.02, u.lt - u.r0*u.l0), fibre = 23.4/u.l0; u.stiff = fibre/(1 + .25*fibre*tendon/35);} /* short-range stiffness of a muscle for each newton: 23.4 times force per fibre length (Cui 2008, Hu 2011), in series with its tendon at a quarter of full force */ u.b = m.n.replace(/_[rl]$/, ''); u.len0 = this.len(u, rs)[0]; this.unit.push(u);
    }
    // Muscles that hold the shoulder blade are missing from the source model. Strength from muscle cross-sections (Johnson 1994), raised so that both shoulders can hold the 200 kg offered for the deadlift; lever arms in metres for turning the blade upwards (all torque of the deltoid passes through the blade, so its rotators are given enough leverage to match), pulling it back and lifting the shoulder (Seth 2016).
    for (const s of 'RL') for (const [b, F, r] of GIRDLE) this.unit.push({b, n:b, s, ch:'girdle' + s, k:[], F:F*2.6, arm:r, len0:1, L:1, ratio:1, pas:0, act:F*2.6});
    const kn = d => this.g[this.ix[d]].j[0].p, palm = s => {const a = kn('d2a'+s), e = kn('d5a'+s), c = a.map((v, i) => (v+e[i])/2), f = unit3(sub3(c, [s === 'L' ? 246 : -246,-115,815])), n = unit3(cross(f, unit3(sub3(a, e)))).map(v => s === 'L' ? v : -v); return c.map((v, i) => v - 10*f[i] + 21*n[i]);}; this.palm = {L:palm('L'), R:palm('R')}; // where the drawn handle sits in the closed hand
  }
  len(u, q) { // muscle-tendon length (m) and its derivatives dL/dq
    // An arm behind the body can be written in two ways: turned half round and raised, or straight ahead and lowered below rest. The muscle paths were fitted near the second one.
    const s = u.s, P = q['aP'+s]; if (u.ch[0] === 'a' && P < -.35) {const v = {...q}; v['aP'+s] = P + Math.PI; v['aE'+s] = -q['aE'+s]; const b = this.len1(u, v, -.63), /* lever arms of latissimus and teres major stay near 3 cm when the arm goes back (Ackland 2008), the fit loses them */ t = Math.min(1, (-.35 - P)/.5), k = u.k.indexOf('aE'+s); if (k >= 0) b[1][k] *= -1; if (t >= 1) return b; const a = this.len1(u, q); return [a[0]*(1-t) + b[0]*t, a[1].map((x, i) => x*(1-t) + b[1][i]*t)];}
    return this.len1(u, q);
  }
  len1(u, q, low) {
    const n = u.k.length, pw = [], over = []; for (let i = 0; i < n; i++) {const z = (q[u.k[i]]*u.sc[i] - u.mid[i])/u.half[i], [l0, hi] = FIT[u.k[i].slice(0, 2)] || [-1.05, 1.05], lo = low && u.k[i][1] === 'E' ? low : l0, x = Math.max(lo, Math.min(hi, z)), p = [1]; over.push((z - x)*u.half[i]/u.sc[i]); for (let j = 1; j < 7; j++) p[j] = p[j-1]*x; pw.push(p);}
    let L = 0; const dL = new Array(n).fill(0);
    for (let t = 0; t < u.ex.length; t++) {const e = u.ex[t]; let v = u.co[t]; for (let i = 0; i < n; i++) v *= pw[i][e[i]]; L += v;
      for (let i = 0; i < n; i++) {if (!e[i]) continue; let w = u.co[t]*e[i]; for (let j = 0; j < n; j++) w *= pw[j][j === i ? e[j]-1 : e[j]]; dL[i] += w/u.half[i]*u.sc[i];}}
    for (let i = 0; i < n; i++) {L += dL[i]*over[i]; if (/^aR/.test(u.k[i]) && /^(TRI|BIC)/.test(u.b)) dL[i] = Math.max(-.008, Math.min(.008, dL[i]));} // a muscle that runs along the upper arm can hardly turn it; the fitted curve says otherwise
    if (!low && u.ch[0] === 'a') {const i = u.k.indexOf('aE'+u.s), r = i < 0 ? null : shoulderArm(u.b, q['aE'+u.s]/D, q['aP'+u.s]/D); if (r !== null) dL[i] = -r;}
    for (const [k, re, f] of ARMS) if (re.test(u.b)) {const i = u.k.indexOf(k + (u.ch === 'trunk' ? '' : u.s)); if (i >= 0) dL[i] *= f;}
    if (/^TRI/.test(u.b)) {const i = u.k.indexOf('eF'+u.s); dL[i] = Math.max(.018, dL[i]);} // measured lever arm of triceps stays near 2 cm in deep flexion (An 1981)
    return [L, dL];
  }
  static fl(L, a, b) {if (L <= a || L >= b) return 0; const p = .5*(a+1), r = .5*(1+b); let x; if (L <= p) {x = (L-a)/(p-a); return .5*x*x;} if (L <= 1) {x = (1-L)/(1-p); return 1-.5*x*x;} if (L <= r) {x = (L-1)/(r-1); return 1-.5*x*x;} x = (b-L)/(b-r); return .5*x*x;}
  static fp(L, b, m) {const r = .5*(1+b); if (L <= 1) return 0; if (L <= r) {const x = (L-1)/(r-1); return m*.5*x*x;} return m*(.5+(L-r)/(r-1));}
  // Plants the feet: turns and moves the whole body so that the standing foot lies flat on the floor, and leans at the ankles to keep the centre of mass over the feet.
  // Every step of this is smooth: between two feet and one the weight moves over little by little, so that the body does not jump when a foot leaves the floor. hold {s, from, w, k, firm}: the foot that carries when a leg has been moved by hand; w: how far the weight has come over to it from the share it had (from), 0-1; k: how much of this is in force; firm: 1 while the leg is being moved, 0 when both feet may share the weight again near the floor.
  plant() {
    const ix = this.ix, soft = (a, b, x) => {const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t);}; let W = null;
    const run = () => {
      this.root = M.id(); let G = this.fk(this.q); const nor = {}, want = {};
      for (const s of 'RL') {const H = G[ix['foot'+s]]; nor[s] = [H[2], H[6], H[10]]; const h = Math.max(0, this.q['tF'+s] || 0); want[s] = [0, -Math.sin(h), Math.cos(h)];}
      const pit = s => Math.atan2(nor[s][1], nor[s][2]) - Math.atan2(want[s][1], want[s][2]);
      const put = (r, l) => {const a = pit('R')*r + pit('L')*l, R = M.rot([1,0,0], a, [0,0,0]);
        // keep the heading: only tilt, then put the ankles back where they stood
        this.root = R; G = this.fk(this.q); const low = {}; for (const s of 'RL') low[s] = Math.min(...this.sole[s].map(p => M.pt(G[ix['foot'+s]], p)[2])); return low;};
      const ang = Math.abs(pit('R') - pit('L'))/D; let low = put(.5, .5), r = .5; const one = soft(.4, 1, Math.max(ang/9, Math.abs(low.R - low.L)/22)); // 0: both feet stand, 1: one of them
      if (one) {const a = put(1, 0), b = put(0, 1); r += (soft(-12, 12, b.L - b.R - a.R + a.L) - .5)*one;} this.share = {ang, r}; const H = this.hold; if (H) {const to = H.from + ((H.s === 'R' ? 1 : 0) - H.from)*H.w; r += (to - r)*(one + (1 - one)*Math.max(1 - H.w, H.firm))*H.k; this.share.r = r;} low = put(r, 1 - r); W = {R:r, L:1 - r};
      let dx = 0, dy = 0; for (const s of 'RL') {const p = [78*(s === 'L' ? 1 : -1), -60, 40], w = M.pt(G[ix['foot'+s]], p); dx += (p[0]-w[0])*W[s]; dy += (p[1]-w[1])*W[s];}
      this.root = M.mul([1,0,0,dx, 0,1,0,dy, 0,0,1,-Math.min(low.R, low.L)], this.root); this.on = [...'RL'].filter(s => W[s] > .2); G = this.fk(this.q); let c = 0, m = 0, k = 0; for (const [i, p, w] of this.points()) {const y = M.pt(G[i], p); c += y[1]*w; k += y[0]*w; m += w;} return [c/m, k/m];
    };
    let c = run()[0];
    if (this.balance) {const y = -113 - 45*Math.min(1, Math.max(0, this.q.tFR + this.q.tFL)/.6), q0 = {R:this.q.nFR, L:this.q.nFL}; let a = 0; for (let i = 0; i < 6 && Math.abs(c - y) > .3; i++) {a += Math.max(-.12, Math.min(.12, (c - y)/950)); a = Math.max(-.6, Math.min(.6, a)); for (const s of 'RL') {const [lo, hi] = this.lim('nF'+s); this.q['nF'+s] = Math.max(lo, Math.min(hi, q0[s] + a*Math.min(1, 2*W[s])));} c = run()[0];} this.lean = q0;}
  }
  // A leg that is pulled off the floor cannot carry the body: when the other foot is up as well, it comes down first, as in a step. s is the pulled leg. Gives the old angles of the other leg, or null when nothing had to change.
  step(s) {
    const o = s === 'R' ? 'L' : 'R', K = ['hF','hA','hR','kF','nF','tF'], own = {R:this.q.nFR, L:this.q.nFL}, hold = this.hold, plant = () => {this.q.nFR = own.R; this.q.nFL = own.L; this.hold = null; this.plant(); this.hold = hold;}; plant();
    if (this.on.includes(o)) {this.q.nFR = own.R; this.q.nFL = own.L; return null;} const was = Object.fromEntries(K.map(k => [k+o, k === 'nF' ? own[o] : this.q[k+o]]));
    for (const u of [.75, .5, .25, 0]) {for (const k in was) this.q[k] = this.rest[k] + (was[k] - this.rest[k])*u; own[o] = this.q['nF'+o]; plant(); if (this.on.includes(o)) break;}
    this.q.nFR = own.R; this.q.nFL = own.L; return was;
  }
  points() {
    const p = this.g.map((x, i) => [i, x.c, x.m]).filter(x => x[2] > 0), ix = this.ix;
    if (this.load) {if (this.at === 'back') p.push([ix.chest, BACK, this.load]); else for (const s of this.at === 'handR' ? 'R' : this.at === 'handL' ? 'L' : 'RL') p.push([ix['hand'+s], this.palm[s], this.load/(this.at === 'hand' || this.at === 'bar' ? 2 : 1)]);}
    return p;
  }
  // A recorded pose is a few degrees uncertain, but a person moving slowly on two flat feet always keeps the weight over the middle of the feet; leaning towards the toes takes work from the front of the thighs (Kitamura 2019).
  // So in slow movements the body is leaned at the ankles, at most 4 degrees, until the centre of mass is within 4 mm of the middle of the feet. w tells how calm the stance is, 0-1.
  sway(near, pts) {
    const ix = this.ix, G = this.fk(this.q), ramp = (a, b, x) => {const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t);}, com = H => {let m = 0; const c = [0,0,0]; for (const [i, p, k] of pts) {const w = M.pt(H[i], p); m += k; for (let j = 0; j < 3; j++) c[j] += w[j]*k;} return c.map(v => v/m);};
    const at = x => {const r = this.root; this.root = x.root; const H = this.fk(x.q); this.root = r; return com(H);}, a = at(near.before), b = at(near.after), speed = Math.hypot(...sub3(b, a))/(2*near.h)*1e-3;
    const f = ['R','L'].map(s => this.sole[s].map(p => M.pt(G[ix['foot'+s]], p))), mid = f.map(([h, t]) => [(h[0]+t[0])/2, (h[1]+t[1])/2, (h[2]+t[2])/2]), dir = unit3([0,1].map(k => f[0][1][k]-f[0][0][k] + f[1][1][k]-f[1][0][k]).concat(0));
    const tilt = Math.max(...f.map(([h, t]) => Math.abs(h[2]-t[2]))), low = Math.max(...mid.map(p => p[2])), apart = Math.abs(dot3(sub3(mid[0], mid[1]), dir));
    const w = ramp(1.1, .8, speed)*ramp(35, 20, tilt)*ramp(60, 35, low)*ramp(110, 60, apart); if (!w) return {w};
    const c = com(G), off = dot3(sub3(c, mid[0].map((v, i) => (v + mid[1][i])/2)), dir), out = Math.sign(off)*Math.max(0, Math.abs(off) - 4), e = w*Math.max(-.07, Math.min(.07, out/Math.max(400, c[2]))); if (Math.abs(e) < 1e-4) return {w};
    const an = ['R','L'].map(s => M.pt(G[ix['foot'+s]], g0(this.g[ix['foot'+s]]))), p = an[0].map((v, i) => (v + an[1][i])/2), R = M.rot([dir[1], -dir[0], 0], e, p), move = x => ({q:{...x.q, nFR:x.q.nFR - e, nFL:x.q.nFL - e}, root:M.mul(R, x.root)}), n = move({q:this.q, root:this.root});
    return {w, q:n.q, root:n.root, near:{...near, before:move(near.before), after:move(near.after)}};
  }
  /* A whole recorded movement seen once, before its single poses are solved: which foot is on the floor when, and how hard the floor pushes.
     Accelerations at one moment are smeared over a fifth of a second, which lets floor force leak into the flight phases of running and jumping. Nothing pushes on a body in the air, so the leaked push is returned to the contacts beside it: the total over the movement stays what the recording says.
     pose(i) gives {q, root} of frame i, s the playback speed as a multiple of the recorded one, dt seconds between frames. Returns {on:[feet per frame], fz:[floor force in body weights] or null when a foot is always down}. */
  tour(...a) {const g = this.tourBy(...a); let r; while (!(r = g.next()).done); return r.value;}
  *tourBy(pose, n, loop, s, dt, plate) { // stops after each frame with the body as it was, so that a page can draw in between; // plate: forces of a force plate for each frame, used near the recorded speed
    if (plate && Math.abs(s - 1) < .15) return {plate, on:plate.R.map((_, i) => ['R','L'].filter(f => plate[f][i][2] > .03)), fz:null, cop:plate.R.map(() => ({}))};
    const pts = this.points(), keep = this.root, ix = this.ix, C = [], Z = [], B = [], X = i => loop ? (i + n)%n : Math.max(0, Math.min(n-1, i)); let m = 0; for (const p of pts) m += p[2];
    for (let i = 0; i < n; i++) {const x = pose(i); this.root = x.root; const G = this.fk(x.q); C.push(pts.reduce((v, [k, p, w]) => v + M.pt(G[k], p)[2]*w, 0)/m); Z.push(['R','L'].map(z => lowest(this, G, z))); B.push(['R','L'].map(z => M.pt(G[ix['foot'+z]], this.sole[z][1]))); this.root = keep; yield;}
    const h = 2, raw = C.map((c, i) => !loop && (i < h || i >= n-h) ? 1 : Math.max(0, 1 + s*s*(C[X(i+h)] - 2*c + C[X(i-h)])*1e-3/(h*h*dt*dt)/G9)), real = s > .9 ? raw : C.map((c, i) => 1 + (C[X(i+h)] - 2*c + C[X(i-h)])*1e-3/(h*h*dt*dt)/G9);
    const on = Z.map((z, i) => {let o = ['R','L'].filter((_, k) => {const v = Math.abs(Z[X(i+1)][k] - Z[X(i-1)][k])*1e-3/(2*dt); return z[k] < 30 && (v < .35 || z[k] < 5);});
      if (o.length === 2) {const v = [0,1].map(k => [0,1].map(j => (B[X(i+1)][k][j] - B[X(i-1)][k][j])*1e-3/(2*dt))); if (Math.max(...z) > 6 && Math.hypot(v[0][0]-v[1][0], v[0][1]-v[1][1]) > .6) o = [z[0] < z[1] ? 'R' : 'L'];} // two feet that slide past each other cannot both be planted: the higher one is swinging by
      if (!o.length && real[i] > .45) {const v = [0,1].map(k => Math.hypot(...[0,1,2].map(j => B[X(i+1)][k][j] - B[X(i-1)][k][j]))); o = [(Math.min(...z) < 30 ? z[0] < z[1] : v[0] < v[1]) ? 'R' : 'L'];} // no free fall, so something carries the body: the foot at the floor, or the one at rest on a stair
      return o;}); if (on.every(o => o.length)) return {on, fz:null, cop:yield* this.path(pose, n, X, on, null, s, dt)};
    const fz = raw.map((v, i) => on[i].length ? v : 0), leak = raw.map((v, i) => on[i].length ? 0 : v);
    if (s > .9) for (let i = 0; i < n; i++) if (leak[i]) for (const d of [-1, 1]) for (let k = 1; k < n; k++) {const j = X(i + d*k); if (on[j].length) {const g = []; for (let e = 0; e < n && on[X(j + d*e)].length && g.length < 8; e++) g.push(X(j + d*e)); const S = g.reduce((v, x) => v + fz[x], 0) || 1, w = g.map(x => fz[x]/S); g.forEach((x, e) => {fz[x] += .5*leak[i]*w[e];}); break;} if (!loop && (j === 0 || j === n-1)) break;}
    return {on, fz, cop:yield* this.path(pose, n, X, on, fz, s, dt)};
  }
  // The pressure point travels smoothly under a foot from landing to push-off, but read frame by frame it jumps by centimetres with the noise of the recorded accelerations. So it is averaged over the neighbouring frames of the same contact (Gaussian, 50 ms), weighted with the floor force. Unit: foot length from the middle of the sole.
  *path(pose, n, X, on, fz, s, dt) {
    const keep = this.root, ix0 = (b, f) => b.ix['foot'+f];
    // A running step (one foot, in the air before and after, under .35 s): from the heel the point reaches half of the foot length in 42 ms and stays between 50 and 80 % until the end (Cavanagh and Lafortune 1980). The foot is 245 mm long, its heel point 24 mm from the back.
    const T = on.map(() => undefined) , at = (p, L) => (245*p - 24)/L - .5; if (fz) for (let i = 0; i < n; i++) if (on[i].length === 1 && !on[X(i-1)].length && X(i-1) !== i) {const f = on[i][0]; let k = 1; while (k < n && on[X(i+k)].length === 1 && on[X(i+k)][0] === f && X(i+k) !== X(i+k-1)) k++; const T1 = k*dt/s; if (on[X(i+k)].length || T1 > .35) continue;
      const G = (this.root = pose(i).root, this.fk({...this.rest, ...pose(i).q})), [a, b] = [0,1].map(j => M.pt(G[ix0(this, f)], this.sole[f][j])), L = Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]), fore = a[2] - b[2] > 15; for (let e = 0; e < k; e++) {const t = (e + .5)*dt/s, p = t < .042 ? (fore ? .65 : .10 + .40*t/.042) : (fore ? .65 : .5) + (fore ? .15 : .3)*(t - .042)/Math.max(.01, T1 - .042); T[X(i+e)] = {[f]:at(Math.min(.8, p), L)};} this.root = keep; yield;}
    const h = 3, one = i => {if (!on[i].length) return {}; const q0 = this.q, r0 = this.root, st = this.stand, x = pose(i); this.q = {...this.rest, ...x.q}; this.root = x.root; this.stand = true; const near = {before:pose(i-h), after:pose(i+h), h:h*dt/s, on:on[i], probe:true, step:T[i]}; if (fz) near.fz = fz[i]; const c = this.solve(near); this.q = q0; this.root = r0; this.stand = st; return Object.fromEntries((Array.isArray(c) ? c : [] /* in the air at a high speed: nothing presses the floor */).map(c => [c.s, c]));}, P = []; for (let i = 0; i < n; i++) {P.push(one(i)); yield;}
    const sd = .05*s/dt; return P.map((c, i) => Object.fromEntries(Object.keys(c).map(f => {let a = 0, b = 0; for (const d of [-1, 1]) for (let e = d < 0 ? 0 : 1; e <= 3*sd; e++) {const j = X(i + d*e), o = P[j][f]; if (!o) break; const w = Math.exp(-e*e/2/sd/sd)*Math.max(o.w, 1); a += o.u*w; b += w;} return [f, a/b];})));
  }
  // Muscle forces for the current pose. near = {before:{q,root}, after:{q,root}, h} adds inertia from a recorded movement.
  solve(near) {
    const g = this.g, ix = this.ix, pts = this.points(), root0 = this.root; if (!near && this.stand) this.plant(); let q = this.q; const calm = near ? this.sway(near, pts) : {w:0}; if (calm.q) {q = calm.q; near = calm.near; this.root = calm.root;} const G = this.G = this.fk(q);
    const W = pts.map(([i, p]) => M.pt(G[i], p)); let A0 = W.map(() => [0,0,0]);
    if (near) {const keep = this.root, at = x => {this.root = x.root; const H = this.fk(x.q); return pts.map(([i, p]) => M.pt(H[i], p));}, a = at(near.before), b = at(near.after); this.root = keep; A0 = W.map((w, i) => w.map((v, k) => (a[i][k] - 2*v + b[i][k])/(near.h*near.h)*1e-3));}
    let mt = 0; const c = [0,0,0], F = [0,0,0]; W.forEach((w, i) => {const m = pts[i][2]; mt += m; for (let k = 0; k < 3; k++) {c[k] += w[k]*m; F[k] += m*(A0[i][k] + (k === 2 ? G9 : 0));}}); this.com = c.map(v => v/mt); this.total = mt;
    const low = {}; for (const s of 'RL') low[s] = lowest(this, G, s);
    const knee = {}; if (near) for (const s of 'RL') {const p = [s === 'L' ? 76 : -76,-128,395], w = M.pt(G[ix['shin'+s]], p); if (w[2] < 30) knee[s] = {p, w};} // a knee on the floor carries its share
    const on = near ? near.on || ['R','L'].filter(s => low[s] < 30) : this.stand ? this.on : []; this.feet = on; this.grfz = F[2]; let cop = {}; this.out = 0;
    const push = d => {A0 = A0.map(a => a.map((v, k) => v + d[k])); for (let k = 0; k < 3; k++) F[k] += mt*d[k];}; const floor = near?.lattia; if (floor) {const w = mt*G9, sum = [0,0,0]; for (const s of on) {const [f, l, z] = floor[s]; sum[0] += l*w; sum[1] -= f*w; sum[2] += z*w;} push(sum.map((v, k) => (v - F[k])/mt)); this.grfz = F[2]; // measured with a force plate in the same recording, in body weights. The movement gets the small push that brings it into line with the plate
      for (const s of on) {const [f, l, z, u, v] = floor[s], x = s === 'L' ? 1 : -1, b = M.pt(G[ix['foot'+s]], [78*x, 6, -2]), d = sub3(M.pt(G[ix['toes'+s]], [84*x, -239, 4]), b), L = Math.hypot(...d), n = unit3(d), h = unit3([n[0], n[1], 0]), S = (u*L + b[2]*n[2])/Math.max(.2, dot3(h, n)); // the pressure point sits at the same share of the foot as in the measurement
        cop[s] = {f:[l*w, -f*w, z*w], p:M.pt(M.inv(G[ix['foot'+s]]), [b[0] + S*h[0] - h[1]*v*L, b[1] + S*h[1] + h[0]*v*L, 0])};}
    } else if (near && near.fz !== undefined) {push([0, 0, (near.fz*G9 - F[2]/mt)]); if (!near.fz) push([-F[0]/mt, -F[1]/mt, 0]); this.grfz = F[2];}
    if (!floor && on.length && F[2] > 20) {
      // Where the floor pushes. The point follows from the accelerations, and they are the least certain input: an error of 1 m/s2 moves it by 10 cm. So the further they carry it from under the centre of mass, the less they are believed (30 % error against the 4 cm by which the pressure point wanders under a foot; 2 degrees of doubt in the pose, 3 cm at the hips, count too, see sway); the rest comes from how a foot is used, further back when the body is behind it, further forward when the body has passed it.
      const step = Math.min(...on.map(s => low[s])), fl = step > 30 ? step : 0, z = [0,0]; W.forEach((w, i) => {const m = pts[i][2]; for (const k of [0,1]) z[k] += m*((A0[i][2] + G9)*w[k] - A0[i][k]*(w[2] - fl));}); z[0] /= F[2]; z[1] /= F[2];
      const cm = this.com, trust = near ? 1600/(1600 + 1000*(1 - (calm.w || 0)) + (.3*Math.hypot(z[0]-cm[0], z[1]-cm[1]))**2) : 1, y = [0,1].map(k => cm[k] + (z[k]-cm[k])*trust);
      const T = on.map(s => {const H = G[ix['foot'+s]], b = M.pt(H, this.sole[s][1]), a = knee[s] ? knee[s].w : M.pt(H, this.sole[s][0]), up = a[2] - b[2]; const e = knee[s] ? .5 : .5 + .5*(Math.max(0, Math.min(1, (up-10)/30)) - Math.max(0, Math.min(1, (-up-10)/30))); return {a, b, m:[(a[0]+b[0])/2, (a[1]+b[1])/2], c:[0,1].map(k => a[k] + (b[k]-a[k])*e), up:knee[s] ? 0 : up};});
      let h = [1], base = T[0].c; if (on.length === 2) {const a = T[0].c, b = T[1].c, /* the ball of a foot whose heel is up */ d = [b[0]-a[0], b[1]-a[1]], t = Math.max(0, Math.min(1, ((y[0]-a[0])*d[0] + (y[1]-a[1])*d[1])/(d[0]*d[0]+d[1]*d[1] || 1))); h = [1-t, t]; base = [a[0]+d[0]*t, a[1]+d[1]*t];}
      const P = [0,0]; on.forEach((s, i) => {const {a, b, m, up} = T[i], L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, u = [(b[0]-a[0])/L, (b[1]-a[1])/L], ax = v => v[0]*u[0] + v[1]*u[1], r = [y[0]-base[0] + T[i].c[0]-m[0], y[1]-base[1] + T[i].c[1]-m[1]], g = on.length === 1 ? ax([cm[0]-m[0], cm[1]-m[1]]) : ax([y[0]-base[0], y[1]-base[1]]), use = Math.tanh(g/250)*L/4 /* under a flat foot the point stays in the middle half (Cavanagh and Lafortune 1980); the ends are reached with the heel or the toes up */, ramp = (p, q, x) => Math.max(0, Math.min(1, (x-p)/(q-p)));
        // the skin of the heel touches the floor 15 mm behind the heel point, the toes carry to 30 mm in front of the ball; a raised heel or raised toes carry nothing
        const lo = -L/2 - (knee[s] ? 20 : 12) + (L + 12 - 25)*ramp(10, 40, up), hi = L/2 + 30 - (L + 30 - 30)*ramp(10, 40, -up), raw = Math.max(lo, Math.min(hi, ax(r))), run = near?.step?.[s], mix = run === undefined ? use : Math.max(lo, Math.min(hi, run*L)), sure = near ? (run === undefined ? trust : trust*.39/(1 - .61*trust)) /* the measured path of a running step is known to 25 mm, not 40 */ *1600/(1600 + (ax(r) - raw)**2) : 1 /* a point outside the foot is an error in itself */, A = Math.max(lo, Math.min(hi, near?.cop?.[s] !== undefined ? near.cop[s]*L : raw*sure + mix*(1-sure))), S = Math.max(-34, Math.min(34, -r[0]*u[1] + r[1]*u[0])), p = [m[0]+u[0]*A-u[1]*S, m[1]+u[1]*A+u[0]*S, fl]; P[0] += p[0]*h[i]; P[1] += p[1]*h[i]; cop[s] = {p, A, L};}); if (near?.probe) {this.root = root0; return on.map(s => ({s, u:cop[s].A/cop[s].L, w:this.grfz}));}
      // The same correction goes back to the accelerations: the body as a whole gets the sideways push that keeps the floor force and the movement in balance, as far as friction allows.
      const lim = .8*F[2] /* assumed for a sports shoe on a dry floor; shop grip tests of basketball shoes give about .8 */, d = [0,1].map(k => (z[k]-P[k])*F[2]/(cm[2]-fl)), H = [F[0]+d[0], F[1]+d[1]], l = Math.hypot(...H), n = l > lim ? H.map(v => v*lim/l) : H; push([(n[0]-F[0])/mt, (n[1]-F[1])/mt, 0]); this.out = Math.hypot(H[0]-n[0], H[1]-n[1])*(cm[2]-fl)/F[2]; this.grfz = F[2];
      on.forEach((s, i) => {const {p, A, L} = cop[s], f = F.map(v => v*h[i]); if (knee[s]) {const t = Math.max(0, Math.min(1, .5 + A/L)); cop[s] = {f:f.map(v => v*t), p:this.sole[s][1], k:{f:f.map(v => v*(1-t)), p:knee[s].p}};} else cop[s] = {f, p:M.pt(M.inv(G[ix['foot'+s]]), p)};});
    }
    this.grf = cop; const act = on.filter(s => cop[s]);
    const res = {}; this.joint = {}; const turn = {};
    // generalised gravity/floor torque by central differences of the potential
    const torque = (k, held) => {const h = 1e-3, E = [1,-1].map(d => {const H = this.fk({...q, [k]:q[k]+d*h}, held ? q : undefined); let v = 0; for (let n = 0; n < pts.length; n++) {const [i, p, m] = pts[n], w = M.pt(H[i], p), a = A0[n]; v -= m*(a[0]*w[0] + a[1]*w[1] + (a[2] + G9)*w[2]);} for (const f of act) {const w = M.pt(H[ix['foot'+f]], cop[f].p), a = cop[f].f; v += a[0]*w[0] + a[1]*w[1] + a[2]*w[2]; const o = cop[f].k; if (o) {const w = M.pt(H[ix['shin'+f]], o.p); v += o.f[0]*w[0] + o.f[1]*w[1] + o.f[2]*w[2];}} return v;}); return (E[0]-E[1])/(2*h)*1e-3;};
    // A weight held above a joint is like a ball on top of a hill: it stays only if the muscles on both sides make the joint stiff enough. How stiff (Nm/rad): the second derivative of the potential.
    const curve = k => {const h = .02, [a, o, b] = [1,0,-1].map(d => {const H = this.fk({...q, [k]:q[k]+d*h}); let v = 0; for (let n = 0; n < pts.length; n++) {const [i, p, m] = pts[n], w = M.pt(H[i], p), c = A0[n]; v -= m*(c[0]*w[0] + c[1]*w[1] + (c[2] + G9)*w[2]);} return v;}); return Math.max(0, (a - 2*o + b)/(h*h)*1e-3);};
    const names = (s, ch) => CH[ch].filter(k => k !== 'fF').map(k => k + s);
    for (const s of ['','R','L']) for (const ch of s ? ['arm','leg'] : ['trunk']) for (const k of names(s, ch)) this.joint[k] = -(turn[k] = torque(k));
    // Two feet on the floor also push against each other through it. Friction lets the legs share the work like struts: this push along the line between the feet evens out the joint loads.
    this.strut = 0; if (act.length === 2 && !floor) { // a measured force has it already
      const w = act.map(f => M.pt(G[ix['foot'+f]], cop[f].p)), d = unit3([w[1][0]-w[0][0], w[1][1]-w[0][1], 0]), g = {}; let up = 0, dn = 1e-6;
      act.forEach((f, i) => {for (const k of names(f, 'leg')) {const h = 1e-3, [a, b] = [1,-1].map(e => M.pt(this.fk({...q, [k]:q[k]+e*h})[ix['foot'+f]], cop[f].p)); g[k] = (i ? 1 : -1)*(d[0]*(a[0]-b[0]) + d[1]*(a[1]-b[1]))/(2*h)*1e-3; const c = STRONG[k.slice(0, 2)]**2; up -= turn[k]*g[k]/c; dn += g[k]*g[k]/c;}});
      const lim = .45*Math.min(...act.map(f => cop[f].f[2])); this.strut = Math.max(-lim, Math.min(lim, up/dn)); for (const k in g) {turn[k] += this.strut*g[k]; this.joint[k] = -turn[k];}
    }
    for (const s of ['','R','L']) for (const ch of s ? ['arm','leg'] : ['trunk']) {
      const ks = names(s, ch), n = ks.length, Q = ks.map(k => turn[k]), rests = ch === 'arm' && this.at === 'back' && this.load > 0; /* the bar rests on the shoulders, the hands only steady it */
      // Raising the arm also turns the shoulder blade, which trapezius and serratus do. The muscles of the upper arm only carry the turn in the shoulder joint itself.
      let blade = 0; if (ch === 'arm') {blade = Q[1] - torque('aE'+s, true); Q[1] -= blade;}
      if (ch === 'trunk' && Q[0] > 0 !== DOF.sFE[3] < 0) Q[0] -= Math.sign(Q[0])*Math.min(45, .15*Math.abs(Q[0])); // pressure in the belly props the spine up under load (Cholewicki 1999)
      // Standing with a load, the trunk is held in balance over the pelvis: shifting it by up to 3 cm replaces muscle work, so neither belly nor back has to hold a small leftover torque.
      if (ch === 'trunk' && calm.w) {const c = G[ix.chest], lean = Math.acos(Math.max(-1, Math.min(1, c[10]))), t = Math.max(0, Math.min(1, (30*D - lean)/(15*D))), up = pts.reduce((v, [i, , m]) => this.kids[ix.chest].has(i) ? v + m : v, 0), band = calm.w*t*up*G9*.03; Q[0] -= Math.sign(Q[0])*Math.min(band, Math.abs(Q[0]));}
      const U = this.unit.filter(u => u.ch === ch + s), A = U.map(u => {
        const [L, dL] = this.len(u, q), nl = Math.max(/^(LAT|PEC)/.test(u.b) ? .6 : -9, u.r0 + (L-u.lt)/u.l0) /* the fitted paths of these fans leave some bundles slacker than they can be, which switched the upper latissimus off */, r = ks.map(k => {const i = u.k.indexOf(k); return i < 0 ? 0 : -dL[i]*.95;}); u.L = L; u.ratio = Math.max(.3, u.r0 + (L-u.lt)/u.l0)/Math.max(.3, u.r0 + (u.len0-u.lt)/u.l0); u.act = u.F*Body.fl(nl, u.lmin, u.lmax); u.pas = (ch === 'arm' ? .35*this.raw[u.b] : u.F)*Body.fp(nl - Math.max(0, u.r0 + (u.len0-u.lt)/u.l0 - 1.05), u.lmax, u.fp); /* no resting muscle is taut when standing */ u.r = r; return r.map(x => x*u.act);});
      if (ch !== 'arm' && near) relaxed(U, Q, ks); for (const u of U) u.r.forEach((x, i) => {Q[i] += x*u.pas;});
      const slack = ks.map(k => SLACK[k.slice(0, 2)] ?? .4), stops = this.stops(ch, s, q, G, ks);
      if (ch === 'arm') ['eF','aE','aP'].forEach(k => {const need = curve(k+s)/50; if (need < .02) return; const i = ks.indexOf(k+s), n = Q.length; U.forEach((u, j) => {A[j].push(-u.r[i]*u.r[i]*u.act*u.stiff/50);}); stops.forEach(p => p.j.push(0)); Q.push(need); slack.push(.05); stops.push({j:[...Array(n).fill(0), 1], s:20, one:true}); for (const p of stops) while (p.j.length < n + 1) p.j.push(0);}); // see curve
      const {a, R, y, part} = within(A, Q, slack, stops, (this.dual ||= {})[ch+s], n); this.dual[ch+s] = y; (this.part ||= {})[ch+s] = part;
      if (rests) a.fill(0);
      U.forEach((u, i) => {u.a0 = u.a = a[i]; u.force = a[i]*u.act + u.pas;}); ks.forEach((k, i) => {res[k] = R[i];});
      if (ch === 'arm') { // the shoulder girdle as a whole: turning the blade up, pulling the shoulder back, lifting it
        const kid = this.kids[ix['clav'+s]], C = M.pt(G[ix.chest], [s === 'L' ? 18 : -18, -139, 1350]), g = G[ix.chest], up = [g[2], g[6], g[10]], fw = [-g[1], -g[5], -g[9]], T = [0,0,0]; pts.forEach(([i, p, m], n) => {if (kid.has(i) && !(rests && i === ix.chest)) {const w = W[n], a = A0[n], t = cross(sub3(w, C), [-m*a[0], -m*a[1], -m*(a[2] + G9)]); for (let k = 0; k < 3; k++) T[k] += t[k]*1e-3;}});
        const e = s === 'L' ? 1 : -1, V = this.unit.filter(u => u.ch === 'girdle'+s), need = [blade, e*dot3(T, up), e*dot3(T, fw)], hold = [{j:[0,0,1], s:70, one:true}];
        // An arm that hangs straight from its load drags the shoulder and the blade to the end of their travel, where ligaments and stretched muscle share the load.
        const sh = M.pt(G[ix['hum'+s]], g0(this.g[ix['hum'+s]])), hd = M.pt(G[ix['hand'+s]], this.palm[s]), arm = unit3(sub3(hd, sh)), hang = Math.max(0, Math.min(1, (-arm[2] - .8)/.15)); if (hang) hold.push({j:[0,1,0], s:70*hang, one:true}, {j:[1,0,0], s:40*hang, one:true});
        if (this.at === 'bar' && this.load) {const ax = unit3(sub3(M.pt(G[ix.handL], this.palm.L), M.pt(G[ix.handR], this.palm.R))), t = cross(sub3(hd, C), ax).map(v => v*1e-3), k = 'aE'+s, dx = keep => {const [a, b] = [1,-1].map(d => M.pt(this.fk({...q, [k]:q[k]+d*1e-3}, keep ? q : undefined)[ix['hand'+s]], this.palm[s])); return dot3(ax, sub3(a, b))/2;}; hold.push({j:[dx(false) - dx(true), e*dot3(t, up), e*dot3(t, fw)], s:120});}
        const o = optimise(V.map(u => u.arm.map(x => x*u.act)), need, [10, 6, 12], hold, this.dual['girdle'+s]); this.dual['girdle'+s] = o.y; this.girdle = {...this.girdle, [s]:need}; V.forEach((u, i) => {u.a0 = u.a = rests ? 0 : o.a[i]; u.force = u.a*u.act;});
      }
    }
    this.res = res; this.root = near ? root0 : this.root; return this;
  }
  // What carries load besides muscle: joints near the end of their range lean on ligaments and bone, and a bar held in both hands passes sideways push and twist from hand to hand.
  stops(ch, s, q, G, ks) {
    const L = [], at = k => ks.map(x => x === k ? 1 : 0), neg = v => v.map(x => -x), ramp = (a, b, x) => {const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t);};
    if (ch === 'arm') {
      const e = ramp(18*D, 4*D, q['eF'+s]); if (e) L.push({j:at('eF'+s), s:60*e, one:true}); // straight elbow
      const b = ramp(16*D, 2*D, Math.abs(q['aE'+s])); if (b) L.push({j:at('aE'+s), s:80*b, one:true}, {j:at('aP'+s), s:20*b}); // the arm hangs against the side
      const r = q['aR'+s]/D; L.push({j:at('aR'+s), s:5 + 25*Math.max(ramp(-45, -80, r), ramp(30, 57, r))}); // capsule of the shoulder
      if (this.at === 'bar' && this.load) {
        const h = 1e-3, i = this.ix['hand'+s], p = this.palm[s], fw = unit3([-G[0][1], -G[0][5], 0]), ax = unit3(sub3(M.pt(G[this.ix.handL], this.palm.L), M.pt(G[this.ix.handR], this.palm.R))), J = ks.map(k => {const [a, b] = [1,-1].map(d => this.fk({...q, [k]:q[k]+d*h})[i]); const u = M.pt(a, p), v = M.pt(b, p), m = M.mul(a, M.inv(b)); return {x:dot3(ax, sub3(u, v))/(2*h)*1e-3, y:dot3(fw, sub3(u, v))/(2*h)*1e-3, w:[m[9]-m[6], m[2]-m[8], m[4]-m[1]].map(z => z/(4*h))};});
        const z = [0,0,1], y = unit3(cross(z, ax)); L.push({j:J.map(o => o.x), s:120}, {j:J.map(o => dot3(o.w, z)), s:12}, {j:J.map(o => dot3(o.w, y)), s:12});
        // a bar that touches the legs leans on them: the legs can push it forwards, never pull it back
        const P = [['thigh', [79,-94,817]], ['shin', [76,-71,425]], ['foot', [82,-62,51]]].map(([n, v]) => M.pt(G[this.ix[n+s]], s === 'L' ? v : [-v[0], v[1], v[2]])), g = M.pt(G[i], p), k = g[2] > P[1][2] ? 0 : 1, t = Math.max(0, Math.min(1, (P[k][2] - g[2])/Math.max(1, P[k][2] - P[k+1][2]))), gap = dot3(fw, sub3(g, P[k].map((v, n) => v + (P[k+1][n] - v)*t))), c = ramp(170, 120, gap); if (c) L.push({j:J.map(o => o.y), s:120*c, one:true});
      }
    } else if (ch === 'leg') {
      const k = ramp(8*D, 0, q['kF'+s]), h = ramp(-6*D, -22*D, q['hF'+s]); if (k) L.push({j:at('kF'+s), s:60*k, one:true}); if (h) L.push({j:at('hF'+s), s:60*h, one:true});
    } else {const f = ramp(30*D, 70*D, -q.sFE); if (f) L.push({j:at('sFE'), s:80*f, one:true});}
    return L;
  }
  muscle(names, s) { // totals for one atlas muscle
    const U = this.unit.filter(u => u.s === s && names.includes(u.b)); if (!U.length) return null; let F = 0, f = 0, a = 0, r = 0, L = 0, L0 = 0;
    for (const u of U) {F += u.F; f += u.force; a += u.a*u.F; r += u.ratio*u.F; L += u.L; L0 += u.len0;} return {F, f, a:a/F, ratio:r/F, len:L/L0};
  }
}
/* Passive tension of stretched muscle can help to carry a joint, but in a recorded pose it cannot be more than the joint needs: the person got there and stayed there without pulling against his own hamstrings or calves. Where the model says more, this person's muscles are longer than the model's, and their tension is lowered until it just carries the joint. Q is the torque to balance, u.r the lever arms. */
function relaxed(U, Q, ks) {
  const main = ks.map((k, i) => k[1] === 'F' ? i : -1).filter(i => i >= 0), helps = (u, i) => main.some(l => l !== i && Math.abs(Q[l]) > 10 && u.r[l]*Q[l] < 0); // a hamstring that carries the hip may well tighten the knee
  for (let t = 0; t < 12; t++) {let worst = .5, j = -1, P = 0, L = null;
    for (const i of main) for (const d of [-1, 1]) {const with_ = d*Q[i] < 0, V = U.filter(u => u.r[i]*d > 0 && u.pas > 0 && (with_ || !helps(u, i))), p = V.reduce((v, u) => v + u.r[i]*u.pas*d, 0), over = with_ ? p - Math.abs(Q[i]) : p; if (over > worst) {worst = over; j = i; P = p; L = V;}}
    if (j < 0) return; for (const u of L) u.pas *= 1 - worst/P;}
}
const lowest = (b, G, s) => Math.min(...b.sole[s].map(p => M.pt(G[b.ix['foot'+s]], p)[2]), M.pt(G[b.ix['toes'+s]], [s === 'L' ? 84 : -84,-239,4])[2]);
const g0 = g => g.j[0]?.p || [0,0,0];
export function plateAt(T, i, j, w) { // force plate reading between two frames; a foot in the air has no pressure point, so there the other frame's is used
  const lattia = {}; for (const s of 'RL') {const a = T[s][i], b = T[s][j], p = a[2] ? b[2] ? w : 0 : 1; lattia[s] = a.map((v, k) => k < 3 ? v*(1-w) + b[k]*w : v*(1-p) + b[k]*p);} return {on:['R','L'].filter(s => lattia[s][2] > .03), lattia};
}
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], sub3 = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], dot3 = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2], unit3 = a => {const l = Math.hypot(...a) || 1; return a.map(v => v/l);};
// Where the fitted muscle paths can be trusted, in units of the fit. Near their ends the curves bend away from measured lever arms: hip extensors lose theirs beyond 65 degrees of flexion (known for this model, Catelli 2019; compare Nemeth and Ohlsen 1985). Outside, the last good lever arm is kept.
const FIT = {hF:[-1.05, .27], aE:[-.88, .95]};
// Lever arms that the source model has too short, scaled to measured ones: gluteus maximus 79 mm at the hip in standing and the hamstrings 61 mm, growing to 80 mm at 40 degrees of flexion (Nemeth and Ohlsen 1985; model 56, 44 and 56 mm), back extensors 6 cm at the lumbar spine (used for powerlifters by Cholewicki 1991, model 33-38 mm).
const ARMS = [['hF', /^glmax/, 1.4], ['hF', /^(bflh|semi)/, 1.4], ['sFE', /^(IL_|LTp)/, 1.6], ['sFE', /^MF_/, 1.4]];
// Lever arms (mm) of the shoulder muscles for raising the arm, measured in eight shoulders (Ackland 2008, table 1): [greatest, at which angle, least, at which angle] when the arm goes up sideways, in the plane of the shoulder blade and forwards. Between the two angles the curve is taken as smooth, outside them as level.
// The source model loses them near the top: there the front of the deltoid had 2 mm in front of the body where 40 mm was measured. Angles are those of the shoulder joint itself, about two thirds of the whole movement; the share turns by the plane (GH, measured from this skeleton).
const ACKLAND = {DELT1:[[30.2,120,2.0,2.5], [39.3,120,2.1,2.5], [40.0,120,11.6,2.5]], DELT2:[[29.1,86,8.3,2.5], [33.1,120,6.7,2.5], [12.2,120,0,2.5]], DELT3:[[-15.9,5,2.0,120], [-14.9,34,3.0,120], [-33.0,30,-16.3,120]], SUPSP:[[25,6,8,120], [32.1,2.5,11.5,120], [42.6,2.5,1.6,120]], PECM1:[[11.2,120,-3,2.5], [30.2,120,3.1,2.5], [53.7,71,9.6,2.5]], PECM2:[[-32.9,41,-17.7,120], [-12.7,38,-2.9,120], [15.9,45,4.4,2.5]], PECM3:[[-33.6,64,-16.2,120], [-22.2,68,-12.4,120], [-9.3,98,1.9,2.5]], LAT1:[[-29.9,71,-4.4,10], [-31.5,71,-7.8,10], [-22.1,45,-0.1,120]], LAT2:[[-38.6,64,-16.9,10], [-21,10,-6.4,120], [-7.8,30,-0.7,98]], LAT3:[[-38.1,71,-3.3,10], [-28.9,10,-9.9,120], [-10.8,53,-2.9,120]], TMAJ:[[-46.1,83,-12.1,10], [-47.3,87,-18.6,15], [-54.4,56,-19.7,120]], SUBSC:[[-12.9,93,2.1,6.7], [-0.7,84,0.7,16], [23.3,2.5,-3.1,116]], INFSP:[[12.2,51,3.4,120], [17.2,2.5,4.5,120], [0.2,28,3,120]], TMIN:[[-3.3,18,5.1,120], [2,25,-0.8,120], [-18.7,2.5,2.2,120]]};
const GH = [[.78, .775, .757, .741, .722], [.633, .639, .646, .65, .654], [.641, .668, .713, .749, .788]], GHX = [10, 45, 90, 120, 150];
export function shoulderArm(b, E, P) { // metres per radian of the whole movement, + lifts the arm. E, P in degrees
  const T = ACKLAND[b]; if (!T) return null; const sm = t => {t = Math.max(0, Math.min(1, t)); return t*t*(3-2*t);}, i = Math.max(0, Math.min(3, GHX.findIndex(x => x > E) < 0 ? 3 : GHX.findIndex(x => x > E) - 1)), w = Math.max(0, Math.min(1, (E - GHX[i])/(GHX[i+1] - GHX[i])));
  const v = T.map(([a, x, c, z], k) => {const s = GH[k][i]*(1-w) + GH[k][i+1]*w, t = E*s; return (c + (a - c)*sm((t - z)/(x - z)))*s*1e-3;}); P = Math.max(0, Math.min(90, P)); return P < 30 ? v[0] + (v[1]-v[0])*sm(P/30) : v[1] + (v[2]-v[1])*sm((P-30)/60);
}
// How strong each muscle group is, as a multiple of the source model. The source model's limb muscles give two to four times the torque measured in men at the ankle, the hip and the back of the thigh,
// so with one common factor those muscles looked idle. The factors are fitted (tyokalut/liike/voimat.py) so that the greatest isometric torque of each joint equals the one measured in young men, times 1.6 for men with years of strength training (Maden-Wilkinson 2020):
// lower limb Anderson 2007 (knee straightening 196, bending 104, hip bending 136, ankle lifting 40 Nm at 70 kg), ankle pushing 155 PMC3949211, hip straightening 324 for a trained man (3.59 Nm/kg at 70-85 % of the greatest deadlift, Choe 2021; without the 1.6), hip to the sides PMC8179216, shoulder Holzbaur 2007 through Vidt 2012, Lategan 2011 and doi 10.3390/jfmk11010020, elbow Sale 1993 and PMC6467829.
// Trunk: trained men, extension 440 and flexion 297 Nm (PMC5833971), without the 1.6. Forearm and hand keep the 1.6 alone, because no fitting measurement was found.
// Thigh and hip are an exception: they keep the strength of the source model, so the hip is about 2.5 times stronger than measured (straightening 745-853 Nm against 324, knee bending 362-397 against 150-167). The percentages of the buttocks and the hamstrings are therefore too low, while their order among the muscles fits EMG (tyokalut/liike/vert.mjs: squat 0.90, deadlift 0.95).
// Fitted to measured torque by functional group (tyokalut/liike/sovita_jalka.py; node paikkaa.mjs <folder> lonkka) they rise above the back extensors in the squat (rank 0.64), because back extensors (model 22, EMG 55 %) and rectus femoris (1, 51 %) come out too low.
// Shoulder: one common factor for every muscle of the joint, fitted to the seven shoulder torques (tyokalut/liike/sovita_olka.py). No measurement tells the three parts of the deltoid or the cuff muscles apart, so separate factors per part were not determined by the data.
const STRENGTH = [
  [/^(vas|recfem)/, 1.01],
  [/^(bflh|semi|bfsh|glmax|iliacus|psoas|sart|tfl|add|grac|glm|piri)/, 1.4],
  [/^(gas|soleus)/, 0.59],
  [/^(tibpost|fhl|fdl|per)/, 0.73],
  [/^(tibant|edl|ehl)/, 0.87],
  [/^(DELT|PEC|LAT|TMAJ|TMIN|CORB|SUPSP|INFSP|SUBSC)/, 2.21],
  [/^TRI/, 3.03],
  [/^ANC/, 1.57],
  [/^(BIC|BRA$|BRD)/, 1.42],
  [/^(IL_|LTp|MF_|QL)/, 2.37],
  [/^(rect_abd|EO|IO)/, 3.0],
  [/^Ps/, 2.14]];
const STRONG = {hF:250, hA:130, hR:60, kF:250, nF:160}; // Nm, typical strength of each leg joint, used only to share load between the legs
// Reserve in Nm that costs as much as one muscle at full effort: ligaments and joint shape carry part of the twisting and side loads, almost nothing of the main bending.
const SLACK = {hA:1.5, hR:30 /* the small deep rotators of the hip are not in the model */, pS:4, wD:5, wF:3, sL:1.6, sA:1.6};
const GIRDLE = [['TRPd', 420, [.004,.025,.080]], ['TRPt', 560, [.006,.075,.030]], ['TRPa', 380, [.030,.050,-.045]], ['SERR', 620, [.045,-.070,-.015]], ['RHMa', 300, [-.006,.055,.030]], ['RHMi', 120, [-.006,.050,.035]], ['LEVS', 180, [-.012,.015,.070]]];
const ADD = 'addmagDist addmagIsch addmagMid';
export const MAP = [[/adductor brevis/,'addbrev'],[/adductor longus/,'addlong'],[/adductor magnus/,ADD],[/adductor minimus/,ADD],[/long head of biceps femoris/,'bflh'],[/short head of biceps femoris/,'bfsh'],[/extensor digitorum longus/,'edl'],[/extensor hallucis longus/,'ehl'],[/flexor digitorum longus/,'fdl'],[/flexor hallucis longus/,'fhl'],
  [/lateral head of gastroc/,'gaslat'],[/medial head of gastroc/,'gasmed'],[/calcaneal tendon/,'gaslat gasmed soleus'],[/gluteus maximus/,'glmax1 glmax2 glmax3'],[/gluteus medius/,'glmed1 glmed2 glmed3'],[/gluteus minimus/,'glmin1 glmin2 glmin3'],[/gracilis/,'grac'],[/iliacus/,'iliacus'],[/fibularis brevis/,'perbrev'],[/fibularis longus/,'perlong'],[/piriformis/,'piri'],[/psoas/,'psoas'],
  [/rectus femoris/,'recfem'],[/sartorius/,'sart'],[/semimembranosus/,'semimem'],[/semitendinosus/,'semiten'],[/soleus/,'soleus'],[/tensor fasciae/,'tfl'],[/tibialis anterior/,'tibant'],[/tibialis posterior/,'tibpost'],[/vastus intermedius/,'vasint'],[/vastus lateralis/,'vaslat'],[/vastus medialis/,'vasmed'],
  [/clavicular part of deltoid/,'DELT1'],[/acromial part of deltoid/,'DELT2'],[/spinal part of deltoid/,'DELT3'],[/supraspinatus/,'SUPSP'],[/infraspinatus/,'INFSP'],[/subscapularis/,'SUBSC'],[/teres minor/,'TMIN'],[/teres major/,'TMAJ'],[/clavicular part of pectoralis/,'PECM1'],[/sternocostal part/,'PECM2'],[/abdominal part of pec/,'PECM3'],[/latissimus/,'LAT1 LAT2 LAT3'],[/coracobrachialis/,'CORB'],
  [/long head of triceps/,'TRIlong'],[/lateral head of triceps/,'TRIlat'],[/medial head of triceps/,'TRImed'],[/anconeus/,'ANC'],[/supinator/,'SUP'],[/long head of biceps brachii/,'BIClong'],[/short head of biceps brachii/,'BICshort'],[/^brachialis/,'BRA'],[/brachioradialis/,'BRD'],[/carpi radialis longus/,'ECRL'],[/carpi radialis brevis/,'ECRB'],[/extensor carpi ulnaris/,'ECU'],[/flexor carpi radialis/,'FCR'],[/flexor carpi ulnaris/,'FCU'],[/palmaris longus/,'PL'],[/pronator teres/,'PT'],[/pronator quadratus/,'PQ'],
  [/flexor digitorum superficialis/,'FDS2 FDS3 FDS4 FDS5'],[/flexor digitorum profundus/,'FDP2 FDP3 FDP4 FDP5'],[/^extensor digitorum$/,'EDC2 EDC3 EDC4 EDC5'],[/extensor digiti minimi/,'EDM'],[/extensor indicis/,'EIP'],[/extensor pollicis longus/,'EPL'],[/extensor pollicis brevis/,'EPB'],[/flexor pollicis longus/,'FPL'],[/abductor pollicis longus/,'APL'],[/opponens pollicis/,'OP'],
  [/rectus abdominis/,'rect_abd'],[/iliocostalis lumborum/,'IL_*'],[/longissimus thoracis/,'LTp*'],[/quadratus lumborum/,'QL_*'],[/multifidus/,'MF_*'],[/external oblique/,'EO*'],[/internal oblique/,'IO*'],
  [/descending part of trapezius/,'TRPd'],[/transverse part of trapezius/,'TRPt'],[/ascending part of trapezius/,'TRPa'],[/serratus anterior/,'SERR'],[/rhomboid major/,'RHMa'],[/rhomboid minor/,'RHMi'],[/levator scapulae/,'LEVS']];

// Smallest sum of cubed efforts that balances the joints: min 1/3 sum(a^3) + 1/2 sum((R/s)^2) with 0 <= a <= 1 and A a + stops + Q + R = 0,
// where s is the reserve of each joint and every stop is a passive support, one-way or two-way. Solved exactly through its small dual with a damped Newton method.
function optimise(A, Q, slack, stops, y0) {
  const n = Q.length, N = A.length, S = slack.map(s => s*s), y = y0?.length === n ? y0 : new Array(n).fill(0), a = new Float64Array(N), P = stops.map(s => ({j:s.j, c:s.s*s.s, one:s.one})), at = (r, y) => {let v = 0; for (let k = 0; k < n; k++) v += r[k]*y[k]; return v;}; let R = [];
  const phi = y => {let v = 0; for (let k = 0; k < n; k++) v += y[k]*y[k]*S[k]/2 - y[k]*Q[k]; for (let i = 0; i < N; i++) {const t = -at(A[i], y); v += t <= 0 ? 0 : t < 1 ? t*Math.sqrt(t)*2/3 : t - 1/3;} for (const p of P) {const t = -at(p.j, y); if (t > 0 || !p.one) v += p.c*t*t/2;} return v;};
  for (let it = 0; it < 80; it++) {
    const H = [], g = new Array(n), add = (r, c, h) => {for (let k = 0; k < n; k++) {if (!r[k]) continue; g[k] -= r[k]*c; if (h) for (let m = 0; m < n; m++) H[k][m] += h*r[k]*r[m];}}; for (let k = 0; k < n; k++) {H[k] = new Array(n).fill(0); H[k][k] = S[k] + 1e-9; g[k] = y[k]*S[k] - Q[k];}
    for (let i = 0; i < N; i++) {const t = -at(A[i], y), c = a[i] = t <= 0 ? 0 : t < 1 ? Math.sqrt(t) : 1; if (c) add(A[i], c, c < 1 ? .5/Math.max(c, .001) : 0);} // least sum of cubed efforts (Crowninshield and Brand 1981): effort is the square root of the dual pull
    for (const p of P) {const t = -at(p.j, y); if (t > 0 || !p.one) add(p.j, p.c*t, p.c);}
    R = y.map((v, k) => -v*S[k]); if (Math.max(...g.map(Math.abs)) < 1e-4) break;
    const d = lin(H, g.map(v => -v)), f0 = phi(y), sl = d.reduce((x, v, k) => x + v*g[k], 0); let t = 1; while (t > 1e-6 && phi(y.map((v, k) => v + t*d[k])) > f0 + 1e-4*t*sl) t *= .5; for (let k = 0; k < n; k++) y[k] += t*d[k];
  }
  return {a, R, y};
}

// When a load asks for more than the muscles have, the least-squares answer lets go of the main task to save side torques, and a heavier weight then showed LESS work. So the largest part of the task that can be carried is found instead: all muscles that help stay at their limit. part: that share, 1 when the load can be held.
function within(A, Q, slack, stops, y0, n) {
  const ok = o => !o.R.some((r, k) => k < n && slack[k] < 1 && Math.abs(r) > Math.max(1, .03*Math.abs(Q[k]))), run = (p, y) => optimise(A, Q.map(v => v*p), slack, stops, y);
  let o = run(1, y0); if (ok(o)) return {...o, part:1}; let lo = 0, hi = 1, best = null; for (let i = 0; i < 7; i++) {const p = (lo + hi)/2, t = run(p); if (ok(t)) {lo = p; best = t;} else hi = p;}
  best ||= run(lo); return {...best, R:best.R.map((r, k) => k < n ? r - (1 - lo)*Q[k] : r), part:lo}; // the leftover counts from the whole task, so that the page can tell when the load is too much
}

function lin(H, b) { // small dense solve with pivoting
  const n = b.length; H = H.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {let p = c; for (let r = c+1; r < n; r++) if (Math.abs(H[r][c]) > Math.abs(H[p][c])) p = r; [H[c], H[p]] = [H[p], H[c]]; const d = H[c][c] || 1e-9; for (let r = c+1; r < n; r++) {const f = H[r][c]/d; if (f) for (let k = c; k <= n; k++) H[r][k] -= f*H[c][k];}}
  const x = new Array(n); for (let i = n-1; i >= 0; i--) {let v = H[i][n]; for (let k = i+1; k < n; k++) v -= H[i][k]*x[k]; x[i] = v/(H[i][i] || 1e-9);} return x;
}

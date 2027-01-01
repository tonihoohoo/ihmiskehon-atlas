// How the hands hold a 28 mm bar and how the bar lies on the back. The numbers were solved against the real surfaces of this body: every finger bone closes until it touches the bar,
// and the bar rests 1 mm deep in the trapezius just below the spine of C7 (high bar). The two sets are for the visible surface, muscle or skin: 'hang' for a weight held in the hands, 'back' for the back squat, where the bar crosses the palm at a slant so that the wrist stays straight. Left side in mm and radians, the right is its mirror image.
export const OTE = {
  muscle:{hang:{p:[263.9,-156.9,758.8],ax:[0.9708,0.0311,-0.2378],f:{d2:[1.45,0.92,0.45],d3:[1.4,1.32,0.54],d4:[1.36,1.24,0.94],d5:[1.2,1,0.82]},t:[0,0,-1.16,0.96]},
    back:{p:[262.9,-157.3,754.9],ax:[0.9967,0.0358,0.0732],f:{d2:[1.52,0.86,0.78],d3:[1.36,1.45,1.02],d4:[1.21,1.45,0.4],d5:[0.89,1.15,0.95]},t:[0,0,-1.21,0.85],bar:[26,1360],arm:{aE:10.6,aP:-43.9,aR:-86.7,eF:138,pS:4.9,wF:11,wD:20},blade:12.5}},
  skin:{hang:{p:[264,-156.7,754.6],ax:[0.9708,0.0311,-0.2378],f:{d2:[1.03,1.22,0.02],d3:[1.1,1.4,0.3],d4:[1.1,1.32,0.55],d5:[1.09,1.03,0.81]},t:[0,0,-0.45,0.53]},
    back:{p:[262.8,-160.2,753.7],ax:[0.9953,0.0749,0.0607],f:{d2:[1.37,0.55,0.94],d3:[1.2,1.15,0.36],d4:[1.04,1.15,0.3],d5:[0.74,1.15,0.31]},t:[0.42,-0.5,-0.4,0.75],bar:[40,1360],arm:{aE:11.2,aP:-58.6,aR:-93.2,eF:138,pS:0.8,wF:14.5,wD:20},blade:12.5}}
};
export const BAR = {r:14, collar:655, end:1100, sleeve:25}; // Olympic bar, mm
const D = Math.PI/180, FW = [-0.217,-0.303,-0.928]; // the line of the hand, round which the thumb root turns
// joint overrides for Body.fk: q.ote[group] = {a:angle of the finger bone, t:extra turn, x:its axis}
const table = {}; for (const v in OTE) for (const h in OTE[v]) {const o = OTE[v][h], T = table[v + h] = {L:{}, R:{}}; for (const s of 'LR') {const e = s === 'L' ? 1 : -1, t = T[s]; for (const d in o.f) o.f[d].forEach((a, i) => {t[d + 'abc'[i] + s] = {a};}); o.t.slice(0, 3).forEach((a, i) => {t['d1' + 'abc'[i] + s] = {a};}); Object.assign(t['d1a' + s], {t:o.t[3]*e, x:[FW[0]*e, FW[1], FW[2]]}); if (o.blade) {t['clav' + s] = {t:o.blade*D*e, x:[0,0,1]}; t['scap' + s] = {t:-.4*o.blade*D*e, x:[0,0,1]};}}}
export function hold(q, view, sides, back) { // closes the hands; with the bar on the back also draws the shoulder blades together and takes the arms to the bar
  const h = back ? 'back' : 'hang', o = OTE[view][h]; q.ote = Object.assign({}, ...[...sides].map(s => table[view + h][s])); for (const s of sides) {q['fF' + s] = .85; if (back) for (const k in o.arm) q[k + s] = o.arm[k]*D;}
}
/* the fingers round a ball or a box, solved beforehand against the skin (tyokalut/liike/valineet.mjs): clip.sormet has the angle of every finger bone for each frame, in degrees */
export function fingers(c, x) {
  const S = c?.sormet; if (!S) return null; const n = S.k.length, N = c.f; x = c.loop ? ((x%N) + N)%N : Math.max(0, Math.min(N - 1, x)); const i = Math.floor(x), j = c.loop ? (i + 1)%N : Math.min(N - 1, i + 1), w = x - i;
  return Object.fromEntries(S.k.map((k, m) => [k, {a:(S.q[i*n+m] + (S.q[j*n+m] - S.q[i*n+m])*w)*D}]));
}
export const handle = (view, s, back) => {const o = OTE[view][back ? 'back' : 'hang'], e = s === 'L' ? 1 : -1; return {p:[o.p[0]*e, o.p[1], o.p[2]], ax:[o.ax[0]*e, o.ax[1], o.ax[2]]};}; // the bar in the coordinates of the hand bone
// discs on one side of a 20 kg bar, heaviest first: [radius, width] in mm of rubber bumper plates; the small ones are iron
export const DISC = {25:[225,63], 20:[225,54], 15:[225,42], 10:[225,34], 5:[115,27], 2.5:[95,20], 1.25:[80,15]};
export const discs = kg => {let m = Math.max(0, kg - 20)/2; const L = []; for (const k of [25, 20, 15, 10, 5, 2.5, 1.25]) while (m >= k - .3) {L.push(k); m -= k;} return L;};
/* a dumbbell, mm: the middles of its heads from the middle of the hand, their radius and half width; heads of 13 kg are drawn at size 1 */
export const dumbbell = kg => {const k = Math.max(.6, Math.min(1.5, Math.cbrt(kg/13))); return {k, a:105, r:62*k, w:37.5*k};};
const at = (m, p) => [0, 4, 8].map(i => m[i]*p[0] + m[i+1]*p[1] + m[i+2]*p[2] + m[i+3]), sub = (a, b) => a.map((v, i) => v - b[i]), unit = v => {const n = Math.hypot(...v); return v.map(c => c/n);}, across = (a, b) => Math.acos(Math.min(1, Math.abs(a[0]*b[0] + a[1]*b[1] + a[2]*b[2])))/D;
/* how the hands hold a weight, mm: the handles l and r, the directions through the fists, how far in front of the chest they are, and how many degrees a straight bar through both hands would lie across the grip */
export function grips(body, G, view) {
  const [l, r] = ['L', 'R'].map(s => {const h = handle(view, s, false), m = G[body.ix['hand' + s]], p = at(m, h.p); return {p, ax:unit(sub(at(m, h.p.map((v, i) => v + 100*h.ax[i])), p))};}), c = at(G[body.ix.chest], [0, -110, 1250]), line = sub(l.p, r.p), u = unit(line);
  return {l, r, wide:Math.hypot(...line), line, ahead:c[1] - (l.p[1] + r.p[1])/2, over:(l.p[2] + r.p[2])/2 - c[2], tilt:Math.max(across(u, l.ax), across(u, r.ax))};
}
export const oneBar = g => Math.abs(g.line[2]) < 80 && Math.abs(g.line[1]) < 80 && g.wide > 200 && g.wide < 1200 && (g.ahead > 160 || g.over > 500) && g.tilt < 30; // one long bar has to pass clear of the trunk and lie along both grips, otherwise the weight is in two dumbbells
/* Dumbbells in hanging arms: palms towards the thighs and the arms a little out, so that the weights pass the legs. The turn fades out as the arm bends or rises or the hands come forward, but only
   after the weights are in front of the thighs. Joints the visitor has set (own) stay as they are. */
export function hang(body, q, sides, view, own = {}) {
  const off = (a, b, x) => {const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return 1 - t*t*(3 - 2*t);}, front = off(180, 280, grips(body, body.fk(q), view).ahead); let turned = false;
  for (const s of sides) {const w = front*off(.6, .95, q['aE' + s])*off(.6, .95, q['eF' + s]); if (w <= 0) continue; if (!('pS' + s in own)) q['pS' + s] *= 1 - w; if (!('aE' + s in own)) q['aE' + s] += Math.max(0, .21 - q['aE' + s])*w; turned = true;} return turned;
}
export function carry(body, sides, view, own) {
  const q = body.q; if (hang(body, q, sides, view, own)) {if (body.lean) for (const s of 'RL') q['nF' + s] = body.lean[s]; body.plant();}
}

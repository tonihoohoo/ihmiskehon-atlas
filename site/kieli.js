// The tongue of a face that makes expressions (ilmeet.js): a body that stretches, bends and rolls. The tongue of the model is too sparse a mesh to bend, so this one is drawn in its place, with the same place and measures.
// The shape and the movements are general knowledge of anatomy, not measured. Lengths in mm, axes of the view: height y, forwards z.
import * as T from 'three';
import {ledge} from './suu.js';

const {min, max, abs, sin, cos, sqrt, PI, exp} = Math, ss = (a, b, x) => {const t = min(1, max(0, (x - a)/(b - a))); return t*t*(3 - 2*t);}, mix = (a, b, t) => a + (b - a)*t;
/* slices of the tongue of the model at rest: place from back to front, half of the width, height of the back, of the underside and of the edge */
const REST = [[120, 12.5, 1463, 1441, 1453], [127, 16.6, 1470, 1442, 1455], [133, 18.4, 1475, 1446, 1459], [139, 18.7, 1477.6, 1448, 1461.5], [145, 18.1, 1477.9, 1446.5, 1463.5], [151, 17.1, 1477.4, 1445, 1465], [157, 16.4, 1476.8, 1446.5, 1465.5], [163, 15.5, 1475.3, 1455, 1465.6], [169, 15.5, 1473.2, 1460.5, 1466.2], [176.4, 15.5, 1471.4, 1464, 1467]];
const M = 84, N = 64, TIP = 176.4, LIP = 196, LONG = 50; // slices, points round a slice, the tip at rest, where the tongue comes free of the lips, how much it stretches
function slice(z) {let i = 1; while (i < REST.length - 1 && z > REST[i][0]) i++; const a = REST[i-1], b = REST[i], t = (z - a[0])/(b[0] - a[0]), A = REST[max(0, i-2)], B = REST[min(REST.length-1, i+1)]; return [1, 2, 3, 4].map(k => {const d = b[0] - a[0], m = (b[k] - A[k])/(b[0] - A[0])*d, n = (B[k] - a[k])/(B[0] - a[0])*d, q = t*t, c = q*t; return a[k]*(2*c - 3*q + 1) + m*(c - 2*q + t) + b[k]*(3*q - 2*c) + n*(c - q);});}
/* slices close to each other at the round tip */
export const SLICES = Array.from({length:M}, (_, i) => {const t = i/(M-1), z = t < .72 ? 120 + 46*t/.72 : 166 + (TIP - 166)*sin((t - .72)/.28*PI/2), [w, top, low, edge] = slice(z), r = z > 163 ? sqrt(max(0, 1 - ((z - 163)/(TIP - 163))**2)) : 1, h = r**.8; return {z, w:w*r, up:(top - edge)*h, down:(edge - low)*h, edge};});
const ROUND = Array.from({length:N}, (_, j) => {const a = 2*PI*j/N, u = cos(a); return {u, v:sin(a)};}); // v > 0: the back of the tongue
/* S: out 0..1, up and side -1..1, roll 0..1 (edges up), curl -1..1 (tip); drop: how much lower it lies in an open mouth. Writes the points, still fixed to the jaw */
const FAR = new Float32Array(M); // how far forwards each slice would lie on a straight tongue: before the teeth, between them or past them
export function pose(S, Y, drop = 0) {
  const p = S.out, on = ss(0, .5, p), inn = 1 - on, free = S.up || S.side || S.curl; let x = 0, y = 0, z = 0, pitch = 0, yaw = 0, zb = 0, yb = 0, s = 0; const len = [0]; for (let i = 1; i < M; i++) {const a = SLICES[i].z; len.push(len[i-1] + (a - SLICES[i-1].z)*(1 + p*LONG/38*ss(120, 132, a)*(1 - ss(158, 170, a))));}
  const path = (e, z) => mix(e, 1473.4 - 1.2*ss(176, 190, z), on*ss(135, 172, z)); for (let i = 0; i < M; i++) {
    const q = SLICES[i], ds = i ? len[i] - len[i-1] : 0, z1 = i ? zb + ds : q.z, y1 = path(q.edge, z1), rest = len[M-1] - len[i];
    if (!i) {z = z1; y = y1;} else {
      const f = max(ss(LIP - 5, LIP + 3, zb), inn*ss(148, 158, q.z)*.62), tip = ss(30, 20, rest); pitch += ds*(f*(S.up > 0 ? S.up*.056 : S.up*.046) - .008*p*ss(LIP, LIP + 8, zb)*(1 - max(0, S.up)) + S.curl*.155*tip*max(f, inn*.5)); yaw += ds*f*S.side*.036*(1 + .3*inn);
      const dy = y1 - yb, fw = ds*cos(pitch) - dy*sin(pitch); y += ds*sin(pitch) + dy*cos(pitch); z += fw*cos(yaw); x += fw*sin(yaw);}
    zb = z1; yb = y1; FAR[i] = zb; const k = on*ss(150, 182, zb), roll = S.roll*(.35 + .65*ss(.15, .6, p))*max(ss(150, 200, zb)*on, inn*.55*ss(148, 162, q.z)), thin = 1 - .30*roll, far = ss(6, 34, rest), nose = sqrt(max(0, 1 - (1 - min(1, rest/(42 - 12*ss(.3, .8, p) - 15*S.roll*ss(.3, .8, p))))**2.3)), thick = max(0, 1 - (1 - min(1, rest/15))**2.2)**.5,
      up = mix(q.up, (3.5 + 1.5*far)*thick, k)*thin, low = mix(q.down, min(mix(q.down, 9, k), max(3.5 + 1.1*far, yb - 1446 - 22.6*ss(156, 178, zb)))*mix(1, thick, k), on)*thin, w = mix(mix(q.w, min(q.w, 17.4*nose), on), 17.4*nose*(1 + .018*sin(rest*.31 + 1)), k)*(1 + .05*k*(1 - roll)), cp = cos(pitch), sp = sin(pitch), cw = cos(yaw), sw = sin(yaw), d = drop*ss(1452, 1474, q.edge + 4)*inn;
    for (let j = 0; j < N; j++) {const {u, v} = ROUND[j], b = v > 0 ? v**.86 : -((-v)**.9), a = u*w*(1 + k*.016*sin(rest*.47 + 2*u)); let lx = a, h = b > 0 ? b*up - (.75*exp(-((a/1.9)**2)) + k*.55*exp(-((a/6)**2)))*ss(0, .5, b)*ss(126, 138, q.z)*(1 - ss(163, 172, q.z)) : b*low; if (roll > .001) {const r = Math.hypot(w/3, 3)/roll, t = a/r; lx = (r - h)*sin(t); h = r - (r - h)*cos(t);}
      const o = (i*N + j)*3; Y[o] = x - .6 + lx*cw - h*sp*sw; Y[o+1] = y + h*cp - d; Y[o+2] = z - lx*sw - h*sp*cw - d*.5;}}
  return Y;
}
/* the lips as they lie now: for every mm from side to side the top of the lower one, the underside of the upper one and how far forwards they are; corners: where they meet. R: {x0, low, high, z, left, right} */
const A = 32; export function lips(Y, lower, upper, rim) {
  const n = 2*A + 1, low = new Float32Array(n).fill(-1e9), high = new Float32Array(n).fill(1e9), z = new Float32Array(n), blur = a => {const b = a.slice(); for (let i = 0; i < n; i++) {let t = 0, k = 0; for (let j = -2; j <= 2; j++) {const v = b[i+j]; if (v !== undefined && abs(v) < 1e8) {t += v; k++;}} if (k) a[i] = t/k;}};
  for (const v of lower) {const i = Math.round(Y[v*3]) + A; if (i >= 0 && i < n && Y[v*3+1] > low[i]) {low[i] = Y[v*3+1]; z[i] = Y[v*3+2];}} for (const v of upper) {const i = Math.round(Y[v*3]) + A; if (i >= 0 && i < n) high[i] = min(high[i], Y[v*3+1]);}
  for (let i = 1; i < n; i++) if (low[i] < -1e8) {low[i] = low[i-1]; z[i] = z[i-1];} for (let i = n - 2; i >= 0; i--) if (low[i] < -1e8) {low[i] = low[i+1]; z[i] = z[i+1];} blur(low); blur(high); blur(z);
  let left = -1e9, right = 1e9; for (const v of rim) {left = max(left, Y[v*3]); right = min(right, Y[v*3]);} return {low, high, z, left, right};
}
/* the tongue lies on the lower lip and its edges give way to the lips, as soft as they are */
/* The teeth. up, low: points of the crowns of both jaws at rest, [x, y, z, ...]. For every mm how low the upper ones and how high the lower ones reach, and for every 3 degrees round the mouth where they begin and end */
const GX = 34, GZ = 120, GW = 69, GH = 75, MID = 140, B = 81, round3 = (x, z) => min(B - 1.001, max(0, Math.atan2(x + .6, z - MID)*180/PI/3 + 40));
export function makeArch(up, low, back = 0) { // back: how far behind their place the teeth and the gums are drawn
  const one = (X, s) => {const h = new Float32Array(GW*GH).fill(1e9), a = new Float32Array(B).fill(1e9), b = new Float32Array(B).fill(-1e9), t = new Float32Array(B).fill(1e9);
    for (let i = 0; i < X.length; i += 3) {const x = X[i], y = X[i+1]*s, z = X[i+2]; if (s > 0 ? X[i+1] > 1474 : X[i+1] < 1458) continue; const c = Math.round(x) + GX, r = Math.round(z) - GZ; if (c >= 0 && c < GW && r >= 0 && r < GH) h[r*GW+c] = min(h[r*GW+c], y); const q = Math.hypot(x + .6, z - MID), k = Math.round(round3(x, z)); a[k] = min(a[k], q); b[k] = max(b[k], q); t[k] = min(t[k], y);}
    const g = h.slice(); for (let r = 1; r < GH - 1; r++) for (let c = 1; c < GW - 1; c++) if (g[r*GW+c] > 1e8) {let n = 0, t = 0; for (const o of [-1, 1, -GW, GW]) {const v = g[r*GW+c+o]; if (v < 1e8) {n++; t += v;}} if (n > 1) h[r*GW+c] = t/n;}
    g.set(h); for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) if (g[r*GW+c] < 1e8) for (let k = -4; k <= 4; k++) {const v = g[r*GW+c+k]; if (c + k >= 0 && c + k < GW && v < h[r*GW+c]) h[r*GW+c] = v;} // the tongue does not sink between two cusps
    for (const L of [a, b, t]) {const has = [...L.keys()].filter(i => abs(L[i]) < 1e8); for (let i = 0; i < B; i++) if (abs(L[i]) > 1e8) {const l = has.findLast(k => k < i) ?? has[0], r = has.find(k => k > i) ?? has.at(-1); L[i] = l === r ? L[l] : mix(L[l], L[r], (i - l)/(r - l));}}
    for (const [L, f] of [[a, min], [b, max]]) {const c = L.slice(); for (let i = 0; i < B; i++) c[i] = f(L[max(0, i-1)], L[i], L[min(B-1, i+1)]); for (let i = 0; i < B; i++) L[i] = (c[max(0, i-1)] + 2*c[i] + c[min(B-1, i+1)])/4;} return {h, in:a, out:b, tip:t, s};};
  return {up:one(up, 1), low:Object.assign(one(low, -1), {back})};
}
const polar = (L, k) => {const i = k|0; return mix(L[i], L[i+1], k - i);}, column = (A, x, z) => {const c = Math.round(x) + GX, r = Math.round(z) - GZ; return c < 0 || c >= GW || r < 0 || r >= GH ? 1e9 : A.h[r*GW+c];};
/* inside the row of teeth: the sides and the tip lie against its inner side */
const pull = new Float32Array(M*N), pull2 = new Float32Array(M*N);
function within(Y, A, on) {pull.fill(0); for (let i = 1; i < M; i++) {const w = 1 - on*ss(162, 172, FAR[i]); if (!w) continue; for (let j = 0; j < N; j++) {const o = (i*N + j)*3, x = Y[o] + .6, z = Y[o+2] - MID, k = round3(Y[o], Y[o+2]), q = Math.hypot(x, z), lim = min(polar(A.in, k) - .5, A.s < 0 ? mix(1.3*q, ledge(Y[o], Y[o+2] + A.back, 0) - .3 - .8*A.back*Math.max(0, z/max(q, 1)), ss(4.5, -1, Y[o+1] - ledge(Y[o], Y[o+2] + A.back, 1) - .7)) : 1e3); if (q < .78*lim) continue; const g = w*ss(-2.5, .5, Y[o+1]*A.s - polar(A.tip, k)), to = lim*(.78 + .22*(1 - exp(-(q/lim - .78)/.22))); pull[i*N+j] = g*(1 - to/q);}}
  for (let n = 0; n < 12; n++) {for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) pull2[i*N+j] = (2*pull[i*N+j] + pull[max(0, i-1)*N+j] + pull[min(M-1, i+1)*N+j] + pull[i*N+(j+1)%N] + pull[i*N+(j+N-1)%N])/6; pull.set(pull2);}
  for (let i = 1; i < M; i++) for (let j = 0; j < N; j++) {const f = pull[i*N+j], o = (i*N + j)*3; if (f > 1e-4) {Y[o] -= (Y[o] + .6)*f; Y[o+2] -= (Y[o+2] - MID)*f;}}}
const row = new Float32Array(M), row2 = new Float32Array(M), even = (a, n) => {for (let k = 0; k < n; k++) {for (let i = 0; i < M; i++) row2[i] = (2*a[i] + a[max(0, i-1)] + a[min(M-1, i+1)])/4; a.set(row2);}}, widen = (a, n) => {for (let i = 0; i < M; i++) {let t = 0; for (let k = -n; k <= n; k++) t = max(t, a[min(M-1, max(0, i+k))]); row2[i] = t;} a.set(row2);};
/* what lifts the tongue lifts it as a shallow bowl: the whole slice, and the sides at most BOWL mm more. Lifted point by point its edges stood up as two ears */
const BOWL = 3; function bowl(Y) {for (let i = 1; i < M; i++) {const k = ss(5, 14, Math.hypot(Y[i*N*3] - Y[(i*N + N/2)*3], Y[i*N*3+2] - Y[(i*N + N/2)*3+2])/2); let m = 1e9, l = 0, r = 0, o = 0; for (let j = 0; j < H; j++) m = min(m, lift[i*H+j]); for (let j = 0; j < H; j++) {const u = ROUND[j].u, d = (lift[i*H+j] - m)/max(.6, u*u); if (u > 0) r = max(r, d); else l = max(l, d);}
  l = min(l, BOWL)*k; r = min(r, BOWL)*k; for (let j = 0; j < H; j++) {const u = ROUND[j].u; o = max(o, lift[i*H+j] - m - (u > 0 ? r : l)*u*u);} for (let j = 0; j < H; j++) {const u = ROUND[j].u; lift[i*H+j] = m + .75*o + (u > 0 ? r : l)*u*u;}}}
/* over the lower teeth: it is lifted */
function over(Y, A, on) {if (!on) return; lift.fill(0); for (let i = 1; i < M; i++) {const w = on*ss(152, 174, FAR[i]); if (w) for (let j = 0; j < H; j++) {const b = (i*N + (N - j)%N)*3, q = Math.hypot(Y[b] + .6, Y[b+2] + A.back - MID), c = min(column(A, Y[b], Y[b+2]), q > ledge(Y[b], Y[b+2] + A.back, 0) - 1 && q < 36 ? -ledge(Y[b], Y[b+2] + A.back, 1) - .3 : 1e9); if (c < 1e8) lift[i*H+j] = max(0, -c + .2 - Y[b+1])*w;}}
  for (let k = 0; k < 2; k++) {soft.set(lift); for (let i = 1; i < M - 1; i++) for (let j = 0; j < H; j++) lift[i*H+j] = max(soft[i*H+j], .95*soft[i*H-H+j], .95*soft[i*H+H+j]);} bowl(Y); smooth(lift, 10); for (let i = 1; i < M; i++) for (let j = 0; j < H; j++) {const t = (i*N + j)*3, b = (i*N + (N - j)%N)*3; Y[t+1] += lift[i*H+j]; if (b !== t) Y[b+1] += lift[i*H+j];}}
/* under the upper teeth it is pressed flatter, the whole slice alike so that its shape stays; past the teeth it stays in front of them */
function beneath(Y, A, on) {row.fill(0); const low = new Float32Array(M); for (let i = 1; i < M; i++) {let b = 1e9, f = 1; for (let j = 0; j < N; j++) b = min(b, Y[(i*N + j)*3+1]); low[i] = b; for (let j = 0; j < N; j++) {const o = (i*N + j)*3, c = column(A, Y[o], Y[o+2]) - .2; if (FAR[i] < 192 && Y[o+1] > c && Y[o+1] > b + .5) f = min(f, max(.2, (c - b)/(Y[o+1] - b)));} row[i] = (1 - f)*on;}
  for (let i = 1; i < M; i++) row[i] = max(row[i], row[i-1]*.985); for (let i = M - 2; i >= 0; i--) row[i] = max(row[i], row[i+1]*.95); even(row, 8); for (let i = 1; i < M; i++) if (row[i] > .001) for (let j = 0; j < N; j++) {const o = (i*N + j)*3; Y[o+1] = low[i] + (Y[o+1] - low[i])*(1 - row[i]);}
  row.fill(0); for (let i = 1; i < M; i++) if (FAR[i] > 191) for (let j = 0; j < N; j++) {const o = (i*N + j)*3, k = round3(Y[o], Y[o+2]), q = Math.hypot(Y[o] + .6, Y[o+2] - MID); if (Y[o+1] > polar(A.tip, k) + 1) row[i] = max(row[i], polar(A.out, k) + .8 - q);} widen(row, 3); even(row, 12); for (let i = 1; i < M; i++) if (row[i] > .001) for (let j = 0; j < N; j++) Y[(i*N + j)*3+2] += row[i];
}
const H = N/2 + 1, lift = new Float32Array(M*H), press = new Float32Array(M*H), soft = new Float32Array(M*H);
const smooth = (a, times) => {for (let k = 0; k < times; k++) {for (let i = 0; i < M; i++) for (let j = 0; j < H; j++) {const o = i*H + j; soft[o] = (2*a[o] + a[max(0, i-1)*H+j] + a[min(M-1, i+1)*H+j] + a[i*H+max(0, j-1)] + a[i*H+min(H-1, j+1)])/6;} a.set(soft);}};
export function rest(Y, R) {
  const get = (a, x) => {const t = min(2*A - .001, max(0, x + A)), i = t|0; return mix(a[i], a[i+1], t - i);}, top = (i, j) => (i*N + j)*3, under = (i, j) => (i*N + (N - j)%N)*3, near = (x, z) => {const zl = get(R.z, x); return ss(zl - 10, zl - 2, z)*(1 - ss(zl + 2, zl + 13, z));}; lift.fill(0); press.fill(0);
  const rise = s => {const c = get(R.low, 0); for (let x = 6; x < A; x += .5) if (get(R.low, s*x) > c + 4.5) return x + 1; return A;}, wide = [max(9, rise(1)), max(9, rise(-1))]; // in a wide open mouth the lower lip goes up towards the corners: the tongue that lies on it is narrower
  for (let i = 1; i < M; i++) {const z = Y[i*N*3+2], g = ss(134, 172, z); for (let j = 0; j < N; j++) {const o = top(i, j), x = Y[o], lim = min((x > 0 ? R.left : -R.right) - 3.5, wide[x > 0 ? 0 : 1]), a = abs(x)/lim; if (g && a > .6) Y[o] = mix(x, Math.sign(x)*lim*(.6 + .4*(1 - exp(-(a - .6)/.4))), g);}
    for (let j = 0; j < H; j++) {const b = under(i, j), g = near(Y[b], Y[b+2]); if (g) lift[i*H+j] = max(0, get(R.low, Y[b]) + .7 - Y[b+1])*g;}}
  for (let i = 1; i < M; i++) for (let j = 0; j < H; j++) lift[i*H+j] = max(lift[i*H+j], lift[i*H-H+j]*.95); // what the lips lift at the sides goes down slowly in front of them: else the edges stood up as two ears
  bowl(Y); smooth(lift, 12); for (let i = 1; i < M; i++) for (let j = 0; j < H; j++) {const t = top(i, j), b = under(i, j), up = lift[i*H+j]; Y[t+1] += up; if (b !== t) Y[b+1] += up; const g = near(Y[t], Y[t+2]); if (g) press[i*H+j] = max(0, Y[t+1] - get(R.high, Y[t]) + .6)*g;}
  smooth(press, 5); for (let i = 1; i < M; i++) for (let j = 0; j < H; j++) {const t = top(i, j), b = under(i, j), d = press[i*H+j]; const h = Y[t+1] - Y[b+1]; if (d && b !== t && h > .3) Y[t+1] -= min(d*h/(h + d*.4), .8*h);}
}
const LOOK = `
float kh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float kn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh(i),kh(i+vec2(1.,0.)),f.x),mix(kh(i+vec2(0.,1.)),kh(i+1.),f.x),f.y);}
float kf(vec2 p){return .55*kn(p)+.3*kn(p*2.1+7.)+.15*kn(p*4.3+3.);}
vec2 kc(vec2 p){vec2 g=floor(p);float a=9.,h=0.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 c=g+vec2(i,j);float k=kh(c+5.);vec2 o=c+.2+.6*vec2(k,kh(c+19.));float d=length(p-o);if(d<a){a=d;h=k;}}return vec2(a,h);}
float kline(float d,float w){return exp(-d*d/(w*w));}
`;
/* the way along the surface from the middle to the edge, so that the pattern does not stretch there */
const round = (w, u) => {let t = 0; const e = Math.acos(min(1, abs(u))); for (let a = PI/2, k = 0; k < 24; k++) {const m = a - (a - e)*(k + .5)/24; t += Math.hypot(w*sin(m), 4.5*min(1, w/8)*cos(m))*(PI/2 - e)/24;} return t;};
export function makeTongue(scene, U) {
  const Y = new Float32Array(M*N*3), at = new Float32Array(M*N*3), ix = [], g = new T.BufferGeometry(); let along = 0;
  SLICES.forEach((q, i) => {if (i) {const d = q.z - SLICES[i-1].z; along += Math.hypot(d*(1 + .5*LONG/38*ss(120, 132, q.z)*(1 - ss(158, 170, q.z))), q.up - SLICES[i-1].up, .5*(q.w - SLICES[i-1].w));} ROUND.forEach(({u, v}, j) => {at.set([Math.sign(u)*round(q.w, u), along, v], (i*N + j)*3); if (i < M - 1) {const a = i*N + j, b = i*N + (j+1)%N; ix.push(a, b, a + N, b, b + N, a + N);}});});
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(M*N*3), 3)); g.setAttribute('paikka', new T.BufferAttribute(at, 3)); g.setIndex(ix);
  const m = new T.MeshPhysicalMaterial({color:0xffffff, roughness:.42, specularIntensity:.40, envMapIntensity:.42, shadowSide:T.BackSide}), END = along.toFixed(1), rolled = {value:0};
  m.onBeforeCompile = o => {o.uniforms.uIlm = U.uIlm; o.uniforms.uRulla = rolled; o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 paikka;varying vec3 vPaikka,vMaa;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaikka=paikka;vMaa=(modelMatrix*vec4(position,1.)).xyz*100.;');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPaikka,vMaa;uniform vec4 uIlm;uniform float uRulla;' + LOOK).replace('#include <color_fragment>', `
      vec2 kp=vPaikka.xy;float top=smoothstep(-.22,.20,vPaikka.z),ax=abs(kp.x),fr=${END}-kp.y,px=length(fwidth(kp)),nr=smoothstep(.45,.10,px),bump=0.,wet=0.;
      float big=kf(kp*.13+4.),mid=kf(kp*.55+9.);
      vec3 back=mix(vec3(.50,.150,.135),vec3(.64,.255,.225),big),under=mix(vec3(.50,.110,.105),vec3(.62,.190,.170),kf(kp*.22));
      { // the back: velvet of thread-like papillae, pale in the middle and behind, red mushroom-like ones between them, most at the tip and the sides, a groove in the middle
        vec2 t=kc(kp*vec2(3.3,2.7)+1.5*vec2(kn(kp*.9),kn(kp*.9+31.)));float coat=smoothstep(20.,6.,ax)*smoothstep(4.,26.,fr)*(.35+.65*big);
        back=mix(back,vec3(.70,.43,.385),coat*.38);back*=1.-.26*mix(.35,1.,nr)*smoothstep(.28,.62,t.x);back*=.90+.2*mid;bump+=top*nr*.055*(1.-smoothstep(.1,.62,t.x));
        vec2 f=kc(kp/2.5+3.);float on=step(.34+.30*smoothstep(8.,40.,fr)-.22*smoothstep(8.,15.,ax),f.y),R=.13+.07*fract(f.y*57.),w=(1.-smoothstep(R*.35,R*1.3,f.x))*on*smoothstep(.95,.22,px);back=mix(back,vec3(.62,.120,.105),w*.62);bump+=top*w*.11;
        float gx=kp.x+1.3*(kn(vec2(kp.y*.12,2.))-.5),gr=kline(gx,1.15)*smoothstep(7.,20.,fr);back*=1.-.34*gr;bump-=top*gr*.20;
        float cr=abs(kf(vec2(kp.x*.34,kp.y*.20)+12.)-.5);back*=1.-.16*smoothstep(.035,0.,cr)*smoothstep(6.,20.,fr);}
      { // the underside: thin shiny skin, a string in the middle, a blue vein on both sides of it with its branches, and a fringed fold outside them
        float sd=sign(kp.x),wob=1.6*(kf(vec2(kp.y*.11,sd*3.))-.5),vx=ax-(3.1+.4*sd+.13*min(fr,34.))-3.4*wob-.5*sin(kp.y*.42+sd*2.),len=smoothstep(4.+2.*sd,15.,fr)*(.55+.45*smoothstep(8.,26.,fr)),v=kline(vx,.70+.45*kn(vec2(kp.y*.25,sd*7.)))*len*(.6+.6*kn(vec2(kp.y*.16,sd*11.)));
        float br=abs(kf(kp*vec2(.30,.19)+21.)-.5),tw=smoothstep(.030,.004,br)*smoothstep(.9,.2,px)*len*smoothstep(13.,6.,ax);
        under=mix(under,vec3(.235,.085,.150),min(1.,v)*.60+tw*.34);bump+=(1.-top)*v*.12;
        float red=smoothstep(.022,0.,abs(kf(kp*vec2(.62,.45)+33.)-.5));under=mix(under,vec3(.55,.05,.055),red*.28*nr);
        float fd=ax-(8.2+.06*min(fr,30.))+1.1*sin(kp.y*.9+2.*wob)*.35-wob,fo=kline(fd,.38)*smoothstep(10.,22.,fr)*smoothstep(.25,.6,kn(vec2(kp.y*.55,sd*5.)));under=mix(under,vec3(.66,.27,.245),fo*.20);bump+=(1.-top)*fo*.05;
        float st=kline(kp.x+.4*wob,.62+.03*fr)*smoothstep(9.,20.,fr);under=mix(under,vec3(.72,.36,.32),st*.55);bump+=(1.-top)*st*.30;bump+=(1.-top)*.05*mid;}
      vec3 skinC=mix(under,back,top);skinC*=1.-.10*kline(vPaikka.z-.02,.10);diffuseColor.rgb=skinC;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.44,.52,top)+.14*(mid-.5);roughnessFactor=mix(roughnessFactor,.85,uRulla*top);')
      .replace('#include <normal_fragment_maps>', `{vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);vec2 dh=vec2(dFdx(bump),dFdy(bump))*.01;vec3 gr=sign(det)*(dh.x*r1+dh.y*r2);normal=normalize(abs(det)*normal-gr);}`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=mix(.16,.6,top);')
      .replace('#include <opaque_fragment>', `if(uIlm.x>1.5){float q=smoothstep(184.,193.,vMaa.z);outgoingLight*=mix(mix(.10,1.,min(1.,uIlm.x-2.+.02))*mix(.10,.92,smoothstep(146.,178.,max(vMaa.z,176.4-.75*fr)+.006*vMaa.x*vMaa.x)),1.,q);outgoingLight*=1.-.62*uRulla*top*smoothstep(17.,5.,ax)*smoothstep(0.,16.,fr);}
      #include <opaque_fragment>`);};
  const mesh = new T.Mesh(g, m); mesh.name = 'kieli'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = true; mesh.visible = false; scene.add(mesh);
  return {mesh, Y, round:N, update(S, J, drop, R, A) {rolled.value = S.roll*ss(.2, .8, S.out); pose(S, Y, drop); const on = ss(0, .5, S.out); if (A) {within(Y, A.low, on); over(Y, A.low, min(1, 1.8*on));} const p = g.attributes.position.array; for (let i = 0; i < Y.length; i += 3) {const x = Y[i], y = Y[i+1], z = Y[i+2]; for (let c = 0; c < 3; c++) Y[i+c] += J[c*4]*x + J[c*4+1]*y + J[c*4+2]*z + J[c*4+3];} if (A) within(Y, A.up, on); if (R && S.out > .02) rest(Y, R); if (A && on) beneath(Y, A.up, ss(.05, .4, S.out)); for (let i = 0; i < Y.length; i++) p[i] = Y[i]*.01; g.attributes.position.needsUpdate = true; g.computeVertexNormals();}};
}

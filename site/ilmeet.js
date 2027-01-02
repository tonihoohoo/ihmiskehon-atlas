// "Ilmeet": the face makes expressions. The movements are 41 named ones of ICT-FaceKit (MIT), measured from scanned faces and laid on this face once (tyokalut/ilmeet/tee.py). Here they are mixed, spread on the points of
// the skin, hair and muscles by place, and given to the graphics card as one small texture (ILME in ydin.js). The model itself is not changed. The lids slide on the globe of the eye by its own measures, the jaw turns as one piece.
import * as T from 'three';
import {shape} from './muoto.js';
import {makeTongue, makeArch, lips} from './kieli.js';
import {makeMouth} from './suu.js';

const {min, max, abs, hypot, sqrt, exp, sign} = Math, ss = (a, b, x) => {const t = min(1, max(0, (x - a)/(b - a))); return t*t*(3 - 2*t);}, clamp = (v, a, b) => min(b, max(a, v));
export const EYES = [[27.85, 1527.6, 157.8], [-29.5, 1527.4, 157.5]], POCKET = 11.8, GLOBE = 13.6; // mm: nearer than POCKET to the middle of the eye lies the lining of the socket, which stays; the lids stay outside GLOBE
const MID = 1467.7, BACK = 2, UP = x => {x = abs(x); return (x < 20 ? 188.3 - .018*x*x : 181.1 - 1.55*(x - 20)) - BACK;}, LOW = x => {x = abs(x); return (x < 10 ? 183.9 - .012*x*x : 182.7 - .97*(x - 10)) - BACK;}; // height of the slit of the mouth, and the front of the upper and the lower teeth for a place x from the middle line, read from the model. BACK: under the skin the teeth and the gums are set this much backwards, because those of the model reach into the lips at the corners of the mouth

/* What can be moved. s: the two sides apart; mix(v, put): how much of the named movements v gives, put(name, amount) */
export const CONTROLS = [
  {id:'kulmatYlos', n:'Kulmakarvat ylös', r:'Silmät ja otsa', s:1, mix:(v, p) => {p('browOuterUp', v); p('browInnerUp', v*.75);}},
  {id:'sisaYlos', n:'Kulmien sisäpäät ylös', r:'Silmät ja otsa', s:1, mix:(v, p) => p('browInnerUp', v)},
  {id:'kulmatAlas', n:'Kulmat alas ja yhteen', r:'Silmät ja otsa', s:1, mix:(v, p) => {p('browDown', v*1.3); p('browInnerUp', -v*.62); p('browOuterUp', v*.16);}},
  {id:'luomet', n:'Silmät auki tai kiinni', r:'Silmät ja otsa', s:1, a:-1, mix:(v, p) => p('luomi', v > 0 ? v : v*.24)},
  {id:'siristys', n:'Silmien siristys', r:'Silmät ja otsa', s:1, mix:(v, p) => {p('eyeSquint', v); p('luomi', v*.16);}},
  {id:'sivulle', n:'Katse sivulle', r:'Silmät ja otsa', a:-1, mix:(v, p) => p('sivulle', v)},
  {id:'pystyyn', n:'Katse alas tai ylös', r:'Silmät ja otsa', a:-1, mix:(v, p) => p('pystyyn', v)},
  {id:'posket', n:'Posket ylös', r:'Posket ja nenä', s:1, mix:(v, p) => p('cheekSquint', v)},
  {id:'nena', n:'Nenän nyrpistys', r:'Posket ja nenä', s:1, mix:(v, p) => p('noseSneer', v)},
  {id:'pullistus', n:'Posket pullolleen', r:'Posket ja nenä', s:1, mix:(v, p) => p('cheekPuff', v)},
  {id:'hymy', n:'Suupielet ylös', r:'Suu', s:1, mix:(v, p) => {p('mouthSmile', v); p('mouthDimple', v*.12);}},
  {id:'alas', n:'Suupielet alas', r:'Suu', s:1, mix:(v, p) => p('mouthFrown', v)},
  {id:'venytys', n:'Suupielet sivuille', r:'Suu', s:1, mix:(v, p) => p('mouthStretch', v)},
  {id:'ylahuuli', n:'Ylähuuli ylös', r:'Suu', s:1, mix:(v, p) => p('mouthUpperUp', v)},
  {id:'alahuuli', n:'Alahuuli alas', r:'Suu', s:1, mix:(v, p) => p('mouthLowerDown', v)},
  {id:'suppu', n:'Huulet suppuun', r:'Suu', mix:(v, p) => p('mouthPucker', v*1.25)},
  {id:'puristus', n:'Huulet tiukasti yhteen', r:'Suu', s:1, mix:(v, p) => p('mouthPress', v)},
  {id:'leukakuoppa', n:'Alahuuli ja leuan iho ylös', r:'Suu', mix:(v, p) => {p('mouthShrugLower', v); p('mouthShrugUpper', v*.35);}},
  {id:'auki', n:'Suu auki', r:'Leuka', mix:(v, p) => p('jawOpen', v)},
  {id:'leukaEteen', n:'Leuka eteen', r:'Leuka', mix:(v, p) => p('jawForward', v)},
  {id:'leukaSivulle', n:'Leuka sivulle', r:'Leuka', a:-1, mix:(v, p) => p(v > 0 ? 'jawLeft' : 'jawRight', abs(v))},
  {id:'kieliUlos', n:'Kieli ulos', r:'Kieli', mix:(v, p) => {p('kieli0', v); const o = ss(0, .45, v); p('jawOpen', .50*o); p('mouthLowerDown_L', .22*o); p('mouthLowerDown_R', .22*o); p('mouthUpperUp_L', .12*o); p('mouthUpperUp_R', .12*o);}},
  {id:'kieliYlos', n:'Kieli ylös tai alas', r:'Kieli', a:-1, mix:(v, p) => p('kieli1', v)},
  {id:'kieliSivulle', n:'Kieli sivulle', r:'Kieli', a:-1, mix:(v, p) => p('kieli2', v)},
  {id:'kieliRulla', n:'Kielen reunat rullalle', r:'Kieli', mix:(v, p) => p('kieli3', v)},
  {id:'kieliKippura', n:'Kielen kärki kippuraan', r:'Kieli', a:-1, mix:(v, p) => p('kieli4', v)}];
/* Ready expressions. A number: both sides; [right, left]: a little uneven, as faces are. m: the muscles that do the work */
export const FACES = [
  {id:'tavallinen', n:'Tavallinen', v:{}, t:'Kasvot ovat rentoina. Silmät räpähtävät välillä ja katse elää hieman.'},
  {id:'ilo', n:'Hymy', v:{hymy:[.80, .86], posket:[.62, .68], siristys:[.34, .38], ylahuuli:.14, alahuuli:.06, auki:.045}, t:'Aidossa hymyssä suupielet ja posket nousevat ja silmät siristyvät.', m:'iso poskiluulihas ja silmän kehälihas'},
  {id:'nauru', n:'Nauru', v:{hymy:[.95, .92], posket:[.85, .82], siristys:[.62, .60], ylahuuli:.34, alahuuli:.30, auki:.30, nena:.10, kulmatYlos:.10}, t:'Suu aukeaa, ja hampaat tulevat näkyviin.', m:'iso poskiluulihas, silmän kehälihas ja leuan avaajat'},
  {id:'suru', n:'Suru', v:{sisaYlos:[.96, .90], kulmatAlas:.14, alas:[.66, .72], leukakuoppa:.34, luomet:.16, pystyyn:-.26, posket:.12}, t:'Kulmakarvojen sisäpäät nousevat ja suupielet laskevat.', m:'otsalihaksen sisäosa, kulmakarvojen rypistäjä ja suupielen alasvetäjä'},
  {id:'viha', n:'Viha', v:{kulmatAlas:[1, .97], siristys:[.40, .36], luomet:-.62, nena:[.50, .56], ylahuuli:[.44, .50], alahuuli:.80, venytys:.46, alas:.20, auki:.12, leukaEteen:.40}, t:'Kulmat painuvat alas ja yhteen, katse kiristyy, nenä nyrpistyy ja hampaat tulevat esiin.', m:'kulmakarvojen rypistäjä, hoikkalihas, silmän kehälihas ja ylähuulen kohottajat'},
  {id:'pelko', n:'Pelko', v:{kulmatYlos:[.60, .56], sisaYlos:.42, kulmatAlas:.25, luomet:-.95, venytys:[.58, .62], alahuuli:.28, auki:.17}, t:'Kulmat nousevat ja vetäytyvät yhteen, silmät suurenevat ja suu venyy sivuille.', m:'otsalihas, kulmakarvojen rypistäjä, yläluomen kohottaja ja leveä kaulalihas'},
  {id:'inho', n:'Inho', v:{nena:[.92, .86], ylahuuli:[.46, .40], kulmatAlas:.34, siristys:.45, posket:.38, alas:.26, leukakuoppa:.20}, t:'Nenä nyrpistyy ja ylähuuli nousee.', m:'ylähuulen ja nenänsiiven kohottaja'},
  {id:'hammastys', n:'Hämmästys', v:{kulmatYlos:[.96, 1], luomet:-.9, auki:.42, suppu:.10}, t:'Kulmat nousevat, silmät suurenevat ja alaleuka putoaa auki.', m:'otsalihas ja yläluomen kohottaja'},
  {id:'halveksunta', n:'Halveksunta', v:{hymy:[.06, .58], posket:[0, .24], puristus:[.10, .30], luomet:.14, kulmatYlos:[0, .16]}, t:'Vain toinen suupieli kiristyy ja nousee.', m:'poskilihas ja iso poskiluulihas toiselta puolelta'},
  {id:'silmanisku', n:'Silmänisku', v:{luomet:[0, 1], siristys:[.10, .78], posket:[.16, .62], hymy:[.36, .60], kulmatAlas:[0, .16], kulmatYlos:[.22, 0]}, t:'Toinen silmä sulkeutuu, ja sen puolen poski nousee.', m:'silmän kehälihas toiselta puolelta'},
  {id:'suukko', n:'Suukko', v:{suppu:.95, luomet:.22, siristys:.12, kulmatYlos:.12}, t:'Huulet työntyvät suppuun.', m:'suun kehälihas'},
  {id:'puhallus', n:'Posket pullollaan', v:{pullistus:[.92, .88], suppu:.22, puristus:.30, kulmatYlos:.18, luomet:-.15}, t:'Posket täyttyvät ilmasta, ja huulet pitävät suun kiinni.', m:'suun kehälihas, ja poskilihas antaa periksi'},
  {id:'kieliulos', n:'Kieli ulos', v:{kieliUlos:.92, kulmatYlos:[.34, .26], siristys:.14, hymy:[.14, .20]}, t:'Kieli työntyy ulos suusta. Säätimillä sitä voi kääntää ja rullata.', m:'leuka-kielilihas'},
  {id:'kielirulla', n:'Kieli rullalla', v:{kieliUlos:.80, kieliRulla:.95, kulmatYlos:.20, luomet:-.10}, t:'Kielen reunat kääntyvät ylös putkeksi. Kaikilta se ei onnistu.', m:'kielen sisäiset lihakset'}];
const two = v => Array.isArray(v) ? v : [v, v];
/* state {id: [right, left]} -> amounts of the named movements, the lids [right, left] (-: wider), the eyes, and the lines of the skin */
export function blend(S) {
  const c = {}, lid = [0, 0], eye = [0, 0], tongue = [0, 0, 0, 0, 0], of = (id, i) => S[id]?.[i] || 0;
  for (const k of CONTROLS) {const v = S[k.id]; if (!v) continue; for (let i = 0; i < 2; i++) {if (!v[i] || !k.s && i) continue; k.mix(v[i], (n, a) => {if (n === 'luomi') lid[i] += a; else if (n === 'sivulle') eye[0] += a; else if (n === 'pystyyn') eye[1] += a; else if (n.startsWith('kieli')) tongue[+n[5]] += a; else {const q = k.s ? n + (i ? '_L' : '_R') : n; c[q] = min(n === 'browDown' || n === 'mouthPucker' ? 1.4 : 1.1, (c[q] || 0) + a);}});}}
  if (tongue[3]) {const a = tongue[3]*tongue[0]; for (const [n, v] of [['jawOpen', .22], ['mouthPucker', .62]]) c[n] = min(1.1, (c[n] || 0) + v*a);} // a rolled tongue is higher than a flat one, and the lips close round it
  for (let i = 0; i < 2; i++) lid[i] = clamp(lid[i] - (eye[1] > 0 ? .10 : .42)*eye[1]*(1 - max(0, lid[i])), -.3, 1); // the upper lid goes with the gaze
  const g = [0, 1].flatMap(i => {const v = id => clamp(of(id, i), 0, 1), o = k => of(k, 0), top = (...x) => min(1, x.reduce((a, b) => a + b, 0)), shut = max(0, lid[i]); return [ // how deep the lines are, right half and left half: see folds in ydin.js
    [top(v('kulmatYlos')), top(v('sisaYlos')), top(v('kulmatAlas'), v('sisaYlos')*.25), top(v('siristys')*.85, v('posket')*.40, v('hymy')*.15, v('nena')*.2, max(0, shut - .6)*.5)],
    [top(v('hymy')*.85, v('ylahuuli')*.4, v('nena')*.5, v('alas')*.25), top(v('nena'), v('siristys')*.12), top(v('siristys')*.6, v('posket')*.5, v('nena')*.3), top(v('hymy')*.8, v('venytys')*.5)],
    [top(o('leukakuoppa'), v('alas')*.35, v('puristus')*.15), top(v('alas'), v('venytys')*.35), top(o('suppu'), v('puristus')*.35), v('venytys')]];});
  return {c, lid, eye, lines:g, tongue};
}
/* the file: points on the skin, which lip they follow, and for each movement the points it takes and how far, mm; here turned to the axes of the view: height is y, forwards z */
export function decode(j, b) {
  const n = j.n, D = new DataView(b.buffer, b.byteOffset), X = new Float32Array(n*3), side = b.slice(n*6, n*7), M = {}; let at = n*7; for (let i = 0; i < n; i++) {const v = a => D.getUint16((a*n + i)*2, true)*j.askel + j.lo[a]; X[i*3] = v(0); X[i*3+1] = v(2); X[i*3+2] = -v(1);}
  for (const [name, m] of j.liikkeet) {const ix = new Uint16Array(m), d = new Float32Array(m*3); let k = 0; for (let i = 0; i < n; i++) if (b[at + (i >> 3)] >> (7 - (i & 7)) & 1) ix[k++] = i; at += Math.ceil(n/8); if (k !== m) throw Error('ilmeet: tiedosto on rikki'); for (let i = 0; i < m; i++) {const v = a => D.getInt16(at + (a*m + i)*2, true)*j.q; d[i*3] = v(0); d[i*3+1] = v(2); d[i*3+2] = -v(1);} at += m*6; M[name] = {ix, d};}
  const jaw = {}; for (const k in j.leuka) {const m = j.leuka[k], r = [m.slice(0, 4), m.slice(4, 8), m.slice(8, 12)], turn = ([x, y, z, t]) => [x, z, -y, t], R = [turn(r[0]), turn(r[2]), turn(r[1]).map(v => -v)]; for (let i = 0; i < 3; i++) R[i][i] -= 1; jaw[k] = R.flat();} // how far a point of the jaw goes: R·p + t − p
  return {n, X, side, M, jaw};
}
class Grid { // points by cells, for the nearest ones
  constructor(X, c, ok) {this.X = X; this.c = c; const H = this.H = new Map(); for (let i = 0; i < X.length/3; i++) if (!ok || ok(i)) {const k = this.key(X[i*3]/c, X[i*3+1]/c, X[i*3+2]/c); (H.get(k) || H.set(k, []).get(k)).push(i);}}
  key(x, y, z) {return (Math.floor(x) + 512)*1048576 + (Math.floor(y) + 512)*1024 + Math.floor(z) + 512;}
  near(x, y, z, K, R, ok) { // up to K nearest within R: [[distance, index], ...]
    const {X, H, c} = this, L = []; for (let r = 0; r*c <= R + c; r++) {const a = Math.floor(x/c), b = Math.floor(y/c), e = Math.floor(z/c); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) {if (max(abs(i), abs(j), abs(k)) < r) continue; const C = H.get((a + i + 512)*1048576 + (b + j + 512)*1024 + e + k + 512); if (C) for (const q of C) if (!ok || ok(q)) {const d = hypot(X[q*3] - x, X[q*3+1] - y, X[q*3+2] - z); if (d <= R && (L.length < K || d < L[L.length-1][0])) {let m = L.length; while (m && L[m-1][0] > d) m--; L.splice(m, 0, [d, q]); if (L.length > K) L.pop();}}}
      if (L.length === K && L[K-1][0] <= r*c) break;} return L;
  }
}
const K = 8;
/* each point takes its way from the field points around it. rows: index and share, K for each point */
export function spread(F, g, X, label, reach) {
  const n = X.length/3, ix = new Uint16Array(n*K), w = new Float32Array(n*K); for (let i = 0; i < n; i++) {const s = label ? label[i] : 0, L = g.near(X[i*3], X[i*3+1], X[i*3+2], K, reach, s ? q => !F.side[q] || F.side[q] === s : null); if (!L.length) continue; const h = max(1.4, L[min(3, L.length-1)][0]), f = 1 - ss(reach*.5, reach, L[0][0]); let sum = 0; L.forEach(([d, q], k) => {const v = exp(-d*d/(h*h)); ix[i*K+k] = q; w[i*K+k] = v; sum += v;}); for (let k = 0; k < L.length; k++) w[i*K+k] *= f/sum;}
  return {ix, w};
}
function normals(X, I, N) {N.fill(0); for (let i = 0; i < I.length; i += 3) {const a = I[i]*3, b = I[i+1]*3, c = I[i+2]*3, ux = X[b]-X[a], uy = X[b+1]-X[a+1], uz = X[b+2]-X[a+2], vx = X[c]-X[a], vy = X[c+1]-X[a+1], vz = X[c+2]-X[a+2], x = uy*vz - uz*vy, y = uz*vx - ux*vz, z = ux*vy - uy*vx; for (const q of [a, b, c]) {N[q] += x; N[q+1] += y; N[q+2] += z;}} for (let i = 0; i < N.length; i += 3) {const l = hypot(N[i], N[i+1], N[i+2]) || 1; N[i] /= l; N[i+1] /= l; N[i+2] /= l;} return N;}

/* The slit of the mouth. The skin of the scan goes a little way in between the lips and ends there in a ragged edge. What lies behind the fold is found by looking from outside, and left out; the edge that is left carries a clean inner side of the lips and the cheeks. */
export function mouth(X, I) { // X: points of the skin round the mouth, I: triangles -> {label, drop, rim}
  const n = X.length/3, E = Array.from({length:n}, () => []), box = i => abs(X[i*3]) < 31 && abs(X[i*3+1] - MID) < 24 && X[i*3+2] > 140; for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) {const a = I[t+k], b = I[t+(k+1)%3]; E[a].push(b); E[b].push(a);}
  const from = y => {let b = -1, d = 1e9; for (let i = 0; i < n; i++) {const e = hypot(X[i*3], X[i*3+1] - y) - X[i*3+2]*.2; if (e < d && X[i*3+2] > 170) {d = e; b = i;}} return b;};
  const near = []; for (let t = 0; t < I.length; t += 3) if ([0,1,2].some(k => abs(X[I[t+k]*3]) < 36 && abs(X[I[t+k]*3+1] - MID) < 34 && X[I[t+k]*3+2] > 130)) near.push(t);
  const hit = (v, d) => {const ox = X[v*3], oy = X[v*3+1], oz = X[v*3+2]; for (const t of near) {const a = I[t]*3, b = I[t+1]*3, c = I[t+2]*3; if (a === v*3 || b === v*3 || c === v*3) continue; const ux = X[b]-X[a], uy = X[b+1]-X[a+1], uz = X[b+2]-X[a+2], wx = X[c]-X[a], wy = X[c+1]-X[a+1], wz = X[c+2]-X[a+2], px = d[1]*wz - d[2]*wy, py = d[2]*wx - d[0]*wz, pz = d[0]*wy - d[1]*wx, q = ux*px + uy*py + uz*pz; if (abs(q) < 1e-9) continue; const sx = ox-X[a], sy = oy-X[a+1], sz = oz-X[a+2], u = (sx*px + sy*py + sz*pz)/q; if (u < 0 || u > 1) continue; const rx = sy*uz - sz*uy, ry = sz*ux - sx*uz, rz = sx*uy - sy*ux, w = (d[0]*rx + d[1]*ry + d[2]*rz)/q; if (w < 0 || u + w > 1) continue; if ((wx*rx + wy*ry + wz*rz)/q > .25) return true;} return false;};
  const inside = new Uint8Array(n); for (let i = 0; i < n; i++) if (box(i) && abs(X[i*3]) < 27 && abs(X[i*3+1] - MID) < 14 && X[i*3+2] > 145) inside[i] = [[0,0,1],[.6,0,.8],[-.6,0,.8],[0,.55,.835],[0,-.55,.835],[.5,.4,.77],[-.5,.4,.77],[.5,-.4,.77],[-.5,-.4,.77]].every(d => hit(i, d)) ? 1 : 0;
  {const Q2 = [], ok = new Uint8Array(n); for (let i = 0; i < n; i++) if (inside[i] && abs(X[i*3+1] - MID) < 2.5) {ok[i] = 1; Q2.push(i);} while (Q2.length) for (const u of E[Q2.pop()]) if (inside[u] && !ok[u]) {ok[u] = 1; Q2.push(u);} inside.set(ok);} // the groove over the chin is not a part of the mouth
  /* each lip with what lies behind its fold: reached from its own side in front */
  const D = new Float64Array(n).fill(1e9), label = new Uint8Array(n); let Q = []; for (let i = 0; i < n; i++) if (box(i) && !inside[i] && abs(X[i*3+1] - MID) > 1) {D[i] = 0; label[i] = X[i*3+1] > MID ? 1 : 2; Q.push(i);}
  while (Q.length) {const N = new Set(); for (const v of Q) for (const u of E[v]) if (box(u)) {const e = D[v] + hypot(X[u*3]-X[v*3], X[u*3+1]-X[v*3+1], X[u*3+2]-X[v*3+2]); if (e < D[u] - 1e-6) {D[u] = e; label[u] = label[v]; N.add(u);}} Q = [...N];}
  for (let i = 0; i < n; i++) if (label[i] && abs(X[i*3]) > 25.5) label[i] = 0;
  const gone = new Set(); for (const t of near) {const v = [I[t], I[t+1], I[t+2]], s = new Set(v.map(i => label[i])); if (v.some(i => inside[i]) || s.has(1) && s.has(2) && v.every(i => abs(X[i*3]) < 21)) gone.add(t);}
  let next, rim = []; for (let pass = 0; pass < 12; pass++) {rim = []; for (let k = 0; k < 12; k++) { // islands and points that hang by one corner go too, so that one clean edge is left
    const up = new Map(), root = v => {while (up.has(v) && up.get(v) !== v) v = up.get(v); return v;}; for (const t of near) if (!gone.has(t)) for (let q = 0; q < 3; q++) {const a = root(I[t+q]), b = root(I[t+(q+1)%3]); if (a !== b) up.set(a, b); else if (!up.has(a)) up.set(a, a);} const main = root(from(1480)); for (const t of near) if (!gone.has(t) && box(I[t]) && root(I[t]) !== main) gone.add(t);
    const left = new Map(); for (const t of near) if (!gone.has(t)) for (let q = 0; q < 3; q++) {const a = I[t+q], b = I[t+(q+1)%3], r = b + '_' + a; if (left.has(r)) left.delete(r); else left.set(a + '_' + b, [a, b]);}
    next = new Map(); const twice = new Set(); for (const [a, b] of left.values()) if (box(a) && box(b)) {if (next.has(a)) twice.add(a); next.set(a, b);} if (!twice.size) break; for (const t of near) if (!gone.has(t) && [0,1,2].some(q => twice.has(I[t+q])) ) gone.add(t);
  }
  for (const s of [...next.keys()]) {const L = []; let v = s; while (next.has(v)) {const u = next.get(v); next.delete(v); L.push(v); v = u;} if (v === s && L.length > rim.length) rim = L;}
    /* a flap that hangs over the edge makes the edge run back and forth: opened it would lie in folds on the lip, so it goes as well */
    const m = rim.length, way = [0, 0, 0], far = new Set(), flaps = new Set(); rim.forEach((v, k) => {if (abs(X[v*3]) < 20) way[label[v]] += sign(X[rim[(k+1)%m]*3] - X[v*3]);}); rim.forEach((v, k) => {const u = rim[(k+1)%m], l = label[v]; if (l && l === label[u] && abs(X[v*3]) < 17 && (X[u*3] - X[v*3])*sign(way[l]) < -.1) far.add((X[v*3+1] - X[u*3+1])*(l === 1 ? -1 : 1) > 0 ? v : u);}); if (!far.size || pass > 10) break; for (const t of near) if (!gone.has(t) && [0, 1, 2].some(q => far.has(I[t+q]))) flaps.add(t); if (!flaps.size) break; for (const t of flaps) gone.add(t);}
  const drop = [...gone];
  /* the line where the lips meet: a smooth curve through the edge of both. At rest the edges are brought on it, so that they touch each other and open as clean lips */
  const fit = (c, N) => {const A = Array.from({length:N}, () => new Float64Array(N + 1)); for (const v of rim) {const x = X[v*3]/25, p = Array.from({length:N}, (_, i) => x**i); for (let i = 0; i < N; i++) {for (let j = 0; j < N; j++) A[i][j] += p[i]*p[j]; A[i][N] += p[i]*X[v*3+c];}} for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (j !== i) {const q = A[j][i]/A[i][i]; for (let k = i; k <= N; k++) A[j][k] -= q*A[i][k];} const w = A.map((a, i) => a[N]/a[i]); return x => w.reduce((t, a, i) => t + a*(x/25)**i, 0);};
  const fix = new Float32Array(n*3); if (rim.length > 20) {const H = fit(1, 3), Z = fit(2, 5), on = new Set(rim), sum = new Map(); for (const v of rim) {const x = X[v*3]; fix[v*3+1] = H(x) - X[v*3+1]; fix[v*3+2] = max(Z(x) + .5, UP(x) + .5 - 9*ss(21, 25, abs(x))) - X[v*3+2];} for (const v of rim) for (const u of E[v]) if (!on.has(u) && !inside[u]) {const t = sum.get(u) || [0, 0, 0]; t[0]++; t[1] += fix[v*3+1]; t[2] += fix[v*3+2]; sum.set(u, t);} for (const [u, t] of sum) for (const c of [1, 2]) fix[u*3+c] = .6*t[c]/t[0]; const sum2 = new Map(); for (const u of sum.keys()) for (const o of E[u]) if (!on.has(o) && !sum.has(o) && !inside[o]) {const t = sum2.get(o) || [0, 0, 0]; t[0]++; t[1] += fix[u*3+1]; t[2] += fix[u*3+2]; sum2.set(o, t);} for (const [u, t] of sum2) for (const c of [1, 2]) fix[u*3+c] = .5*t[c]/t[0];}
  return {label, drop, rim, inside, fix};
}

export function ilmeet({F, A, core, U, P, sys, outer, view, el, chips, button, calm}) {
  let D = null, grid = null, Sk = null, bound = '', tex = null, slots = [], layer = 'iho', face = 'ilo', side = 2, ready = false, late = '', clock = 0, blink = 2, since = 9, look = [0, 0], glance = [0, 0], turnAt = 1, waits = 0, painted = '', bag = null, kieli = null, arch = null, jaw = null, going = false; const now = {}, goal = {}, speed = {}, dir = [.16, .02, 1], rows = {};
  const mimic = /frontalis|temporoparietalis|sternocleidomastoid|corrugator|procerus|orbicularis (oculi|oris)|zygomaticus|risorius|levator (labii|anguli)|depressor (anguli|labii|septi)|mentalis|nasalis|buccinator|masseter|temporalis|platysma/, head = p => p.rc && p.rc.y > 14.35;
  const teeth = p => p.s === 'tooth' && p.ham === undefined && !/^hammas_|viisaus/.test(p.id), gum = p => /gingiva/.test(p.en), tongue = p => p.n === 'Kieli', lower = p => p.en === 'mandible' || p.en === 'gingiva of lower jaw' || tongue(p) || teeth(p) && /^Alaleuan/.test(p.n), ball = p => p.s === 'sense' && /^(Kovakalvo \(s|Sarveiskalvo|Värikalvo|Mykiö)/.test(p.n);
  const skull = p => p.s === 'bone' && head(p) && !/vertebra|hyoid|malleus|incus|stapes/.test(p.en), muscle = p => p.s === 'muscle' && mimic.test(p.en) && p.rc?.y > 13.6, mouthful = p => teeth(p) || gum(p), gristle = p => p.id === 'FMA71704' /* cartilages of the nose */, rest = p => gristle(p) || p.id === 'Zed4e5' || /^(korvarusto|nenaontelo|korva_kaytava|kyynelnysty|puolikuupoimu|kasvot_parotis)_/.test(p.id) || /^(nenanielu|suulaki|FMA46768)$/.test(p.id);
  const SEE = {iho:() => [...P.filter(outer), ...P.filter(mouthful)], lihas:() => P.filter(p => muscle(p) || skull(p) || mouthful(p) || ball(p) || rest(p))};
  const back = (b, at, a) => {const c = core.c; c.bindBuffer(c.COPY_READ_BUFFER, b); c.getBufferSubData(c.COPY_READ_BUFFER, at, a); c.bindBuffer(c.COPY_READ_BUFFER, null); return a;};
  const points = p => {const raw = back(core.b.v, p.v0*16, new Uint16Array(p.v*8)), X = new Float32Array(p.v*3), k = core.sc/65535; for (let i = 0; i < p.v; i++) {X[i*3] = raw[i*8]*k + core.lo[0]; X[i*3+1] = raw[i*8+2]*k + core.lo[2]; X[i*3+2] = -(raw[i*8+1]*k + core.lo[1]);} return X;}, tris = p => back(core.b.ix, p.i0*4, new Uint32Array(p.f)).map(v => v - p.v0);

  const load = () => load.p ||= Promise.all([fetch('data/ilmeet.json').then(r => {if (!r.ok) throw Error('ilmeet ' + r.status); return r.text();}).then(async t => [JSON.parse(t), new Uint8Array(await new Response(await shape('', false, t)).arrayBuffer())]), A.whole]).then(([b]) => b).catch(e => {load.p = null; throw e;});
  function takeSkin() { // the points of the skin of the face, once
    const p = P.find(p => p.id === 'FMA7163'), all = points(p), T_ = tris(p), id = new Int32Array(p.v).fill(-1), own = []; for (let i = 0; i < p.v; i++) if (all[i*3+1] > 1345 && all[i*3+2] > 20 && abs(all[i*3]) < 110) {const y = all[i*3+1], L = y > 1400 && all[i*3+2] > 55 || grid.near(all[i*3], y, all[i*3+2], 1, 12).length; if (L) {id[i] = own.length; own.push(i);}}
    const X = new Float32Array(own.length*3), I = [], where = []; own.forEach((v, i) => X.set(all.subarray(v*3, v*3 + 3), i*3)); for (let t = 0; t < T_.length; t += 3) if (id[T_[t]] >= 0 && id[T_[t+1]] >= 0 && id[T_[t+2]] >= 0) {I.push(id[T_[t]], id[T_[t+1]], id[T_[t+2]]); where.push(t);}
    const m = mouth(X, I), s = {p, own, X, I, label:m.label, ...spread(D, grid, X, m.label, 14), cut:m.drop.map(t => where[t/3]), rim:m.rim, eye:new Float32Array(own.length), fix:m.fix, skin:true}; const fl = new Set(m.drop); s.I = new Uint32Array(I.filter((_, i) => !fl.has(i - i%3)));
    for (let i = 0; i < own.length; i++) for (const c of EYES) {const r = hypot(X[i*3] - c[0], X[i*3+1] - c[1], X[i*3+2] - c[2]); if (r < 17) s.eye[i] = r*sign(c[0]);}
    return s;
  }
  function takeMuscles() { // a muscle goes with the skin over it, but where it is fixed on bone it stays with that bone
    const B = P.filter(p => p.m && skull(p)), pts = [], jaw = []; for (const p of B) {const X = points(p), low = p.en === 'mandible'; for (let i = 0; i < X.length; i += 3) if (X[i+2] > 20) {pts.push(X[i], X[i+1], X[i+2]); jaw.push(low);}} const g = new Grid(new Float32Array(pts), 5);
    return P.filter(p => p.m && (muscle(p) || gristle(p))).map(p => {const X = points(p), n = p.v, label = new Uint8Array(n), hold = new Float32Array(n), low = new Uint8Array(n); for (let i = 0; i < n; i++) {const x = X[i*3], y = X[i*3+1], z = X[i*3+2]; if (abs(x) < 24 && abs(y - MID) < 18 && z > 150) label[i] = y > MID ? 1 : 2; const [q] = g.near(x, y, z, 1, 12); hold[i] = q ? 1 - ss(.8, 7.5, q[0]) : 0; low[i] = q && jaw[q[1]] ? 1 : 0;}
      if (/orbicularis/.test(p.en)) hold.fill(0); return {p, own:null, X, I:tris(p), label, hold, low, ...spread(D, grid, X, label, 30)};});
  }
  const takeNose = () => P.filter(p => p.m && /^nenaontelo_/.test(p.id)).map(p => {const X = points(p), n = p.v; return {p, own:null, X, I:tris(p), label:new Uint8Array(n), hold:new Float32Array(n), low:new Uint8Array(n), ...spread(D, grid, X, null, 26)};}); // the lining of the nose goes with the nostrils: it came out of them when the nose moved
  const sets = {};
  function bind() { // the places of all the numbers in the texture
    const L = [sets.iho ||= takeSkin(), ...layer === 'lihas' ? sets.lihas ||= takeMuscles() : sets.nena ||= takeNose()], W = 512, head_ = Math.ceil(P.length/2), idx = []; let at = head_*4; for (const s of L) {idx.push(at); at += s.p.v;} let o = Math.ceil(at/4) + 1; for (const s of L) {s.at = o; o += s.X.length/3*2;}
    const a = new Float32Array(Math.ceil(o/W)*W*4), put = (p, x, y = 0) => {a[p.k*2] = x; a[p.k*2+1] = y;}; for (const p of P) if (layer === 'iho' && (teeth(p) || gum(p))) put(p, lower(p) ? -6 : -5); else if (lower(p)) put(p, -1); else if (ball(p)) put(p, p.rc.x > 0 ? -2 : -3);
    L.forEach((s, i) => {put(s.p, idx[i], s.p.v0); for (let v = 0, n = s.X.length/3; v < n; v++) a[idx[i] + (s.own ? s.own[v] : v)] = s.at + v*2; s.N0 ||= drawn(s, normals(s.X, s.I, new Float32Array(s.X.length))); s.Y ||= new Float32Array(s.X.length); s.N ||= new Float32Array(s.X.length);});
    tex?.dispose(); tex = new T.DataTexture(a, W, a.length/W/4, T.RGBAFormat, T.FloatType); tex.needsUpdate = true; U.tI.value = tex; slots = L; bound = layer; painted = ''; hairs(true);
  }
  let combed = null; function hairs(again) { // each hair goes with the point of the skin nearest to its root
    const S = core.strands; if (!S || S === combed && !again) return; combed = S; const s = sets.iho, g = s.g ||= new Grid(s.X, 5), k = core.sc/65535; for (const m of S.mesh) {const pa = m.geometry.attributes.pa, n = pa.count, v = new Float32Array(n); let any = false; for (let i = 0; i < n; i++) {const y = pa.array[i*4+2]*k + core.lo[2], z = -(pa.array[i*4+1]*k + core.lo[1]); if (y < 1400 || z < 20) continue; const [q] = g.near(pa.array[i*4]*k + core.lo[0], y, z, 1, 6); if (q) {v[i] = s.at + q[1]*2; any = true;}} if (any) m.geometry.setAttribute('ilv', new T.InstancedBufferAttribute(v, 1));}
  }
  function cutGum(on) { // behind the last lower molar the gum of the model is a ring round a wisdom tooth that is not there: under the skin it is left out, and the lining of the mouth covers the place
    for (const p of P) if (gum(p) && p.m) {const c = p.holes ||= (() => {const X = points(p), I = tris(p), L = []; for (let t = 0; t < I.length; t += 3) if ([0, 1, 2].every(k => {const o = I[t+k]*3; return lower(p) ? X[o+2] < (abs(X[o]) > 26 ? 160 : 140) && X[o+1] > 1462 || X[o+2] < 134 || hypot(X[o] + .6, X[o+2] - 140) > 31 && X[o+2] - 140 < .8*abs(X[o] + .6) : X[o+2] < 143.5;})) L.push([t, I.slice(t, t + 3).map(v => v + p.v0)]); return L;})(); if (!!p.cut === on) continue; p.cut = on; for (const [t, v] of c) core.send(core.b.ix, (p.i0 + t)*4, on ? new Uint32Array(3).fill(v[0]) : v);}
  }
  function cutMouth(on) { // the ragged lining behind the fold of the lips is not drawn while the mouth can open
    const s = sets.iho; if (!s || !!s.open === on) return; s.open = on; const p = s.p; s.keep ||= s.cut.map(t => back(core.b.ix, (p.i0 + t)*4, new Uint32Array(3))); s.cut.forEach((t, i) => core.send(core.b.ix, (p.i0 + t)*4, on ? new Uint32Array(3).fill(s.keep[i][0]) : s.keep[i])); cutGum(on && layer === 'iho');
  }
  const makeBag = () => {const s = sets.iho; if (s.rim.length > 19) {bag = makeMouth(core.scene, s, U); s.reach = bag.reach;}}; // the inner side of the lips, the cheeks and the throat
  const J = new Float64Array(12), jawAt = (x, y, z, r) => J[r*4]*x + J[r*4+1]*y + J[r*4+2]*z + J[r*4+3];
  let move = null, soft = null, flat = null;
  function calmNose() { // the nose is gristle under tight skin: it goes as one piece with the face round it, and the walls of a nostril never cross. Each point near it takes the mean way of those around it, and no further than gristle gives way
    if (!soft) {soft = []; const X = D.X, near = new Grid(X, 5); for (let i = 0; i < D.n; i++) {const x = X[i*3], y = X[i*3+1], z = X[i*3+2], e = hypot(x*.95, (y - 1499)*(y > 1499 ? .62 : .80), (z - 196)*.8), f = (1 - ss(15, 25, e))*ss(1469, 1490, y); if (f <= 0) continue; const L = near.near(x, y, z, 160, 13, q => X[q*3+1] > 1473), v = L.map(([d]) => exp(-d*d/60)), t = v.reduce((a, b) => a + b, 0); soft.push([i, f, L.map(q => q[1]), v.map(a => a/t)]);}}
    flat ||= new Float32Array(soft.length*3); soft.forEach(([, , L, w], k) => {let x = 0, y = 0, z = 0; for (let j = 0; j < L.length; j++) {const o = L[j]*3, v = w[j]; x += v*move[o]; y += v*move[o+1]; z += v*move[o+2];} const l = hypot(x, y, z), q = l > 1e-4 ? 4.2*Math.tanh(l/4.2)/l : 1; flat[k*3] = x*q; flat[k*3+1] = y*q; flat[k*3+2] = z*q;});
    soft.forEach(([i, f], k) => {for (let c = 0; c < 3; c++) move[i*3+c] += (flat[k*3+c] - move[i*3+c])*f;});
  }
  const LIFT = [5, 9.5], RAISE = [1.5, 3.5], CORNER = [8, 12.5]; /* mm: an upper lip that is lifted by many movements at once slows down after the first and never comes to the second: in a wide smile a few millimetres of the gum show, not all of it. RAISE: the same for the middle of the lower lip, which otherwise covered the teeth of a smile */
  function calmLip() {const slow = (y, [a, b]) => y > a ? a + (b - a)*Math.tanh((y - a)/(b - a)) : y; for (let i = 0; i < D.n; i++) {const o = i*3, y = move[o+1], h = D.X[o+1]; if (y < 1 || h > 1492) continue; const up = h > MID, k = ss(up ? 12 : 9, 25, abs(D.X[o])), m = (up ? LIFT : RAISE).map((v, j) => v + (CORNER[j] - v)*k); move[o+1] = y + (slow(y, m) - y)*ss(1420, 1450, h)*(1 - ss(1478, 1492, h)*k);}}
  function paint(S) { // the picture of this moment
    const b = blend(S), key = JSON.stringify([b.c, b.tongue, layer]); const shut = since < .3 ? lid(since) : 0; const light = () => {if (bag) bag.mesh.material.color.setScalar(.12 + .88*open); if (layer === 'iho') U.uIlm.value.x = 2 + open;};  U.uIlm.value.set(layer === 'iho' ? 2 + open : 1, max(b.lid[0], shut), max(b.lid[1], shut), min(13, max(0, -jawAt(0, 1464, 183, 1) - 2)*.9)); const gx = (b.eye[0] + look[0]*.06)*.42, gy = (b.eye[1] + look[1]*.05)*.36; U.uKat.value.set(gx, gy, gx, gy); b.lines.forEach((v, i) => U.uRyp.value[i].set(...v)); light(); if (key === painted) return; painted = key;
    move ||= new Float32Array(D.n*3); move.fill(0); J.fill(0); for (const k in b.c) {const w = b.c[k], m = D.M[k]; if (!m || !w) continue; for (let i = 0; i < m.ix.length; i++) {const o = m.ix[i]*3, e = i*3; move[o] += w*m.d[e]; move[o+1] += w*m.d[e+1]; move[o+2] += w*m.d[e+2];} const j = D.jaw[k]; if (j) for (let i = 0; i < 12; i++) J[i] += w*j[i];}
    calmLip(); calmNose();
    for (const k of [0, 1]) {const c = k ? -6 : 6, v = U.uSie.value[k].set(0, 0, 0); let t = 0; for (let i = 0; i < D.n; i++) {const e = hypot(D.X[i*3] - c, D.X[i*3+1] - 1489, D.X[i*3+2] - 200); if (e < 9) {const w = exp(-e*e/20); t += w; v.x += w*move[i*3]; v.y += w*move[i*3+1]; v.z += w*move[i*3+2];}} if (t) v.multiplyScalar(1/t);}
    for (let r = 0; r < 3; r++) U.uLeu.value[r].set(J[r*4], J[r*4+1], J[r*4+2], J[r*4+3]); const a = tex.image.data; for (const s of slots) if (!s.skin || layer === 'iho') carry(s, a); tex.needsUpdate = true; if (bag) {line(a); bag.gum(J);} jaw = J; kieli ||= makeTongue(core.scene, U); kieli.mesh.visible = going; kieli.update({out:b.tongue[0], up:b.tongue[1], side:b.tongue[2], roll:b.tongue[3], curl:b.tongue[4]}, J, U.uIlm.value.w, b.tongue[0] > .02 && lipsNow(), archNow().field); open = ss(.8, 3.5, gap()); light();
  }
  const around = s => {const near = new Map(), box = i => abs(s.X[i*3]) < 40 && abs(s.X[i*3+1] - MID) < 26 && s.X[i*3+2] > 135, ids = []; for (let t = 0; t < s.I.length; t += 3) for (let k = 0; k < 3; k++) {const a = s.I[t+k]; if (box(a)) (near.get(a) || near.set(a, new Set()).get(a)).add(s.I[t+(k+1)%3]).add(s.I[t+(k+2)%3]);} const same = new Map(); for (const i of near.keys()) {const k = [0, 1, 2].map(c => s.X[i*3+c].toFixed(2)).join() + s.label[i]; same.get(k)?.push(i) || same.set(k, [i]);}
    const on = new Set(s.rim), twins = [...same.values()].filter(L => L.length > 1 && L.filter(i => on.has(i)).length < 2); // not the corner of the mouth, where the two lips touch
    for (const L of twins) {L.sort((a, b) => on.has(b) - on.has(a)); const all = new Set(L.flatMap(i => [...near.get(i)])); for (const i of L) near.set(i, new Set(all));} // where the mesh has two points at one place, they have the same neighbours
    for (const [i, L] of near) {ids.push(i); near.set(i, [...L]);} return {ids, near, twins, firm:twins.map(L => on.has(L[0]))};};
  let open = 0;
  const crowns = low => {const L = P.filter(p => p.m && teeth(p) && lower(p) === low).map(points), X = new Float32Array(L.reduce((t, a) => t + a.length, 0)); let o = 0; for (const a of L) {X.set(a, o); o += a.length;} return X;};
  const archNow = () => {if (!arch || arch.layer !== layer) {const back = layer === 'iho' ? 2 : 0; /* as far back as the teeth are drawn with the skin */ arch = {layer, up:crowns(false), low:crowns(true)}; for (const k of ['up', 'low']) for (let i = 2; i < arch[k].length; i += 3) arch[k][i] -= back; arch.field = makeArch(arch.up, arch.low, back);} return arch;};
  function lipsNow() {const s = sets.iho; if (!s?.Y) return null; if (!s.lips) {const on = new Set(s.rim), L = [[], []], R = s.rim.map(v => [s.X[v*3], s.X[v*3+1], s.X[v*3+2]]); for (let v = 0; v < s.label.length; v++) {if (!s.label[v] || s.inside?.[v]) continue; const o = v*3; if (on.has(v) || R.some(r => (r[0] - s.X[o])**2 + (r[1] - s.X[o+1])**2 + (r[2] - s.X[o+2])**2 < 50)) L[s.label[v] === 2 ? 0 : 1].push(v);} s.lips = L;} return lips(s.Y, ...s.lips, s.rim);}
  function gap() { // mm between the lips in the middle: so much light falls on the teeth, whichever movement parted the lips
    const s = sets.iho, t = [0, 0, 0, 0]; if (!s?.Y) return 0; for (const v of s.rim) if (abs(s.X[v*3]) < 8) {const k = s.label[v] === 2 ? 2 : 0; t[k] += s.Y[v*3+1]; t[k+1]++;} return t[1] && t[3] ? t[0]/t[1] - t[2]/t[3] : 0;
  }
  const pack = (L, near) => {const at = new Map(L.map((i, k) => [i, k])), from = new Uint32Array(L.length + 1), to = []; L.forEach((i, k) => {for (const u of near.get(i)) if (at.has(u)) to.push(at.get(u)); from[k+1] = to.length;}); return {L:Uint32Array.from(L), from, to:Uint32Array.from(to)};}; // the neighbours of each point one after another in plain arrays: this runs on every picture of a moving face
  function evenCorners(s) { // at the corners of the mouth the points of the two lips stand side by side and go different ways: there each goes the mean way of its neighbours, so that the corner stays one smooth fold
    const {ids, near} = s.round ||= around(s), c = s.corner ||= (() => {const L = ids.filter(i => abs(s.X[i*3]) > 11), w = L.map(i => .7*ss(11, 19, abs(s.X[i*3]))*(1 - ss(30, 39, abs(s.X[i*3])))*(1 - ss(13, 24, abs(s.X[i*3+1] - MID)))); return {...pack(L, near), w:Float32Array.from(w), d:new Float32Array(L.length*3)};})();
    const {L, from, to, w, d} = c, m = L.length; for (let k = 0; k < m; k++) for (let j = 0, i = L[k]*3; j < 3; j++) d[k*3+j] = s.Y[i+j] - s.X[i+j] - s.fix[i+j];
    for (let t = 0; t < 12; t++) for (let r = 0; r < m; r++) {const k = t%2 ? m - 1 - r : r, a = from[k], b = from[k+1], u = w[k]; if (!u || a === b) continue; let x = 0, y = 0, z = 0; for (let q = a; q < b; q++) {const o = to[q]*3; x += d[o]; y += d[o+1]; z += d[o+2];} const o = k*3, l = 1/(b - a); d[o] += (x*l - d[o])*u; d[o+1] += (y*l - d[o+1])*u; d[o+2] += (z*l - d[o+2])*u;}
    for (let k = 0; k < m; k++) for (let j = 0, i = L[k]*3; j < 3; j++) s.Y[i+j] = s.X[i+j] + s.fix[i+j] + d[k*3+j];
    evenHem(s);
  }
  function drawn(s, N) { // at the edge of the lips the normal that the model carries still counts the lining that is left out: the change is told from that one, or a dark line stays there
    if (!s.rim) return N; const raw = back(core.b.v, s.p.v0*16, new Uint8Array(s.p.v*16)), b = i => (raw[i] << 24 >> 24)/127; s.round ||= around(s); let L = s.rim; const seen = new Set(L); for (let r = 0; r < 5; r++) {const M = []; for (const v of L) {const o = s.own[v]*16 + 8, x = b(o), y = b(o+2), z = -b(o+1), l = hypot(x, y, z) || 1; N[v*3] = x/l; N[v*3+1] = y/l; N[v*3+2] = z/l; for (const u of s.round.near.get(v) || []) if (!seen.has(u)) {seen.add(u); M.push(u);}} L = M;} return N;
  }
  function together(s, Y) {const {twins, firm} = s.round; twins.forEach((L, t) => {for (let j = 0; j < 3; j++) {let q = Y[L[0]*3+j]; if (!firm[t]) {for (let k = 1; k < L.length; k++) q += Y[L[k]*3+j]; q /= L.length;} for (const i of L) Y[i*3+j] = q;}});} // two points at one place stay together: else a slit opens at the edge of the lips
  function softRim(s) {const o = ss(2, 10, gap()); if (!o) return; // an open mouth: the skin runs over the edge of the lips as one round surface, without the dent that closed lips press into it
    const c = s.soft ||= (() => {const {near} = s.round, at = new Map(s.rim.map(v => [v, 0])); s.round.twins.forEach((L, t) => {if (s.round.firm[t]) for (const i of L) at.set(i, 0);}); let L = s.rim; for (let r = 1; r < 7; r++) {const N = []; for (const v of L) for (const u of near.get(v) || []) if (!at.has(u)) {at.set(u, r); N.push(u);} L = N;} const ids = [...at.keys()], p = pack(ids, near); return {...p, w:Float32Array.from(ids, i => [0, .6, .6, .55, .45, .3, .15][at.get(i)]), d:new Float32Array(ids.length*3)};})(), {L, from, to, w, d} = c, m = L.length, Y = s.Y;
    for (let t = 0; t < 14; t++) {for (let k = 0; k < m; k++) {const a = from[k], b = from[k+1], v = L[k]*3; for (let j = 0; j < 3; j++) {let q = 0; for (let u = a; u < b; u++) q += Y[L[to[u]]*3+j]; d[k*3+j] = b > a ? (q/(b - a) - Y[v+j])*w[k]*o : 0;}} for (let k = 0; k < m; k++) for (let j = 0; j < 3; j++) Y[L[k]*3+j] += d[k*3+j]; together(s, Y);}
  }
  function evenHem(s) {const near = s.round.near;
    const q = s.hem ||= (() => {const R = s.rim, on = new Set(R), next = new Map(); R.forEach((v, k) => {for (const u of near.get(v) || []) if (!on.has(u)) next.set(u, [...next.get(u) || [], k]);}); return {R, next:[...next], w:R.map(v => .45), P:new Float32Array(R.length*3), Q:new Float32Array(R.length*3)};})(), m = q.R.length; let {P, Q} = q; // and the edge itself runs as one even line round the corner, not as teeth
    q.R.forEach((v, k) => {for (let j = 0; j < 3; j++) P[k*3+j] = s.Y[v*3+j];});
    for (let t = 0; t < 36; t++) {for (let k = 0; k < m; k++) {const a = (k + m - 1)%m*3, c = (k + 1)%m*3; for (let j = 0; j < 3; j++) Q[k*3+j] = P[k*3+j] + ((P[a+j] + P[c+j])/2 - P[k*3+j])*q.w[k];} [P, Q] = [Q, P];}
    q.R.forEach((v, k) => {for (let j = 0; j < 3; j++) {const y = P[k*3+j]; Q[k*3+j] = y - s.Y[v*3+j]; s.Y[v*3+j] = y;}});
    for (const [u, L] of q.next) for (let j = 0; j < 3; j++) {let t = 0; for (const k of L) t += Q[k*3+j]; s.Y[u*3+j] += .5*t/L.length;}
  }
  function carry(s, a) {
    const {X, Y, ix, w} = s, n = X.length/3; let push = null; s.push?.fill(0); for (let i = 0; i < n; i++) {const o = i*3; let x = 0, y = 0, z = 0; for (let k = i*K, e = k + K; k < e; k++) {const v = w[k]; if (!v) break; const q = ix[k]*3; x += v*move[q]; y += v*move[q+1]; z += v*move[q+2];}
      const px = X[o], py = X[o+1], pz = X[o+2]; if (s.hold) {const h = s.hold[i]; if (h) {const l = s.low[i]; x += h*((l ? jawAt(px, py, pz, 0) : 0) - x); y += h*((l ? jawAt(px, py, pz, 1) : 0) - y); z += h*((l ? jawAt(px, py, pz, 2) : 0) - z);}}
      else {const e = s.eye[i]; if (e) {const r = abs(e), c = EYES[e > 0 ? 0 : 1]; if (r <= POCKET + .6) {const u = 1 - .38*(1 - ss(POCKET - .8, POCKET + .6, r)); x = (px - c[0])*(u - 1); y = (py - c[1])*(u - 1); z = (pz - c[2])*(u - 1);} /* the lining goes deeper into the globe: a globe that turned showed it in the pupil */ else {const f = ss(POCKET + .6, POCKET + 1.4, r); x *= f; y *= f; z *= f; const ax = px + x - c[0], ay = py + y - c[1], az = pz + z - c[2], q = hypot(ax, ay, az), t = min(r, GLOBE); if (q < t) {const u = t/q - 1; x += ax*u; y += ay*u; z += az*u;}}}
        const g = s.label[i]; if (g && abs(px) < 30) { // the lips stay in front of the teeth, the lower one also in front of the upper teeth that reach over it
          const len = hypot(x, y, z), f = ss(.1, 2, len); if (f) {const wy = py + y; let e = 0; if (g === 2) {const jx = jawAt(px, py, pz, 0), jy = jawAt(px, py, pz, 1), jz = jawAt(px, py, pz, 2), hy = wy - jy; e = max(0, LOW(px + x - jx) + .7 - (pz + z - jz))*ss(1448, 1455, hy)*(1 - ss(1468, 1471, hy))*f;} e += max(0, UP(px + x) + .7 - pz - z - e)*ss(1459.5, 1463.5, wy)*(1 - ss(1478, 1486, wy))*f; if (e) {(push ||= s.push ||= new Float32Array(n))[i] = e;}}}}
      if (s.fix) {y += s.fix[o+1]; z += s.fix[o+2];}
      Y[o] = px + x; Y[o+1] = py + y; Y[o+2] = pz + z;}
    if (s.fix) evenCorners(s);
    if (push) {const c = s.press ||= (() => {const {ids, near} = s.round ||= around(s); return {...pack(ids, near), q:new Float32Array(ids.length), p:new Float32Array(ids.length)};})(), {L, from, to, q, p} = c, m = L.length; for (let k = 0; k < m; k++) q[k] = p[k] = push[L[k]];
      for (let t = 0; t < 26; t++) for (let r = 0; r < m; r++) {const k = t%2 ? m - 1 - r : r, a = from[k], b = from[k+1]; if (a === b) continue; let v = 0; for (let u = a; u < b; u++) v += q[to[u]]; v *= .995/(b - a); q[k] = v > p[k] ? v : p[k];}
      for (let k = 0; k < m; k++) Y[L[k]*3+2] += q[k]; if (s.fix) {evenHem(s); softRim(s);}} // a lip is pushed out as a whole: pushed point by point it got dents and a torn edge
    if (s.round) together(s, Y); const N = normals(Y, s.I, s.N), M = s.N0; if (s.rim) {const R = s.rim, m = R.length, q = s.rimN ||= new Float32Array(m*3); for (let t = 0; t < 8; t++) {for (let k = 0; k < m; k++) for (let j = 0; j < 3; j++) q[k*3+j] = .5*N[R[k]*3+j] + .25*(N[R[(k+1)%m]*3+j] + N[R[(k+m-1)%m]*3+j]); for (let k = 0; k < m; k++) {const l = hypot(q[k*3], q[k*3+1], q[k*3+2]) || 1; for (let j = 0; j < 3; j++) N[R[k]*3+j] = q[k*3+j]/l;}}
      const o = s.soft ? ss(2, 10, gap()) : 0; if (o) {const near = s.round.near, on = s.onRim ||= new Set(R), e = s.step ||= new Float32Array(m), f = s.step2 ||= new Float32Array(m); for (let k = 0; k < m; k++) {const v = R[k]*3; let t = 0, c = 0; for (const u of near.get(R[k]) || []) if (!on.has(u)) {t += (Y[u*3] - Y[v])*N[v] + (Y[u*3+1] - Y[v+1])*N[v+1] + (Y[u*3+2] - Y[v+2])*N[v+2]; c++;} e[k] = c ? t/c : 0;}
        for (let t = 0; t < 6; t++) {f.set(e); for (let k = 0; k < m; k++) e[k] = .5*f[k] + .25*(f[(k+1)%m] + f[(k+m-1)%m]);} for (let k = 0; k < m; k++) for (let j = 0; j < 3; j++) Y[R[k]*3+j] += o*e[k]*N[R[k]*3+j]; together(s, Y);} if (s.round) together(s, N);} // no step at the edge. The light runs on over the edge of the lips, which the inner side continues
    for (let i = 0; i < n; i++) write(s, a, i);
  }
  const write = ({X, Y, N, N0:M, at, reach, label}, a, i) => {const o = i*3, t = (at + i*2)*4; if (reach) {a[t+3] = reach[i]; a[t+7] = label[i] === 1 ? 1 : 0;} a[t] = Y[o] - X[o]; a[t+1] = Y[o+1] - X[o+1]; a[t+2] = Y[o+2] - X[o+2]; a[t+4] = N[o] - M[o]; a[t+5] = N[o+1] - M[o+1]; a[t+6] = N[o+2] - M[o+2];};
  const line = a => {const s = sets.iho; s.g ||= new Grid(s.X, 5); const moved = bag.update(s.Y, s.N, J, s.fix, (x, y, z) => s.g.near(x, y, z, 60, 28, q => s.X[q*3+2] > 60).filter((_, j) => j % 3 === 0).map(q => q[1]), s.N0, gap()); if (moved) for (const [i] of moved) write(s, a, i);}; // the lip and its edge are evened together
  const lid = s => s < .042 ? s/.042 : s < .115 ? 1 : .5 + .5*Math.cos((s - .115)/.185*Math.PI);
  const set = f => {face = f; const v = FACES.find(x => x.id === f)?.v || {}; for (const c of CONTROLS) goal[c.id] = two(v[c.id] ?? 0).slice(); sync();};
  const sync = () => {for (const c of CONTROLS) {const r = rows[c.id]; if (!r) continue; const g = goal[c.id] || [0, 0], v = !c.s ? g[0] : side === 2 ? (g[0] + g[1])/2 : g[side]; r.i.value = v; r.o.textContent = Math.round(v*100) + ' %'; r.i.style.setProperty('--p', (v - (c.a ?? 0))/(1 - (c.a ?? 0))*100 + '%'); if (oneAt && c.id === pickOne) {const {i, o, half} = oneAt; i.min = c.a ?? 0; i.value = v; i.setAttribute('aria-label', c.n); o.textContent = r.o.textContent; i.style.setProperty('--p', r.i.style.getPropertyValue('--p')); half.hidden = !c.s; half.textContent = ['Oikea', 'Vasen', 'Molemmat'][side];}} document.querySelectorAll('.ilmepuoli button').forEach((b, k) => b.setAttribute('aria-pressed', (k + 2)%3 === side));};
  function settle(dt) { // every part of the face goes to its place softly: it starts and stops without a jerk, the eyes a little before the mouth
    for (const c of CONTROLS) {const g = goal[c.id] || [0, 0], x = now[c.id] ||= [0, 0], v = speed[c.id] ||= [0, 0], w = calm ? 60 : c.r === 'Silmät ja otsa' ? 12 : 9.5; for (let i = 0; i < 2; i++) {if (dt < 0) {x[i] = g[i]; v[i] = 0; continue;} const e = x[i] - g[i], t = v[i] + w*e, q = exp(-w*dt); x[i] = g[i] + (e + t*dt)*q; v[i] = (v[i] - w*t*dt)*q; if (abs(x[i] - g[i]) < 4e-4 && abs(v[i]) < 4e-3) {x[i] = g[i]; v[i] = 0;}}}
  }
  function show(k, keep) {layer = k; F.dressed = k === 'iho'; if (going) core.ilme = new Set(SEE[k]()); view({solid:SEE[k]()}, dir, 1); if (!keep) frame(); if (ready) {if (!whole()) return begin(); cutGum(k === 'iho'); bind(); if (bag) bag.mesh.visible = k === 'iho'; paint(now);} A.wake(2);}
  /* the numbers are told point by point, so the true shapes must be there: a page opened at this address still draws sketches */
  const whole = () => [...SEE.iho(), ...SEE[layer]()].every(p => p.m && !p.full && !p.next);
  function begin() {clearTimeout(waits); if (!going) return; if (!whole()) {late = 'Ladataan…'; waits = setTimeout(begin, 200); return;}
    try {U.uIlm.value.x = 1; bind(); cutMouth(true); if (!bag) makeBag(); if (bag) bag.mesh.visible = layer === 'iho'; if (calm) settle(-1); paint(now); late = ''; still();} catch (e) {console.warn('ilmeet', e); stopFace(); late = 'Ilmeitä ei voi näyttää tässä laitteessa.'; still();} A.wake(2);}
  function stopFace() {ready = false; U.uIlm.value.set(0, 0, 0, 0); cutMouth(false); if (bag) bag.mesh.visible = false; if (kieli) kieli.mesh.visible = false;}
  const frame = () => A.frame([{box:new T.Box3(new T.Vector3(-.88, 13.95, .2), new T.Vector3(.88, 16.45, 2.1)), to:new T.Vector3(), dom:0}], dir);
  const text = () => {const f = FACES.find(x => x.id === face); return f ? f.t + (f.m ? ` Työtä tekevät eniten ${f.m}.` : '') : 'Oma ilme säätimillä.';};
  let pickOne = CONTROLS[0].id, oneAt = null;
  const own = () => {face = 'oma'; for (const b of document.querySelectorAll('.ilmeet button')) b.setAttribute('aria-pressed', false); const p = document.getElementById('ilmet'); if (p) p.textContent = text(); sync(); still(); A.wake(2);};
  const turn = (c, v) => {const g = goal[c.id] ||= [0, 0]; if (!c.s || side === 2) g[0] = g[1] = v; else g[side] = v; own();};
  function one() { // on a phone one slider at a time stands under the face (mobiili.css): all of them would cover it
    const d = el('div', 'ilmesaadin'), l = el('label', 'sl'), i = el('input'), o = el('output'), half = button('', () => {side = (side + 1)%3; sync();}); Object.assign(i, {type:'range', max:1, step:.01}); i.oninput = () => turn(CONTROLS.find(c => c.id === pickOne), +i.value); l.append(half, i, o); d.append(chips(CONTROLS.map(c => [c.id, c.n]), pickOne, k => {pickOne = k; sync();}), l); oneAt = {i, o, half}; return d;
  }
  const card = () => {
    const about = Object.assign(el('p', '', text()), {id:'ilmet'}), list = chips(FACES.map(f => [f.id, f.n]), face, k => {set(k); about.textContent = text(); still(); A.wake(2);}, 'chips ilmeet'), box = el('div'), sl = el('div'); box.append(list, one(), chips([['iho', 'Iho'], ['lihas', 'Lihakset']], layer, k => show(k, true), 'chips ilmekerros'), about);
    sl.append(chips([['2', 'Molemmat puolet'], ['0', 'Oikea'], ['1', 'Vasen']], side + '', k => {side = +k; sync();}, 'chips ilmepuoli')); let was = ''; for (const c of CONTROLS) {if (c.r !== was) sl.append(el('h3', '', was = c.r)); const l = el('label', 'sl'), o = el('output'), i = el('input'); Object.assign(i, {type:'range', min:c.a ?? 0, max:1, step:.01}); i.setAttribute('aria-label', c.n); l.append(el('span', '', c.n), o, i); rows[c.id] = {i, o}; i.oninput = () => turn(c, +i.value); sl.append(l);}
    sl.append(Object.assign(button('Palauta', () => list.children[0].click()), {className:'again'})); sync();
    return {n:'Ilmeet', rows:[['', box], ['Säädä itse', sl], ['Mistä ilmeet tulevat', 'Kasvojen osaliikkeet tulevat ICT-FaceKit-aineistosta, joka on tehty oikeiden ihmisten kasvojen kuvauksista. Ne on sovitettu tämän mallin kasvoihin. Hymyssä suupieli siirtyy noin sentin, mikä vastaa miehiltä mitattua.']],
      src:[{t:'ICT-FaceKit, kasvojen osaliikkeet (MIT-lisenssi)', u:'https://github.com/ICT-VGL/ICT-FaceKit'}, {t:'Kasvojen liikkeiden mittaus hymyssä, miehet ja naiset', u:'https://pmc.ncbi.nlm.nih.gov/articles/PMC9911205/'}, {t:'Ilmeiden osaliikkeet tunteittain (FACS)', u:'https://pmc.ncbi.nlm.nih.gov/articles/PMC7264164/'}],
      k:'Ilmeet on koottu osaliikkeistä ja mallinnettu. Ihmiset näyttävät tunteita eri tavoin, eikä ilmeestä voi varmasti päätellä, mitä toinen tuntee. Suun sisäpinta on kaavamainen. Lihasten liike on laskettu ihon ja luiden liikkeestä, ei mitattu. Suonet, hermot ja rasva on piilotettu.'};
  };
  const still = () => {if (!F.playing) {settle(-1); paintSafe();} const now_ = document.getElementById('now'); if (now_) now_.textContent = info();}; // a stopped face goes to the chosen one at once
  const info = () => late || FACES.find(x => x.id === face)?.n || 'Oma ilme';
  const paintSafe = () => {if (ready && going && !late) {if (bound !== layer) bind(); paint(now);}};
  return {n:'Ilmeet', dir, FACES, elava:true, see:() => ({solid:SEE[layer]()}), card, frame, set, CONTROLS, state:{now, goal}, get ready() {return ready;}, sets, get bag() {return bag;}, get kieli() {return kieli;}, get arch() {return archNow();}, get gums() {return P.filter(p => gum(p) && p.m).map(p => ({id:p.id, n:p.n, low:lower(p), X:points(p), I:tris(p)}));}, get jaw() {return jaw;}, show,
    on() {
      document.body.classList.add('ilmeet'); going = true; layer = 'iho'; F.dressed = true; face = 'ilo'; late = ready ? '' : 'Ladataan…'; for (const c of CONTROLS) {now[c.id] = [0, 0]; speed[c.id] = [0, 0];} set(face); core.ilme = new Set(SEE.iho()); since = 9; blink = 2.2;
      if (ready) begin(); else load().then(([j, b]) => {D = decode(j, b); grid = new Grid(D.X, 4); ready = true; begin();}).catch(e => {console.warn('ilmeet', e); late = 'Ilmeitä ei saatu ladattua. Yritä uudelleen.'; A.wake(1);});
    },
    life(dt) {if (!ready) return; clock += dt; since += dt; hairs(); if (!calm) {if (since > .3 && (blink -= dt) <= 0) {since = 0; blink = 1.5 + Math.random()*4;} if ((turnAt -= dt) <= 0) {turnAt = .5 + Math.random()*1.8; glance = [Math.random()*2 - 1, Math.random()*2 - 1];} for (const i of [0, 1]) look[i] += (glance[i] - look[i])*min(1, dt*28);} settle(dt); paintSafe();},
    at(f) {set(f); settle(-1); since = 9; look = [0, 0]; paintSafe(); A.wake(2);}, blinkAt(s) {since = s; paintSafe(); A.wake(2);},
    off() {document.body.classList.remove('ilmeet'); going = false; clearTimeout(waits); core.ilme = null; U.uIlm.value.set(0, 0, 0, 0); for (const v of U.uRyp.value) v.set(0, 0, 0, 0); cutMouth(false); if (bag) bag.mesh.visible = false; if (kieli) kieli.mesh.visible = false; F.dressed = false; for (const k in rows) delete rows[k];},
    info};
}

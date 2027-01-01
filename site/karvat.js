// Hair of the male body: head, eyebrows and body. Every hair is a thin ribbon that grows from its own point on the skin, so it follows the skin when the body moves, breathes, ages or comes apart.
// The strands are made here from the skin mesh, nothing is downloaded. Hairs of the head thinner than a pixel are drawn a pixel wide and correspondingly fewer. Body hair stands apart on bare skin, where that would look like
// scattered black strokes: there a thin hair is drawn a pixel wide but as see-through as it is thin, and at most three of four are left out.
import * as T from 'three';
import {HEAD, U, MARKS, NOR} from './ydin.js';
import {POISSA} from './ihoalueet.js';
import {groups} from './karvaryhmat.js';

const ss = (a, b, x) => {const t = Math.min(1, Math.max(0, (x - a)/(b - a))); return t*t*(3 - 2*t);}, g2 = (x, s) => Math.exp(-(x*x)/(s*s)), {sqrt, abs, min, max, hypot, cos, sin} = Math;
function rnd(s) {return () => {s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296;};}
function soft(x, y, z) { // smooth noise 0..1
  const h = (a, b, c) => {const s = Math.sin(a*127.1 + b*311.7 + c*74.7)*43758.5453; return s - Math.floor(s);}, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t*t*(3-2*t), u = f(x-X), v = f(y-Y), w = f(z-Z), m = (a, b, t) => a + (b-a)*t;
  return m(m(m(h(X,Y,Z), h(X+1,Y,Z), u), m(h(X,Y+1,Z), h(X+1,Y+1,Z), u), v), m(m(h(X,Y,Z+1), h(X+1,Y,Z+1), u), m(h(X,Y+1,Z+1), h(X+1,Y+1,Z+1), u), v), w);
}
// The order in which the scalp loses its hair, after the Hamilton-Norwood stages: temples first, then the crown, then the bridge between them; a band at the sides and back stays. The same formula colours the scalp in the skin shader (NOR in ydin.js).
export function norwood(x, y, z) {
  x = abs(x); const t = .05 + hypot(x - 47, y - 1597, z - 158)/85, v = .36 + hypot(x, y - 1626, z - 38)/105, m = .38 + hypot(x, y - 1596, z - 174)/95, k = .09;
  return -k*Math.log(Math.exp(-t/k) + Math.exp(-v/k) + Math.exp(-m/k)) + max(0, 1592 - y)/38;
}

/* where hair grows on the body: hairs per square centimetre, length mm, width mm, direction, share that is lost in old age (0 none) */
const SHAFT = [[774, 124], [779, 153], [765, 175], [740, 187], [700, 187]]; // height and depth of the middle of the penis, from the root
function site(x, y, z, nx, ny, nz) {
  const a = abs(x), s = x < 0 ? -1 : 1; let d = 0, L = 10, w = .13, D = [0, -1, 0], old = 0, curl = 0, lift = .75;
  if (y < 812 && y > 675 && a < 46 && z > 104) { // none on the penis, a few on the scrotum; round the root the hair of the pubis thins out little by little
    let q = 1e9; for (let i = 0; i < 4; i++) {const [y0, z0] = SHAFT[i], [y1, z1] = SHAFT[i+1], v = y1 - y0, u = z1 - z0, t = min(1, max(0, ((y - y0)*v + (z - z0)*u)/(v*v + u*u))); q = min(q, hypot(x, y - y0 - v*t, z - z0 - u*t));}
    if (q < 19.5) return null; const rt = ss(752, 800, y)*ss(19.5, 27, q); if (y < 772 && a < 42 && z > 120) return {d:.9 + 9*rt, L:11 + 5*rt, w:.12, D:[s*.4, -1, .1], old:.3, curl:.6, lift:.5}; if (nz > -.2) return {d:3 + 25*rt*ss(46, 26, a), L:17, w:.14, D:[s*.35, -1, 0], old:.2, curl:.75, lift:.45};
  }
  const arm = a > 178 + ss(1000, 1100, y)*-8 && y < 1290;
  if (arm) {
    if (y > 1010) {d = 1.3*ss(1260, 1180, y); L = 7; w = .09; D = [-s*.35, -1, 0];}
    else if (y > 735) {const back = ss(.55, -.15, nz + .35*-nx*s*-1); d = (6.5*ss(775, 830, y) + 1.6*(1 - ss(775, 830, y)))*(.12*ss(805, 835, y) + (1 - .12*ss(805, 835, y))*back)*ss(740, 765, y); L = 8 + 5*ss(790, 860, y); w = .073; D = [-s*.75, -1, -.2];}
  } else if (y < 860 && a < 200 && !(y > 790 && a < 30 + (y - 800)*.62 && nz > -.05) || y < 700) { // legs
    const th = ss(440, 490, y); d = th ? 2.6*th*ss(860, 760, y)*(.45 + .55*ss(-.5, .3, nz + nx*s*.5)) : 0; d += 5.2*(1 - th)*ss(70, 135, y)*ss(400, 380, y)*(.55 + .45*ss(-.8, .2, nz + nx*s*.4)) + 1.6*(1 - th)*ss(380, 400, y)*ss(1, .4, nz); L = th ? 13 : 14; w = .097; D = [s*.25*(nz > 0 ? 1 : -.4), -1, 0]; old = .75*(1 - th);
    if (y < 30 && ny > .5 && z > 175 && z < 203) {d = .8; L = 5; D = [s*.3, 0, 1];}
  } else if (nz > -.05 && y < 1360) {
    const up = ss(1190, 1240, y); d = 6*g2(x, 34)*ss(1160, 1215, y)*ss(1345, 1290, y) + 3.2*g2(a - 66, 34)*ss(1185, 1215, y)*ss(1320, 1270, y) + 3.6*g2(hypot(a - 105, y - 1235) - 17, 9); L = 14; w = .13; {const m = x + (soft(y/17, 3, 1) - .5)*26; D = [-(m < 0 ? -1 : 1)*.8*ss(0, 42, abs(m)), up*.5 - .35, 0];} curl = .22;
    if (y < 1200) {const lo = ss(960, 860, y), q = 6*g2(x + (soft(y/21, 7, 2) - .5)*9, 13 + 28*lo*lo)*ss(1190, 1120, y)*(.55 + .45*ss(1010, 960, y))*ss(850, 872, y)*ss(7.5, 12, hypot(x, y - 987)); if (q > d) {d = q; L = 13; D = [-s*.45*ss(0, 26, a), -1, 0];}}
    const pub = ss(798, 812, y)*ss(902, 868, y)*ss(30 + (y - 800)*.62, 14 + (y - 800)*.42, a)*ss(-.05, .25, nz); if (pub*30 > d) {d = pub*30; L = 18; w = .15; curl = .75; lift = .45; D = [-s*.3, -1, 0];}
  }
  const ax = g2(hypot(a - 158, (y - 1262)*.62, (z - 62)*.8), 24)*ss(.45, 0, nz)*ss(-.2, .2, .35 - ny); if (ax*30 > d) {d = ax*30; L = 26; w = .15; curl = .6; D = [0, -1, .15]; old = .6;}
  return d > .15 ? {d, L, w, D, old, curl, lift} : null;
}

/* where the lashes grow: front edge of the upper and the lower lid from the inner corner outwards, mm in the frame of the eye (EYEG in ydin.js) */
const LASH = [[[-12.6,.1,10.8],[-11.7,.8,10.7],[-10.7,1.5,10.2],[-9.6,2.2,10.5],[-8.3,2.8,11.5],[-6.9,3.3,12.4],[-5.4,3.8,13.2],[-4,4.1,13.9],[-2.5,4.4,14.3],[-1,4.6,14.5],[.5,4.6,14.5],[2,4.6,14.3],[3.5,4.5,13.9],[5,4.3,13.2],[6.4,4,12.4],[7.8,3.6,11.5],[9.1,3.2,10.6],[10.3,2.8,9.4],[11.4,2.3,8.1],[12.4,1.9,6.9],[13.2,1.4,6.1],[13.9,.9,5.4]],
  [[-12.6,-3.7,10.8],[-11.7,-4.1,10.7],[-10.7,-4.7,10],[-9.6,-5.1,9.7],[-8.3,-5.5,10.6],[-6.9,-5.9,11.4],[-5.4,-6.2,12.1],[-4,-6.4,12.7],[-2.5,-6.6,13.1],[-1,-6.6,13.4],[.5,-6.5,13.4],[2,-6.4,13.3],[3.5,-6.1,13],[5,-5.7,12.5],[6.4,-5.2,11.9],[7.8,-4.6,11.2],[9,-3.9,10.4],[10.3,-3.2,9.3],[11.4,-2.5,8],[12.3,-1.8,7],[13.2,-1.1,6.2],[13.9,-0.4,5.4]]], EYE = s => s > 0 ? [27.85, 1527.6, 157.8] : [-29.5, 1527.4, 157.5];
const yieldNow = () => new Promise(r => setTimeout(r));
export async function grow(core, {small}) {
  const S = core.skin; if (!S) return; core.skin = null; const R = rnd(7), {raw, sk, ix} = S, V = raw.length/16, h16 = new Uint16Array(raw.buffer, raw.byteOffset, V*8), sg = b => (b > 127 ? b - 256 : b)/127, k = core.sc/65535, lo = core.lo;
  const X = new Float32Array(V*3), N = new Float32Array(V*3); for (let i = 0; i < V; i++) {X[i*3] = h16[i*8]*k + lo[0]; X[i*3+1] = h16[i*8+2]*k + lo[2]; X[i*3+2] = -(h16[i*8+1]*k + lo[1]); N[i*3] = sg(raw[i*16+8]); N[i*3+1] = sg(raw[i*16+10]); N[i*3+2] = -sg(raw[i*16+9]);}
  /* the scalp as a distance from the middle of the head, so that long hair can lie on it */
  const C = [0, 1558, 86], LA = 25, LO = 48, tab = new Float32Array(LA*LO), hv = [], hvEye = []; for (let i = 0; i < V; i += 1) {const y = X[i*3+1]; if (y > 1515 && y < 1540 && X[i*3+2] > 158 && abs(X[i*3]) < 46) hvEye.push(i); if (y > 1445 && (raw[i*16+15] || y > 1562 || X[i*3+2] > 150 && y > 1535)) hv.push(i);}
  for (let a = 0; a < LA; a++) {await yieldNow(); for (let o = 0; o < LO; o++) {const p = a/(LA-1)*Math.PI, q = o/LO*2*Math.PI, dx = sin(p)*cos(q), dy = cos(p), dz = sin(p)*sin(q); let s = 0, w = 0; for (const i of hv) {const x = X[i*3]-C[0], y = X[i*3+1]-C[1], z = X[i*3+2]-C[2], r = hypot(x, y, z), c = (x*dx + y*dy + z*dz)/r; if (c < .5) continue; const e = Math.exp((c-1)*160) + 1e-20; s += r*e; w += e;} tab[a*LO+o] = w ? s/w : 90;}}
  const rad = (x, y, z) => {const r = hypot(x, y, z), p = Math.acos(y/r)/Math.PI*(LA-1), q = (Math.atan2(z, x)/(2*Math.PI) + 1)%1*LO, a = min(LA-2, p|0), o = q|0, u = p-a, v = q-o, t = (i, j) => tab[i*LO + j%LO]; return (t(a,o)*(1-v) + t(a,o+1)*v)*(1-u) + (t(a+1,o)*(1-v) + t(a+1,o+1)*v)*u;};
  await yieldNow();

  const Q = small ? .36 : 1, QB = small ? .8 : 1.15, WI = small ? 1.65 : 1, out = [[], [], []], P = [0,0,0], n = [0,0,0], B = [0,0,0], tufts = [], cell = new Map(), key = (x, y, z) => (x/9|0)*73856093 ^ (y/9|0)*19349663 ^ (z/9|0)*83492791;
  const heading = (x, y, z, n) => { // hair fans out from a whorl on the crown, forwards on the top and down at the sides and back
    let a = x + 9, b = y - 1629, c = z - 34; const l = hypot(a, b, c) || 1, sw = .95*Math.exp(-l/26) + .10, top = ss(1592, 1622, y)*ss(40, 90, z); a /= l; b /= l; c /= l;
    let sx = n[1]*c - n[2]*b, sy = n[2]*a - n[0]*c, sz = n[0]*b - n[1]*a; let dx = a*(1-sw) + sx*sw, dy = b*(1-sw) + sy*sw - .35*(1-top), dz = c*(1-sw) + sz*sw; dx += top*.45; dz += top*.35; const q = dx*n[0] + dy*n[1] + dz*n[2]; dx -= q*n[0]; dy -= q*n[1]; dz -= q*n[2]; const m = hypot(dx, dy, dz) || 1; return [dx/m, dy/m, dz/m];
  };
  const put = (g, i3, c, kind, len, wid, ord, pts, layer, spare, tem) => { // pts: three points of the hair, mm from the root, turned into Bezier handles
    const [p1, p2, p3] = pts, b1 = [0,1,2].map(j => (18*p1[j] - 9*p2[j] + 2*p3[j])/6), b2 = [0,1,2].map(j => (-9*p1[j] + 18*p2[j] - 5*p3[j])/6); let M = .5; for (const p of [b1, b2, p3]) for (const v of p) M = max(M, abs(v));
    out[g].push({i3, c, kind, len, wid, ord, b1, b2, b3:p3.slice(), M, layer, spare, tem});
  };
  const mixd = (a, j) => a[0]*B[0] + a[1]*B[1] + a[2]*B[2];
  let t0 = performance.now(), slice = 8; const F = ix.length/3, dirs = [0,0,0];
  // tufts first: neighbouring hairs share a direction and lean on each other
  for (let f = 0; f < F; f++) {if (!(f & 255) && performance.now() - t0 > slice) {await yieldNow(); t0 = performance.now();} const a = ix[f*3], b = ix[f*3+1], c = ix[f*3+2]; if (!(raw[a*16+15] && raw[b*16+15] && raw[c*16+15]) || X[a*3+1] < 1440) continue; const ar = area(a, b, c); let m = ar/34; m = (m|0) + (R() < m%1 ? 1 : 0); while (m--) {bary(); at(a, b, c); const t = {p:P.slice(), a:(R() - .5)*.95 + (soft(P[0]/21, P[1]/21, P[2]/21) - .5)*1.6, h:R(), l:.8 + .4*R()}; tufts.push(t); const q = key(P[0]+500, P[1], P[2]+500); if (!cell.has(q)) cell.set(q, []); cell.get(q).push(t);}}
  function area(a, b, c) {const ux = X[b*3]-X[a*3], uy = X[b*3+1]-X[a*3+1], uz = X[b*3+2]-X[a*3+2], vx = X[c*3]-X[a*3], vy = X[c*3+1]-X[a*3+1], vz = X[c*3+2]-X[a*3+2]; return hypot(uy*vz - uz*vy, uz*vx - ux*vz, ux*vy - uy*vx)/2;}
  function bary() {let u = R(), v = R(); if (u + v > 1) {u = 1-u; v = 1-v;} B[0] = 1-u-v; B[1] = u; B[2] = v;}
  function at(a, b, c) {for (let j = 0; j < 3; j++) {P[j] = X[a*3+j]*B[0] + X[b*3+j]*B[1] + X[c*3+j]*B[2]; n[j] = N[a*3+j]*B[0] + N[b*3+j]*B[1] + N[c*3+j]*B[2];} const l = hypot(...n) || 1; n[0] /= l; n[1] /= l; n[2] /= l;}
  const nearTuft = p => {let b = null, d = 1e9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) for (const t of cell.get(key(p[0]+500+i*9, p[1]+j*9, p[2]+500+l*9)) || []) {const e = (t.p[0]-p[0])**2 + (t.p[1]-p[1])**2 + (t.p[2]-p[2])**2; if (e < d) {d = e; b = t;}} return b;};
  function scalp(i3) {
    const w = mixd([raw[i3[0]*16+15], raw[i3[1]*16+15], raw[i3[2]*16+15]])/255, y = P[1], z = P[2], edge = ss(.0, .34, w + (soft(P[0]/5, y/5, z/5) - .5)*.12); if (R() > .06 + .94*edge) return; const t = nearTuft(P);
    const up = ss(1540, 1614, y), nape = ss(1545, 1470, y)*ss(100, 60, z); let L = (9 + 31*up)*(1 - .5*nape)*(t ? t.l : 1)*(.72 + .4*R())*(.45 + .55*edge)*(1 - .38*ss(146, 170, z)), H = (3.2 + 10.5*up)*(1 - .55*nape)*(.4 + .6*edge); const lay = R(), want = .8 + H*(.12 + .88*lay)*(t ? .7 + .5*t.h : 1), p = P.slice(), seg = 9, ds = L/seg, pts = [], an = (t ? t.a : 0) + (R() - .5)*.42, r0 = p.slice(); let nn = n.slice(), hh = 0;
    for (let i = 1; i <= seg; i++) {const dx = p[0]-C[0], dy = p[1]-C[1], dz = p[2]-C[2], r = hypot(dx, dy, dz); if (i > 1) {nn = [dx/r, dy/r, dz/r]; hh = r - rad(dx, dy, dz);} const T0 = heading(p[0], p[1], p[2], nn), s = [nn[1]*T0[2] - nn[2]*T0[1], nn[2]*T0[0] - nn[0]*T0[2], nn[0]*T0[1] - nn[1]*T0[0]], ca = cos(an), sa = sin(an); let e = max(-.45, min(.88, (want - hh)/(5 + .22*L))); if (i === 1) e = .62 + .25*up; const c = sqrt(1 - e*e); for (let j = 0; j < 3; j++) {p[j] += ds*((T0[j]*ca + s[j]*sa)*c + nn[j]*e); if (t && i > 2) p[j] += (t.p[j] - r0[j])*.055*(1 - abs(nn[j]));}
      if (i%3 === 0) pts.push([p[0]-r0[0], p[1]-r0[1], p[2]-r0[2]]);}
    const thin = R() < ss(18, 11, L)*ss(1580, 1555, y); put(thin ? 2 : 0, i3, B.slice(), 0, L, (thin ? .115*(small ? 1.25 : 1) : (.17 + .06*ss(13, 26, L))*WI)*(.75 + .5*R())*(.6 + .4*edge), norwood(P[0], y, z) + (soft(P[0]/9, y/9, z/9 + 7) - .5)*.16, pts, lay, 0, ss(1590, 1540, y)*ss(35, 65, abs(P[0])));
  }
  function short(i3, kind, L, w, D, lift, curl, spare, ord = 9) { // a short hair that leaves the skin at an angle and bends flat
    const an = lift < .6 && kind === 2 ? (R() - .5)*.55 + (soft(P[0]/16, P[1]/16, P[2]/16) - .5)*1.3 /* neighbours lean the same way */ : kind === 1 ? (R() - .5)*.42 + (soft(P[0]/12, P[1]/12, P[2]/12) - .5)*.5 : (R() - .5)*.7 + (soft(P[0]/30, P[1]/30, P[2]/30) - .5)*1.2, q = D[0]*n[0] + D[1]*n[1] + D[2]*n[2]; let t = [D[0]-q*n[0], D[1]-q*n[1], D[2]-q*n[2]], m = hypot(...t) || 1; t = t.map(v => v/m); const s = [n[1]*t[2] - n[2]*t[1], n[2]*t[0] - n[0]*t[2], n[0]*t[1] - n[1]*t[0]], ca = cos(an), sa = sin(an), f = R()*6.28, a = curl*L*.20, pts = [];
    for (const u of [1/3, 2/3, 1]) {const x = L*u*(1 - curl*.30), hgt = L*lift*(u - .52*u*u) + curl*L*.10*(1 - cos(u*5 + f)), o = a*(sin(u*6 + f) - sin(f)) + L*.05*sin(f*7)*u*u; pts.push([0,1,2].map(j => (t[j]*ca + s[j]*sa)*x + (s[j]*ca - t[j]*sa)*o + n[j]*max(.3*u, hgt)));}
    put(1, i3, B.slice(), kind, L, w, ord, pts, R(), spare, 0);
  }
  for (let f = 0; f < F; f++) {
    if (!(f & 255) && performance.now() - t0 > slice) {const w = performance.now(); await yieldNow(); t0 = performance.now(); slice = max(8, min(40, t0 - w));}
    const a = ix[f*3], b = ix[f*3+1], c = ix[f*3+2], i3 = [a, b, c], y = X[a*3+1], wa = raw[a*16+15] + raw[b*16+15] + raw[c*16+15]; B[0] = B[1] = B[2] = 1/3; at(a, b, c); const ax = abs(P[0]);
    if (y > 1436) {
      if (wa) {let m = area(a, b, c)*(ax > 60 || y < 1585 ? 1.35 : .98)*Q; m = (m|0) + (R() < m%1 ? 1 : 0); while (m--) {bary(); at(a, b, c); scalp(i3);}}
      else if (P[1] > 1538 && P[1] < 1558 && P[2] > 140 && ax > 6 && ax < 58) {let m = area(a, b, c)*1.9*(small ? .8 : 1); m = (m|0) + (R() < m%1 ? 1 : 0); while (m--) {bary(); at(a, b, c); const x = abs(P[0]), s = P[0] < 0 ? -1 : 1, bx = x - 31, by = P[1] - (1549.5 - bx*bx*.006), tp = 1 - .55*ss(0, 22, bx), e = abs(by)/(4.9*tp); if (R() > ss(1.05, .35, e)*ss(-23, -14, bx)*ss(25, 14, bx)) continue; const g = .95 - (bx + 20)*.031 - by*.10; short(i3, 1, (5.2 + 3.2*ss(-20, -4, bx))*(.75 + .5*R()), .085*(small ? 1.25 : 1), [s, g, 0], .34, .16, 0);}}
      continue;
    }
    const q = site(P[0], P[1], P[2], n[0], n[1], n[2]); if (!q) continue; let m = area(a, b, c)*.01*q.d*QB*1.25; m = (m|0) + (R() < m%1 ? 1 : 0); while (m--) {bary(); at(a, b, c); short(i3, 2, q.L*(.44 + .6*R()), q.w*(small ? .75 : .62)*(.55 + .8*R()), q.D, q.lift, q.curl, q.old);}
  }
  for (const side of [-1, 1]) for (const low of [0, 1]) { // eyelashes on the edges of the lids
    const edge = [], c = EYE(side); for (const q of LASH[low]) {let m = -1, near = .5; for (const i of hvEye) {const d = hypot((X[i*3] - c[0])*side - q[0], X[i*3+1] - c[1] - q[1], X[i*3+2] - c[2] - q[2]); if (d < near) {near = d; m = i;}} if (m >= 0 && m !== edge[edge.length-1]) edge.push(m);} // front edge of the lid, from the nose outwards
    if (edge.length < 4) continue; edge.sort((a, b) => (X[a*3] - X[b*3])*side); const xs = edge.map(i => X[i*3]*side), x0 = xs[0], x1 = xs[xs.length-1];
    let tip = 0, left = 0; for (let k = 0, m = low ? 62 : 128; k < m; k++) { // one hair after another, two to five lean together
      const g = x0 + (x1 - x0)*(k + .5 + (R() - .5)*.9)/m; if (left-- <= 0) {left = 1 + (R()*4 | 0); tip = x0 + (x1 - x0)*(k + left*.5 + .5)/m;} let l = 0; while (l < xs.length - 2 && xs[l+1] < g) l++; const E = edge, u = l, v = l + 1, t = min(1, max(0, (xs[v] - g)/(xs[v] - xs[u] || 1))), o = (g - 31)/11;
      const L = (low ? 3.9 : 8.4)*(.70 + .42*R())*max(.38, 1 - .30*o*o + .20*o), f = (R() - .5)*.16, b = .82 + .32*R(), lean = (tip - g)*.75;
      put(1, [E[u], E[v], E[v]], [t, 1-t, 0], 1, L, (low ? .055 : .075)*(.75 + .45*R()), 9, [1/3, 2/3, 1].map(w => [side*((o*.52 + f)*L*w + lean*w), L*b*(low ? -.52*w + .16*w*w : -.30*w + .78*w*w), L*(.90*w - .26*w*w)]), R(), 0, 0);}
  }
  await yieldNow();

  /* one buffer per kind and place (karvaryhmat.js); the order is shuffled, so that any first part of it is an even sample. ord: the place of the hair in the order of its kind, 0..1 */
  const D = 'attribute vec4 c1,c2,c3,kd,ke;attribute float ord;\nuniform vec3 uKv,uKh;uniform vec4 uKo[3];uniform float uPxm,uHq,uAlfa;\n' + NOR, un = core.hair = {uKv:{value:new T.Vector3(1,1,1)}, uKh:{value:new T.Vector3()}, uKo:{value:[0,1,2].map(() => new T.Vector4())}, uPxm:{value:1}, uHq:{value:1}};
  const VS = '#define KARVA\nattribute float ilv;\n' + HEAD.replace('if(sk&&uAn.y>0.', 'if(false&&uAn.y>0.') + '\n' + D + `varying vec3 vC,vT;varying float vO,vA;
  void strand(out vec3 P,out vec3 N){
    vec3 q0,n0;body(P,N);P+=uKo[int(ke.x*255.+.5)].xyz;float kind=floor(ke.x*255.+.5),L=ke.y*64.,w=ke.z*.8/uHq,lod=ord;vec3 q=vRest;
    vec3 e=cameraPosition-P;float mm=length(e)*uPxm;float show=kind<.5?uKv.x:kind<1.5?uKv.y:uKv.z,cut=1.,op=0.,flat1=0.;
    if(kind<.5){float g=max(uAge.w,uKal.x<0.?-uKal.x:uKal.x*(.2+.8*uSev)),x=g-kd.x*2.;op=smoothstep(0.,.06,g);float mini=smoothstep(-.34,.10,x)*op,gone=smoothstep(-.16,.17,x)*op;if(kd.y<gone*1.01)show=0.;flat1=mini;w*=1.-.62*mini;cut=(1.-.62*mini)*(1.-.38*uAge.x);op=gone;} // hairs turn finer and shorter before they are gone
    else if(kind<1.5){cut=1.+.28*smoothstep(.5,1.,uAge.x);w*=1.+.35*smoothstep(.5,1.,uAge.x);if(kd.y<.30*uAge.x)show=0.;}
    else if(kd.y<ke.w*smoothstep(.45,1.,uAge.x))show=0.; // shins and armpits thin out in old age
    if(uHou>0.&&(hou(q)>0.&&!arm(bi.x)||kind>1.5&&abs(abs(q.x)-145.)<34.&&abs(q.y-1165.)<74.))show=0.; // under the shorts, and in the fold under the arm, whose skin lies elsewhere while the body moves
    if(uSev>0.&&(uKal.y>0.||uKal.z>0.))for(int i=0;i<${MARKS};i++){vec4 k=uMk[i];if(k.w<=0.||kind<.5&&uKal.y<=0.||uKal.z>0.&&kind<.5)continue;float d=distance(q,k.xyz)/(k.w*(.5+.5*uSev));if(d+(kd.y-.5)*.16<(uKal.z>0.?.85:.92)){show=0.;}else if(uKal.y>0.&&distance(q+c3.xyz*L*kd.z*2.,k.xyz)<k.w*(.5+.5*uSev)*1.02)cut*=.42;else if(uKal.y>0.&&d+(kd.w-.5)*.2<1.06)cut*=.3;}
    mat3 M=mat3(1.),K=mat3(0.);if(uRest<.5){vec4 bk=bw/255.;M=K;for(int i=0;i<4;i++)if(bk[i]>0.){mat3 m=bk[i]*transpose(mat3(fetchB(bi[i],0).xyz,fetchB(bi[i],1).xyz,fetchB(bi[i],2).xyz));if(rolls(bi[i])>.5)K+=m;else M+=m;}} // K: the bones that roll round the forearm (kierre.js)
    float t=position.y*cut,s=1.-t,m=L*kd.z*2.;vec3 b1=c1.xyz*m,b2=c2.xyz*m,b3=c3.xyz*m,c=3.*s*s*t*b1+3.*s*t*t*b2+t*t*t*b3,d=3.*s*s*b1+6.*s*t*(b2-b1)+3.*t*t*(b3-b2);
    float lc=lidC(q.x);if(lc!=0.&&kind>.5&&kind<1.5&&q.y<1537.&&q.z>157.){vec3 e=eyeL(q);float t2=eyeT(e.x);if(e.y>.5*(lidU(t2)+lidD(t2))&&e.y<lidU(t2)+2.5)c.y*=1.-1.25*lc;}c=M*kaanna(c,kieA,kieV.x)+K*kaanna(c,kieA,kieV.y);if(kind<.5)c-=N*dot(c,N)*.6*flat1;d=normalize(M*kaanna(d,kieA,kieV.x)+K*kaanna(d,kieA,kieV.y)+vec3(0.,1e-5,0.));P+=c*.01;
    e=cameraPosition-P;float lim=kind>1.5?.38:.45,kp=smoothstep(.05,.9,ke.z*.8/mm/lim);w*=1.-.65*position.y*position.y;if(uAlfa>.5){float f=min(uHq,clamp(ke.z*3.2/mm,.25,1.)),wd=max(w,1.1*mm);if(lod>f)show=0.;vA=min(1.,w/wd*uHq/f)*(1.-.5*position.y*position.y);w=wd;kp=1.;}else{vA=1.;if(lod>min(uHq,ke.z*.8/mm/lim))show=0.;w=max(w,lim*mm*(1.-.4*position.y));}
    P+=normalize(cross(d,e)+1e-6)*position.x*w*.005*show;if(show<.5)P=vec3(0.,-900.,0.);
    vec3 v=normalize(e),up=normalize(v-d*dot(v,d));N=normalize(N*(kind<.5?.85:1.)+up*.45);vT=d;
    float gr=kind<.5?uAge.z*(1.+.3*c1.w)-.008:uAge.z*(kind<1.5?.75:.6);bool wh=kd.w<gr;vec3 col=mix(vec3(.020,.0105,.0062),vec3(.074,.037,.019),fract(kd.w*7.3+kd.y*3.1));if(kind>1.5)col*=4.2;
    if(wh)col=vec3(.54,.49,.415)*(.75+.35*kd.y);else col=mix(col,vec3(.17,.14,.115),uAge.z*.35);col=mix(mix(vec3(.047,.024,.0126)*(kind>1.5?4.2:1.),vec3(.52,.47,.40),clamp(gr,0.,1.)),col,kp);float sh=kind<.5?smoothstep(20.,10.,L):0.;vC=col*(kind<.5?mix(mix(.80,1.35,position.y),1.45,sh)*mix(vec3(1.),vec3(1.12,.95,.82),sh):vec3(1.));
    float ly=mix(.6,c2.w*.5+.5,kp);vO=kind<.5?mix(mix(.38,1.,smoothstep(0.,.8,t)*(.45+.55*ly)),1.,max(op*.8,wh?.45:0.)):mix(.6,1.,position.y);vO=mix(vO,1.05,sh*.85);
  }`;
  const mat = new T.MeshStandardMaterial({roughness:.6, metalness:0, side:T.DoubleSide}), mk = thin => {const m = mat.clone(); if (thin) {m.transparent = true; m.depthWrite = false;} m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, un, {uAlfa:{value:thin ? 1 : 0}});
    s.vertexShader = (VS + '\n' + s.vertexShader).replace('#include <batching_pars_vertex>', '').replace('#include <batching_vertex>', 'vec3 gP,gN;strand(gP,gN);').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=gN;').replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalMatrix*gN;')
      .replace('#include <begin_vertex>', 'vec3 transformed=gP;').replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(gP,1.);gl_Position=projectionMatrix*mvPosition;').replace('#include <worldpos_vertex>', 'vec4 worldPosition=vec4(gP,1.);');
    s.fragmentShader = ('varying vec3 vC,vT;varying float vO,vA,vKas;centroid varying vec3 vRest,vW;uniform float uCut,uDis[16];uniform vec4 uPl;uniform vec3 uKh;uniform vec2 uRaj;uniform highp ivec2 uKav;\n' + POISSA + s.fragmentShader)
      .replace('#include <clipping_planes_fragment>', 'if(uCut>.5&&dot(vW,uPl.xyz)>uPl.w)discard;if(poissa(vRest,vKas,uAlu.x|uKav.x,uKav.y))discard;if(uDis[0]>0.&&vRest.y/1685.>1.25-uDis[0]*1.5)discard;')
      .replace('#include <color_fragment>', 'diffuseColor=vec4(vC*vO,vA);').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=vO;reflectedLight.indirectSpecular*=.25*vO;
        #if NUM_DIR_LIGHTS>0
        {vec3 T4=normalize(mat3(viewMatrix)*vT),V=normalize(vViewPosition),hs=vec3(0.);for(int i=0;i<NUM_DIR_LIGHTS;i++){vec3 L=directionalLights[i].direction;float th=dot(T4,normalize(L+V)),s=sqrt(max(0.,1.-th*th)),d=smoothstep(-.15,.6,dot(normal,L));hs+=directionalLights[i].color*d*(pow(s,110.)*.020+pow(s,22.)*(.004+min(.55*vC*vC+.10*vC,.028)));}
         reflectedLight.directSpecular=reflectedLight.directSpecular*.1+hs*vO*vO;}
        #endif`).replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,outgoingLight*1.18+vec3(1.,.78,.5)*.06,uKh.x);\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => 'karva'; return m;};
  const mesh = []; for (const g of [0, 1, 2]) {
    const all = out[g], NA = all.length, wide = max(...all.slice(0, 4000).map(h => h.wid)); for (let i = NA - 1; i > 0; i--) {const j = R()*(i+1)|0; [all[i], all[j]] = [all[j], all[i]];}
    const root = new Float32Array(NA*3); all.forEach((h, i) => {h.r1 = R()*256; h.r2 = R()*256; for (let j = 0; j < 3; j++) root[i*3+j] = (X[h.i3[0]*3+j]*h.c[0] + X[h.i3[1]*3+j]*h.c[1] + X[h.i3[2]*3+j]*h.c[2])*.01;}); await yieldNow(); t0 = performance.now(); const mt = mk(g);
    const seg = g === 1 ? small ? 7 : 10 : g ? 3 : small ? 4 : 5, ps = [], id = []; for (let i = 0; i <= seg; i++) ps.push(-1, i/seg, 0, 1, i/seg, 0); for (let i = 0; i < seg; i++) id.push(i*2, i*2+1, i*2+2, i*2+1, i*2+3, i*2+2);
    const strip = new T.Float32BufferAttribute(ps, 3), index = new T.Uint16BufferAttribute(id, 1);
    for (const cell of groups(NA, root, 2.6, 1500)) {const I = cell.length, geo = new T.InstancedBufferGeometry(), ord = new Float32Array(I), subs = new Map(); geo.setAttribute('position', strip); geo.setIndex(index); const pa = new Uint16Array(I*4), b = {nt:new Uint8Array(I*4), fb:new Uint8Array(I*4), bi:new Uint8Array(I*4), bw:new Uint8Array(I*4)}, c = [0,1,2].map(() => new Int8Array(I*4)), kd = new Uint8Array(I*4), ke = new Uint8Array(I*4), pid = new Uint16Array(I).fill(S.k), u8 = v => max(0, min(255, Math.round(v*255)));
    for (let i = 0; i < I; i++) {if (!(i & 63) && performance.now() - t0 > slice) {await yieldNow(); t0 = performance.now();} const n = cell[i], h = all[n], at = i*4; ord[i] = (n + .5)/NA; for (let j = 0; j < 4; j++) pa[at+j] = j < 3 ? h.i3.reduce((s, v, m) => s + h16[v*8+j]*h.c[m], 0) : h16[h.i3[0]*8+3]; for (const [nm, o] of [['nt', 8], ['fb', 12]]) for (let j = 0; j < 4; j++) {const v = h.i3.reduce((s, v, m) => {const x = raw[v*16+o+j]; return s + (j < 3 && x > 127 ? x - 256 : x)*h.c[m];}, 0); b[nm][at+j] = Math.round(v) & 255;}
      const w = new Map(); h.i3.forEach((v, m) => {for (let j = 0; j < 4; j++) if (sk[v*8+4+j]) w.set(sk[v*8+j], (w.get(sk[v*8+j]) || 0) + sk[v*8+4+j]*h.c[m]);}); const W = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), t = W.reduce((s, x) => s + x[1], 0); let left = 255; W.forEach((x, j) => {const v = j === W.length - 1 ? left : Math.round(x[1]/t*255); left -= v; b.bi[at+j] = x[0]; b.bw[at+j] = max(0, v); let s = subs.get(x[0]); if (!s) subs.set(x[0], s = {g:x[0], lo:[1e9, 1e9, 1e9], hi:[-1e9, -1e9, -1e9]}); for (let c = 0; c < 3; c++) {s.lo[c] = min(s.lo[c], root[n*3+c]); s.hi[c] = max(s.hi[c], root[n*3+c]);}});
      const sc = h.M/h.len; [h.b1, h.b2, h.b3].forEach((p, m) => {for (let j = 0; j < 3; j++) c[m][at+j] = Math.round(p[j]/h.M*127); c[m][at+3] = Math.round((m === 0 ? h.tem : m === 1 ? h.layer*2 - 1 : 0)*127);});
      kd[at] = u8(h.ord/2); kd[at+1] = h.r1; kd[at+2] = u8(sc/2); kd[at+3] = h.r2; ke[at] = h.kind; ke[at+1] = u8(h.len/64); ke[at+2] = u8(h.wid/.8); ke[at+3] = u8(h.spare);}
    const ia = (nm, a, n, z) => geo.setAttribute(nm, new T.InstancedBufferAttribute(a, n, z)); ia('pa', pa, 4, false); for (const nm in b) ia(nm, b[nm], 4, false); ia('pid', pid, 1, false); c.forEach((a, j) => ia('c' + (j+1), a, 4, true)); ia('kd', kd, 4, true); ia('ke', ke, 4, true); ia('ord', ord, 1, false);
    geo.instanceCount = I; const m = new T.Mesh(geo, mt); m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = 1; m.visible = false; m.kind = g; m.ord = ord; m.sub = [...subs.values()]; m.wide = wide; core.scene.add(m); mesh.push(m);}
  }
  core.strands = {mesh, un};
}

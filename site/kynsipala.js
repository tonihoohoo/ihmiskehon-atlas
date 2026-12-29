/* Kynsipala: procedural model of the nail unit, a fingertip halved along the middle, for three.js (WebGL2).
   1 unit = 1 mm. x runs towards the tip, y up to the nail, the cut face is z = 0 and the half finger lies behind it.
   Real sizes and what is drawn: nail plate of a man's index finger 0.45 mm -> 0.5; growth zone, epithelia and small vessels are drawn thicker so that they can be seen.
   Every tissue is a slab between two height fields of the same family, so neighbours share a surface and nothing can run through another (testit/kynsi.mjs). */

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a)*t, ss = (a, b, v) => {v = clamp((v - a)/(b - a)); return v*v*(3 - 2*v);};
const course = P => x => {if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x < P[i][0]) return mix(P[i-1][1], P[i][1], ss(P[i-1][0], P[i][0], x)); return P[P.length-1][1];};

/* ---------- the shape of the finger ---------- */
export const X0 = -8.8, TIP = 11.5, ROOT = -4.9, BED = .9, BAND = 8.3, HYPO = 9.3, OUT = 10.4, HALF = 6.2, FOLD = 5.5; // back end, fingertip, start of the growth zone, of the bed, of the band, of the hyponychium, end of the nail bed; half width of the plate and of the part in sight
const CY = -.5, SKIN = .25, HORN = .45, LIVE = .8, DERM = 1.9, EPO = .16; // middle of the finger; thickness of the skin layers, counted from the surface
const taper = (x, a, p, d) => {const t = clamp((x - a)/(TIP - d - a)); return (1 - t**p)**(1/p);};
const W = (x, d = 0) => (8.2 - d)*taper(x, 6, 2.8, d), arch = (z, w) => w > 1e-6 ? Math.sqrt(Math.max(0, 1 - (z/w)**2)) : 0;
const S = (x, z, d = 0) => CY + (6 + .35*ss(1, -2, x) - d)*taper(x, 4.5, 2.7, d)*arch(z, W(x, d)), PAD = (x, z, d = 0) => CY - (6.3 - .5*ss(-4, -8, x) - d)*taper(x, 3, 2.1, d)*arch(z, W(x, d));
const edge = z => -1 + .045*Math.min(z, FOLD)**2, moon = z => BED - .075*z*z, free = z => 12 - .05*z*z;    // edge of the proximal fold, of the lunula, and the free edge
const N = (x, z) => 5.2 - .008*(x - 3)**2 - .95*ss(-.4, -5.2, x) - (8.5 - Math.sqrt(8.5*8.5 - Math.min(z, 8)**2)); // top of the plate
const wide = x => HALF - .03*Math.max(0, x - 7)**2, plateT = (x, z) => .5*Math.sqrt(clamp((x - ROOT)/5.2))*Math.sqrt(clamp((wide(x) - z)/.5))*(1 - .5*ss(free(z) - .5, free(z), x));
const loose = z => HYPO - 1.7*ss(3.6, 6, z); // the plate comes loose first at its sides
const ridge = (x, z) => .035*Math.cos(z*15.7)*ss(BED, BED + 1, x)*ss(HYPO, HYPO - .6, x); // the plate and its bed hold on to each other with lengthwise ridges
const under = (x, z) => N(x, z) - plateT(x, z) + ridge(x, z), sole = (x, z) => {const y = mix(under(x, z), Math.min(S(x, z), under(x, z)), ss(loose(z), OUT, x)); return z > zf(x) ? Math.min(y, foldIn(x, z)) : y;}; // underside of the plate, and the surface of the bed that goes on to the fingertip
const peg = x => .5 + .5*Math.cos(x*13 + 1.3*Math.sin(x*2.1)), grow = x => .5*Math.sqrt(clamp((x - ROOT + .05)/.5))*mix(1, .8, ss(-3, 0, x)) + .16*peg(x)*ss(ROOT, ROOT + .6, x);
const epi = (x, z) => mix(mix(grow(x), .17, ss(moon(z) - .25, moon(z) + .25, x)), .34, ss(BAND + .5, HYPO + .4, x)), deep = (x, z) => sole(x, z) - epi(x, z); // epithelium under the plate
const boneW = course([[X0, 5.3], [-6.8, 5], [-1, 2.7], [2, 2.7], [6.3, 3.7], [8.2, 3.5]]), boneT = course([[X0, 2.4], [-7, 2.1], [-4.6, 1.45], [1, 1.25], [6, 1.5]]), boneB = course([[X0, 3], [-6.5, 2.7], [-1.5, 1.15], [2.5, 1.05], [6, 1.35]]), END = 8.2, boneE = x => Math.sqrt(1 - clamp((x - 6.7)/(END - 6.7))**2);
const BY = 1.3, low = z => BY - 1.5*ss(3.4, 5.6, z), up = (x, z) => low(z) + boneT(x)*boneE(x)*arch(z, boneW(x)*boneE(x))**.8, down = (x, z) => low(z) - boneB(x)*boneE(x)*arch(z, boneW(x)*boneE(x))**.8;
const ext = (x, z) => up(x, z) + .85*Math.sqrt(clamp((-6.7 - x)/1.6))*arch(z, 3.6), flex = (x, z) => down(x, z) - 1.5*Math.sqrt(clamp((-5.2 - x)/2.4))*arch(z, 2.6); // tendons on the bone
const Q = (x, z) => mix(N(x, z), S(x, z), ss(loose(z), OUT, x)), zf = x => Math.min(FOLD, W(x) - .75), rd = t => Math.sqrt(1 - (1 - clamp(t))**2), lip = (x, z) => Math.max(edge(z) - x, z - zf(x)), room = (x, z) => edge(z) - x > z - zf(x) ? 1.1 : Math.min(1.1, .8*(W(x) - zf(x)));
const to = (q, s, t) => q + (s - q)*(s > q ? rd(t) : ss(0, 1, t)); /* over a lip up to the skin, or in a slope down to it */
const fold = (x, z) => to(Q(x, z), S(x, z), lip(x, z)/room(x, z)), foldIn = (x, z) => {const l = lip(x, z) - SKIN; return l <= 0 ? Q(x, z) : Math.min(fold(x, z), to(Q(x, z), S(x, z, SKIN), l/(edge(z) - x > z - zf(x) ? 1.1 : Math.min(1.1, .9*(W(x, SKIN) - zf(x) - SKIN)))));}; // surface of the nail folds and the underside of their epidermis
const cut = (x, z) => Math.min(foldIn(x, z), Q(x, z) + EPO), cutTop = (x, z) => N(x, z) + (cutic(z) > x ? .07*Math.sqrt(clamp((cutic(z) - x)/.5))*ss(edge(z) - 1.6, edge(z) - .6, x) : 0);
const hornT = x => HORN*ss(OUT, OUT + .28, x), liveT = x => mix(.34, LIVE, ss(OUT, OUT + .28, x)), J = .012, bend = (d, y = CY) => (x, z) => x > TIP - d(x) ? y : S(x, z, d(x)); // skin over the fingertip gets thicker; neighbours overlap by a hair so that no slit shows
const cutic = z => edge(z) + .8;

/* ---------- the slabs. k: how it is painted, e: how far it goes when pulled apart, x/z: its area, a: top, b: underside, tip: ends in the round of the fingertip, rim: reaches the side of the finger ---------- */
const c = v => () => v, mid = (x, z) => low(z);
const bedW = x => mix(Math.min(wide(x), W(x) - .3), zf(x), ss(HYPO - .3, HYPO + .4, x)); // half width of the nail bed
const lapped = (x, z) => z < FOLD && x > edge(z) - 1.6 ? cutTop(x, z) : -99; // the cuticle lies between the fold and the plate
export const SLABS = [
  {id:'orvaskesi', k:'iho', e:6.6, x:[c(X0), edge], z:[c(0), x => W(x)], a:(x, z) => Math.max(fold(x, z), lapped(x, z)), b:(x, z) => Math.max(foldIn(x, z), lapped(x, z)), rim:1}, {id:'orvaskesi', k:'iho', e:6.6, x:[c(edge(FOLD)), c(OUT)], z:[zf, x => W(x)], a:fold, b:foldIn, rim:1}, {id:'sarveiskerros', k:'sarvi', e:2.6, x:[c(OUT), c(TIP)], z:[c(0), x => W(x)], a:S, b:bend(hornT), rim:1, tip:1}, {id:'orvaskesi', k:'pinta', e:1.9, x:[c(OUT - J), c(TIP - HORN)], z:[c(0), x => W(x, hornT(x))], a:bend(hornT), b:bend(liveT), rim:1, tip:1},
  {id:'verinahka', k:'nahka', e:5.4, x:[c(X0), c(-6.6 + J)], z:[c(0), x => W(x, SKIN)], a:foldIn, b:ext, rim:1}, {id:'kynsivalli', k:'nahka', e:5.4, x:[c(-6.6), c(ROOT + J)], z:[c(0), x => W(x, SKIN)], a:foldIn, b:ext, rim:1},
  {id:'kynsivalli', k:'nahka', e:5.4, x:[c(ROOT), z => edge(z) - (z > FOLD ? 0 : SKIN)], z:[c(0), c(HALF)], a:foldIn, b:cut}, {id:'sivuvalli', k:'nahka', e:5.4, x:[c(ROOT), c(edge(FOLD) + J)], z:[c(HALF), x => W(x, SKIN)], a:foldIn, b:mid, rim:1},
  {id:'sivuvalli', k:'nahka', e:5.4, x:[c(edge(FOLD)), c(OUT)], z:[x => Math.min(zf(x) + SKIN, wide(x), W(x, SKIN)), x => Math.min(wide(x), W(x, SKIN))], a:foldIn, b:(x, z) => Math.min(foldIn(x, z), z > bedW(x) ? up(x, z) : Q(x, z))}, {id:'sivuvalli', k:'nahka', e:5.4, x:[c(edge(FOLD)), c(OUT)], z:[x => Math.min(wide(x), W(x, SKIN)), x => W(x, SKIN)], a:foldIn, b:mid, rim:1},
  {id:'eponyki', k:'pinta', e:4.7, x:[c(ROOT), z => edge(z) - .02], z:[c(0), c(HALF)], a:cut, b:(x, z) => z < FOLD ? cutTop(x, z) : N(x, z)}, {id:'kynsinauha', k:'nauha', e:4.1, x:[z => edge(z) - 1.6, cutic], z:[c(0), c(FOLD)], a:cutTop, b:N},
  {id:'juuri', k:'levy', e:3.2, x:[c(ROOT), z => edge(z) + J], z:[c(0), wide], a:N, b:under}, {id:'kynsilevy', k:'levy', e:3.2, x:[edge, c(HYPO + J)], z:[c(0), wide], a:N, b:under}, {id:'karki', k:'levy', e:3.2, x:[c(HYPO), free], z:[c(0), wide], a:N, b:under},
  {id:'matriisi', k:'kasvu', e:1.9, x:[c(ROOT), z => Math.min(edge(z), moon(z)) + J], z:[c(0), c(HALF)], a:sole, b:deep}, {id:'lunula', k:'kasvu', e:1.9, x:[z => Math.min(edge(z), moon(z)), z => moon(z) + J], z:[c(0), c(HALF)], a:sole, b:deep}, {id:'pohja', k:'pohja', e:1.9, x:[moon, c(BAND + J)], z:[c(0), c(HALF)], a:sole, b:deep},
  {id:'vyo', k:'pinta', e:1.9, x:[c(BAND), c(HYPO + J)], z:[c(0), bedW], a:sole, b:deep}, {id:'hyponyki', k:'pinta', e:1.9, x:[c(HYPO), c(OUT)], z:[c(0), bedW], a:sole, b:deep},
  {id:'pohjanahka', k:'side', e:.9, x:[c(ROOT), c(OUT + J)], z:[c(0), bedW], a:deep, b:up}, {id:'pohjanahka', k:'side', e:.9, x:[c(OUT), c(TIP - LIVE)], z:[c(0), x => W(x, liveT(x))], a:bend(liveT), b:(x, z) => Math.min(low(z), bend(liveT)(x, z)), rim:1, tip:1},
  {id:'ojentajajanne', k:'janne', e:.9, x:[c(X0), c(-6.7)], z:[c(0), c(3.6)], a:ext, b:up}, {id:'luu', k:'luu', e:0, x:[c(X0), c(END)], z:[c(0), x => boneW(x)*boneE(x)], a:up, b:down, rim:1, tip:1}, {id:'koukistajajanne', k:'janne', e:-1, x:[c(X0), c(-5.2)], z:[c(0), c(2.6)], a:down, b:flex},
  {id:'rasva', k:'rasva', e:-1.6, x:[c(X0), c(TIP - DERM)], z:[c(0), x => W(x, DERM)], a:(x, z) => Math.max(PAD(x, z, DERM), Math.min(flex(x, z), bend(liveT)(x, z))), b:(x, z) => PAD(x, z, DERM), rim:1, tip:1},
  {id:'verinahka', k:'nahka', e:-2.5, x:[c(X0), c(TIP - LIVE)], z:[c(0), x => W(x, x > OUT ? liveT(x) : SKIN)], a:(x, z) => z < W(x, DERM) ? PAD(x, z, DERM) : Math.min(low(z), bend(x => x > OUT ? liveT(x) : SKIN)(x, z)), b:(x, z) => Math.min(PAD(x, z, LIVE), CY), rim:1, tip:1}, {id:'orvaskesi', k:'pinta', e:-3.2, x:[c(X0), c(TIP - HORN)], z:[c(0), x => W(x, HORN)], a:(x, z) => PAD(x, z, LIVE), b:(x, z) => PAD(x, z, HORN), rim:1, tip:1}, {id:'sarveiskerros', k:'sarvi', e:-3.9, x:[c(X0), c(TIP)], z:[c(0), x => W(x)], a:(x, z) => PAD(x, z, HORN), b:PAD, rim:1, tip:1}];

/* ---------- vessels, nerves and end organs: chains of points [x, y, depth], radius, and the slab whose journey they share ---------- */
const at = (x, t) => mix(up(x, 0), deep(x, 0), t);
export const TUBES = (() => {
  const L = [], add = (id, r, p, o = {}) => L.push({id, r, p, ...o}), wave = (a, b, n, y, r = 0) => Array.from({length:n + 1}, (_, i) => {const x = mix(a, b, i/n); return [x, y(x) + r*Math.sin(x*2.3), .02*Math.sin(x*3)];});
  // the artery at the side of the finger, its arch in the pad and the two arches under the nail
  add('valtimo', .3, [[X0, -1.6, 5.1], [-5, -1.4, 5], [-1, -1.1, 4.8], [3, -.9, 4.7], [6, -1, 4.2], [7.6, -1.2, 2.6], [8.1, -1.3, -.03]], {end:1});
  add('valtimo', .13, [[-1, -1.1, 4.8], [-.4, .6, 4.5], [0, 2.1, 3.7], [.2, 3, 2.3], [.3, at(.3, .45), 0]]); add('valtimo', .13, [[4.6, -.95, 4.5], [5.3, .8, 4.55], [5.7, 2, 4.25], [5.9, 3.1, 2.5], [6, at(6, .45), 0]]);
  add('valtimo', .085, wave(6, 1.6, 12, x => at(x, .5), .05)); add('valtimo', .075, wave(6, 9, 8, x => at(x, .5), .04)); add('valtimo', .075, wave(.3, -4.2, 10, x => at(x, .42), .03));
  add('valtimo', .1, [[X0, 4.72, 1.4], [-7.5, 4.85, .9], [-6, 4.9, .35], [-4.6, 4.75, .03], [-3.4, 4.78, 0], [-2.4, 5.02, 0]]);
  add('laskimo', .12, [[X0, 5.1, .6], [-7.4, 5.2, .1], [-6, 5.25, .02], [-4.6, 5.16, 0], [-3.2, 5.2, 0]]); add('laskimo', .08, wave(2, 7.6, 14, x => at(x, .26), .04)); add('laskimo', .3, [[X0, -.5, 6], [-4, -.3, 6], [0, -.2, 5.9], [4, -.3, 5.6], [7, -.6, 4.4]]);
  add('hermo', .2, [[X0, -2.6, 4.4], [-5, -2.5, 4.2], [-2, -2.5, 3.2], [.5, -2.6, 1.5], [2.5, -2.8, .1], [4.6, -3, 0]]); add('hermo', .1, [[4.4, -3, 0], [5.6, -3.6, 0], [6.4, -4, .02]]); add('hermo', .09, [[2.6, -2.8, .1], [2.1, -3.4, 0], [1.4, -3.9, 0]]);
  add('hermo', .075, [[-3.5, -2.5, 3.8], [-3, .3, 4.9], [-1.5, 2.5, 4.2], [-.6, 3.1, 2.3], [-.4, at(-.4, .2), .1], [1.5, at(1.5, .2), 0]]);
  for (let i = 0; i < 26; i++) {const x = 1.6 + i*.27; add('hiussuonet', .028, [[x, at(x, .62), .01], [x + .02, deep(x, 0) - .12, 0], [x + .07, deep(x + .07, 0) - .06, 0], [x + .12, deep(x + .12, 0) - .12, 0], [x + .14, at(x + .14, .62), .01]], {m:5});} // loops under the bed
  for (let j = 1; j < 16; j++) add('hiussuonet', .03, Array.from({length:9}, (_, i) => {const x = 1.8 + i*.78, z = j*.37; return [x, deep(x, z) - .08, z];}), {m:5}); // lengthwise between the ridges
  for (let j = 0; j < 16; j++) {const z = j*.33, x = edge(z) - .42, y = d => mix(cut(x - d, z), foldIn(x - d, z), .5); add('hiussuonet', .03, [[x - 1.1, y(1.1) + .08, z], [x - .5, y(.5) + .06, z], [x, y(0), z], [x - .5, y(.5) - .06, z], [x - 1.1, y(1.1) - .08, z]], {m:5});} // the loops of the nail fold
  for (const [x, z] of [[2.6, 0], [4.7, 0], [7.4, 0], [3.6, 1.5], [6.7, 1.9], [1.9, 2.1], [5.2, 2.7]]) {const y = mix(up(x, z), deep(x, z), .5) + (z ? 0 : .02); add('glomus', .045, Array.from({length:40}, (_, i) => {const t = i/39, f = t*6.2832*4.5, r = .17*Math.sin(Math.PI*clamp(t, .08, .92)); return [x + .3*(t - .5), y + r*Math.cos(f), z + r*Math.sin(f)];}), {m:6});}
  return L;
})();
export const PACINI = [[6.4, -4.2, 0, .5], [1.2, -4.2, 0, .46], [3.9, -4.1, 1.9, .5]];
const LEVEL = [[-9, -1.6], [-.6, -1.6], [2.2, .9], [4.42, .9]], shift = (x, y, z) => {if (x < edge(z) && y > cut(x, z) - .02 || x < ROOT && y > 4.5) return 5.4; let e = -1.6; for (let i = 1; i < LEVEL.length; i++) if (y > LEVEL[i-1][0]) e = mix(LEVEL[i-1][1], LEVEL[i][1], clamp((y - LEVEL[i-1][0])/(LEVEL[i][0] - LEVEL[i-1][0]))); return e;}; // a vessel stretches between the tissues it joins

/* ---------- noise, one tile: smooth noise, cell walls, distance to the nucleus, fibres ---------- */
function bake(T, n) {
  let s = 7; const r = () => {s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296;};
  const D = new Uint8Array(n*n*4), H = new Float32Array(n*n), K = 14, C = Array.from({length:K*K}, () => [r(), r()]), oct = [4, 8, 16, 32, 64].map(p => [p, Float32Array.from({length:p*p}, r)]);
  for (let k = 0; k < 900; k++) {let x = r()*n, y = r()*n; const a = (r() - .5)*.9, w = n/512*(3 + r()*r()*11), lv = r()*.6, p = r()*6, l = n*(.2 + r()*.5); for (let q = 0; q < l; q += .9) {const t = a + .4*Math.sin(q/n*20 + p); x += Math.cos(t)*.9; y += Math.sin(t)*.9; const v = w*Math.sqrt(Math.sin(Math.PI*clamp(q/l, .02, .98))); for (let u = -v; u <= v; u += .7) {const i = (((y + u*Math.cos(t) | 0) % n + n) % n)*n + ((x - u*Math.sin(t) | 0) % n + n) % n; H[i] = Math.max(H[i], lv + .4*Math.sqrt(1 - (u/v)**2));}}}
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let v = 0, k = .5; for (const [p, G] of oct) {const x = i/n*p, y = j/n*p, X = x | 0, Y = y | 0, a = ss(0, 1, x - X), b = ss(0, 1, y - Y), X1 = (X + 1) % p, Y1 = (Y + 1) % p; v += k*mix(mix(G[Y*p + X], G[Y*p + X1], a), mix(G[Y1*p + X], G[Y1*p + X1], a), b); k *= .5;}
    const x = i/n*K, y = j/n*K, X = x | 0, Y = y | 0; let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {const c = C[((Y + q + K) % K)*K + (X + p + K) % K], d = Math.hypot(X + p + .15 + .7*c[0] - x, Y + q + .15 + .7*c[1] - y); if (d < a) {b = a; a = d;} else if (d < b) b = d;}
    const o = (j*n + i)*4; D[o] = v/.97*255; D[o+1] = clamp(b - a)*255; D[o+2] = clamp(a)*255; D[o+3] = clamp(H[j*n + i])*255;
  }
  const t = new T.DataTexture(D, n, n, T.RGBAFormat); Object.assign(t, {wrapS:T.RepeatWrapping, wrapT:T.RepeatWrapping, magFilter:T.LinearFilter, minFilter:T.LinearMipmapLinearFilter, generateMipmaps:true, anisotropy:4, needsUpdate:true}); return t;
}

/* ---------- paint. p: place in mm, D: distance to the top and the underside, F: 0 outer surface, 1 cut along, 2 cut across, 3 underside ---------- */
const lin = h => 'vec3(' + [1, 3, 5].map(i => {const v = parseInt(h.slice(i, i + 2), 16)/255; return (v < .04045 ? v/12.92 : ((v + .055)/1.055)**2.4).toFixed(4);}) + ')';
const PAINT = {
  levy:`float t=D.x/max(D.x+D.y,.001),m=texture2D(uN,vec2(q.x*.09,D.x*3.1)).r,l=texture2D(uN,vec2(q.x*.3,D.x*11.)).a; vec3 horn=mix(${lin('#dcc09a')},${lin('#eedbbd')},m);
    if(F>.5&&F<2.5){col=horn; col=mix(col,${lin('#fffaf0')},smoothstep(.2,.15,t)*.85); col=mix(col,${lin('#c9977a')},smoothstep(.83,.88,t)*.8); col*=.8+.32*l; col*=1.-.3*smoothstep(.03,.0,abs(t-.17))-.3*smoothstep(.03,.0,abs(t-.85)); rough=.45;}
    else {float z=abs(p.z),mo=.9-.075*z*z,n=texture2D(uN,p.xz*.12).r; vec3 bed=mix(${lin('#e39a8c')},${lin('#d98579')},n); bed=mix(${lin('#f0d9cb')},bed,smoothstep(mo-.22,mo+.22,p.x)); bed=mix(bed,${lin('#c9685f')},smoothstep(7.7,8.3,p.x)*smoothstep(9.1,8.7,p.x)*.55); bed=mix(bed,${lin('#f3e7d3')},smoothstep(9.05,9.35,p.x));
      col=mix(horn,bed,uPink*(F>2.5?0.:.86)); rough=.24; wet=1.; float g=sin(z*21.+2.*sin(z*5.)+.4*n); nrm=normalize(nrm+vec3(0.,0.,.035*g)); if(F>2.5){float r=cos(z*15.7);col*=.86+.14*r;}}`,
  kasvu:`vec2 c=texture2D(uN,q*.62).gb,s=texture2D(uN,q*1.05+.3).gb; float b=smoothstep(.17,.03,D.y); col=mix(${lin('#e8a7a4')},${lin('#c9788a')},smoothstep(.45,.0,D.y)); if(F<.5||F>2.5){c=texture2D(uN,p.xz*.5).gb;s=c;col=${lin('#e9bdb4')};b=0.;}
    float k=smoothstep(.02,.14,mix(c.x,s.x,b)),u=smoothstep(.3,.16,mix(c.y,s.y,b)); col*=.72+.3*k; col=mix(col,${lin('#6d2f56')},u*(.5+.45*b)); float me=smoothstep(.75,.8,texture2D(uN,vec2(p.x*.37,.35)).r)*smoothstep(.12,.05,abs(D.y-.07)); col=mix(col,${lin('#3a2119')},me*.8*step(.5,F)*step(F,2.5)); col=mix(col,${lin('#f3cdbf')},smoothstep(.12,.0,D.x)*step(.5,F)*.7); rough=.5;`,
  pohja:`vec2 c=texture2D(uN,q*1.05).gb; col=mix(${lin('#e49a92')},${lin('#c96f78')},smoothstep(.14,.0,D.y)); if(F>.5&&F<2.5){col*=.75+.3*smoothstep(.02,.14,c.x); col=mix(col,${lin('#74304f')},smoothstep(.3,.16,c.y)*.6);} else {float r=.5+.5*cos(p.z*15.7),n=texture2D(uN,p.xz*vec2(.1,.3)).r; col=mix(${lin('#b9484a')},${lin('#e79c90')},r*.75+.25*n); wet=.7;} rough=.42;`,
  pinta:`vec2 c=texture2D(uN,q*.95).gb; float b=min(D.x,D.y); col=mix(${lin('#d98d92')},${lin('#ecb9a8')},smoothstep(.0,.25,b)); if(F>.5&&F<2.5){col*=.74+.3*smoothstep(.02,.14,c.x); col=mix(col,${lin('#74304f')},smoothstep(.3,.16,c.y)*.65);} else col=mix(col,${lin('#e6b09e')},.6)*(.85+.3*texture2D(uN,p.xz*.3).r); rough=.5;`,
  iho:`float n=texture2D(uN,p.xz*.16).r; if(F>.5&&F<2.5){vec2 c=texture2D(uN,q*.95).gb; col=mix(${lin('#d68c92')},${lin('#e9b5a4')},smoothstep(.02,.17,D.y)); col*=.76+.28*smoothstep(.02,.14,c.x); col=mix(col,${lin('#74304f')},smoothstep(.3,.16,c.y)*.6*smoothstep(.03,.08,D.x)); col=mix(${lin('#f0dcc0')},col,smoothstep(.03,.07,D.x));}
    else {vec2 g=texture2D(uN,p.xz*.55).ga; float fu=smoothstep(.0,.2,g.x); col=mix(${lin('#d79a82')},${lin('#e8b79c')},n*.8+.2*g.y)*(.93+.07*fu); col=mix(col,${lin('#dd8d80')},smoothstep(-3.,-1.,p.x)*.25); col=mix(col,${lin('#e2af96')},smoothstep(1.4,-.4,p.y)); nrm=normalize(nrm+vec3(n-.5,0.,g.x-.4)*.1);} rough=.56; wet=.25;`,
  nahka:`float f=texture2D(uN,q*.16).a,g=texture2D(uN,q*.33+.4).a,n=texture2D(uN,q*.07).r; col=mix(${lin('#a94f4c')},${lin('#eaa697')},.65*f+.35*g); col=mix(col,${lin('#c97068')},(n-.4)*.7); rough=.55; wet=.6;`,
  side:`float f=texture2D(uN,q.yx*vec2(.2,.15)).a,g=texture2D(uN,q*.24+.4).a,n=texture2D(uN,q*.09).r; col=mix(${lin('#9c3f43')},${lin('#e8988d')},.7*f+.3*g); col=mix(col,${lin('#bf5a57')},(n-.35)*.8); rough=.5; wet=.7;`,
  sarvi:`float l=texture2D(uN,vec2(q.x*.12,D.x*2.6)).a,n=texture2D(uN,q*.2).r; col=mix(${lin('#d9b48e')},${lin('#f4e2c6')},.35*n+.65*l); if(F<.5||F>2.5){float r=length(vec3((p.x-3.)*.8,p.z,(p.y+3.)*.9))*12.+3.*texture2D(uN,p.xz*.03).r,w=sin(r)*max(smoothstep(-.6,-1.8,p.y),smoothstep(10.5,11.1,p.x)); col=mix(${lin('#d89f85')},${lin('#ecbfa5')},.5+.35*w); nrm=normalize(nrm+vec3(cos(r)*.1*step(.01,abs(w)),0.,0.));} rough=.55; wet=.25;`,
  nauha:`float l=texture2D(uN,vec2(q.x*.12,D.x*2.6)).a,n=texture2D(uN,p.xz*.3).r; col=mix(${lin('#d9b08f')},${lin('#f1d9bf')},.5*n+.5*l); rough=.6; wet=.2;`,
  luu:`float d=min(D.x,D.y),n=texture2D(uN,q*.1).r,w=texture2D(uN,q*.075+.2).g+.35*texture2D(uN,q*.17).g; if(F<.5||F>2.5){col=mix(${lin('#d9c7a4')},${lin('#f0e4ca')},texture2D(uN,p.xz*vec2(.05,.16)).a); rough=.6;wet=.2;} else {float co=.34+.25*smoothstep(3.,-2.,p.x)*smoothstep(-8.,-3.,p.x)+.12*(n-.5),tr=max(smoothstep(.27,.13,w),smoothstep(co+.09,co,d)); vec3 ma=mix(${lin('#7e2c25')},${lin('#c98a55')},n); col=mix(ma,mix(${lin('#dcc9a3')},${lin('#f3e8cf')},n),tr); ao=mix(.6,1.,tr); rough=mix(.35,.65,tr); wet=1.-tr*.8;}`,
  janne:`float f=texture2D(uN,vec2(q.x*.06,q.y*.42)).a; col=mix(${lin('#b9ab97')},${lin('#f3ece0')},f); rough=.38; wet=.8;`,
  rasva:`vec3 c=texture2D(uN,q*.062+.1).gbr; vec2 h=texture2D(uN,q*.26).gb; float se=smoothstep(.13,.04,c.x); col=mix(${lin('#d8962f')},${lin('#f4cf72')},.45*c.z+.55*smoothstep(.75,.1,h.y))*(.7+.34*smoothstep(.0,.16,h.x)); col=mix(col,${lin('#e9c1ab')},se); rough=.4; wet=.9; ao=mix(1.,.8,smoothstep(.25,.05,c.x)*(1.-se));`,
  putki:`col=uCol*(.85+.3*texture2D(uN,p.xy*.2+p.z).r); rough=.35; wet=1.;`,
  pacini:`float r=length(p.xy-uAt.xy)/uAt.w; col=mix(${lin('#b98d6a')},${lin('#f0dcc2')},.5+.5*cos(r*44.)); col=mix(${lin('#f2d25e')},col,smoothstep(.1,.16,r)); rough=.4; wet=.9;`};
const COL = {valtimo:'#c22f2b', laskimo:'#4f5fa0', hermo:'#e7cb53', hiussuonet:'#d6453f', glomus:'#b13a5c'};

/* names over the picture: where each one points, x and y on the cut face, or x, y, depth */
const NAMES = [['kynsilevy', 'Kynsilevy', 4.4], ['juuri', 'Kynnen juuri', -3.1], ['karki', 'Kynnen vapaa reuna', 11], ['matriisi', 'Kynsimatriisi', -3.6], ['lunula', 'Lunula (kynsikuu)', .1], ['pohja', 'Kynnenpohjan pintakudos', 3.2], ['vyo', 'Kynnen kiinnitysvyö', 8.8], ['hyponyki', 'Hyponykium', 9.9], ['kynsinauha', 'Kynsinauha', -.5], ['eponyki', 'Eponykium', -2.6], ['kynsivalli', 'Tyven kynsivalli', -3.9], ['sivuvalli', 'Sivun kynsivalli', [4.5, S(4.5, 6), 6]], ['pohjanahka', 'Kynnenpohjan verinahka', 4],
  ['luu', 'Kärkijäsenen luu', 3], ['ojentajajanne', 'Ojentajajänne', -7.9], ['koukistajajanne', 'Syvä koukistajajänne', -7.4], ['rasva', 'Sormenpään rasvakudos', -1.5], ['verinahka', 'Verinahka', -3.5, 1], ['orvaskesi', 'Orvaskesi', -5.5], ['sarveiskerros', 'Sarveiskerros', 1.5],
  ['valtimo', 'Kynnenalainen valtimokaari', [6, at(6, .45), 0]], ['laskimo', 'Laskimo', [-7, 5.23, 0]], ['hiussuonet', 'Hiussuonet', [5.2, deep(5.2, 0) - .15, 0]], ['glomus', 'Glomuskeränen', [2.6, at(2.6, .5), 0]], ['hermo', 'Sormihermo', [3.6, -2.9, 0]], ['pacini', 'Pacinin keränen', [6.4, -4.2, 0]]];

export function lohko(T, {small = false} = {}) {
  const group = new T.Group(), trash = [], tex = bake(T, small ? 256 : 512); trash.push(tex); group.name = 'kynsipala';
  const uni = {uN:{value:tex}, uPink:{value:1}}, mats = new Map(), M = [], solid = [];
  function material(id, k, own = {}) { // one material for each structure, one program for each paint
    const key = id + k; if (mats.has(key) && !own.uAt) return mats.get(key); const lit = {uLit:{value:0}, uCol:{value:new T.Color(COL[id] || '#fff')}, uAt:{value:new T.Vector4()}, ...own};
    const m = new T.MeshPhysicalMaterial({color:'#fff', roughness:.5, clearcoat:1, clearcoatRoughness:.24, specularIntensity:.8, side:T.DoubleSide}); m.userData.lit = lit.uLit;
    m.onBeforeCompile = s => {Object.assign(s.uniforms, uni, lit);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aD; varying vec3 vQ,vD,vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;vD=aD;vM=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ,vD,vM; uniform mat3 normalMatrix; uniform sampler2D uN; uniform float uPink,uLit; uniform vec3 uCol; uniform vec4 uAt;')
        .replace('#include <normal_fragment_maps>', `vec3 col=vec3(.5),nrm=normalize(vM),p=vQ; vec2 D=vD.xy; float F=vD.z,rough=.5,wet=.5,ao=1.; vec2 q=F>1.5&&F<2.5?p.zy:F>.5&&F<1.5?p.xy:p.xz; {${PAINT[k]}}
          vec3 gl=vec3(0.); if(uLit>.5){col*=1.12;gl=col*.3;} else if(uLit<-.5)col*=.5;
          diffuseColor.rgb=col; roughnessFactor=rough; totalEmissiveRadiance+=gl; normal=normalize(normalMatrix*nrm); {vec3 vd=normalize(vViewPosition); float nv=dot(normal,vd); if(nv<.12)normal=normalize(normal+vd*(.12-nv));}`)
        .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=normal;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=wet;')
        .replace('#include <aomap_fragment>', 'reflectedLight.directDiffuse*=mix(.55,1.,ao); reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*ao+col*col*vec3(.18,.08,.06)*ao; clearcoatSpecularIndirect*=ao;');};
    m.customProgramCacheKey = () => 'kynsipala-' + k; trash.push(m); if (!own.uAt) mats.set(key, m); return m;
  }
  function mesh(id, k, g, e, own) {const o = new T.Mesh(g, material(id, k, own)); o.name = 'kynsipala-' + id; o.castShadow = o.receiveShadow = true; o.userData = {id, e}; trash.push(g); group.add(o); M.push(o); return o;}
  const Q1 = small ? .6 : 1;
  for (const s of SLABS) {
    const pos = [], dis = [], ix = [], put = (x, y, z, a, b, f) => {pos.push(x, y, f === 1 && !z ? .004 : f === 2 && z < .01 ? -.01 : -z); /* the cut face lies a hair in front of the walls between the slabs */ dis.push(a, b, f); return pos.length/3 - 1;}, zr = v => mix(s.z[0](0), s.z[1](0), v), ease = v => s.rim ? Math.sin(v*Math.PI/2) : v;
    const xl = s.x[1](0) - s.x[0](0), n = Math.max(6, Math.round(xl*7*Q1)), m = Math.round((/levy|pohja|side/.test(s.k) ? 110 : 40)*Q1); // the lengthwise ridges need more steps across
    for (const f of [0, 3]) {const o = pos.length/3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {const v = ease(j/m), u = s.tip ? 1 - (1 - i/n)**1.6 : i/n, zz = zr(v), x = mix(s.x[0](zz), s.x[1](zz), u), z0 = s.z[0](x), z = mix(z0, Math.max(z0, s.z[1](x)), v), a = s.a(x, z), b = Math.min(a, s.b(x, z)); put(x, f ? b : a, z, f ? a - b : 0, f ? 0 : a - b, f); if (i && j) {const k = o + i*(m + 1) + j; f ? ix.push(k, k - 1, k - m - 1, k - 1, k - m - 2, k - m - 1) : ix.push(k, k - m - 1, k - 1, k - 1, k - m - 1, k - m - 2);}}}
    const strip = (P, f) => {let o = -1; for (const [x, z] of P) {const a = s.a(x, z), b = Math.min(a, s.b(x, z)), k = put(x, a, z, 0, a - b, f); put(x, b, z, a - b, 0, f); if (o >= 0) ix.push(o, o + 1, k, k, o + 1, k + 1); o = k;}};
    const along = (z, f) => {const a = s.x[0](z), b = s.x[1](z), L = [a]; for (let x = Math.ceil(a/.05 + .01)*.05; x < b - 1e-6; x += x > 7 && s.tip ? .02 : .05) L.push(x); L.push(b); strip(L.map(x => [x, z]), f);}, across = u => strip(Array.from({length:m*2 + 1}, (_, j) => {const v = ease(j/m/2), zz = zr(v), x = s.x[u](zz), z0 = s.z[0](x); return [x, mix(z0, Math.max(z0, s.z[1](x)), v)];}), 2);
    if (s.z[0](0) === 0) along(0, 1); else strip(Array.from({length:n + 1}, (_, i) => {const x = mix(s.x[0](0), s.x[1](0), i/n); return [x, s.z[0](x)];}), 1); if (s.x[0](0) === X0) across(0); if (!s.rim) strip(Array.from({length:n + 1}, (_, i) => {const zz = zr(1), x = mix(s.x[0](zz), s.x[1](zz), i/n); return [x, s.z[1](x)];}), 1);
    const closed = ix.length; if (s.x[0](0) !== X0) across(0); across(1); // the walls between neighbours are drawn only when they can be seen: edge on they would show as thin lines
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aD', new T.Float32BufferAttribute(dis, 3)); g.setIndex(ix); g.computeVertexNormals(); const nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) if (dis[i*3+2] === 1 && pos[i*3+2] > 0) nr.setXYZ(i, 0, 0, 1); else if (dis[i*3+2] === 2 && Math.abs(nr.getX(i)) > .5) nr.setX(i, pos[i*3] < X0 + .01 ? -1 : Math.sign(pos[i*3])*Math.abs(nr.getX(i))); mesh(s.id, s.k, g, s.e).userData.closed = s.id === 'karki' ? 0 : closed;
  }
  for (const id of new Set(TUBES.map(t => t.id))) {
    const pos = [], nor = [], dis = [], mor = [], ix = [];
    for (const t of TUBES.filter(t => t.id === id)) {
      const cv = new T.CatmullRomCurve3(t.p.map(p => new T.Vector3(p[0], p[1], -p[2])), false, 'centripetal'), n = Math.max(10, Math.round(cv.getLength()*(id === 'glomus' ? 14 : 7)*Q1)), m = t.m || (small ? 8 : 12); let u = null;
      for (let i = 0; i <= n; i++) {const c = cv.getPointAt(i/n), d = cv.getTangentAt(i/n); u = (u || new T.Vector3(.1, 1, .2)).addScaledVector(d, -(u || new T.Vector3(.1, 1, .2)).dot(d)).normalize(); const v = new T.Vector3().crossVectors(d, u), e = shift(c.x, c.y, -c.z), l = cv.getLength(), r = t.r*(t.end && i === n ? .02 : Math.max(.08, Math.sqrt(clamp(Math.min(i || t.p[0][0] === X0 ? 9 : 0, t.p[0][0] === X0 ? 9 : i/n*l/(t.r*5), t.end ? 9 : (1 - i/n)*l/(t.r*5)))))); solid.push({id, c:[c.x, c.y, c.z], r, e});
        for (let j = 0; j <= m; j++) {const f = j/m*6.2832, w = u.clone().multiplyScalar(Math.cos(f)).addScaledVector(v, Math.sin(f)); pos.push(c.x + w.x*r, c.y + w.y*r, c.z + w.z*r); nor.push(w.x, w.y, w.z); dis.push(0, 0, 0); mor.push(0, e, 0); if (i && j) {const k = pos.length/3 - 1; ix.push(k, k - 1, k - m - 1, k - 1, k - m - 2, k - m - 1);}}}
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('aD', new T.Float32BufferAttribute(dis, 3)); g.morphAttributes.position = [new T.Float32BufferAttribute(mor, 3)]; g.morphTargetsRelative = true; g.setIndex(ix); mesh(id, 'putki', g, 0).updateMorphTargets();
  }
  for (const [x, y, z, r] of PACINI) {const g = new T.SphereGeometry(r, 28, 18); g.scale(1, .72, z ? 1 : .3); g.translate(x, y, -z); g.setAttribute('aD', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*3), 3)); mesh('pacini', 'pacini', g, -1.6, {uAt:{value:new T.Vector4(x, y, -z, r)}}); solid.push({id:'pacini', c:[x, y, -z], r:r*.8, e:-1.6});}

  const out = new T.Vector3(0, 0, 1), slab = id => SLABS.find(s => s.id === id), spot = ([id, n, p, low]) => {if (Array.isArray(p)) {const e = id === 'sivuvalli' ? 5.4 : id === 'pacini' ? -1.6 : shift(...p); return {id, n, e, rest:new T.Vector3(p[0], p[1], .05 - p[2]), ulos:p[2] ? undefined : out};} const s = low ? SLABS.filter(s => s.id === id)[1] : slab(id); return {id, n, e:s.e, rest:new T.Vector3(p, (s.a(p, 0) + s.b(p, 0))/2, .05), ulos:out};};
  const parts = NAMES.map(spot).map(p => ({...p, anchor:p.rest.clone(), hidden:false})); let ex = 0, goal = 0, shown = () => true;
  function place() {for (const o of M) {if (o.morphTargetInfluences) o.morphTargetInfluences[0] = ex; else o.position.y = o.userData.e*ex;} for (const p of parts) p.anchor.copy(p.rest).setY(p.rest.y + p.e*ex);}
  const pink = () => {const whole = !ex && M.every(o => o.visible); for (const o of M) if (o.userData.closed) o.geometry.setDrawRange(0, whole ? o.userData.closed : Infinity); uni.uPink.value = shown('pohja') ? 1 - .75*ss(0, .35, ex) : .1;};
  function set(q = {}, dt = 0) {if (Number.isFinite(q.rajahdys)) goal = clamp(q.rajahdys)*.8; const d = goal - ex, stay = Math.abs(d) < 5e-4; if (!d) return false; ex = stay || !(dt > 0) ? goal : ex + d*(1 - Math.exp(-dt*5)); place(); pink(); return ex !== goal;}
  function view({only = null, hidden = [], sel = ''} = {}) {shown = id => only ? only.includes(id) : !hidden.includes(id); for (const o of M) {o.visible = shown(o.userData.id); o.material.userData.lit.value = !sel ? 0 : o.userData.id === sel ? 1 : -1;} for (const p of parts) p.hidden = !shown(p.id); api.chosen = sel; pink();}
  const ray = new T.Raycaster();
  function pick(o, d, tol = 0) {
    group.updateMatrixWorld(true); const a = group.localToWorld(new T.Vector3(...o)), b = group.localToWorld(new T.Vector3(o[0] + d[0], o[1] + d[1], o[2] + d[2])), k = b.distanceTo(a); ray.set(a, b.sub(a).normalize()); const hit = ray.intersectObjects(M.filter(m => m.visible), false)[0], t = hit ? hit.distance/k : 1e9; let best = null, near = 1e9;
    for (const s of solid) if (shown(s.id)) {const v = [s.c[0] - o[0], s.c[1] + s.e*ex - o[1], s.c[2] - o[2]], u = v[0]*d[0] + v[1]*d[1] + v[2]*d[2], g = Math.sqrt(Math.max(0, v[0]**2 + v[1]**2 + v[2]**2 - u*u)) - s.r; if (u > 0 && u - s.r < t + .1 && g < tol*u && g < near) {near = g; best = s.id;}} // thin vessels under a finger
    return best || hit?.object.userData.id || null;
  }
  const bounds = ids => {const b = new T.Box3(), v = new T.Box3(); let any = false; for (const o of M) if (ids.includes(o.userData.id)) {o.geometry.boundingBox || o.geometry.computeBoundingBox(); v.copy(o.geometry.boundingBox); if (!o.morphTargetInfluences) v.translate(new T.Vector3(0, o.userData.e*goal, 0)); b.union(v); any = true;} return any ? [b.min.toArray(), b.max.toArray()].map((p, i) => p.map(q => q + (i ? .3 : -.3))) : null;};
  const api = {group, parts, set, view, pick, bounds, box:[[-8.9, -7, -8.3], [12.1, 6.1, .4]], pull:4.6, dir:[-.42, .5, 1], order:['kynsilevy', 'matriisi', 'pohja', 'kynsivalli', 'kynsinauha', 'lunula', 'luu', 'hyponyki', 'juuri', 'eponyki', 'karki', 'pohjanahka', 'vyo', 'sivuvalli', 'glomus', 'valtimo', 'rasva', 'ojentajajanne', 'hermo'], koko:.14, chosen:'', dispose() {group.removeFromParent(); trash.forEach(o => o.dispose());}};
  place(); return api;
}

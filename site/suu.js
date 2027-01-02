// The inner side of the mouth of a face that makes expressions (ilmeet.js): the round edge of the lips, the cheeks, the roof, the arches of the throat with the uvula, and the back wall. The skin of the model ends at the edge of the lips.
// Width and height of the throat come from the soft palate and the throat of the model; the rest of the shape is general knowledge of anatomy, not measured. Lengths in mm, axes of the view: height y, forwards z.
import * as T from 'three';

const {min, max, abs, hypot, sin, cos, sign, PI, exp} = Math, ss = (a, b, x) => {const t = min(1, max(0, (x - a)/(b - a))); return t*t*(3 - 2*t);}, mix = (a, b, t) => a + (b - a)*t;
const MID = 1467.7, ROLL = [28, 62, 100, 140, 180], R = 1.3, OUT = .6; // R: half the thickness of the edge of the lips, OUT: how round it stands towards the opening. Much more than this looks like a tube laid on the lip, nothing at all like a blade
/* rings behind the lips. w: half of the width, t and b: top and bottom, z: how far forwards at the top, at the cheek and at the bottom, j: how much of the bottom goes with the jaw, lip: how much goes with the edge of the lips, d: how much deeper it is drawn than it is, c: colour and light, u: length of the uvula */
const RINGS = [
  {w:27, t:1481, b:1450, z:[181, 163, 177], j:1, lip:.35, d:7, c:[.50,.150,.125]},
  {w:31, t:1486, b:1450, z:[170, 150, 166], j:1, lip:.08, d:9, c:[.50,.160,.135]},
  {w:32.5, t:1487.5, b:1450, z:[155, 141, 152], j:1, lip:0, d:7, c:[.46,.145,.125]},
  {w:31, t:1487.5, b:1451, z:[145, 133, 142], j:1, lip:0, d:3, c:[.42,.130,.112]},
  {w:25, t:1487, b:1452, z:[138, 130, 134], j:.9, lip:0, d:0, c:[.40,.125,.105]},
  {w:19.5, t:1485.5, b:1452, z:[131, 125, 128], j:.55, lip:0, d:0, c:[.38,.112,.095]},
  {w:16, t:1482.5, b:1451, z:[125, 121.5, 123], j:.3, lip:0, d:0, c:[.36,.100,.085], u:2.5},
  {w:14, t:1479.3, b:1450, z:[120.5, 118.5, 119], j:.15, lip:0, d:0, c:[.35,.092,.078], u:9.2},
  {w:13.6, t:1478.4, b:1449, z:[118.6, 117, 117], j:.1, lip:0, d:0, c:[.32,.080,.068], u:11},
  {w:14.6, t:1480, b:1448, z:[117, 115, 115], j:0, lip:0, d:0, c:[.22,.050,.042], u:9.4},
  {w:16, t:1484, b:1446, z:[114.5, 112.5, 113], j:0, lip:0, d:0, c:[.17,.036,.030]},
  {w:13.8, t:1483, b:1445, z:[110, 110.5, 110], j:0, lip:0, d:0, c:[.21,.050,.041]},
  {w:9, t:1478, b:1448, z:[107.5, 108, 107.5], j:0, lip:0, d:0, c:[.23,.058,.047]},
  {w:4, t:1470, b:1456, z:[106.8, 107, 106.8], j:0, lip:0, d:0, c:[.24,.062,.050]}];
const FIRST = 1 + ROLL.length, ROWS = FIRST + RINGS.length, CHEEK = [FIRST, FIRST + 4]; // the edge, the roll of the lip, the rings
/* the inner side of the lower gum: every 6 degrees from the middle how far from the middle of the mouth (-0.6, 140) it begins, how high its edge is, and where the teeth begin there, mm. Measured on the gum of the model */
const LEDGE = [[26.3, 1459, 32], [26, 1459, 32], [25, 1459.2, 31.5], [23.4, 1459.5, 30.3], [21.7, 1460, 28.5], [20.6, 1460.6, 26.8], [19.9, 1461.8, 26], [19.2, 1462.8, 24.6], [18.6, 1463.2, 24], [18.2, 1463.8, 22.3], [17.5, 1464.6, 21.5], [17.4, 1465.4, 21], [17.8, 1465.8, 21.2], [17.9, 1466.2, 22.4], [18.7, 1467.1, 24], [19, 1468.7, 24]];
export const ledge = (x, z, k) => {const a = min(14.999, abs(Math.atan2(x + .6, z - 140))*30/PI), i = a|0, t = a - i, s = t*t*(3 - 2*t); return LEDGE[i][k]*(1 - s) + LEDGE[i+1][k]*s;};
const LOOK = `
float mh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float mn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mh(i),mh(i+vec2(1.,0.)),f.x),mix(mh(i+vec2(0.,1.)),mh(i+1.),f.x),f.y);}
float mf(vec2 p){return .55*mn(p)+.3*mn(p*2.1+7.)+.15*mn(p*4.3+3.);}
`;
/* rim: the points of the skin at the edge of the lips, one after another; X: the skin at rest; label: 1 upper lip, 2 lower lip; I: its triangles */
export function makeMouth(scene, {rim, X, label, I}) {
  const n = rim.length, v = n*ROWS + 1, P = new Float32Array(v*3), C = new Float32Array(v*3), at = new Float32Array(v*3), deep = new Float32Array(v), ix = [], A = new Float32Array(n);
  const px = rim.map(q => X[q*3]), iL = px.indexOf(max(...px)), iR = px.indexOf(min(...px)), turn = (a, b) => {const L = [a]; while (L[L.length-1] !== b) L.push((L[L.length-1] + 1)%n); return L;};
  for (const [L, left] of [[turn(iL, iR), true], [turn(iR, iL), false]]) {const up = L.reduce((t, i) => t + (label[rim[i]] === 2 ? -1 : 1), 0) > 0 ? 1 : -1; L.forEach((i, k) => {const t = PI*k/(L.length-1); A[i] = up*(left ? t : PI - t);});} // the angle round the mouth: 0 in the left corner, 90 degrees in the middle of the upper lip, 180 in the right corner
  const on = new Map(rim.map((q, i) => [q, i])), side = new Map(); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) for (let m = 1; m < 3; m++) {const a = I[t+k], b = I[t+(k+m)%3]; if (abs(X[a*3+1] - MID) < 26 && X[a*3+2] > 135) (side.get(a) || side.set(a, new Set()).get(a)).add(b);}
  const next = rim.map(v => {const seen = new Set([v]); let L = [v], far = L; for (let r = 0; r < 4; r++) {const N = []; for (const a of L) for (const b of side.get(a) || []) if (!seen.has(b) && !on.has(b)) {seen.add(b); N.push(b);} if (N.length) far = N; L = N;} const d = u => hypot(X[u*3] - X[v*3], X[u*3+1] - X[v*3+1], X[u*3+2] - X[v*3+2]); return far.sort((a, b) => d(a) - d(b)).slice(0, 3);}); // the points of the skin a few steps from the edge tell which way the lip comes: the nearest ones lie too close
  const across = A.map((a, i) => {let b = 0, d = 9; for (let k = 0; k < n; k++) {const e = hypot(cos(A[k]) - cos(a), sin(A[k]) + sin(a)); if (e < d) {d = e; b = k;}} return b;}); // the place on the other lip
  const shape = RINGS.map((r, n_) => {const o = new Float32Array(n*4); for (let i = 0; i < n; i++) {const c = cos(A[i]), s = sin(A[i]), q = ss(3, 7, n_), x = r.w*sign(c)*abs(c)**mix(.5, .72, q), h = min(1, abs(s)**mix(.42, .8, q)*1.02), k = abs(c)**1.6; let y = s > 0 ? mix(MID, r.t, h) : mix(MID - 1, r.b, h); if (r.u && s > 0) y -= r.u*exp(-((x/3.1)**4))*(1 + .05*x) + .9*exp(-((x/6.5)**2)) - .9*exp(-(((abs(x) - 7)/4)**2)); o.set([x - .6, y, mix(s > 0 ? r.z[0] : r.z[2], r.z[1], k), r.j*ss(.3, -.3, s)], i*4);} return o;});
  for (let r = 0; r < ROWS; r++) for (let i = 0; i < n; i++) {const o = r*n + i, q = RINGS[max(0, r - FIRST)], roll = r < FIRST, e = roll ? r/FIRST : 1, lip = sin(A[i]) > 0 ? [.38,.112,.092] : [.415,.128,.104]; C.set(roll ? lip.map((a, c) => mix(a, q.c[c], e)) : q.c, o*3); deep[o] = roll ? .25 + 7*e*e : q.d; const a = A[i], S = shape[max(0, r - FIRST)]; at.set([a*(r < FIRST + 4 ? 20 : 12), roll ? r*1.6 : 8 + (r - FIRST)*7, r], o*3); if (r < ROWS - 1) {const b = r*n + (i+1)%n; ix.push(o, b, o + n, b, b + n, o + n);} else ix.push(o, r*n + (i+1)%n, v - 1);}
  C.set(RINGS.at(-1).c, (v-1)*3); at.set([0, 110, ROWS], (v-1)*3);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('taa', new T.BufferAttribute(deep.map(d => d*.01), 1)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setIndex(ix); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(v*3), 3));
  const m = new T.MeshPhysicalMaterial({vertexColors:true, side:T.DoubleSide, roughness:.5, specularIntensity:.45, envMapIntensity:.5});
  m.onBeforeCompile = o => { /* the cheek is drawn a little deeper than it is, so that it stays behind the teeth that reach into it */
    o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nattribute float taa;varying vec3 vSuu;varying float vSyva;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuu=position*100.;vSyva=taa<.0005?1.:smoothstep(.03,.06,taa);').replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 b=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-taa,1.);gl_Position.z=b.z/b.w*gl_Position.w;}');
    o.fragmentShader = o.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSuu;varying float vSyva;' + LOOK).replace('#include <color_fragment>', `#include <color_fragment>
      {vec2 q=vec2(vSuu.x+.35*vSuu.z,vSuu.y-.45*vSuu.z);float px=length(fwidth(q)),nr=smoothstep(.9,.15,px),a=mf(q*.16+5.),b=mf(q*.6+2.);diffuseColor.rgb*=.80+.28*a+.14*b;
      float w=smoothstep(.030,.0,abs(mf(q*vec2(.21,.27)+17.)-.5))*smoothstep(.40,.62,a);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.86,.42,.46),.55*w*nr*vSyva);}`);};
  const mesh = new T.Mesh(g, m); mesh.name = 'suu'; mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.visible = false; scene.add(mesh);
  const S = new Float32Array(n*3), D = new Float32Array(n*3), V = new Float32Array(n*3), N = new Float32Array(n*3), B = new Float32Array(n*3), rad = new Float32Array(n), round = (a, w, t) => {for (let k = 0; k < t; k++) {B.set(a); for (let i = 0; i < n; i++) for (let c = 0; c < w; c++) a[i*w+c] = .5*B[i*w+c] + .25*(B[(i+1)%n*w+c] + B[(i+n-1)%n*w+c]);}}, unit = (a, i) => {const l = hypot(a[i], a[i+1], a[i+2]) || 1; a[i] /= l; a[i+1] /= l; a[i+2] /= l;};
  let wall = null;
  /* Y, M: the points and the normals of the skin now; J: how the jaw moves (12 numbers); fix: the skin at rest with closed lips is X + fix; near(x, y, z): points of the skin round a place */
  function update(Y, M, J, fix, near, N0) {
    for (let i = 0; i < n; i++) {const q = rim[i]*3, p = rim[across[i]]*3, o = i*3, a = rim[(i+2)%n]*3, b = rim[(i+n-2)%n]*3; // the way across the opening and the way out of it, from the edge itself: the skin beside it is uneven
      const t = [0, 1, 2].map(c => Y[a+c] - Y[b+c]), l = t[0]**2 + t[1]**2 + t[2]**2 || 1, k = .55 + .45*abs(sin(A[i])), d = [Y[q]*k - .6*(1 - k) - Y[q], (Y[q+1] + Y[p+1])/2 - Y[q+1], (Y[q+2] + Y[p+2])/2 + 4*(1 - k) - Y[q+2]], e = (d[0]*t[0] + d[1]*t[1] + d[2]*t[2])/l; for (let c = 0; c < 3; c++) S[o+c] = d[c] - e*t[c]; unit(S, o);
      const N1 = [t[1]*S[o+2] - t[2]*S[o+1], t[2]*S[o] - t[0]*S[o+2], t[0]*S[o+1] - t[1]*S[o]], m = N1[2] + N1[0]*Math.sign(Y[q])*.5 < 0 ? -1 : 1; for (let c = 0; c < 3; c++) N[o+c] = N1[c]*m; unit(N, o); rad[i] = .35 + (R*(1 - .2*sin(A[i])**2) - .35)*ss(0, 9, hypot(Y[q] - Y[p], Y[q+1] - Y[p+1], Y[q+2] - Y[p+2]));}
    for (let i = 0; i < n; i++) {const q = rim[i]*3, o = i*3; for (let c = 0; c < 3; c++) {V[o+c] = M[q+c]; let d = 0; for (const u of next[i]) d += Y[q+c] - Y[u*3+c]; D[o+c] = d;} unit(D, o);} round(D, 3, 60); round(V, 3, 30);
    for (let i = 0; i < n; i++) {const o = i*3, w = .25 + .5*ss(.25, .75, abs(sin(A[i]))); unit(D, o); unit(V, o); for (let c = 0; c < 3; c++) {S[o+c] = mix(S[o+c], D[o+c], w); N[o+c] = mix(N[o+c], V[o+c], w);}} // in the middle the lip goes on the way the skin goes, at the corners the evener way across
    round(S, 3, 16); round(N, 3, 16); round(rad, 1, 10);
    for (let i = 0; i < n; i++) {const o = i*3, q = rim[i]*3; unit(N, o); const e = S[o]*N[o] + S[o+1]*N[o+1] + S[o+2]*N[o+2]; for (let c = 0; c < 3; c++) S[o+c] -= e*N[o+c]; unit(S, o); for (let c = 0; c < 3; c++) P[o+c] = Y[q+c];
      ROLL.forEach((f, k) => {const a = f*PI/180, r = rad[i]; for (let c = 0; c < 3; c++) P[((k+1)*n + i)*3+c] = Y[q+c] + r*((cos(a) - 1)*N[o+c] + OUT*sin(a)*S[o+c]);});}
    for (let r = 1; r < FIRST; r++) for (let k = 0; k < 4*r; k++) {const b = r*n*3; B.set(P.subarray(b, b + n*3)); for (let i = 0; i < n; i++) {const w = .5*ss(.75, .25, abs(sin(A[i]))); for (let c = 0; c < 3; c++) P[b+i*3+c] = B[i*3+c]*(1 - w) + w*.5*(B[(i+1)%n*3+c] + B[(i+n-1)%n*3+c]);}} // where the lips meet, the round edges run into each other without a knob
    RINGS.forEach((g, r) => {const s = shape[r]; for (let i = 0; i < n; i++) {const o = ((FIRST + r)*n + i)*3, x = s[i*4], y = s[i*4+1], z = s[i*4+2], l = s[i*4+3], q = rim[i]*3; for (let c = 0; c < 3; c++) {const j = J[c*4]*x + J[c*4+1]*y + J[c*4+2]*z + J[c*4+3]; P[o+c] = [x, y, z][c] + mix(l*j, Y[q+c] - X[q+c] - fix[q+c], g.lip);} if (r < 2) {const h = abs(cos(A[i]))**3*[.9, .5][r], e = (ROLL.length*n + i)*3; P[o] = mix(P[o], P[e] + cos(A[i])*[1.5, 5][r], h); P[o+1] = mix(P[o+1], P[e+1], h); P[o+2] = mix(P[o+2], P[e+2] - [8, 14][r], h);}}});
    if (!wall) {wall = []; for (let r = CHEEK[0]; r <= CHEEK[1]; r++) for (let i = 0; i < n; i++) {const k = (r - FIRST), x = shape[k][i*4], y = shape[k][i*4+1], z = shape[k][i*4+2]; wall.push(abs(x) < 12 ? [] : near(x, y, z).filter(q => !(abs(X[q*3+1] - MID) < 8 && abs(N0[q*3+1]) > .6) /* not the red of the lips, which turns into the mouth */ && (x - X[q*3])*N0[q*3] + (y - X[q*3+1])*N0[q*3+1] + (z - X[q*3+2])*N0[q*3+2] < -.3));}}
    const inside = () => wall.forEach((L, k) => {const o = (CHEEK[0]*n + k)*3; for (let t = 0; t < 2; t++) {let worst = 0, w = -1; for (const q of L) {const a = P[o] - Y[q*3], b = P[o+1] - Y[q*3+1], c = P[o+2] - Y[q*3+2], e = a*M[q*3] + b*M[q*3+1] + c*M[q*3+2] + 3.5; if (e > worst && a*a + b*b + c*c < 256) {worst = e; w = q;}} if (w < 0) break; for (let c = 0; c < 3; c++) P[o+c] -= worst*M[w*3+c];}}); // it stays under the skin
    const even = t => {for (let k = 0; k < t; k++) for (let r = FIRST; r < CHEEK[1]; r++) {const b = r*n*3; B.set(P.subarray(b, b + n*3)); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) P[b+i*3+c] = .4*B[i*3+c] + .2*(B[(i+1)%n*3+c] + B[(i+n-1)%n*3+c]) + .1*(P[b-n*3+i*3+c] + P[b+n*3+i*3+c]);}};
    inside(); even(4); inside(); even(2);
    P.set([-.6, 1463, 106.6], (v-1)*3); for (let i = 0; i < P.length; i++) P[i] *= .01; g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    const G = g.attributes.normal.array; let flip = 0; for (let i = 0; i < n; i++) flip += G[(n + i)*3]*N[i*3] + G[(n + i)*3+1]*N[i*3+1] + G[(n + i)*3+2]*N[i*3+2]; flip = flip < 0 ? -1 : 1; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) {G[i*3+c] = flip*M[rim[i]*3+c]; G[(n + i)*3+c] = .45*G[i*3+c] + .55*G[(n + i)*3+c];} // no seam where the skin goes on as the inner side
  }
  /* behind the front teeth the gum of the model has two openings and a ragged edge: a smooth slope from the teeth to the floor of the mouth covers them. It goes with the jaw and is drawn as far back as the teeth */
  const W = 85, L = 9, Q = new Float32Array(W*L*3), K = new Float32Array(W*L*3), F = new Float32Array(W*L), jx = []; for (let i = 0; i < W; i++) {const a = (i - 42)/42*84*PI/180, u = sin(a), c = cos(a), [g0, h, t] = [0, 1, 2].map(k => ledge(u*25 - .6, 140 + c*25, k)), end = ss(76, 84, abs(a)*180/PI), G0 = g0 - .5 + 1.6*end, H = h + .3 + .7*ss(18, 30, abs(a)*180/PI) - 2.2*end;
    [[t + 1.6, H - .5], [mix(G0, t, .8), H - .25], [mix(G0, t, .55), H], [mix(G0, t, .32), H - .15], [G0 + .75, H - .9], [G0 + .2, H - 2.3], [G0, H - 4.6], [G0 - .1, H - 8], [G0 - .2, H - 12.5]].forEach(([q, y], r) => {const o = r*W + i; Q.set([u*q - .6, y, 140 + c*q], o*3); K.set([.50, .172, .145], o*3); F[o] = .001; if (r < L - 1 && i < W - 1) jx.push(o, o + W, o + 1, o + 1, o + W, o + W + 1);});}
  const gg = new T.BufferGeometry(), gp = new Float32Array(W*L*3); gg.setAttribute('position', new T.BufferAttribute(gp, 3)); gg.setAttribute('color', new T.BufferAttribute(K, 3)); gg.setAttribute('taa', new T.BufferAttribute(F, 1)); gg.setIndex(jx); const gm = new T.Mesh(gg, m); gm.name = 'ien'; gm.frustumCulled = false; gm.receiveShadow = true; mesh.add(gm);
  const gum = J => {for (let i = 0; i < Q.length; i += 3) {const x = Q[i], y = Q[i+1], z = Q[i+2]; for (let c = 0; c < 3; c++) gp[i+c] = (Q[i+c] - (c === 2 ? 2 : 0) + J[c*4]*x + J[c*4+1]*y + J[c*4+2]*z + J[c*4+3])*.01;} gg.attributes.position.needsUpdate = true; gg.computeVertexNormals();};
  return {mesh, n, P, across, update, gum};
}

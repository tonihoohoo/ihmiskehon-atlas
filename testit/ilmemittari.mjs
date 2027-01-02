// What is wrong in the skin of a face that is drawn now? Runs in the page: sivu.mjs gives it a set of states. Lengths in mm.
export function faults(I) {
  const s = I.sets.iho, {X, Y, N, I:F} = s, hypot = Math.hypot, out = {};
  const M = faults.rest ||= (() => { // pairs of triangles that lie flat side by side at rest
    const side = new Map(), pairs = [], n = s.N0; for (let t = 0; t < F.length; t += 3) for (let k = 0; k < 3; k++) {const a = F[t+k], c = F[t+(k+1)%3], r = c + '_' + a; if (side.has(r)) {pairs.push(t, side.get(r)); side.delete(r);} else side.set(a + '_' + c, t);}
    return {pairs, n};})();
  const tri = (P, t, o) => {const a = F[t]*3, c = F[t+1]*3, d = F[t+2]*3, ux = P[c]-P[a], uy = P[c+1]-P[a+1], uz = P[c+2]-P[a+2], vx = P[d]-P[a], vy = P[d+1]-P[a+1], vz = P[d+2]-P[a+2]; o[0] = uy*vz-uz*vy; o[1] = uz*vx-ux*vz; o[2] = ux*vy-uy*vx; o[3] = hypot(o[0], o[1], o[2]) || 1e-9;};
  const p = [0, 0, 0, 0], q = [0, 0, 0, 0], dot = (P, t, u) => {tri(P, t, p); tri(P, u, q); return (p[0]*q[0] + p[1]*q[1] + p[2]*q[2])/p[3]/q[3];}, eye = i => Math.abs(X[i*3+1] - 1527.5) < 14 && Math.abs(Math.abs(X[i*3]) - 28.5) < 19;
  /* sharp folds: two neighbours that turn against each other */
  out.folds = 0; out.where = []; for (let k = 0; k < M.pairs.length; k += 2) {const t = M.pairs[k], u = M.pairs[k+1], i = F[t]; if (eye(i)) continue; if (dot(Y, t, u) < -.3 && Math.min(p[3], q[3]) > .2 && dot(X, t, u) > .3) {out.folds++; if (out.where.length < 4) out.where.push([0, 1, 2].map(c => Math.round(X[i*3+c])).join(','));}}
  /* torn: an edge many times as long as at rest */
  out.tear = 0; for (let t = 0; t < F.length; t++) {const a = F[t], c = F[t - t%3 + (t + 1)%3]; if (eye(a)) continue; const l = hypot(Y[a*3]-Y[c*3], Y[a*3+1]-Y[c*3+1], Y[a*3+2]-Y[c*3+2]), l0 = hypot(X[a*3]-X[c*3], X[a*3+1]-X[c*3+1], X[a*3+2]-X[c*3+2]); if (l > 3 && l/Math.max(l0, .7) > out.tear) {out.tear = l/Math.max(l0, .7); out.tearAt = [0, 1, 2].map(k => Math.round(X[a*3+k])).join(',');}}
  /* the edge of the lips: teeth in a line that should be even */
  const R = s.rim, L = R.length; out.edge = 0; for (let k = 0; k < L; k++) {const a = R[(k + L - 2)%L]*3, c = R[k]*3, d = R[(k + 2)%L]*3; if (Math.abs(X[c]) > 24) continue; const u = [0, 1, 2].map(j => Y[d+j] - Y[a+j]), w = [0, 1, 2].map(j => Y[c+j] - Y[a+j]), l = u[0]**2 + u[1]**2 + u[2]**2 || 1, t = Math.min(1, Math.max(0, (u[0]*w[0] + u[1]*w[1] + u[2]*w[2])/l)), e = hypot(w[0] - t*u[0], w[1] - t*u[1], w[2] - t*u[2]); if (e > out.edge) out.edge = e;}
  /* the nose: how much its points move against each other */
  out.nose = 0; for (let t = 0; t < F.length; t++) {const a = F[t]*3, c = F[t - t%3 + (t + 1)%3]*3; if (X[a+1] < 1487 || X[a+1] > 1512 || Math.abs(X[a]) > 15 || X[a+2] < 185) continue; const e = hypot(Y[a]-X[a]-Y[c]+X[c], Y[a+1]-X[a+1]-Y[c+1]+X[c+1], Y[a+2]-X[a+2]-Y[c+2]+X[c+2])/Math.max(1, hypot(X[a]-X[c], X[a+1]-X[c+1], X[a+2]-X[c+2])); if (e > out.nose) out.nose = e;}
  for (const k of ['tear', 'edge', 'nose']) out[k] = Math.round(out[k]*100)/100; return out;
}
/* the same row of numbers every time, so that a fault that is found once is found again */
export const dice = a => () => {a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0)/4294967296;};
/* ready faces, every control at both ends and on one side, and mixed ones */
export function states(I, count = 100, seed = 1) {
  const L = [], r = dice(seed); for (const c of I.CONTROLS) for (const v of [1, c.a].filter(Boolean)) {L.push([c.id + ' ' + v, {[c.id]:[v, v]}]); if (c.s) L.push([c.id + ' ' + v + ' vasen', {[c.id]:[v, 0]}]);}
  for (let k = 0; k < count; k++) {const v = {}, m = 2 + Math.floor(r()*5); for (let j = 0; j < m; j++) {const c = I.CONTROLS[Math.floor(r()*I.CONTROLS.length)], f = () => c.a && r() < .5 ? c.a*(.4 + .6*r()) : .4 + .6*r(), a = f(); v[c.id] = [a, c.s && r() < .35 ? 0 : a];} L.push(['sekoitus ' + k, v]);}
  return L;
}
export const pose = (I, v) => {for (const c of I.CONTROLS) {const q = v[c.id] || [0, 0]; I.state.goal[c.id] = [...q]; I.state.now[c.id] = [...q];} I.blinkAt(9);};

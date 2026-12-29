// The forearm turns palm up and palm down: the radius rolls over the ulna by up to 165 degrees. A plain average of the two bones pulls everything between them towards the axis of the turn, and the arm looks pinched.
// Here soft tissue goes round the axis instead and keeps its distance from it. The same rule for the shader (KIERRE) and for the tests (Kierre). Millimetres, axes as in liike.js; no browser objects.
// s: share of the turn. In muscles near the axis and close to the bones it is the weight of the radius and the hand, elsewhere it grows evenly from the elbow to the wrist (general anatomical knowledge, not measured).
const E = [211.49, -66.82, 1052.44], W = [245.59, -115.43, 814.67], C = [229.72, -69.01, 1035.37], A = [.0469, -.19895, -.97889]; // left arm in site/data/luusto.json: elbow, wrist, a point on the axis of the turn and its direction
const L2 = E.reduce((s, v, i) => s + (W[i] - v)**2, 0), step = (a, b, x) => {const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t);};
/* bones that turn with the radius: radius, hand, fingers */
export const rolls = g => g > 12 && g < 30 || g > 38 && g < 56;
/* angle of the turn from rest, right and left, from the matrices of the bones: ulna and radius are 12, 13 and 38, 39 */
export function turns(G) {
  return [[12, 13, -1], [38, 39, 1]].map(([u, r, e]) => {const a = G[u], b = G[r], R = (i, j) => a[i]*b[j] + a[i+4]*b[j+4] + a[i+8]*b[j+8]; // the radius as the ulna sees it
    return Math.atan2(((R(2, 1) - R(1, 2))*A[0] + ((R(0, 2) - R(2, 0))*A[1] + (R(1, 0) - R(0, 1))*A[2])*e)/2, (R(0, 0) + R(1, 1) + R(2, 2) - 1)/2);});
}
/* share of the turn for a point p at rest; w: weight of the bones that roll. 0 and 1 stay as they are, but not in the skin (sk): over the ulna it would stop in the middle of skin that turns, and fold */
export function share(p, w, sk) {
  const x = Math.abs(p[0]), r = [x - C[0], p[1] - C[1], p[2] - C[2]], h = r[0]*A[0] + r[1]*A[1] + r[2]*A[2], d = Math.hypot(r[0] - h*A[0], r[1] - h*A[1], r[2] - h*A[2]);
  const t = ((x - E[0])*(W[0] - E[0]) + (p[1] - E[1])*(W[1] - E[1]) + (p[2] - E[2])*(W[2] - E[2]))/L2;
  const near = step(12, 30, d), free = step(0, .1, w)*step(0, .1, 1 - w), arm = sk ? step(.02, .12, t)*step(1.05, .98, t) : 0; return w + (step(-.1, 1, t) - w)*Math.max(near*free, arm);
}
/* point p turned by the angle v round the axis of its own arm; in the mirror the right arm turns like the left one */
export function roll(p, v) {
  const e = p[0] < 0 ? -1 : 1, c = Math.cos(v), s = Math.sin(v), x = p[0]*e - C[0], y = p[1] - C[1], z = p[2] - C[2], h = (x*A[0] + y*A[1] + z*A[2])*(1 - c);
  return [(x*c + (A[1]*z - A[2]*y)*s + A[0]*h + C[0])*e, y*c + (A[2]*x - A[0]*z)*s + A[1]*h + C[1], z*c + (A[0]*y - A[1]*x)*s + A[2]*h + C[2]];
}
/* the two places of a point p from which the bones are averaged: [for those that stay with the ulna, for those that roll], or null where nothing changes. b, w: its four bones and their weights (sum 1) from place o on, v: turns(), sk: a point of the skin */
export function places(p, b, w, o, v, sk) {
  let s = 0; for (let j = o; j < o + 4; j++) if (w[j] && rolls(b[j])) s += w[j]; if (sk ? b[o] < 11 || b[o] > 55 || b[o] > 29 && b[o] < 37 || p[2] > 1090 || p[2] < 795 : s < .002 || s > .998) return null;
  const a = v[p[0] < 0 ? 0 : 1]; if (Math.abs(a) < 1e-4) return null; const t = share(p, s, sk); return [roll(p, t*a), roll(p, (t - 1)*a)];
}
const n = v => v.toFixed(6), gl = v => `vec3(${n(v[0])},${n(v[2])},${n(-v[1])})`, dir = W.map((v, i) => (v - E[i])/L2);
/* GLSL, y up: q is the place at rest in mm, p the same in dm with its own small movements. uKie: turns(). kierre() is false where nothing changes; pa and pb are places(), na and nb the normal turned with them */
export const KIERRE = `uniform vec2 uKie;
float rolls(float g){return g>12.5&&g<29.5||g>38.5&&g<55.5?1.:0.;}
vec3 kaanna(vec3 v,vec3 a,float t){float c=cos(t);return v*c+cross(a,v)*sin(t)+a*dot(a,v)*(1.-c);}
vec3 kieA=vec3(0.,1.,0.);vec2 kieV=vec2(0.); // axis and the two angles of the point last asked for
bool kierre(bool sk,vec4 b,vec4 w,vec3 q,vec3 p,vec3 n,out vec3 pa,out vec3 pb,out vec3 na,out vec3 nb){
  pa=pb=p;na=nb=n;kieV=vec2(0.);if(b.x<10.5||uKie.x==0.&&uKie.y==0.)return false;float s=dot(w,vec4(rolls(b.x),rolls(b.y),rolls(b.z),rolls(b.w))),e=q.x<0.?-1.:1.,v=e<0.?uKie.x:uKie.y;if((sk?b.x>29.5&&b.x<36.5||b.x>55.5||q.y>1090.||q.y<795.:s<.002||s>.998)||abs(v)<1e-4)return false;
  vec3 m=vec3(e,1.,1.),A=${gl(A)},C=${gl(C)},r=q*m-C;float d=length(r-A*dot(r,A)),t=dot(q*m-${gl(E)},${gl(dir)});
  float g=smoothstep(12.,30.,d)*smoothstep(0.,.1,s)*smoothstep(0.,.1,1.-s);if(sk)g=max(g,smoothstep(.02,.12,t)*(1.-smoothstep(.98,1.05,t)));s+=(smoothstep(-.1,1.,t)-s)*g;C*=.01;p=p*m-C;n*=m;kieA=A*m;kieV=vec2(s,s-1.)*v*e;
  pa=(kaanna(p,A,s*v)+C)*m;pb=(kaanna(p,A,(s-1.)*v)+C)*m;na=kaanna(n,A,s*v)*m;nb=kaanna(n,A,(s-1.)*v)*m;return true;}
`;

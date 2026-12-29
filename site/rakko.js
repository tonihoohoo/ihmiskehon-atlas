// The bladder of the urine demo: its shape for an amount of urine, and the waves in the ureters. rakko() moves the points in the shader, field() is the same on the processor for the tests.
/* The base (neck and trigone) stays where it is, as in the body: the dome rises and comes forward, the sides give way. s = 0 is the scanned shape, which holds 99 ml (measured from the mesh).
   The amount in the mesh is 98.2 + 119.2 s + 32.6 s² ml. The ureters, which lie on the back of the dome in the scan, are moved out of its way. The way it grows follows general anatomy, it has not been measured. */
export const GAP = 514, PACE = 30; // mm between two waves in one ureter and their speed, mm/s: 3.5 waves a minute, the measured mean (virtsanjohdin_aallot in fysiologia.json). The speed is general knowledge
export const stretch = ml => Math.max(-1.05, (-119.2 + Math.sqrt(Math.max(0, 119.2*119.2 + 4*32.6*(ml - 98.2))))/65.2);
const S = (a, b, x) => {const t = Math.max(0, Math.min(1, (x - a)/(b - a))); return t*t*(3 - 2*t);};
export function field([x, y, z], s, ureter) { // mm, y up, z forward
  if (ureter) {const w = Math.max(s, 0)*S(822, 872, y)*(1 - S(880, 990, y)); return [x + Math.sign(x)*8*w, y, z - 24*w];}
  const u = S(796, 846, y), b = S(50, 104, z), d = 1 - .5*S(108, 139, z); return [x*(1 + .34*s*S(794, 822, y)), y + s*u*d*(.3 + .7*b)*50, z + s*u*b*.15*(z - 60)];
}
export const RAKKO = `float rakkoH(float y,float z){return smoothstep(796.,846.,y)*(1.-.5*smoothstep(108.,139.,z))*(.3+.7*smoothstep(50.,104.,z))*50.*uRak.x;} // how far a point rises
vec3 rakkoN(vec3 n,vec3 q){float h=rakkoH(q.y,q.z),m=n.y/max(.3,1.+rakkoH(q.y+1.,q.z)-h);return normalize(vec3(n.x/(1.+uRak.x*.34*smoothstep(794.,822.,q.y)),m,n.z-(rakkoH(q.y,q.z+1.)-h)*m));} // the wall leans as it is stretched
void rakko(inout vec3 p,vec3 q,float w){float s=uRak.x;
  if(w>4.5){float k=max(s,0.)*smoothstep(822.,872.,q.y)*(1.-smoothstep(880.,990.,q.y));p+=vec3(sign(q.x)*8.,0.,-24.)*k;}
  else{float u=smoothstep(796.,846.,q.y),b=smoothstep(50.,104.,q.z);p+=vec3(q.x*s*.34*smoothstep(794.,822.,q.y),rakkoH(q.y,q.z),s*u*b*.15*(q.z-60.));}}`;

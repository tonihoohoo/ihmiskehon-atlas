// X-ray and MR pictures worked out from the model itself.
// X-ray: every surface adds its distance along the ray, with a minus sign where the ray goes in and a plus sign where it comes out. Summed over a closed body
// this is the thickness of the tissue, and times the attenuation coefficient it is what a detector would record. The skin is folded through itself at the
// armpits and the groin and open at the eyes and mouth; SKIN (made by paikkaa.mjs) lists what to leave out and the lids to add so that it closes one body.
// MR: the same sum taken only behind the slice tells which tissue the slice cuts at each point; its signal comes from published relaxation times.
import * as T from 'three';
import {HEAD, U, Batch, MARKS} from './ydin.js';
import {net, vessels, TILE} from './hienorakenne.js';

// attenuation at 50 keV, 1/cm: mass attenuation coefficient worked out from the make-up of the tissues (ICRU-44) with the tables of Elam ym. 2002, times density
// luu, pehmyt, rasva, keuhko: NIST tables of the ICRU-44 tissues (cortical bone, soft tissue, adipose, inflated lung). ESTIMATES: hohka, kiille, hammas, the mix BG, the factors in matter()
const MU = {luu:.4242*1.92, pehmyt:.2264*1.06, rasva:.2123*.95, keuhko:.2270*.26, hohka:.286*1.18, kiille:.572*2.9, hammas:.477*2.14};
const BG = (MU.pehmyt + MU.rasva)/2; // what fills the skin between the parts: the volume left over is about half fat, half lean tissue (skin, blood, the muscle the model lacks)
/* Triangles that close the holes of a surface (the lips and the nostrils of the skin), so that a ray that goes in also comes out. x: Uint16, eight for each vertex, the place first; ix: triangles.
   An edge that is used only one way is on the rim of a hole. All the edges of one rim are tied to one of its points: the way through the body comes out right whatever the shape of the hole. */
export function seal(x, ix) {
  const n = x.length/8, at = new Uint32Array(n), seen = new Map(); for (let i = 0; i < n; i++) {const k = (x[i*8]*65536 + x[i*8+1])*65536 + x[i*8+2], o = seen.get(k); if (o === undefined) seen.set(k, i); at[i] = o ?? i;} // the same place can be in the list many times
  const E = new Map(); for (let i = 0; i < ix.length; i += 3) for (let j = 0; j < 3; j++) {const a = at[ix[i+j]], b = at[ix[i+(j+1)%3]]; if (a === b) continue; const k = Math.min(a, b)*n + Math.max(a, b), v = (E.get(k) || 0) + (a < b ? 1 : -1); if (v) E.set(k, v); else E.delete(k);}
  const up = new Map(), root = a => {while (up.has(a)) a = up.get(a); return a;}, out = []; for (const k of E.keys()) {const a = root(Math.floor(k/n)), b = root(k % n); if (a !== b) up.set(Math.max(a, b), Math.min(a, b));}
  for (const [k, v] of E) {const lo = Math.floor(k/n), hi = k % n, r = root(lo); if (lo === r || hi === r) continue; for (let i = Math.abs(v); i > 0; i--) out.push(r, ...v > 0 ? [hi, lo] : [lo, hi]);} return out;
}
// relaxation times at 3 T in ms (T1, T2) and share of protons. From papers: muscle, white and grey matter, spinal cord, nerve (optic nerve) Stanisz 2005; fat, marrow of the limbs, fluid, cartilage Gold 2004;
// liver, kidney cortex, spleen, pancreas, vertebral marrow de Bazelaire 2004. ESTIMATES: kudos, limakalvo, every share of protons, and the gains of SEQ and of fat in the fat-suppressed picture.
const TT = {lihas:[1412,50,.8], rasva:[371,133,1], ydin:[365,133,.95], neste:[3620,767,1], rusto:[1240,37,.75], kudos:[1100,45,.8], nikama:[586,49,.9], valkea:[1084,69,.7], harmaa:[1820,99,.8], selkaydin:[993,78,.75], maksa:[809,34,.8], munuainen:[1142,76,.85], perna:[1328,61,.85], haima:[725,43,.8], hermo:[1083,78,.75], limakalvo:[1200,55,.8]};
const sig = ([a, b, p], TR, TE) => p*(1 - Math.exp(-TR/a))*Math.exp(-TE/b), SEQ = {t1:k => sig(TT[k], 600, 12)*1.75, fs:k => k === 'rasva' || k === 'ydin' ? .055 : sig(TT[k], 4000, 45)*1.35};
const LONG = {femur:[.62,1], tibia:[.52,1], humerus:[.40,1], radius:[.27,1], ulna:[.28,1], fibula:[.25,1], metacarpal:[.16,1], metatarsal:[.17,1], phalanx:[.10,1], clavicle:[.2,.8]}; // thickness of the hard wall in the middle of the shaft, cm
const RAD = {femur:1.24, tibia:1.03, humerus:1.05, radius:.67, ulna:.57, fibula:.6, metacarpal:.44, metatarsal:.39, phalanx:.4, clavicle:.54}; // radius of the shaft half way along, cm, measured from the meshes
const SKIP = /capsule|membrane|bursa|ear$|hair|brow|fascia|kapseli|kalvo$|Verkkokalvo|Kovakalvo/i;

function matter(p) { // [extra attenuation, wall thickness, how hollow, how round the surface is (radius, cm)], [T1, fluid-weighted, bone, 0]
  const e = p.en || '', n = p.n, s = p.s; let mu = 0, t = 0, hol = 0, R = 1, k = 'kudos', bone = 0, dark = 0;
  if (p.kind === 4 || p.ham === undefined && SKIP.test(e) && s !== 'skin') return null;
  if (s === 'skin') return e === 'skin' ? [[BG, 0, 0, 1], [SEQ.t1('rasva'), SEQ.fs('rasva'), 0, 1]] : null;
  if (s === 'fat') return [[MU.rasva - BG, 0, 0, 1], [0, 0, 0, 0]]; // the skin is filled with a mean of fat and lean tissue and gives the signal of fat
  if (s === 'bone') {const L = Object.keys(LONG).find(q => e.includes(q) && !/condyle|head|patella/.test(e)); t = Math.min(L ? LONG[L][0] : /skull|frontal|parietal|occipital|temporal|mandible/.test(e) ? .16 : .07, p.wide*.03); hol = L ? LONG[L][1] : 0; R = L ? RAD[L] : /skull|frontal|parietal|occipital/.test(e) ? 2 : Math.min(1.2, Math.max(.2, p.wide*.6)); mu = MU.hohka; k = /vertebra$/.test(e) ? 'nikama' : 'ydin'; bone = 1;}
  else if (/^enamel/.test(e)) {mu = MU.kiille; dark = 1;} else if (/^dentine|^cementum/.test(e)) {mu = MU.hammas; dark = 1;} else if (/^dental pulp/.test(e)) k = 'limakalvo'; else if (/^periodontal/.test(e)) return null;
  else if (s === 'tooth') {mu = MU.hammas; t = .06; dark = 1;}
  else if (/lung/.test(e)) {mu = MU.keuhko; dark = .93;} else if (/^bronchus/.test(e)) {mu = BG - .03; dark = 1;} else if (/trachea|bronch|sinus$/.test(e) || /^Henkitorvi|keuhkoputk/i.test(n)) {mu = .02; dark = 1;}
  else if (s === 'muscle') {mu = MU.pehmyt; k = 'lihas';} else if (s === 'heart') {mu = /^wall/.test(e) ? BG + (MU.pehmyt - BG)*2.8 : MU.pehmyt; k = 'lihas';} /* the blood in the chambers, about 1.8 times the wall, has no surface of its own */ else if (/^Keuhko(valtimo |laskimo)/.test(n)) {mu = BG + (/^Keuhkov/.test(n) ? .11 : .16); dark = .9;} /* these take the place of air: 60 % of the arteries and 90 % of the veins is inside the lungs */ else if (s === 'artery' || s === 'vein') {mu = MU.pehmyt; dark = .9;}
  else if (s === 'cart') {mu = MU.pehmyt*1.03; if (/disc|Välilevy/i.test(e + n)) k = 'rusto'; else if (/menisc|kierukka/i.test(e + n)) dark = .95; else k = 'rusto';} else if (s === 'lig') {mu = MU.pehmyt; dark = .93;}
  else if (/ventricle$|aqueduct/.test(e) || /bladder$|eyeball|vitreous|Lasiainen/i.test(e + n)) {mu = MU.pehmyt; k = 'neste';}
  else if (/liver/.test(e)) {mu = MU.pehmyt*1.02; k = 'maksa';} else if (/kidney/.test(e)) {mu = MU.pehmyt; k = 'munuainen';} else if (/spleen/.test(e)) {mu = MU.pehmyt; k = 'perna';} else if (/pancrea/.test(e)) {mu = MU.pehmyt; k = 'haima';}
  else if (/spinal_cord/.test(p.id)) {mu = MU.pehmyt; k = 'selkaydin';} else if (/white matter|corpus callosum|fornix|commissure|capsule|stria|optic|pons|medulla|midbrain/.test(e)) {mu = MU.pehmyt; k = 'valkea';} else if (s === 'nerve') {mu = MU.pehmyt; k = 'harmaa';} else if (s === 'nervep') {mu = MU.pehmyt; k = 'hermo';}
  else if (s === 'digest') {mu = MU.pehmyt; k = 'limakalvo';} else mu = MU.pehmyt;
  /* The brain lies in the fluid that fills the skull (one closed volume), so its parts replace fluid and not fat, and the white matter of the cerebellum replaces its grey matter. */
  const wet = m => [[0, 0, 0, 1], [SEQ.t1(k)*m - SEQ.t1('neste'), SEQ.fs(k)*m - SEQ.fs('neste'), 0, 0]];
  if (p.id === 'aivoneste') return [[MU.pehmyt - BG, 0, 0, 1], [SEQ.t1('neste') - SEQ.t1('rasva'), SEQ.fs('neste') - SEQ.fs('rasva'), 0, 0]];
  if (p.id === 'kovakalvo') dark = .93; else if (p.id === 'falx' || /^tentorium/.test(e)) return wet(.07);
  else if (p.id === 'pikkuaivo_valkea') return [[0, 0, 0, 1], [SEQ.t1('valkea') - SEQ.t1('harmaa'), SEQ.fs('valkea') - SEQ.fs('harmaa'), 0, 0]];
  else if (s === 'nerve' && p.id !== 'spinal_cord' && !/optic nerve|spinal/.test(e)) return wet(1);
  const d = 1 - dark; return [[mu - BG, t, hol, R], [SEQ.t1(k)*d - SEQ.t1('rasva'), SEQ.fs(k)*d - SEQ.fs('rasva'), bone, 0]];
}

/* The strands of spongy bone in the X-ray (ESTIMATE: how strong they show, by the width of the bone): [strength, 1 = strands run up and down as in a vertebra, else along the bone, 0, 0] */
const grid = (p, m) => {const e = p.en || ''; return !m || p.s !== 'bone' ? [0, 0, 0, 0] : [(.012 + .055*Math.min(1.4, m[0][3]))*(/skull|frontal|parietal|occipital|temporal|mandible|maxilla/.test(e) ? .45 : 1), +/vertebra|sacrum|hip/.test(e), 0, 0];};

const FRAG = `
#ifndef SLICE
uniform highp sampler3D tNet;uniform float uNet,uFar;
#endif
centroid varying vec3 vRest,vW;varying float vPid;varying vec3 vNn;uniform highp sampler2D tP,tX;uniform float uSev,uTop;uniform vec4 uPl,uWk[${MARKS}],uWn[${MARKS}];
vec4 PF(int k){return texelFetch(tP,ivec2(k,int(vPid+.5)),0);}
float tri(float x){return abs(fract(x)-.5)-.25;}
void main(){
 int id=int(vPid+.5);vec4 a=texelFetch(tX,ivec2(0,id),0),b=texelFetch(tX,ivec2(1,id),0);if(b.w<-.5)discard;
 vec3 R=vW-cameraPosition;float L=length(R);vec3 D=R/L;float s=gl_FrontFacing?-1.:1.;
#ifdef SLICE
 float t=(uPl.w-dot(cameraPosition,uPl.xyz))/dot(D,uPl.xyz);if(t<=0.||L<t)discard;vec3 X=cameraPosition+D*t;vec4 v=b;
 if(uSev>0.)for(int i=0;i<${MARKS};i++){float r=uWk[i].w;if(r<=0.)continue;vec3 e=(X-uWk[i].xyz)*100.;float R1=length(e)/r,w=(1.-smoothstep(.35,1.25,R1))*uSev;bool own=PF(5).w>0.;float ty=uWn[i].w;
  if(own&&ty>999.){float g=mod(ty,100.)*.5+.6;w=max(w*.45,(1.-smoothstep(g,g+1.2,abs(dot(e,uWn[i].xyz))))*(1.-smoothstep(.7,1.,R1))*uSev);v.y=mix(v.y,.95,w);v.x=mix(v.x,-.45,w*.6);} // blood and fluid fill the tear
  else if(own&&b.z>.5){float f=ty>799.?(1.-smoothstep(.7,2.2,abs(dot(e,uWn[i].xyz))))*(1.-smoothstep(.8,1.,R1))*uSev:0.;v.y=mix(v.y,.55,w*.8)-f*.5;v.x=mix(v.x,-.55,w*.6);v.z=b.z;} // marrow swells round a break, the break itself is a dark line
  else if(own)v.y=mix(v.y,.75,w*.7);
  else if(b.w>.5)v.y=mix(v.y,.5,w*.5);}
 gl_FragColor=vec4(v.xyz,b.w)*s;
#else
 float q=dot(vW-(cameraPosition+D*dot(PCEN,D)),D)*10.,q1=q;if(uTop>0.){if(vW.y>uTop)discard;q=(L-(uTop-cameraPosition.y)/D.y)*10.;}float mu=a.x,cr=1.,cut=0.;
 vec4 ax=PF(3);float al=abs(dot(vRest-PF(4).xyz,ax.xyz))/max(ax.w,1.),sh=1.-smoothstep(.5,.86,al),th=mix(min(a.y,.09),a.y,a.z>.5?sh:1.);mu=mix(mu,-.012,a.z*sh*.9);
 if(uSev>0.&&PF(5).w>0.&&b.z>.5)for(int i=0;i<${MARKS};i++){float ty=uWn[i].w;if(uWk[i].w<=0.||ty<799.||ty>999.)continue;vec3 N=uWn[i].xyz,C=uWk[i].xyz;
  vec3 e=(cameraPosition+D*dot(C-cameraPosition,D)-C)*100.;float f=1.-smoothstep(.86,1.,length(e)/uWk[i].w);if(f<=0.)continue; // where the ray passes the break, the same for every surface on the ray
  float g=clamp(uWk[i].w/30.,.25,1.);vec3 A=normalize(cross(N,vec3(.31,.22,1.))),B=cross(N,A);vec2 u=vec2(dot(e,A),dot(e,B))/g;float jag=g*(tri(u.x*.071+u.y*.018)*11.+tri(u.x*.043-u.y*.088+.3)*9.+tri(u.x*.23+u.y*.19)*3.4);
  float c=dot(D,N);c=c<0.?min(c,-.08):max(c,.08);float q0=dot(PCEN-(C-cameraPosition),D)*100.,z=dot(e,N)+jag+c*(q1*10.+q0),bb=mod(ty,100.);
  if(ty>899.){float h=4.;cut-=.45*clamp(z,-h,h)/c*.1*f*uSev;} // crushed bone is denser
  else{float h=(.6+.09*bb)*uSev;cut+=clamp(z,-h,h)/c*.1*f;cr*=1.-(1.-smoothstep(h,h+.25,abs(z)))*f;}}
 float wall=0.;if(th>0.){float R=max(a.w,th*1.05),k=th*(2.*R-th)/(R*R),c=abs(dot(normalize(vNn),D));wall=(${MU.luu.toFixed(4)}-max(mu+${BG.toFixed(4)},0.))*R*(c-sqrt(max(0.,c*c-k)))*cr;if(dot(vNn,D)*s<0.)wall=-wall;if(a.w>1.9)wall*=smoothstep(.3,.8,abs(dot(normalize(vNn),normalize(vRest-vec3(0.,1563.5,84.6)))));} // how far the ray runs in the wall of a round shell: most a little inside the edge, nothing at the very edge. A sliver folded over against its own normal takes back what its neighbour adds twice. In the skull cap the faces of the sutures have no such wall
 float gr=0.;if(b.z>.5&&uFar>0.){vec4 h=texelFetch(tX,ivec2(2,id),0);h.x*=uFar;vec3 w=h.y>.5?vec3(0.,1.,0.):normalize(ax.xyz+1e-5),e=normalize(cross(w,abs(w.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.))),o=cross(w,e);
  gr=h.x*(texture(tNet,vec3(dot(vRest,e),dot(vRest,o),dot(vRest,w)*.42)/${TILE}.).r-uNet)*(1.-a.z*sh*.9)*smoothstep(.05,.45,abs(dot(normalize(vNn),D)))*cr;} // the net shows where the ray enters and leaves the spongy bone, not in the hollow of a shaft. Its mean is nought
 gl_FragColor=vec4(gr+s*mu*q-s*(mu+${(BG-.025).toFixed(4)})*cut+wall,0.,0.,b.w*s*q);
#endif
}`;

export class Kuvaus {
  constructor(core) {
    this.core = core; const P = core.P, N = P.length, d = new Float32Array(N*3*4); P.forEach((p, i) => {const m = matter(p); d.set(m ? [...m[0], ...m[1], ...grid(p, m)] : [0,0,0,0, 0,0,0,-1, 0,0,0,0], i*12); p.xr = !!m;});
    this.tx = new T.DataTexture(d, 3, N, T.RGBAFormat, T.FloatType); const web = net(); this.tx.needsUpdate = true; const gl = core.gl, fl = gl.extensions.has('EXT_float_blend') && gl.extensions.has('EXT_color_buffer_float'); this.type = fl ? T.FloatType : T.HalfFloatType;
    this.un = {tX:{value:this.tx}, tNet:{value:web.t}, uNet:{value:web.mean}, uFar:{value:1}, uWk:{value:Array.from({length:MARKS}, () => new T.Vector4())}, uWn:{value:Array.from({length:MARKS}, () => new T.Vector4())}, uTop:{value:0}, uDrop:{value:new T.Vector4(-1, -1, -1, -1)}, uHub:{value:[new T.Vector3(), new T.Vector3()]}}; this.away = '';
    const mat = slice => new T.ShaderMaterial({uniforms:{...U, ...this.un}, side:T.DoubleSide, transparent:true, depthTest:false, depthWrite:false, blending:T.CustomBlending, blendEquation:T.AddEquation, blendSrc:T.OneFactor, blendDst:T.OneFactor, defines:slice ? {SLICE:1} : {},
      vertexShader:HEAD + '\nvarying vec3 vNn;flat varying vec3 vCen;uniform vec4 uDrop;uniform vec3 uHub[2];uniform highp sampler2D tX;void main(){float g=bi.x;if(g>67.5)g=30.;bool A=g>uDrop.x&&g<uDrop.y,B=g>uDrop.z&&g<uDrop.w;vec3 p,n;body(p,n);vNn=n;if((A||B)&&texelFetch(tX,ivec2(1,int(pid.x+.5)),0).w>.5){p=A?uHub[0]:uHub[1];vW=p;} /* the skin of a limb that is held away is drawn in to its joint: the skin stays closed, so the way of every ray through the body is still right and nothing is torn */ vec3 c=PT(4).xyz*.01;vCen=c-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}'.replace('flat varying vec3 vCen;', 'varying vec3 vCen;'), fragmentShader:'varying vec3 vCen;\n#define PCEN vCen\n' + FRAG});
    this.b = new Batch(core.geo, mat(0), N); this.mx = this.b.material; this.ms = mat(1); this.sc = new T.Scene(); this.sc.add(this.b); this.closed = null;
    this.post = new T.ShaderMaterial({depthTest:false, depthWrite:false, blending:T.NoBlending, uniforms:{a:{value:null}, bl:{value:null}, eq:{value:0}, w:{value:new T.Vector4(0, 2, 0, 0)}, px:{value:new T.Vector2()}, m:{value:0}, cx:{value:1}, seed:{value:0}}, vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader:`
      varying vec2 u;uniform sampler2D a,bl;uniform float eq;uniform vec4 w;uniform vec2 px;uniform float m,cx,seed;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float gn(vec2 p){return h(p)+h(p+17.3)+h(p+41.7)-1.5;}
      vec4 g(vec2 o){return texture2D(a,u+o*px);}
      void main(){vec4 c=g(vec2(0.))*.4+(g(vec2(1.,0.))+g(vec2(-1.,0.))+g(vec2(0.,1.))+g(vec2(0.,-1.)))*.15;
       if(m>4.5){vec4 s=vec4(0.);vec4 o=texture2D(a,u);float lv=log(max(o.r/max(o.a,1e-3),.05));for(int i=-4;i<=4;i++)for(int j=-4;j<=4;j++){vec4 q=texture2D(a,u+vec2(float(i),float(j))*px*1.5);float e=o.a>.02&&q.a>.001?log(max(q.r/q.a,.05))-lv:0.;s+=q*exp(-float(i*i+j*j)*.09-e*e);}gl_FragColor=s;return;} // neighbours of a very different thickness count little: the hip does not set the level of the hand beside it
       if(m>3.5){vec4 s=vec4(0.);for(int i=0;i<8;i++)for(int j=0;j<8;j++){vec4 q=texture2D(a,u+(vec2(float(i),float(j))/7.-.5)*px);float k=smoothstep(.05,.5,q.a);s+=vec4(max(q.r,0.)*k,0.,0.,k);}gl_FragColor=s/64.;return;}
       if(m<.5){if(c.a<.04){gl_FragColor=vec4(0.,0.,0.,1.);return;} /* bare film: nothing to work out */vec4 s=vec4(0.);float lo=c.a;for(int i=0;i<5;i++){float t=float(i)*1.2566;vec4 q=g(vec2(cos(t),sin(t))*cx);s+=q;lo=min(lo,q.a);}c.r+=.75*(c.r-s.r*.2)*smoothstep(.2,1.5,lo);} // a thin hard edge stands out, and the mean of the neighbourhood stays
       if(eq>0.){vec4 b=texture2D(bl,u);c.r=max(c.r,0.)/pow(max(b.r/max(b.a,1e-3),.15),eq);} // thick and thin places are evened out, as digital X-ray machines do
       if(m>2.5){float v=clamp((c.r+3.)/12.,0.,1.)*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),c.a>.4?1.:0.,1.);return;}
       float v;if(m<.5){v=pow(clamp((c.r-w.x)/max(w.y-w.x,.05),0.,1.4),1.15);if(v>.72)v=.72+.2*(1.-exp(-(v-.72)/.2));float in_=smoothstep(.05,.5,c.a);vec2 f=gl_FragCoord.xy+seed;v=mix(0.,v,in_)+(gn(f)*.014+gn(floor(f/max(1.,cx*.45)))*.014)*in_*(.6+.6*v);} // grain, also in lumps, so that it shows on a sharp screen as well
       else{float body=clamp(c.a,0.,1.),bo=c.b,ed=1.;if(bo>.4)for(int i=0;i<8;i++){float t=float(i)*.785;ed=min(ed,g(vec2(cos(t),sin(t))*cx).b);}v=(m<1.5?c.r:c.g);v=mix(v,.03,smoothstep(.75,.25,ed)*smoothstep(.4,.6,bo));v=max(v,.012)*body;
        v+=gn(gl_FragCoord.xy+seed)*(.022*body+.008);v=pow(clamp(v,0.,1.),.82);}
       gl_FragColor=vec4(vec3(v)*vec3(.985,1.,1.01),1.);}`});
    this.gas(mat); this.veins = []; setTimeout(() => this.lungs(d), 60); /* after the first picture */ this.q = new T.Scene(); const f = new T.Mesh(new T.PlaneGeometry(2, 2), this.post); f.frustumCulled = false; this.q.add(f); this.qc = new T.Camera(); this.lo = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, {depthBuffer:false, type:T.HalfFloatType})); this.small = new T.WebGLRenderTarget(48, 48, {depthBuffer:false}); this.px = new Uint8Array(48*48*4); this.at = 0;
  }
  marks(L) {this.un.uWk.value.forEach((v, i) => {const m = L[i]; if (!m) {v.set(0,0,0,0); return;} v.set(m.at.x, m.at.y, m.at.z, m.r); this.un.uWn.value[i].set(m.n.x, m.n.y, m.n.z, m.ty);});}
  // what is held out of the way while the picture is taken: the arms, or the other leg. mark: where the picture is aimed
  aside(at, side, foot) {this.foot = foot && at && at.y < 1.6 ? at.x > 0 ? 58.5 : 32.5 : 0; if (this.foot) {this.arms = this.leg = this.only = 0; this.un.uDrop.value.set(-1, -1, -1, -1); this.un.uTop.value = .95; return;} this.un.uTop.value = 0; const arms = at && at.y < 13 && Math.abs(at.x) < 1.5, leg = side && at && at.y < 8.2 ? Math.sign(at.x) : 0; this.arms = arms; this.leg = leg; this.un.uDrop.value.set(arms ? 10.5 : -1, arms ? 29.5 : -1, arms ? 36.5 : -1, arms ? 55.5 : -1); this.only = at && !arms && at.y < 12.3 && Math.abs(at.x) > 1.9 ? Math.sign(at.x) : 0; if (this.only) this.un.uDrop.value.set(...(this.only > 0 ? [-1, 36.5, 55.5, 99] : [-1, 10.5, 29.5, 99])); if (leg) this.un.uDrop.value.set(...(leg > 0 ? [29.5, 34.5] : [55.5, 67.5]), arms ? 10.5 : -1, arms ? 29.5 : -1);}
  // the joints the skin of the held limbs is drawn in to, in the present pose
  hubs() {const J = (n, x) => {const v = n === 'arm' ? new T.Vector3(1.6309*x, 13.2482, .719) : new T.Vector3(.7858*x, 8.1689, .9391); return this.core.posed ? this.core.xf(n === 'arm' ? (x < 0 ? 11 : 37) : x < 0 ? 30 : 56, v) : v;}, [a, b] = this.un.uHub.value; if (this.only) {a.copy(J('arm', this.only)); b.copy(a);} else {a.copy(this.leg ? J('leg', -this.leg) : J('arm', -1)); b.copy(J('arm', this.leg ? -1 : 1));}}
  gone(p) {const g = p.dom > 67.5 ? 30 : p.dom; /* the helper bones of the right thigh and knee go with the thigh */ if (this.foot) return p.en !== 'skin' && (g < this.foot - 2 || g > this.foot + 2); if (this.only && p.en !== 'skin') return this.only > 0 ? g < 36.5 || g > 55.5 : g < 10.5 || g > 29.5; return this.arms && (g > 10.5 && g < 29.5 || g > 36.5 && g < 55.5) || this.leg > 0 && g > 29.5 && g < 34.5 || this.leg < 0 && g > 55.5;}
  // gas in the stomach and bowel (mallinnettu, data/suolikaasu.json): closed bubbles inside the organ meshes that take the tissue away again. Each moves with its organ
  gas(mat) {
    this.bubbles = []; fetch('data/suolikaasu.json').then(r => r.json()).then(j => {const c = this.core, bytes = s => Uint8Array.from(atob(s), q => q.charCodeAt(0)), src = [mat(0), mat(1)];
      const make = hollow => src.map((m, slice) => {const g = m.clone(); g.uniforms = m.uniforms; const k = hollow ? 'rasva' : 'limakalvo', a = sig(TT[k], 600, 12)*1.75, b = k === 'rasva' ? .055 : sig(TT[k], 4000, 45)*1.35, mu = hollow ? BG : MU.pehmyt; // in a hollow organ the gas takes away the filling of the body, in a solid one the organ's own tissue
        g.fragmentShader = g.fragmentShader.replace(/void main\(\)\{[\s\S]*$/, slice ? `void main(){vec3 R=vW-cameraPosition;float L=length(R);vec3 D=R/L;float s=gl_FrontFacing?-1.:1.,t=(uPl.w-dot(cameraPosition,uPl.xyz))/dot(D,uPl.xyz);if(t<=0.||L<t)discard;gl_FragColor=vec4(-${a.toFixed(5)},-${b.toFixed(5)},0.,0.)*s;}`
          : `void main(){vec3 R=vW-cameraPosition;float L=length(R);vec3 D=R/L;float s=gl_FrontFacing?-1.:1.;float q=dot(vW-(cameraPosition+D*dot(PCEN,D)),D)*10.;if(uTop>0.){if(vW.y>uTop)discard;q=(L-(uTop-cameraPosition.y)/D.y)*10.;}gl_FragColor=vec4(-s*${mu.toFixed(5)}*q,0.,0.,0.);}`); return g;}), mats = [make(false), make(true)];
      for (const o of j.osat) {const p = c.P.find(p => p.id === o.id); if (!p) continue; const v = new Int16Array(bytes(o.v).buffer), tri = new Uint16Array(bytes(o.f).buffer), w = bytes(o.w), n = v.length/3, pa = new Float32Array(n*4), bi = new Uint8Array(n*4), bw = new Uint8Array(n*4), g = new T.BufferGeometry();
        for (let i = 0; i < n; i++) {for (let k = 0; k < 3; k++) pa[i*4 + k] = (v[i*3 + k]*.1 - c.lo[k])/c.sc*65535; pa[i*4 + 3] = 65535; bi.set(w.subarray(i*8, i*8 + 4), i*4); bw.set(w.subarray(i*8 + 4, i*8 + 8), i*4);}
        for (const [k, a] of [['pa', pa], ['nt', new Uint8Array(n*4)], ['fb', new Uint8Array(n*4)], ['bi', bi], ['bw', bw]]) g.setAttribute(k, new T.BufferAttribute(a, 4)); g.setAttribute('pid', new T.BufferAttribute(new Uint16Array(n).fill(p.k), 1)); g.setIndex(new T.BufferAttribute(tri, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 8, 0), 50);
        const ms = mats[o.ontto], m = new T.Mesh(g, ms[0]); m.frustumCulled = m.matrixAutoUpdate = false; m.visible = false; this.sc.add(m); this.bubbles.push({p, m, ms});} c.dirty?.(); this.ready?.();}).catch(e => console.warn('suolikaasu', e));
  }
  // the vessels of the lungs, thicker towards the hilum. The lung meshes are thinned by as much, so that the lung as a whole weakens the rays as before
  lungs(d) {
    const c = this.core, D = (MU.pehmyt - MU.keuhko)*2.4 /* ESTIMATE: shown stronger than they are, as an X-ray machine brings out the lungs; the mean is kept all the same */, mat = new T.ShaderMaterial({uniforms:{...U, ...this.un}, side:T.FrontSide, transparent:true, depthTest:false, depthWrite:false, blending:T.CustomBlending, blendEquation:T.AddEquation, blendSrc:T.OneFactor, blendDst:T.OneFactor,
      vertexShader:HEAD + '\nattribute float rv;varying float vR;varying vec3 vNn;void main(){vec3 p,n;body(p,n);vNn=n;vR=rv;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader:`varying float vR;varying vec3 vNn,vW;uniform float uTop;void main(){if(uTop>0.&&vW.y>uTop)discard;gl_FragColor=vec4(${(D*.2).toFixed(5)}*vR*abs(dot(normalize(vNn),normalize(vW-cameraPosition))),0.,0.,0.);}`}); // the way of the ray through a round vessel
    for (const [side, hilum, seed] of [['right', [-34, -86, 1278], 5], ['left', [44, -92, 1274], 9]]) {const L = c.P.filter(p => p.m && /lobe of (right |left )?lung/.test(p.en || '') && (p.rc.x < 0) === (side === 'right')); if (!L.length) continue;
      try {const v = vessels(c, L, hilum, seed, D, mat); if (!v) continue; for (const p of L) d[p.k*12] -= v.less; this.tx.needsUpdate = true; this.sc.add(v.m); this.veins.push({m:v.m, L, share:v.share, root:v.root});} catch (e) {console.warn('keuhkosuonet', e);}} this.ready?.();
  }
  // the skin as one closed body
  skin(p) {
    if (this.closed) return this.closed; const c0 = this.core, own = c0.skin; if (this.closed === 0) return null; this.closed = 0;
    const g0 = c0.c, get = (b, at, a) => {g0.bindBuffer(g0.COPY_READ_BUFFER, b); g0.getBufferSubData(g0.COPY_READ_BUFFER, at, a); g0.bindBuffer(g0.COPY_READ_BUFFER, null); return a;}; // read back once from the graphics memory
    let src = own?.k === p.k && own.ix || null; if (!src) {if (p.f !== p.fine || p.i0 === p.i1) return null; src = get(c0.b.ix, p.i0*4, new Uint32Array(p.fine)).map(i => i - p.v0);}
    const c = seal(get(c0.b.v, p.v0*16, new Uint16Array(p.v*8)), src), ix = new Uint32Array(src.length + c.length); ix.set(src); ix.set(c, src.length); for (let i = 0; i < ix.length; i++) ix[i] += p.v0;
    const g = new T.BufferGeometry(); for (const k in this.core.geo.attributes) g.setAttribute(k, this.core.geo.attributes[k]); g.setIndex(new T.BufferAttribute(ix, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 8, 0), 50);
    const m = this.closed = new T.Mesh(g, this.mx); m.frustumCulled = m.matrixAutoUpdate = false; this.sc.add(m); return m;
  }
  render(cam, mode, hidden) { // mode: rontgen, t1, fs
    this.hubs(); const gl = this.core.gl, size = gl.getDrawingBufferSize(new T.Vector2()), slice = mode !== 'rontgen'; if (!this.rt || this.rt.width !== size.x || this.rt.height !== size.y) {this.rt?.dispose(); this.rt = new T.WebGLRenderTarget(size.x, size.y, {type:this.type, depthBuffer:false, minFilter:T.NearestFilter, magFilter:T.NearestFilter});}
    const B = this.b; B.material = slice ? this.ms : this.mx; B._multiDrawCount = 0; if (this.closed) this.closed.visible = false; const drawn = new Set(); U.uRest.value = this.core.posed ? 0 : 1; const f = new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), b = new T.Box3(), k = innerHeight*gl.getPixelRatio()/(2*Math.tan(cam.fov*Math.PI/360)), tooth = new Set(this.core.P.filter(p => p.ham !== undefined).map(p => p.ham));
    for (const p of this.core.P) {if (!p.m || !p.xr || hidden.has(p.k) || tooth.has(p.k) || this.gone(p)) continue; b.copy(p.box).translate(p.off); if (!f.intersectsBox(b)) continue; if (p.en === 'skin') {const m = this.skin(p); if (m) {m.visible = true; m.material = B.material; continue;}} const r = b.min.distanceTo(b.max)*.5, d = Math.max(.05, b.getCenter(new T.Vector3()).distanceTo(cam.position) - r*.6); B.add(p, r*k/d*Math.sqrt(9e3/p.f) < 140); drawn.add(p);}
    for (const g of this.veins) g.m.visible = !slice && g.L.some(p => drawn.has(p));
    this.un.uFar.value = T.MathUtils.smoothstep(k/Math.max(.1, Math.hypot(cam.position.x, cam.position.z))*.01, .9, 1.5); // dots to a millimetre: from afar the net could not be told apart, and is not worked out at all
    for (const g of this.bubbles) {g.m.visible = drawn.has(g.p); g.m.material = g.ms[+slice];}
    const c0 = gl.getClearColor(new T.Color()), a0 = gl.getClearAlpha(), tm = gl.toneMapping, sm = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; gl.toneMapping = T.NoToneMapping; gl.setClearColor(0, 0); gl.setRenderTarget(this.rt); gl.clear(); gl.render(this.sc, cam);
    const u = this.post.uniforms; u.a.value = this.rt.texture; u.px.value.set(1/size.x, 1/size.y); u.seed.value = 0; u.eq.value = 0;
    u.bl.value = null; /* a texture must not be read while it is drawn to: with last picture's still bound the driver dropped the pass and nothing was evened out */
    if (!slice) {const w = Math.ceil(size.x/size.y*48), h = 48; for (const l of this.lo) if (l.width !== w) l.setSize(w, h); u.m.value = 4; u.px.value.set(1/w, 1/h); gl.setRenderTarget(this.lo[0]); gl.render(this.q, this.qc); u.a.value = this.lo[0].texture; u.m.value = 5; gl.setRenderTarget(this.lo[1]); gl.render(this.q, this.qc); u.a.value = this.rt.texture; u.px.value.set(1/size.x, 1/size.y); u.bl.value = this.lo[1].texture; u.eq.value = .9;}
    if (!slice && performance.now() - this.at > 300) { // exposure: from the thinnest to the thickest place in the picture
      this.at = performance.now(); u.m.value = 3; gl.setRenderTarget(this.small); gl.render(this.q, this.qc); gl.readRenderTargetPixels(this.small, 0, 0, 48, 48, this.px); const v = []; for (let i = 0; i < this.px.length; i += 4) if (this.px[i+2] > 128) v.push((this.px[i] + this.px[i+1]/255)/255*12 - 3);
      if (v.length > 20) {v.sort((x, y) => x - y); const a = v[v.length*.02|0], b = Math.max(v[Math.min(v.length - 1, v.length*.995|0)], a + .4), o = u.w.value, k = o.z && this.at - o.z < 1500 ? .5 : 1; o.set(o.x + (a - o.x)*k, o.y + (b - o.y)*k, this.at, 0);} }
    u.m.value = slice ? mode === 't1' ? 1 : 2 : 0; u.cx.value = slice ? Math.max(1.2, k/cam.position.distanceTo(this.at3 || cam.position)*.012 || 1.2) : Math.max(2, size.y/360); gl.setRenderTarget(null); gl.render(this.q, this.qc); gl.setClearColor(c0, a0); gl.toneMapping = tm; gl.shadowMap.autoUpdate = sm;
  }
}

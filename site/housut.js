// Training shorts of the movement tab, and the flank under the lifted arm. The shorts are not a part of the body: no name, cannot be touched, not counted. The cloth (data/housut.muoto.json) moves with the same bones and body shape as the skin,
// and the skin and the hairs under it are not drawn (uHou in ydin.js), so nothing can come through.
import {whole} from './muoto.js';
import * as T from 'three';
import {HEAD, INSAT, U, vert} from './ydin.js';
import {POISSA} from './ihoalueet.js';

let made = null;
export const wear = core => made ||= sew(core).catch(e => {made = null; throw e;}); // fetched once, the first time the shorts are needed; a failed fetch can be tried again
async function sew(core) {
  const b = await whole('data/housut.bin'), [n, m] = new Uint32Array(b, 0, 2), skin = core.P.find(p => p.en === 'skin');
  // The flank under the arm: in the still body the skins of arm and trunk run through each other there. While the body moves, those vertices lie on a smooth flank instead.
  const at = 8 + n*24 + m*2 + (m & 1)*2, q = new Uint32Array(b, at, 1)[0], who = new Uint32Array(b, at + 4, q), row = new Uint8Array(b, at + 4 + q*4, q*16), c = core.c, still = new Uint8Array(skin.v*16);
  c.bindBuffer(c.COPY_READ_BUFFER, core.b.v); c.getBufferSubData(c.COPY_READ_BUFFER, skin.v0*16, still); c.bindBuffer(c.COPY_READ_BUFFER, null); const moving = still.slice(); who.forEach((v, i) => moving.set(row.subarray(i*16, i*16 + 16), v*16));
  const g = new T.BufferGeometry(), v16 = new T.InterleavedBuffer(new Uint16Array(b, 8, n*8), 8), v8 = new T.InterleavedBuffer(new Uint8Array(b, 8, n*16), 16), w = new T.InterleavedBuffer(new Uint8Array(b, 8 + n*16, n*8), 8);
  for (const [k, d, o] of [['pa', v16, 0], ['nt', v8, 8], ['fb', v8, 12], ['bi', w, 0], ['bw', w, 4]]) g.setAttribute(k, new T.InterleavedBufferAttribute(d, 4, o));
  g.setAttribute('pid', new T.BufferAttribute(new Uint16Array(n).fill(skin.k), 1)); g.setIndex(new T.BufferAttribute(new Uint16Array(b, 8 + n*24, m), 1));
  // the body composition is measured on the skin, whose field changes abruptly round the groin: there the cloth takes the mean of its surroundings, or two dents show on a heavy body
  const even = s => {const i = s.lastIndexOf('void body('); return s.slice(0, i) + `vec4 kehv(vec3 q,float s){float r=24.*(1.-smoothstep(60.,110.,abs(q.x)))*(1.-smoothstep(810.,880.,q.y))*smoothstep(600.,680.,q.y)*smoothstep(40.,90.,q.z);vec4 a=keh(q,s);if(r<.5)return a;
  for(int i=0;i<12;i++){float t=float(i)*.5236;a+=keh(q+vec3(cos(t),sin(t),0.)*r*(i%2==0?1.:.5),s);}return a/13.;}\n` + s.slice(i).replaceAll('keh(', 'kehv(');};
  const own = s => even(s).replace('if(sk&&uAn.y>0.', 'if(false&&uAn.y>0.').replaceAll('lie(p,n,q,th);', '').replace('127.*uAge2.y*ageF(q);', '127.*uAge2.y*ageF(q)+n*3.*max(uAgeW.x,min(uAgeW.y,1.));').replace('p+=n*relief(q,limb());', '{float lw=min(uRel.x*1.5,1.);p+=n*(relief(q,limb())+1.5*lw*smoothstep(895.,940.,q.y));p.y=mix(p.y,q.y,lw*smoothstep(870.,930.,q.y));}'), /* lie() turns the outer genitals of a seated body, and cut a step and a hollow into the cloth; an aged belly needs 3 mm more room; the waistband of a lean man stays level when the flanks above it lose their fat */ gone = 'if(insat(vW)||poissa(vRest,vKas,uAlu.x,uAlu.z)||uCut>.5&&dot(vW,uPl.xyz)>uPl.w||uDis[0]>0.&&vRest.y/1685.>1.25-uDis[0]*1.5)discard;'; // cut and faded in with the skin
  const VARY = 'varying float vKas;centroid varying vec3 vRest,vW;centroid varying vec4 vAF;uniform float uCut,uDis[16];uniform vec4 uPl;uniform vec2 uRaj;uniform highp sampler3D tN;\n' + INSAT + POISSA;
  const mat = new T.MeshStandardMaterial({roughness:.92, metalness:0, side:T.DoubleSide}); mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U); s.vertexShader = '#define VAATE\n' + own(vert(s.vertexShader)); // VAATE: in a cut the cloth is drawn a little nearer, so that a bent muscle does not show through it
    s.fragmentShader = (VARY + `float vn(vec3 x){vec3 i=floor(x),f=x-i;return texture(tN,(i+f*f*(3.-2.*f)+.5)/64.).r;}
float fold(vec3 p,float e){ // height of the cloth in mm: long soft folds that run out from the groin and down the legs, gathers under the waistband
  float s=p.x<0.?-1.:1.;vec2 d=vec2(abs(p.x)-20.,p.y-745.);float r=length(d),a=atan(d.y,d.x),leg=smoothstep(790.,700.,p.y);
  float h=(vn(vec3(a*3.4+s*5.,r*.012,p.z*.016+s*3.))-.5)*3.2*smoothstep(12.,60.,r)*(1.-.65*leg);
  h+=(vn(vec3(p.x*.040,p.y*.011,p.z*.040)+s*7.)-.5)*3.6*leg;h+=(vn(p*vec3(.10,.018,.10)+31.)-.5)*1.1*smoothstep(26.,40.,e)*(1.-smoothstep(60.,130.,e))*smoothstep(850.,885.,p.y);
  return h*.7*smoothstep(4.,34.,e)*smoothstep(3.,mix(14.,40.,smoothstep(690.,740.,p.y)),abs(p.x));}\n` + s.fragmentShader).replace('#include <clipping_planes_fragment>', gone)
      .replace('#include <color_fragment>', `float e=vAF.z*85.,band=step(850.,vRest.y);vec3 c=vec3(.0125,.0140,.0175);float px=max(length(fwidth(vRest)),.02);
        c*=.86+.28*vn(vRest*.05)+.16*(vn(vRest*1.3)-.5)*(1.-smoothstep(.3,1.2,px));
        float cu=mix(17.,29.,band),li=(1.-smoothstep(.5,.5+max(px,.35),abs(e-cu)))*min(1.,1.2/max(px,.4));c*=1.-.45*li; // stitches of the hem and the lower edge of the waistband
        if(!gl_FrontFacing)c*=.55;diffuseColor.rgb=c;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {float h=fold(vRest,e)+.5*smoothstep(cu+1.2,cu-1.2,e)+(band>.5?.22*sin(atan(vRest.x,vRest.z-60.)*190.)*smoothstep(29.,26.,e)*(1.-smoothstep(.4,1.4,px)):0.);
         vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);vec3 gr=sign(dt)*.01*(dFdx(h)*r1+dFdy(h)*r2);float mg=length(gr)/max(abs(dt),1e-12);gr*=1./(1.+mg*.7);vec3 nn=abs(dt)*normal-gr;float nl=dot(nn,nn);if(nl>1e-30)normal=nn/sqrt(nl);}`)
      .replace('#include <opaque_fragment>', `{float f=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),2.5);outgoingLight+=vec3(.010,.0115,.014)*f*2.;} // the nap of the cloth catches light at the edges
        #include <opaque_fragment>`);
  }; mat.customProgramCacheKey = () => 'housut';
  const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = true; mesh.visible = false;
  const dm = mesh.customDepthMaterial = new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking, side:T.DoubleSide}); dm.onBeforeCompile = s => {Object.assign(s.uniforms, U); s.vertexShader = own(vert(s.vertexShader)); s.fragmentShader = VARY + s.fragmentShader.replace('#include <clipping_planes_fragment>', gone);}; dm.customProgramCacheKey = () => 'housut-varjo';
  const veil = new T.Mesh(g, new T.ShaderMaterial({uniforms:{...U}, side:T.DoubleSide, blending:T.NoBlending, vertexShader:own(HEAD) + '\nvoid main(){vec3 p,n;body(p,n);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader:'void main(){gl_FragColor=vec4(0.);}'})); veil.frustumCulled = false; veil.matrixAutoUpdate = false; veil.visible = false; // a tap on the cloth finds nothing
  core.scene.add(mesh); core.pickS.add(veil);
  return core.shorts = {on:false, set(on) {this.on = mesh.visible = veil.visible = on; core.send(core.b.v, skin.v0*16, on ? moving : still);}};
}

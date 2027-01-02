// Ihmiskehon atlas: viewer. Data: data/osat.json (manifest) + data/*.muoto.json (meshopt-packed meshes, see muoto.js).
import * as T from 'three';
import {tree, theme} from './puu.js';
import {all as allAreas, sort as sortAreas} from './alueet.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {alike, hide, Core, U, LOOKS} from './ydin.js';
import {ALUEET, KAIKKI, LANTIO, PAA, RIVIT, alue, maski, ulottuu} from './ihoalueet.js';
import {start as features} from './toiminnot.js';
import {ALT, SKIP, PAIN, NEAR, LAY, SYN, forms, meant, slips, mend} from './haku.js';
import {next, open as fetched, shape, keep, whole} from './muoto.js';
import * as nainen from './nainen.js';
import * as about from './tietoa.js';
import {around} from './ymparisto.js';
import {sharing} from './jaa.js';
import {blurring} from './sumennus.js';
import {mobile} from './mobiili.js';
import {presses} from './paina.js';
import {crashed, fine, level} from './kevyt.js';
import {drift, lapse, MODES, meter, pacer, probe, strength} from './tahti.js';

const $ = i => document.getElementById(i), html = document.createElement.bind(document);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const hot = window.claude?.hot;

/* ---------- tissue looks ---------- */
// a, b: two colours mixed by noise. kind picks the procedural surface in the shader.
const LOOK = {
  bone:   {a:'#e6dac3', b:'#cfbc9c', r:.58, cc:.16, kind:0},
  tooth:  {a:'#efe8d8', b:'#dfd2b6', r:.24, cc:.8,  kind:0},
  cart:   {a:'#d9e0dc', b:'#bccac9', r:.34, cc:.5,  kind:0},
  lig:    {a:'#e9e1cf', b:'#cfc2a6', r:.42, cc:.35, kind:1},
  muscle: {a:'#8f392f', b:'#57201b', r:.48, cc:.34, kind:1},
  heart:  {a:'#8c362c', b:'#642019', r:.38, cc:.6,  kind:2},
  artery: {a:'#b83a30', b:'#93241f', r:.36, cc:.55, kind:0},
  vein:   {a:'#4c6396', b:'#354773', r:.34, cc:.55, kind:0},
  nerve:  {a:'#dcb9ab', b:'#c39a8d', r:.4,  cc:.5,  kind:2},
  nervep: {a:'#e8d08a', b:'#cfae5c', r:.42, cc:.35, kind:0},
  sense:  {a:'#e9c4ae', b:'#d6a38c', r:.4,  cc:.4,  kind:0},
  resp:   {a:'#d49a92', b:'#b27672', r:.42, cc:.45, kind:2},
  digest: {a:'#d58f78', b:'#b9685a', r:.34, cc:.6,  kind:2},
  uro:    {a:'#c98a74', b:'#a9604f', r:.36, cc:.55, kind:2},
  endo:   {a:'#d9a262', b:'#b97a3e', r:.4,  cc:.45, kind:2},
  lymf:   {a:'#9fb86a', b:'#7c954c', r:.42, cc:.4,  kind:0},
  skin:   {a:'#d0a187', b:'#b77f65', r:.52, cc:.12, kind:3},
};
// surface type for the shader: [test, type, bump strength, subsurface softness]; first match wins
const SURF = [[/^Kieli$/,21,.55,.75],[/articular cartilage/,8,.10,.9],[/^glans penis|corpus (spongiosum|cavernosum) of penis/,20,.45,.6],[/^dental pulp/,16,0,.6],[/^periodontal lig/,17,.5,.5],[/^cementum of/,18,.12,.55],[/^(enamel|dentine) of/,19,.05,.8],[/^Sarveiskalvo/,12,0,0],[/^Värikalvo/,10,0,0],[/^Kovakalvo \(silmä/,11,0,.6],[/liver|spleen|kidney|gallbladder|adrenal/,1,.16,.35],[/lung/,3,.35,.7],[/papillary muscle/,5.5,.5,.45] /* between the kinds 5 and 6: as the heart, without the fat of its outer surface */,
  [/gyrus|gyri|lobule|cuneus|insula|pole of|cerebell|cortex|operculum/,2,.35,.9],[/stomach|colon|intestine|duoden|jejun|ileum|appendix|rectum|anal canal|esoph|pharynx|laryngeal mucosa|bladder|mesent/,4,.45,.8],[/labial|gingiva|^ear$|auricle/,13,.35,1]];
const SURFS = {bone:[6,.8,.25], tooth:[7,.05,.7], cart:[8,.35,.8], artery:[9,.45,.4], vein:[9,.45,.4], nervep:[13,.5,.6], lymf:[9,.35,.6], heart:[5,.5,.45], muscle:[0,1,.35], lig:[0,1,.6], skin:[0,1,1], nerve:[0,.4,.8]};
// organs that need their own colour, matched on the English source name
const OWN = [[/articular cartilage/,'#dfeaee','#c9d9e0'],[/auricle/,'#d9a184','#c98d72'],[/^enamel of/,'#f1f1ec','#e2e3dd'],[/^dentine of/,'#e8c987','#d6b06a'],[/^dental pulp/,'#c5423c','#9c2c2a'],[/^cementum of/,'#bf9f72','#a78558'],[/^periodontal lig/,'#d98a86','#bd6e6c'],[/auditory canal/,'#d9ab93','#c08a72'],[/tympanic membrane/,'#eadfd6','#cfbdb0'],[/malleus/,'#efe4cc','#d8c49c'],[/incus/,'#e2cfa8','#c6ac7c'],[/stapes/,'#f3ead9','#dcc9a5'],[/vestibule of inner/,'#8fb9ae','#6d9a90'],[/anterior semicirc/,'#6fa6c9','#4d84aa'],[/lateral semicirc/,'#87b7c4','#6296a5'],[/posterior semicirc/,'#6a8fc0','#4a6e9e'],[/scala vestibuli/,'#7aa7b8','#588798'],[/scala tympani/,'#c99a63','#a87842'],
  [/liver/,'#74332a','#54211b'],[/gallbladder/,'#5f8a3a','#41652a'],[/kidney/,'#84453a','#643027'],[/spleen/,'#643341','#48202c'],
  [/pancrea/,'#e0b27c','#c78f58'],[/stomach|esoph|pharynx|laryngeal mucosa/,'#d99a88','#bf7366'],[/colon|appendix|rectum|anal canal/,'#c9927a','#a96b58'],[/taenia/,'#ecd3bd','#d8b79d'],
  [/bronchus|trachea/,'#dccfc0','#b9a690'],[/labial/,'#b8786a','#a5645a'],[/gingiva/,'#cf8a83','#b5706b'],[/bladder/,'#d8a58c','#be8069'],
  [/^Sarveiskalvo/,'#dfeef2','#c9dfe6'],[/^Värikalvo/,'#4a6f86','#23414f'],[/^Mykiö/,'#e8f2f4','#cfe0e6'],[/^Kovakalvo \(silmä/,'#e8e2d8','#d9cfc2'],[/^lacrimal caruncle/,'#d08a7c','#b96a5e'],[/^semilunar fold/,'#dba497','#c98378'],[/^Verkkokalvo/,'#c4573a','#9c3a26'],[/^Kieli$/,'#bd736a','#9c544e'],[/sylki|Kyynelrau/,'#dcae8e','#c08c6c'],[/kierukka|rustoreunus|^Kurkunkansi|^Rengasrusto|väliseinän/,'#d9e0dc','#bccac9'],[/kapseli|kalvo$/,'#ddd3c2','#bfae96'],
  [/^Keuhkovaltimo/,'#566ea6','#3e5383'],[/^Keuhkolaskimo/,'#b84238','#962c26'],[/^Porttila/,'#6b5d94','#504474'],[/^(?!.*(artery|vein|nerve|plexus)).*(testis|epidid|spermatic fascia|septum of scrotum|deep fascia of penis)/,'#e2cdb8','#cbab90'],[/dartos/,'#c98a78','#a96c5c'],[/foreskin/,'#cf9385','#b3766a'],[/eyeball/,'#f4f1ea','#e3dcd0'],[/hairs|eyebrows/,'#4a3222','#1d120c'],[/white matter|corpus callosum|fornix|commissure|capsule|stria|optic/,'#efe3d2','#d9c6b0'],
  [/^(?!.*papillary).*ventricle$|aqueduct|foramen|canal|fossa|cerebrospinal fluid/,'#7fb6c9','#5c96ad'],[/cranial dura mater/,'#a8806f','#8f6656'],[/dura mater|falx cerebri/,'#ddd2bf','#c2b49d'],[/caudate|putamen|pallidus|thalamus|amygdala|hippocamp|colliculus|geniculate/,'#b9777e','#96555f'],
  [/cerebellum/,'#cf9f8e','#b07c6d'],[/valve/,'#eed9c4','#d8b8a0'],[/pulmonary artery/,'#566ea6','#3e5383'],[/pulmonary vein/,'#b84238','#962c26'],[/diaphragm/,'#94392f','#692420']];

const SYS = [ // panel rows
  {k:'iho',n:'Iho',c:'#d9a58a',s:['skin']},
  {k:'lih',n:'Lihakset',c:'#b3282c',s:['muscle']},
  {k:'sid',n:'Jänteet ja siteet',c:'#e9e1cf',s:['lig']},
  {k:'luu',n:'Luut ja hampaat',c:'#e6d3a8',s:['bone','tooth']},
  {k:'rus',n:'Rustot ja välilevyt',c:'#b4d2d3',s:['cart']},
  {k:'syd',n:'Sydän ja valtimot',c:'#e02a2a',s:['heart','artery']},
  {k:'las',n:'Laskimot',c:'#5b7fd0',s:['vein']},
  {k:'her',n:'Aivot ja hermot',c:'#f0cf62',s:['nerve','nervep']},
  {k:'ais',n:'Silmät ja korvat',c:'#8fb7e8',s:['sense']},
  {k:'hen',n:'Hengitys',c:'#dd908e',s:['resp']},
  {k:'ruo',n:'Ruoansulatus',c:'#cf7d62',s:['digest']},
  {k:'vir',n:'Virtsa- ja sukuelimet',c:'#a86a86',s:['uro']},
  {k:'umr',n:'Rauhaset ja perna',c:'#dba04f',s:['endo']},
  {k:'imu',n:'Imusolmukkeet ja imutiet',c:'#a9c46c',s:['lymf'],off:1}, // the nodes would float round the muscles, because the fat they lie in is hidden too
];
if (nainen.on) nainen.layers(SYS, LOOK, SURFS); else {SYS.push({k:'ira',n:'Ihonalainen rasva',c:'#e3c07c',s:['fat'],off:1}); LOOK.fat = {a:'#e6c887', b:'#d3ab66', r:.5, cc:.3, kind:2}; SURFS.fat = [3,.3,.8];} // last in the list, so that old shared links keep their layers
const ASKED = new Set(['syd', 'las', 'her', 'imu']); // layers that a movement leaves out until they are asked for
const SY = {}; for (const y of SYS) for (const s of y.s) SY[s] = y; const sysOf = s => SY[s];
/* The ears and the lips have their skin on, so they belong to the layer of the skin: without it the muscles and the bones under them show. */
const coated = p => !nainen.on && (p.en === 'ear' || p.en === 'labial part of mouth'), rowOf = p => coated(p) ? SY.skin : sysOf(p.s);

/* ---------- scene ---------- */
const small = Math.min(innerWidth, innerHeight) < 600;
/* If the page dies while it loads (the phone runs out of memory and the browser opens it again), the next try is lighter (kevyt.js).
   The mark is written when loading starts and taken away when the page has run for a while, is closed in the ordinary way or goes out of sight. */
const fall = (() => {
  const K = 'atlas-kevyt4'; let v = null; const get = () => {try {const s = localStorage.getItem(K); if (s) return s;} catch {} return /^atlas4\{/.test(window.name) ? window.name.slice(6) : null;}, put = () => {const s = JSON.stringify(v); try {localStorage.setItem(K, s);} catch {} try {window.name = 'atlas4' + s;} catch {}};
  try {v = JSON.parse(get());} catch {} const o = level(v, vaihe.old); let loading = o.n < 3; const mark = () => {const {n, c, t, why} = o; v = {n, c, t, why, ...!document.hidden && {open:1}}; put();};
  Object.assign(o, {up(why) {loading = false; v = crashed(o, why); put();}, ok() {loading = false; v = fine(o); put();}, clear() {loading = false; v = {}; put();}, least(k, why) {if (o.n >= k) return; o.n = k; o.c++; o.why = why; o.t = Date.now(); mark();}});
  if (loading) mark(); document.addEventListener('visibilitychange', () => {if (loading) mark();}); /* a phone closes tabs that are out of sight without a word: that is no crash */ addEventListener('pagehide', () => {if (loading) o.ok();}); return o;
})();
const store = {get(k) {try {return localStorage.getItem(k);} catch {return null;}}, set(k, v) {try {localStorage.setItem(k, v);} catch {}}};
/* How strong this device is, 3 to 0: measured at every start, never guessed from the size of the screen. The test pages always look the same (?teho=0…3 chooses). A phone is measured with the real canvas, because every extra one costs it memory. */
const saved = (() => {try {const w = store.get('atlas-tahti3'), v = JSON.parse(w || store.get('atlas-tahti2') || store.get('atlas-tahti')) || {}; if (!w) return {mode:v.mode}; /* levels saved under the old names were learned from a wrong beat or from the hitches of loading */ return Date.now() - (v.t || 0) < 36e5*24*14 ? v : {mode:v.mode};} catch {return {};}})();
let power = 3, seenBy = null, sluggish = false; const gauge = g => {
  const f = /[?&]teho=([0-3])(h?)/.exec(location.search); if (f || location.hostname === 'localhost' || /[?&]testi\b/.test(location.search)) {power = f ? +f[1] : small ? 2 : 3; sluggish = !!f?.[2]; return;}
  seenBy = probe(g); power = strength({...seenBy, phone:small, drop:saved.drop}); sluggish = power < 2 && seenBy.cpu > 20; if (saved.mode === 'tarkka' && power) power = Math.max(power, small ? 2 : 3); vaihe(`teho ${power}: ${seenBy.gpu.slice(0, 60)}, ${seenBy.ms.toFixed(0)} ja ${seenBy.cpu.toFixed(0)} ms`);
};
if (!small) try {const g = document.createElement('canvas').getContext('webgl2', {powerPreference:'high-performance'}); if (g) {gauge(g); g.getExtension('WEBGL_lose_context')?.loseContext();}} catch {}
/* After a crash the browser can hand out a graphics context that is lost from the start (every query answers null), and it takes a moment before it gives a working one: try again with a new canvas.
   A browser with tracking protection may also leave single questions unanswered; those get the answer every phone of today would give. */
const [canvas, context] = await (async () => {
  const page = () => {for (const i of ['tietoai', 'tietoab']) $(i).onclick = () => about.open().catch(() => {}); addEventListener('hashchange', () => about.left()); const b = document.createElement('button'); b.id = 'tietoav'; b.type = 'button'; b.textContent = 'Tietoa mallista'; b.onclick = () => about.open().catch(() => {}); $('retry').after(b); if (/^#tietoa\b/.test(location.hash)) about.open(location.hash.slice(8), 1).catch(() => {});}; // the text needs no graphics
  if (!window.WebGL2RenderingContext) {$('c').style.visibility = 'hidden'; loadFail('Selain ei tue kolmiulotteista kuvaa (WebGL 2). Päivitä selain tai kokeile toista laitetta.'); page(); return new Promise(() => {});}
  for (let i = 0; i < 9; i++) {
    let c = $('c'); if (i) {const d = c.cloneNode(false); c.width = c.height = 1; c.replaceWith(d); c = d;}
    const g = c.getContext('webgl2', {alpha:true, depth:true, stencil:true, antialias:!fall.n && power > 1, premultipliedAlpha:true, preserveDrawingBuffer:false, powerPreference:'high-performance'});
    if (g && !g.isContextLost()) {
      const ask = g.getShaderPrecisionFormat.bind(g), par = g.getParameter.bind(g), ext = g.getSupportedExtensions.bind(g);
      if (!ask(g.VERTEX_SHADER, g.HIGH_FLOAT)) {vaihe('suojaus rajoittaa grafiikkatietoja'); g.getShaderPrecisionFormat = (a, b) => ask(a, b) || {rangeMin:127, rangeMax:127, precision:23};}
      if (!par(g.VERSION)) g.getParameter = k => par(k) ?? (k === g.VERSION ? 'WebGL 2.0' : k === g.SHADING_LANGUAGE_VERSION ? 'WebGL GLSL ES 3.00' : null);
      if (!ext()) g.getSupportedExtensions = () => ext() || [];
      try {g.getExtension('WEBGL_provoking_vertex')?.provokingVertexWEBGL(0x8E4D);} catch {} // the order Metal uses itself
      if (fall.n > 1) {const x = g.getExtension.bind(g); g.getExtension = n => n === 'WEBGL_multi_draw' ? null : x(n);} // last try: one part at a time
      return [c, g];
    }
    vaihe(`grafiikkaa odotetaan, yritys ${i + 1}`); if (i > 1) fall.least(1, 'grafiikka oli poikki'); /* a tab that comes back from the background often gets it at the second try */ await new Promise(r => setTimeout(r, 300 + 250*i));
  }
  $('c').style.visibility = 'hidden'; loadFail('Selaimen grafiikka on jumissa. Sulje selain kokonaan, avaa se uudelleen ja tule takaisin tälle sivulle.'); page(); return new Promise(() => {});
})(); if (small) gauge(context); const lite = fall.n > 0 || !power, thrift = small || power < 2 || navigator.deviceMemory <= 4; // thrift: nothing is fetched or built in advance
// film-like curve: AgX keeps reds and blues natural where ACES pushed them to neon; a little contrast and colour is added back
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', '') +
  'vec3 CustomToneMapping(vec3 c){c=AgXToneMapping(c);float l=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(l),c,1.12),0.);return clamp(pow(c,vec3(1.22))*1.10,0.,1.);}\n';
vaihe(`koodi ladattu, taso ${fall.n}${fall.why ? ' (' + fall.why + ')' : ''}`); if (fall.n > 1 || !power) LOOKS.PLAIN = 1; if (power < 2) LOOKS.MATTA = 1;
const gl = new T.WebGLRenderer({canvas, context, antialias:!lite && power > 1, alpha:true, powerPreference:'high-performance'});
vaihe('grafiikka auki'); gl.debug.checkShaderErrors = location.hostname === 'localhost' || /[?&]testi\b/.test(location.search); /* asking for errors waits for the compiler */ gl.toneMapping = T.CustomToneMapping; gl.toneMappingExposure = 1.5;
const soft = (() => { // four filtered comparisons have exactly the weights of the library's sixteen single ones (PCFSoft)
  const C = T.ShaderChunk, s = C.shadowmap_pars_fragment, f = s.indexOf('float getShadow'), a = s.indexOf('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', f), b = s.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )', a), u = 'uniform sampler2D directionalShadowMap', g = 'float getShadow( sampler2D shadowMap'; if (f < 0 || a < 0 || b < 0 || !s.includes(u) || !s.includes(g)) return false;
  C.shadowmap_pars_fragment = (s.slice(0, a) + `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      vec2 t=1./shadowMapSize,f=fract(shadowCoord.xy*shadowMapSize+.5),o=shadowCoord.xy-f*t,a=2.-f,b=1.+f,p=o+(1./a-1.)*t,q=o+(1.+f/b)*t;float z=shadowCoord.z;
      shadow=(a.x*a.y*textureLod(shadowMap,vec3(p,z),0.)+b.x*a.y*textureLod(shadowMap,vec3(q.x,p.y,z),0.)+a.x*b.y*textureLod(shadowMap,vec3(p.x,q.y,z),0.)+b.x*b.y*textureLod(shadowMap,vec3(q,z),0.))/9.;
    ` + s.slice(b)).replace(u, 'uniform highp sampler2DShadow directionalShadowMap').replace(g, 'float getShadow( highp sampler2DShadow shadowMap'); return true;
})();
gl.shadowMap.enabled = fall.n < 2 && power > 0; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
const beat = pacer({mode:saved.mode, power, max:Math.min(devicePixelRatio || 1, [2, 1.5, 1.25, 1][fall.n]), phone:small, saved, light:sluggish}); let ratio = beat.rest, sharp = true; // ratio: the sharpness now, full at rest
let steady = 0, away = false, shownAt = -1e9; // steady: when the page had loaded and run for a while
document.addEventListener('visibilitychange', () => {if (!document.hidden) shownAt = performance.now();});
canvas.addEventListener('webglcontextlost', e => {e.preventDefault(); away = document.hidden || performance.now() - shownAt < 5000; /* a phone may tell only on return what happened in the background */ vaihe(away ? 'grafiikkamuisti vapautettu taustalla' : 'grafiikka katkesi'); if (!away && (!steady || performance.now() - steady < 2e4)) fall.up('grafiikkamuisti katkesi');});
canvas.addEventListener('webglcontextrestored', () => {if (fall.n < 3) location.reload();}); // phones drop the graphics memory of background tabs
const scene = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .05, 400);
// A phone does not always tell that a finger was lifted (a screenshot, a call or a system gesture takes it). The controls would go on counting that finger, and pinching would never work again.
// So the fingers are counted here too, and at every new touch the controls are put right. Listens before the controls do.
const fingers = new Map(), recount = () => {ctl._pointers.length = 0; for (const k in ctl._pointerPositions) delete ctl._pointerPositions[k]; ctl.state = -1; for (const [id, q] of fingers) {ctl._pointers.push(id); ctl._pointerPositions[id] = new T.Vector2(q[0], q[1]);}};
canvas.addEventListener('pointerdown', e => {if (e.pointerType !== 'touch') return; if (e.isPrimary && (fingers.size || ctl._pointers.length)) {fingers.clear(); recount();} fingers.set(e.pointerId, [e.pageX, e.pageY]);}, true);
addEventListener('pointermove', e => {if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.pageX, e.pageY]);}, true);
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => {fingers.delete(e.pointerId); if (e.target !== canvas && ctl._pointers.includes(e.pointerId)) ctl._onPointerUp(e);}, true);
const ctl = new OrbitControls(cam, canvas);
canvas.addEventListener('touchstart', e => {
  const n = e.targetTouches.length; if (ctl.enabled && fingers.size > n) {for (const id of [...fingers.keys()].slice(0, fingers.size - n)) fingers.delete(id); recount(); const [id, q] = [...fingers].pop(); ctl._onTouchStart({pointerId:id, pageX:q[0], pageY:q[1]});}
}, {passive:true});
for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => {if (!e.touches.length && (fingers.size || ctl._pointers.length)) setTimeout(() => {if (fingers.size || ctl._pointers.length) {fingers.clear(); recount();}});}, {passive:true});
for (const n of ['gesturestart', 'gesturechange']) document.addEventListener(n, e => e.preventDefault(), {passive:false}); // pinching over a panel would enlarge the whole page on an iPhone
document.addEventListener('visibilitychange', () => {if (document.hidden) {fingers.clear(); recount();}});
Object.assign(ctl, {enableDamping:!calm, dampingFactor:.08, rotateSpeed:.75, zoomSpeed:.9, minDistance:.16, maxDistance:260, zoomToCursor:true});

{ // softbox studio used only for reflections and ambient light
  const s = new T.Scene(), box = (w,h,x,y,z,c,i) => {const m = new T.Mesh(new T.PlaneGeometry(w,h), new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(i), side:T.DoubleSide})); m.position.set(x,y,z); m.lookAt(0,0,0); s.add(m);};
  s.background = new T.Color('#25302f');
  box(9,12,-9,6,8,'#fff1df',5); box(5,14,11,2,3,'#dff3ff',2.2); box(12,5,0,12,0,'#fff8ee',4); box(4,14,7,3,-10,'#cfe6e8',4.2); box(4,14,-9,1,-8,'#ffd2b0',2.6); box(16,16,0,-11,0,'#6a4c3e',1);
  const p = new T.PMREMGenerator(gl); scene.environment = p.fromScene(s, .035).texture; p.dispose(); s.traverse(o => {o.geometry?.dispose(); o.material?.dispose();}); scene.environmentIntensity = .62;
}
vaihe('valot');
const key = new T.DirectionalLight('#fff0dd', 2.7), rim = new T.DirectionalLight('#c4e2e4', 1.5), rim2 = new T.DirectionalLight('#ffd6b4', .8);
key.castShadow = true; key.shadow.mapSize.setScalar(lite || !power ? 1024 : small || power < 2 ? 2048 : 4096); key.shadow.bias = -.0004; key.shadow.normalBias = .035; key.shadow.radius = 3;
const shades = !(gl.shadowMap.enabled && soft) ? null : [1, .5].map(s => { // the full shadow map and a smaller one for motion, both ready, so that changing them costs nothing
  const n = key.shadow.mapSize.x*s, d = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter;
  const m = new T.WebGLRenderTarget(n, n, {format:T.RedFormat, minFilter:T.NearestFilter, magFilter:T.NearestFilter, depthTexture:d}); gl.initRenderTarget(m); gl.setRenderTarget(null); Object.defineProperty(m, 'texture', {value:d}); return m; // the colour is not used by anyone: one byte is enough
}); if (shades) key.shadow.map = shades[0];
scene.add(key, key.target, rim, rim.target, rim2, rim2.target);

const ground = {o:{value:1}, m:{value:new T.Vector2(0, .6)}, c:{value:[new T.Vector3(.9,.9,1), new T.Vector3(-.9,.9,1), new T.Vector3(0,0,0), new T.Vector3(0,0,0)]}}; // soft shadow: one under the body, one under each foot and hand that is close to the floor
const floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.ShaderMaterial({transparent:true, depthWrite:false, uniforms:ground,
  vertexShader:'varying vec2 u;void main(){vec4 w=modelMatrix*vec4(position,1.);u=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'varying vec2 u;uniform float o;uniform vec2 m;uniform vec3 c[4];void main(){vec2 d=(u-m)*vec2(.2,.28);float l=1.-.42*exp(-dot(d,d)*3.);for(int i=0;i<4;i++){vec2 e=(u-c[i].xy)*vec2(.95,.7);l*=1.-.5*c[i].z*exp(-dot(e,e));}gl_FragColor=vec4(0.,.004,.004,(1.-l)*o);}'}));
floor.rotation.x = -Math.PI/2; scene.add(floor);

/* ---------- part looks -> data texture ---------- */
let core = null;
const FLOW = {artery:1, vein:2, digest:3, nervep:4, resp:5};
function dress(p) {
  const L = LOOK[p.s], own = OWN.find(o => o[0].test(p.en || p.n)), a = new T.Color(own ? own[1] : L.a), b = new T.Color(own ? own[2] : L.b);
  let seed = 0; for (const ch of p.id) seed = (seed*31 + ch.charCodeAt(0)) % 997;
  const j = (seed/997 - .5), amt = {muscle:.12, nerve:.16, bone:.05, digest:.05}[p.s] || .03;
  for (const c of [a, b]) c.offsetHSL(j*amt*.16, j*amt*.4, (((seed*7)%997)/997 - .5)*amt*.55);
  const hair = /hairs|eyebrows/.test(p.en), y = SYS.indexOf(rowOf(p)); if (!nainen.on && p.s === 'nerve') p.taso = p.en === 'cerebrospinal fluid' ? 103 : p.en === 'cranial dura mater' ? 104 : p.id === 'pikkuaivo_valkea' ? 137 : p.id === 'FMA61822' ? 110 : /poimu|poimut|lohko|^Aivosaari/.test(p.n) ? 105 : undefined; /* cut face: white matter over the inside of the cortex, both over the fluid */ p.kind = hair ? 4 : L.kind; p.glass = /^(Sarveiskalvo|Mykiö)/.test(p.n) && !(nainen.on && /cornea/.test(p.en)); // she has no iris to be seen through it
  const rough = hair ? .55 : /^Värik/.test(p.n) ? .6 : /^(Sarveis|Kovakalvo \(s|Puolikuupoimu)/.test(p.n) ? .22 : /articular cartilage/.test(p.en) ? .2 : L.r, cc = hair || /^Värik/.test(p.n) ? 0 : /articular cartilage/.test(p.en) ? .85 : L.cc, g = new T.Color(p.glass ? '#dff4fb' : p.s === 'skin' ? '#a8d3cd' : own ? own[1] : L.a); if (!p.glass && p.s !== 'skin') g.lerp(new T.Color('#ffe9dc'), .42);
  core.put(p, 0, 0, 0, 0, 0); core.put(p, 1, a.r, a.g, a.b, rough); core.put(p, 2, b.r, b.g, b.b, cc); core.put(p, 3, p.ax.x, p.ax.y, p.ax.z, p.len); core.put(p, 4, p.rc.x*100, p.rc.y*100, p.rc.z*100, p.s === 'muscle' ? T.MathUtils.smoothstep(p.slim, 5, 22) : 0);
  const heart = p.s === 'heart' || /coronary|cardiac|veins of left ventricle/.test(p.en) || !nainen.on && /^(Keuhko(valtimo|laskimot) haaroineen|Nouseva aortta|Aortan kaari|Keuhkovaltimorunko|(Ala|Ylä)onttolaskimo)/.test(p.n), lung = /lung|bronchus/.test(p.en);
  core.put(p, 5, y, -1, 0, 0); core.put(p, 6, !nainen.on && p.s === 'fat' ? 6 : p.k2 === 3 ? 10 : p.k2 === 2 ? 9 : p.k2 === 1 ? (FLOW[p.s] || 0) + (/^Keuhko(valtimo|laskimo)/.test(p.n) && FLOW[p.s] < 3 ? .2 : 0) : !nainen.on && /^(aortic|pulmonary) valve$/.test(p.en) ? 7 : !nainen.on && /^(mitral|tricuspid) valve$/.test(p.en) ? 8 : 0, p.wide, 0, heart ? 1 : lung && /lung/.test(p.en) ? (p.rc.x > 0 ? 2 : 3) : 0); core.put(p, 7, g.r, g.g, g.b, p.glass ? /^Mykiö/.test(p.n) ? 0 : .25 : p.s === 'skin' ? .32 : p.s === 'fat' ? 1.1 : hair ? .1 : .34);
  const sf = SURF.find(s => s[0].test(p.en || p.n)) || [0, ...(SURFS[p.s] || [0,.45,.6])]; core.put(p, 8, sf[2], hair ? 14 : sf[1] === 0 && p.s === 'digest' && sf[3] === undefined ? 4 : sf[1], hair ? 0 : sf[3], T.MathUtils.smoothstep(p.slim, 8, 25));
}

/* ---------- state ---------- */
let P = [], ready = false, dirty = 2, shadowDirty = true;
const mode = {}, dis = {};           // per system: 2 solid, 1 ghost, 0 off
SYS.forEach(y => {mode[y.k] = y.off ? 0 : 2; dis[y.k] = {value:0};}); // off: a layer that is shown only when asked for (the fat of the female body)
let F = null, scope = null, hidden = new Set(), faint = new Set(), sel = null, hov = null, joint = false, lit = [], ex = 0, exNow = 0, plane = null, uncut = false, view = 'koko', names = true;
let anew = true; /* what is on show may have changed */ const wake = (sh) => {dirty = 3; if (sh) {anew = shadowDirty = true; settled = 0;}};

/* ---------- loading ---------- */
async function stream(url, n, got, again) { // reads a file and tells how far it has come; again: past every cache
  const rd = (await shape(url, again)).getReader(), o = new Uint8Array(n); let k = 0;
  for (;;) {const {done, value} = await next(rd); if (done) break; if (k + value.length > n) throw Error(url + ' on väärän kokoinen'); o.set(value, k); k += value.length; await got(o, k, value.length);}
  if (k < n) throw Error(url + ' jäi kesken');
}
async function decoder() {
  try {const {MeshoptDecoder:D} = await import('https://cdn.jsdelivr.net/npm/meshoptimizer@0.22.0/meshopt_decoder.module.js'); await D.ready; return D;}
  catch {return (await import('./meshopt-varalla.js')).MeshoptDecoder;}
}
function region(c, x) { // c in mm, x = side of the body
  const a = Math.abs(c.x), y = c.y;
  if (y < 68 && a > 30) return 'jalkatera'; if (y < 815 && a > 165) return 'kasi'; if (a > 143 && y < 1365) return 'kasivarsi';
  if (y < 800 && a > 25) return 'jalka'; if (y < 965) return 'lantio'; if (y < 1165) return 'vatsa'; if (y < 1372) return 'rinta'; return y < 1462 ? 'kaula' : 'paa';
}
const LATIN = {musculus:'m.', nervus:'n.', arteria:'a.', vena:'v.', ligamentum:'lig.', dexter:'oikea', dextra:'oikea', sinister:'vasen', sinistra:'vasen'}, fold = s => s.toLowerCase().replace(/–/g, "-").normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // sydan finds sydän
/* While the true shapes are still coming: the files of what is on the screen go first, the largest share of it before the others */
const wish = () => {if (allIn || !wish.go) return; clearTimeout(wish.t); wish.t = setTimeout(() => {const n = {}; for (const p of P) if (p.full && st(p)) n[p.g] = (n[p.g] || 0) + (st(p) === 2 ? 1 : .1)*p.b.reduce((a, b) => a + b, 0); wish.go(Object.keys(n).map(Number).sort((a, b) => n[b] - n[a]));}, 50);};
let flown = null, brewing = 0, workAt = -1e9; /* the last flight of the camera; surfaces being compiled behind the picture; when something was last loading or compiled */ let allIn = false, told1; const allDone = new Promise(r => {told1 = () => {allDone.done = true; allDone.stuck = false; r();};}); // allIn: every part has its true shape
function renew(p, D, buf, open) { // the true shape in place of the sketch: colours, places and choices stay, only what is measured from the shape changes
  const {off, to, hot} = p; if (open) core.take(p, open); else core.fill(p, D, buf); Object.assign(p, {off, to, hot}); p.mid = p.rc.clone().multiplyScalar(100); const m = p.s === 'muscle' ? T.MathUtils.smoothstep(p.slim, 5, 22) : 0;
  core.put(p, 3, p.ax.x, p.ax.y, p.ax.z, p.len); core.put(p, 4, p.rc.x*100, p.rc.y*100, p.rc.z*100, m); core.set1(p, 6, 1, p.wide); core.set1(p, 8, 3, T.MathUtils.smoothstep(p.slim, 8, 25));
}
function build(p, D, buf) {core.fill(p, D, buf); if (p.alt) nainen.keep(p, D, buf); outfit(p);}
function outfit(p) {
  p.k2 = p.k_; p.mid = p.rc.clone().multiplyScalar(100); p.r ||= region(p.mid); dress(p);
  p.lab = p.n + (/^(Keuhkovaltimorunko|Alaonttolaskimo|Yläonttolaskimo|Porttilaskimo)/.test(p.n) ? '' : p.e === 'L' ? ', vasen' : p.e === 'R' ? ', oikea' : '') + (!nainen.on && p.mo === 'mitoista' ? ' (mallinnettu)' : ''); p.q = fold(p.lab + ' ' + p.l + (/^Tendo calcaneus/i.test(p.l) && p.s === 'lig' ? ' akillesjänne achilles' : /Nivelkierukka|nivelkierukka/.test(p.n) ? ' polven kierukka meniski' : ''));
}

/* ---------- views ---------- */
const skull = p => p.s === 'tooth' || (p.s === 'bone' && (p.r === 'paa' || /mandible|maxilla/.test(p.en)));
const heartish = p => p.s === 'heart' || /coronary|cardiac|veins of left ventricle/.test(p.en) || /^(Nouseva aortta|Aortan kaari|Yläonttolaskimo|Keuhkovaltimorunko)/.test(p.n);
// The measured auricle is true to size and stands apart from the skin, which has an ear of its own: it is shown in the ear view, in the list and when looked at alone
const auricle = p => p.id.startsWith('korvalehti_'), EAR = [["Helix",87.2,-89.8,1544.1],["Antihelix",78.8,-81.5,1519.3],["Scapha",85.3,-78.4,1526.6],["Fossa triangularis",72.8,-90.8,1536.7],["Cymba conchae",69.5,-83.2,1523.7],["Cavum conchae",65.1,-84.5,1510.2],["Tragus",67.3,-98.4,1512.5],["Incisura intertragica",66.1,-97.2,1504.5],["Antitragus",71.4,-90.6,1507.8],["Korvannipukka",75.9,-95.2,1495.4]]; // names on it, mm
let earMode = 2;
const VIEWS = {
  koko:['Koko keho', null], paa:['Pää', p => (p.r === 'paa' || p.r === 'kaula' && p.box.max.y > 14.3 && !/phrenicus|accessorius/.test(p.id) /* runs on into the chest */) && p.s !== 'skin' && !coated(p) && !auricle(p)], kallo:['Kallo', skull],
  aivot:['Aivot', p => p.s === 'nerve' && p.r === 'paa'],
  hammas:['Hammas', p => p.id.startsWith('hammas_second_molar_lower') && p.e === 'L' || p.en === 'mandible'],
  korva:['Korva', p => p.id.startsWith('korva') && p.s !== 'artery' && p.e === 'L'],
  selkaranka:['Selkäranka', p => /vertebra|atlas|axis|sacrum/.test(p.en) || ['spinal_cord','cauda','spinal_n_L','spinal_n_R'].includes(p.id)],
  selkasiteet:['Selkärangan siteet', p => /vertebra|atlas|axis|sacrum/.test(p.en) || p.n.startsWith('Välilevy ') || /^(selka_|keltaside_|okahaarakeside_|nivelrusto_fasetit_)/.test(p.id)],
  rintakeha:['Rintakehä', p => (p.r === 'rinta' && ['bone','cart','resp','heart','artery','vein'].includes(p.s) || /rib$|costal cart|sternum|xiphoid|clavicle|diaphragm|esophagus/.test(p.en)) && !p.x && !/cervical|lumbar|scapula|humer|glenoid/.test(p.en)],
  sydan:['Sydän', heartish],
  vatsa:['Vatsan elimet', p => (['digest','uro','endo'].includes(p.s) && ['vatsa','lantio'].includes(p.r) && !/penis|foreskin|dartos|cavernos|spongios|testis|epididym|scrot|urethra|deferen|spermatic|glans/.test(p.en)) || /kidney|adrenal|stomach|liver/.test(p.en) || /^(Vatsa-aort|Munuais|Maksaval|Maksala|Perna|Porttila|Ylempi suolil|Alempi suolil|Mahalaukun|Sisusval|Alaontto)/.test(p.n)],
  lantio:['Lantio', p => p.r === 'lantio' && p.s !== 'skin' && !/oblique|abdominis|gracilis/.test(p.en) && !/^(Käden|Jalkaterän|Syvä reisiv)/.test(p.n) && p.rbox.max.y - p.rbox.min.y < 7],
  kasivarsi:['Käsivarsi', p => (p.r === 'kasivarsi' || p.r === 'kasi' || /scapula|clavicle|spinatus|teres|subscap/.test(p.en) || /^(Kainalo|Olkanivelen|Olkalisäk|Korppilisäkkeen|Olkaluun poikittainen|Lapaluun (ylempi|alempi) poikittainen|Hartiapunos$)/.test(p.n)) && p.c.x > 0 && p.s !== 'skin'],
  kasi:['Käsi', p => p.r === 'kasi' && p.c.x > 0 && p.s !== 'skin'],
  kasisiteet:['Käden siteet', p => p.c.x > 0 && (p.r === 'kasi' && ['bone','lig','cart'].includes(p.s) && !/^kasi_|_sagitta_/.test(p.id) || p.s === 'bone' && /(radius|ulna)$/.test(p.en))],
  polvi:['Polvi', p => /femur|tibia$|fibula$|patella|popliteus|vastus|rectus femoris|gastrocnemius|plantaris|iliotibial|biceps femoris|semi(membr|tend)/.test(p.en) && p.e === 'L' || p.e === 'L' && (/^(Eturisti|Takaristi|Polv|Nelipäisen reisilihaksen jänne|Sisempi nivelk|Ulompi nivelk|Ulomman nivelk|Ylemmän sääri-pohje)/.test(p.n) || /cartilage of (femoral condyles|medial tibial|lateral tibial)/.test(p.en))],
  jalkasiteet:['Jalkaterän siteet', p => p.c.x > 0 && (p.r === 'jalkatera' && ['bone','lig','cart'].includes(p.s) || /(tibia|fibula)$/.test(p.en) || p.s === 'lig' && p.rbox.max.y < 1.6 && p.rbox.min.y < 1.1)],
  jalkatera:['Jalkaterä', p => p.r === 'jalkatera' && p.c.x > 0 && p.s !== 'skin'],
  luuranko:['Luuranko', p => ['bone','tooth','cart'].includes(p.s)],
  rontgen:['Röntgenkuva', null], magneetti:['Magneettikuva', null],
  verenkierto:['Verenkierto', p => ['heart','artery','vein'].includes(p.s)],
  hermosto:['Hermosto', p => ['nerve','nervep','sense'].includes(p.s) && !coated(p) && !auricle(p)],
};
/* The areas of the male body (alueet.js) take the place of the views above, which the female model still uses. A limb is looked at one side at a time. */
let zones = null, zoneN = 0, limbSide = 'L'; const OLDVIEW = {kasivarsi:'ylaraaja', kasisiteet:'kasi', jalkasiteet:'jalkatera', selkasiteet:'selkaranka'}, ZONE = new Map(allAreas.map(a => [a.k, a]));
const zonesNow = () => {const L = P.filter(p => p.m); if (!zones || zoneN !== L.length) {zoneN = L.length; zones = sortAreas(L, p => ({z0:p.rbox.min.y*100, z1:p.rbox.max.y*100, r:p.r}));} return zones;}, sided = (L, z) => z.puoli && limbSide ? L.filter(p => p.e !== (limbSide === 'L' ? 'R' : 'L')) : L;
if (!nainen.on) {const {koko, hammas, luuranko, rontgen, magneetti, verenkierto, hermosto} = VIEWS; for (const k in VIEWS) delete VIEWS[k]; Object.assign(VIEWS, {koko}, Object.fromEntries([...ZONE].map(([k, z]) => [k, [z.n, p => (!z.puoli || p.e !== (limbSide === 'L' ? 'R' : 'L')) && (zonesNow().get(k).set.has(p) || !!z.mukana?.(p))]])), {hammas, luuranko, rontgen, magneetti, verenkierto, hermosto});}
if (nainen.on) {nainen.views(VIEWS); LOOKS.NAIS = 1; OWN.unshift(...nainen.OWN); SURF.unshift(...nainen.SURF);}
const show = () => {hidden.clear(); faint.clear();};
// the layers of a tooth stand in for the whole tooth when it is cut open or looked at in its own view
let toothK = [], toothS = null; const toothed = () => {if (toothK[0] !== scope || toothK[1] !== scope.size || toothK[2] !== P) {toothK = [scope, scope.size, P]; toothS = new Set(); for (const q of P) if (q.ham !== undefined && scope.has(q.k)) toothS.add(q.ham);} return toothS;}; // the teeth whose layers are in the present selection: looked up once for each selection
const layered = p => view === 'hammas' || !!plane || !!scope && toothed().has(p.ham ?? p.k) && !scope.has(p.ham ?? p.k), CUTTEETH = new Set();
/* The whole body seen from outside (body composition, ageing, skin diseases) is a selection of the skin and the eyes. A cut through it shows what is inside, not an empty shell. The skin chosen alone as a part stays a shell. */
let shellOf = null, shell = false; const shelled = () => {if (shellOf !== scope) {shellOf = scope; const L = F?.outer ? P.filter(F.outer) : []; shell = L.length > 1 && scope.size === L.length && L.every(p => scope.has(p.k));} return shell;}; // looked up once for each selection
const filled = () => !!plane && !uncut && !!scope && !nainen.on && shelled(), inside = p => p.s !== 'lymf' && p.kind !== 4;
/* The layer of hair: on or off in every view, because hair grows out of the skin and has no place of its own. Hair loss is shown with hair in any case, and hair chosen as a part shows itself. */
let fur = true; const bald = () => !fur && !nainen.on && !U.uKal.value.x && !U.uKal.value.y;
/* The skin covers the whole body, so nothing pulled apart would show behind it: with its ears, lips and hair it fades out when the slider leaves zero, and comes back when the parts are together again. The switch of the layer keeps its place. */
let shed = false; const rides = p => !nainen.on && (p.en === 'skin' || p.kind === 4 || coated(p)), off = k => !scope && (mode[k] === 0 || shed && k === 'iho');
const peel = () => {
  const on = !nainen.on && !joint && (ex > 0 || exNow > .02) && !(scope && shelled()) && P.some(p => p.m && !rides(p) && st(p) === 2); if (on === shed) return; shed = on; const d = dis.iho;
  if (!scope && mode.iho === 2) d.value = calm ? +on : on ? Math.max(d.value, .001) : Math.min(d.value || .999, .999); if (calm && !on) d.value = 0; apply();
};
/* Areas of the skin and of the fat under it that are hidden, as bits (ihoalueet.js). Like the switches of the layers they hold for the whole body only, not for a selection. ennen: the bits before the change that is going on, f: how far it is, 0..1 */
const patches = {iho:0, ira:0, karva:0 /* hair taken off skin that stays */, ennen:[0, 0, 0], f:1, get all() {return [this.iho, this.ira, this.karva];}, get some() {return !!(this.iho | this.ira | this.karva);}, get on() {return !scope && !nainen.on && !!(this.iho | this.ira | this.karva | this.ennen[0] | this.ennen[1] | this.ennen[2]);}};
function hideAreas(iho, ira = iho, karva = 0) { // names, a list of names or bits; the fat goes with the skin unless told otherwise
  if (nainen.on) return; const b = v => typeof v === 'number' ? v & KAIKKI : maski(v || []), s = b(iho), f = b(ira), h = b(karva); if (s === patches.iho && f === patches.ira && h === patches.karva) return;
  patches.ennen = patches.all; patches.iho = s; patches.ira = f; patches.karva = h; patches.f = calm ? 1 : 0; for (const p of P) core.set1(p, 12, 3, coated(p) ? 2 : surface(p) ? 1 : 0); /* what lies in the surface of the body keeps its depth; ears and lips go with the skin */ patch(0); wake(2);
}
function patch(dt) { // the areas for the next picture
  const o = patches, a = U.uAlu.value, f = U.uAluF.value; if (o.f < 1) {o.f = Math.min(1, o.f + dt/.3); dirty = Math.max(dirty, 2); moveAt = performance.now();} if (o.f === 1) o.ennen = o.all;
  const on = o.on, x = on ? o.iho : 0, y = on ? o.ira : 0, z = on ? o.iho ^ o.ennen[0] : 0, w = on ? o.ira ^ o.ennen[1] : 0; if (a.x !== x || a.y !== y || a.z !== z || a.w !== w || z || w) shadowDirty = true; a.set(x, y, z, w); const k = on ? o.karva : 0, kz = on ? (o.iho | k) ^ (o.ennen[0] | o.ennen[2]) : 0; if (U.uKav.value.x !== k || kz) shadowDirty = true; U.uKav.value.set(k, kz);
  if (!x && !z) U.uAluR.value.set(0, 0);
  const deep = core?.posed ? 1 : .4, whole = k => mode[k] === 2 && !dis[k].value && !exNow; f.y = o.f; f.z = on && whole('iho') ? .07*deep : 0; f.w = on && whole('ira') ? .05*deep : 0;
}
/* The buttons of the areas (puu.js). m: bits of areas, what: iho, ira (the fat) or karva. gone3(): the bits that do not show now, also when the whole layer is off */
const gone3 = () => {const s = P.find(p => p.en === 'skin'), on = !!s && st(s) === 2, fat = P.some(p => p.s === 'fat' && st(p) === 2), [a, b, c] = scope ? [0, 0, 0] : patches.all; return {iho:on ? a : KAIKKI, ira:fat ? b : KAIKKI, karva:bald() ? KAIKKI : c, pale:!!s && st(s) === 1, on, fat};};
function setAreas(m, v, what = 'iho') { // the fat and the hair go with the skin; the fat can then be brought back without it
  if (nainen.on || what === 'iho' && !v && !gone3().on && !shed) return; spot = 0; if (ex) setEx(0); if (shed) {shed = false; dis.iho.value = 0;} let {iho, ira, karva, on, fat} = gone3(); if (!fat) ira = scope ? 0 : patches.ira;
  if (scope) {scope = null; view = 'koko'; joint = false; show(); setPlane(null); $('korva').hidden = true; near.clear(); spreadFrom = null; F?.ghosts.clear(); for (const y of SYS) {mode[y.k] = y.off ? 0 : y.k === 'iho' ? on ? 2 : 0 : 2; dis[y.k].value = 0;} if (fat) mode.ira = 2; before = null; link('');} // the areas belong to the whole body
  const bring = (k, f) => {mode[k] = 2; dis[k].value = 0; for (const p of P) if (f(p)) {hidden.delete(p.k); faint.delete(p.k);}}, far = KAIKKI & ~m;
  if (what === 'iho') {if (v && !on) bring('iho', rides); iho = v ? iho & ~m : iho | m; ira = v ? ira & ~m : ira | m; if (v) karva &= ~m;}
  else if (what === 'ira') {if (v && !fat) {bring('ira', p => p.s === 'fat'); ira = far;} else ira = v ? ira & ~m : ira | m;}
  else if (v && bald()) {fur = true; karva = far;} else karva = v ? karva & ~m : karva | m;
  if (!on && what === 'iho') patches.iho = KAIKKI; else if (!on) iho = 0; // a layer that is off is off by its own switch
  if (what === 'ira' && !fat) patches.ira = KAIKKI; if (!fur) karva = 0; hideAreas(iho, ira, karva); if (sel && !v && (rides(sel) || sel.s === 'fat')) select(null, 1); apply();
}
/* how a part shows when areas of it are hidden: 3 for some of it */
const areaShow = p => {const v = own(p); if (v !== 2 || scope || !patches.some) return v; const b = p.kind === 4 ? patches.karva : coated(p) ? patches.iho & PAA && KAIKKI : p.en === 'skin' ? patches.iho : p.s === 'fat' ? patches.ira : 0; return b === KAIKKI ? 0 : b ? 3 : 2;};
function frameArea(r) { // the camera goes to an area; the back is looked at from behind
  const [x0, x1, y0, y1, z0, z1] = r.box.map(v => v*.01), d = cam.position.clone().sub(ctl.target).normalize(), front = {selka:-1, rinta:1, vatsa:1, paa:1}[r.id], box = new T.Box3(new T.Vector3(x0, y0, z0), new T.Vector3(x1, y1, z1)), pts = []; for (let i = 0; i < 8; i++) pts.push(i&1 ? x1 : x0, i&2 ? y1 : y0, i&4 ? z1 : z0);
  frame([{k:0, dom:0, box, off:new T.Vector3(), to:new T.Vector3(), at:new T.Vector3(), pts}], front && d.z*front < .3 ? [.3*front, .08, front] : d.toArray()); if (fly) fly.r1 *= 1.35;
}
let spot = 0; // the area of the skin that was pressed last, as a bit
const edges = new WeakMap(); // the selections that show one area, with its edge (core.edge). Another selection has none, and undo brings back both
const fatted = new WeakSet(); // the selections to which the fat was added from the list
/* A movement shows what moves: the external genitals, the floor of the pelvis and the anus are never drawn in it, and vessels and nerves only when their layer is asked for (whole() in toiminnot.js) */
const LOINS = /penis|testis|scrotum|foreskin|spermatic|epididymis|pampiniform|cremaster|spongios|ischiocavernosus|perine|urethra|deferent|seminal|ejaculat|bulbourethral|prostat|levator ani|anal (canal|sphincter)|anococcygeal|coccygeus|puborectalis|inferior rectal|^rectum$/i, loins = p => p.lantiot ??= LOINS.test(p.en || ''), moves = () => F?.tab === 'liike' && !nainen.on;
let esiin = null; /* a part chosen by name that the others cover: they turn pale until something else is chosen. Nothing is stored in faint, so undo, links and the eyes of the list stay as they were */
const st = p => {const v = own(p); return v === 2 && esiin && p !== esiin && !scope && F?.tab === 'rakenne' ? 1 : v;}, own = p => hidden.has(p.k) || moves() && loins(p) || shed && rides(p) || p.kind === 4 && bald() && !(scope?.size < 12 && scope.has(p.k)) || p.s === 'fat' && !nainen.on && scope && !((scope.size < 12 || F?.rasva || fatted.has(scope)) && scope.has(p.k)) /* the fat shows when it is asked for, not in every view of the body */ || (p.taso === 103 || p.taso === 104 || p.kuori) && !plane && !(scope?.size < 12 && scope.has(p.k)) /* a covering sheet would hide what it covers: it shows in a cut or when chosen */ || p.ham !== undefined && !layered(p) || CUTTEETH.has(p.k) && layered(p) || !scope && auricle(p) ? 0 : scope ? (scope.has(p.k) ? (faint.has(p.k) ? 1 : 2) : F?.ghosts.has(p.k) ? 1 : inside(p) && filled() ? 2 : 0) : exNow > .05 && p.s === 'skin' && mode.iho === 1 ? 0 : coated(p) && mode.iho === 1 ? 0 /* the outline of the skin has them */ : faint.has(p.k) ? Math.min(1, mode[rowOf(p).k]) : mode[rowOf(p).k]; // the outline of the skin does not stay round an exploded body
const live = () => P.filter(p => p.m && st(p) === 2);
let frameNo = 0, onAt = -1; const onL = [], onShow = () => {if (onAt !== frameNo) {onAt = frameNo; let n = 0; for (let i = 0; i < P.length; i++) if (P[i].m && st(P[i]) === 2) onL[n++] = P[i]; onL.length = n;} return onL;}; // the same for one picture, without a new list

function apply() { // recompute the exploded layout after a visibility change
  for (const y of SYS) if (scope) dis[y.k].value = 0;
  for (const p of P) if (p.m && /^Mykiö/.test(p.n)) {const i = P.find(q => q.m && /^Värikalvo/.test(q.n) && q.rc.x*p.rc.x > 0); core.set1(p, 8, 1, i && st(i) === 2 ? 15 : 13);}
  core?.edge(scope && edges.get(scope) || null); layout(); ui(); if (plane) cutAt(); patch(0); /* what is under the pointer goes by the new view at once, not only from its first picture on */ if (ready) {const L = live(); $('ex').disabled = (joint || nainen.on ? L : scope && shelled() ? [] : L.filter(p => !rides(p))).length < 2;} wish(); wake(1);
}
const surface = p => p.out ??= p.s === 'skin' || !nainen.on && (p.en === 'ear' || auricle(p) || /^(Värikalvo|Kovakalvo \(s|Sarveiskalvo|Mykiö|Kyynelnysty|Puolikuupoimu|Huulet|Nenäontelon)/.test(p.n) || p.s === 'uro' && p.rbox.max.y < 8.2);
const fading = p => off(rowOf(p).k) && dis[rowOf(p).k].value > 0 && dis[rowOf(p).k].value < 1 && !hidden.has(p.k) && !calm;
const isolated = () => !!scope;
function centre(L) {const b = new T.Box3(); L.forEach(p => b.union(p.rbox)); return b;}
const Rd = new T.Vector3(); const turned = (p, v) => core.posed ? core.xf(p.dom, v, 0) : v; // directions follow the bone the part belongs to
const FAR = {bone:.08, tooth:.4, cart:.12, heart:.45, artery:.35, vein:.45, nerve:.3, nervep:.42, lymf:.5, sense:.6, resp:.8, digest:.85, uro:.7, endo:.7, lig:1.25, muscle:1.15, skin:1.7, fat:1.5, fatv:1};
let axisC = {}, stale = true;
function layout() {
  settled = 0; stale = !ex && !exNow; if (stale) return; // nothing is apart: worked out when the slider moves
  const L = live(); if (!L.length) return; for (const p of P) if (p.m && faint.has(p.k)) p.to.set(0,0,0); const tight = innerWidth < innerHeight*.8; // an upright phone has no room sideways: the parts stay closer, so that they stay large
  if (scope) {
    const C = new T.Vector3(), sz = new T.Vector3(); const b = centre(L); b.getCenter(C); b.getSize(sz);
    if (joint && sel) C.copy(sel.rc);
    const R = sz.length()/2, n = L.length;
    for (const p of L) {
      if (joint && p === sel) {p.to.set(0,0,0); continue;}
      const d = p.rc.clone().sub(C); let l = d.length();
      if (joint) { // neighbours leave along the line from the contact point outwards
        const hit = sel.c3.find(c => c[0] === p.k); const from = hit ? new T.Vector3(hit[1]*.01, hit[3]*.01, -hit[2]*.01) : C;
        const dir = p.rc.clone().sub(from); const rad = from.clone().sub(sel.rc); rad.addScaledVector(sel.ax, -rad.dot(sel.ax)*.7);
        dir.normalize().add(rad.normalize().multiplyScalar(1.2)); if (dir.length() < .1) dir.copy(d);
        const size = p.rbox.getSize(new T.Vector3()).length();
        p.to.copy(dir.normalize()).multiplyScalar(R*.28 + Math.min(size*.22, R*.35)); continue;
      }
      if (l < 1e-4) d.set(0,.001,0);
      const push = R*.10*(n > 3 ? 1 : 2.4);
      p.to.copy(d).multiplyScalar(n > 220 ? .95 : 1.35).addScaledVector(d.normalize(), push);
      if (n > 220) p.to.y *= .55;
    }
  } else {
    const C = new T.Vector3(0, 9.2, .8);
    for (const p of L) {
      const s = p.rc.x > .25 ? 1 : p.rc.x < -.25 ? -1 : 0, limb = ['kasi','kasivarsi','jalka','jalkatera'].includes(p.r), a = axisC[p.r + (limb ? s : '')] || C;
      const f = FAR[p.s], d = p.rc.clone().sub(a), dy = d.y; d.y = 0; const h = d.length(); if (h > 1e-4) d.divideScalar(h); else d.set(0,0,p.rc.z > .8 ? 1 : -1);
      const reach = limb ? 1.0 : 1.75;
      p.to.copy(d).multiplyScalar(f*(reach + h*.75));
      p.to.y += dy*(limb ? .16 : .22) + (a.y - C.y)*.26;
      if (limb) p.to.x += s*(p.r[0] === 'k' ? 3.1 : 1.5);
    }
  }
  if (view === 'hammas' && scope && !joint) for (const p of L) p.to.fromArray({enamel:[0,.17,0], dentine:[0,0,0], dental:[0,.02,.17], cementum:[0,-.13,0], periodontal:[0,-.3,0]}[p.en.split(' ')[0]] || [0,0,0]); // one layer after another along the tooth
  else if (tight) for (const p of L) {if (joint) p.to.multiplyScalar(.6); else {p.to.x *= .5; p.to.z *= .6;}}
  const iho = L.find(p => p.en === 'skin'); if (iho) for (const p of L) if (p.kind === 4) p.to.copy(iho.to); // hair stays rooted in the skin
  if (!joint) for (const p of P) if (rides(p)) p.to.set(0, 0, 0); // the skin fades out where it is
}
// what the picture is fitted to: around an opened joint on a phone the long neighbours may run out of the picture, otherwise the part itself would be tiny
function focus() {
  const L = live(), c = F?.tab === 'vaivat' && F.pins?.[0]?.at; if (c) {const N = L.filter(p => p.rbox.distanceToPoint(c) < 1.1 && p.rbox.getSize(new T.Vector3()).length() < 2); return N.length > 3 ? N : L;} // an injury stays in the middle
  if (!joint || !sel || innerWidth > 640) return L; const len = p => p.rbox.getSize(new T.Vector3()).length(), m = Math.max(1.6, len(sel)*2.2), S = L.filter(p => p === sel || len(p) < m); return S.length > 3 ? S : L;
}

/* ---------- framing ---------- */
let fly = null; const pace = 1100;
const arc = (a, b) => { // a long way round goes round the subject, not through it
  const e0 = Math.asin(T.MathUtils.clamp(a.y, -1, 1)), e1 = Math.asin(T.MathUtils.clamp(b.y, -1, 1)), a1 = Math.atan2(b.x, b.z), a0 = Math.abs(a.y) > .98 ? a1 : Math.atan2(a.x, a.z); let w = (Math.abs(b.y) > .98 ? a0 : a1) - a0; w = Math.atan2(Math.sin(w), Math.cos(w));
  return k => {const e = e0 + (e1 - e0)*k, z = a0 + w*k; return k >= 1 ? b.clone() : new T.Vector3(Math.cos(e)*Math.sin(z), Math.sin(e), Math.cos(e)*Math.cos(z));};
};
function lookFrom(d, zoom = 1, fit) { // from another side, or closer, at the same target
  if (!ready) return; if (!fit) seat(true); const o = cam.position.clone().sub(ctl.target), q = pads(), t1 = fly?.t1 || ctl.target.clone(); if (fit && framed.length) {frame(framed, d); return;} touched = true; const r = o.length();
  fly = {p0:cam.position.clone(), t0:ctl.target.clone(), t1, d1:d ? new T.Vector3(...d).normalize() : fly?.d1 || o.clone().normalize(), r0:r, r1:T.MathUtils.clamp((fly?.r1 || r)*zoom, ctl.minDistance || .1, ctl.maxDistance), t:0, s:performance.now(), o0:{...shift}, o1:{x:(q.r-q.l)/2, y:(q.b-q.t)/2}}; wake();
}
let orbitAt = -1e9; function orbit(a) {if (fly) return; const t = performance.now(); if (t - orbitAt > 400) seat(true); orbitAt = t; cam.position.sub(ctl.target).applyAxisAngle(new T.Vector3(0, 1, 0), a).add(ctl.target); wake();}
const DIR = {koko:[.32,.05,1], sydan:[.25,.12,1], aivot:[-1,.28,.55], korva:[.62,.18,1], hammas:[1,.12,.35], selkaranka:[-1,.05,.35], selkasiteet:[-1,.1,-.55], jalkatera:[1,.55,.75], polvi:[.75,.1,1], kasi:[.25,.1,1], kasisiteet:[.25,.1,1], jalkasiteet:[1,.55,.75], lantio:[.3,.3,1], kallo:[.55,.08,1], paa:[.6,.06,1]}; if (nainen.on) Object.assign(DIR, nainen.DIR);
function pads() { // room taken by panels, so that the subject sits in the free area
  const w = innerWidth, h = innerHeight, box = i => {const e = $(i); return e && !e.hidden && e.offsetParent !== null || e && getComputedStyle(e).position === 'fixed' && getComputedStyle(e).display !== 'none' && !e.hidden ? e.getBoundingClientRect() : null;};
  const run = box('run'), note = box('note') || box('info') || box('liikek'), lay = box('layers'), bar = box('bar'); let l = 14, r = 14, t = Math.max($('ala') ? 40 : 64, box('views')?.bottom || 0, box('modes')?.bottom || 0, w <= 1000 && h > 500 && F?.tab === 'vaivat' && box('menu')?.top < h/2 ? box('menu').bottom : 0) + 8, b = h - Math.min(run?.top || h, bar?.top || h, box('hint')?.top || h, box('ala')?.top || h) + 10;
  if (w <= 640 && h > 500 && !near.box.hidden && !$('ala')) t = Math.max(t, near.box.getBoundingClientRect().bottom + 8);
  if (w > 1000) {r = 40; t = Math.max(t, (box('korva')?.bottom || 0) + 6);}
  const sw = w <= 640 && !lay && !note && box('keho'); if (sw) b = Math.max(b, h - sw.top + 4); // the feet stay clear of the Mies/Nainen switch
  if (h <= 500 && run && !lay && !$('ala')) {b = 12; l = Math.min(run.right + 12, w*.62);} // phone on its side: the strip stands beside the body, not under it
  if (lay) {if (lay.width > w*.6) b = Math.max(b, Math.min(h - lay.top, h*.56) + 8); /* a list pulled over the whole screen does not squeeze the body into what is left: it stays as it was behind the list */ else l = lay.right + 16;}
  if (note?.width) {if (note.width > w*.6) b = Math.max(b, h - note.top + 8); else r = w - note.left + 16;}
  return {l, r, t, b, ob:['menu', 'keho', 'korva', 'piilot', 'jaa', 'vainm', 'kam'].map(box).filter(Boolean)};
}
const reachV = new T.Vector3(), reach = (b, p, o) => {const [lo, hi] = !core.posed && core.span(p) || [-1e9, 1e9]; for (const c of [p.box.min, p.box.max]) {reachV.copy(c); reachV.y = T.MathUtils.clamp(c.y, lo, hi); b.expandByPoint(reachV.add(o));}}; // the box grows to the part, moved by o, only as far as the part shows
function frame(L, dir, keep) {
  if (!L.length) return; framed = L; touched = false; const b = new T.Box3(), t = new T.Vector3();
  for (const p of L) {const o = turned(p, Rd.copy(p.to)).multiplyScalar(ex); reach(b, p, o);}
  const C = home = b.getCenter(new T.Vector3()), d = keep ? cam.position.clone().sub(ctl.target).normalize() : new T.Vector3(...dir).normalize();
  const right = new T.Vector3(0,1,0).cross(d).normalize(), up = d.clone().cross(right); let w = 0, h = 0, dp = 0;
  for (let i = 0; i < 8; i++) {t.set(i&1?b.max.x:b.min.x, i&2?b.max.y:b.min.y, i&4?b.max.z:b.min.z).sub(C); w = Math.max(w, Math.abs(t.dot(right))); h = Math.max(h, Math.abs(t.dot(up))); dp = Math.max(dp, t.dot(d));}
  const q = pads(), W = Math.max(120, innerWidth - q.l - q.r), H = Math.max(120, innerHeight - q.t - q.b), k = Math.tan(cam.fov*Math.PI/360);
  let dist = Math.max(h*innerHeight/H, w*innerHeight/W)/k*1.04 + dp*.72;
  const apart = ex > .02 && !L[0].pts ? {at:t.clone().set(0, 0, 0), pts:L.flatMap(p => {const o = turned(p, Rd.copy(p.to)).multiplyScalar(ex), {min:a, max:c} = p.box, r = []; for (let i = 0; i < 8; i++) r.push((i&1 ? c.x : a.x) + o.x, (i&2 ? c.y : a.y) + o.y, (i&4 ? c.z : a.z) + o.z); return r;})} : L[0];
  if (apart.pts) { // a whole movement, or parts pulled apart: fitted point by point, closer than its bounding box would allow
    const S = apart.pts, e = [1e9, -1e9, 1e9, -1e9], {x:ax, y:ay, z:az} = apart.at, n = S.length, {x:rx, y:ry, z:rz} = right, {x:ux, y:uy, z:uz} = up, {x:dx, y:dy, z:dz} = d; let cx = C.x, cy = C.y, cz = C.z; // over a hundred thousand points: plain numbers only
    for (let i = 0; i < n; i += 3) {const x = S[i] + ax - cx, y = S[i+1] + ay - cy, z = S[i+2] + az - cz, a = x*rx + y*ry + z*rz, b = x*ux + y*uy + z*uz; if (a < e[0]) e[0] = a; if (a > e[1]) e[1] = a; if (b < e[2]) e[2] = b; if (b > e[3]) e[3] = b;} C.addScaledVector(right, (e[0] + e[1])/2).addScaledVector(up, (e[2] + e[3])/2);
    dist = 0; cx = C.x; cy = C.y; cz = C.z; const ih = innerHeight; for (let i = 0; i < n; i += 3) {const x = S[i] + ax - cx, y = S[i+1] + ay - cy, z = S[i+2] + az - cz, v = Math.max(Math.abs(x*ux + y*uy + z*uz)*ih/H, Math.abs(x*rx + y*ry + z*rz)*ih/W)/k*1.05 + (x*dx + y*dy + z*dz); if (v > dist) dist = v;}
  }
  fly = {p0:cam.position.clone(), t0:ctl.target.clone(), t1:C, d1:d, r0:cam.position.distanceTo(ctl.target), r1:Math.max(dist,.5), t:calm ? 1 : 0, s:performance.now(), o0:{...shift}, o1:{x:(q.r-q.l)/2, y:(q.b-q.t)/2}};
  wake();
}
let shift = {x:0, y:0};
/* What the controls hold on to. They turn, slide and zoom by the distance of ctl.target, which stayed at the depth of the middle of the body: close to a foot it was centimetres off the skin, and the picture slid as if it were steered from afar.
   So when a gesture begins, the target is moved along the line of sight to the surface that is looked at. The picture does not change by it. at: the points of the screen asked first; turn: a turn goes round the middle of what was framed, as far as that is near the surface. A tenth of the distance under it, the surface follows the finger one to one */
let home = null; const seat = (turn, ...at) => {
  if (!ready || fly || F?.block || !ctl.enabled || turn && !touched) return; cam.updateMatrixWorld(); const x = innerWidth/2 - shift.x, y = innerHeight/2 - shift.y, s = Math.min(innerWidth, innerHeight)*.16, L = [[x, y], [x - s, y], [x + s, y], [x, y - s], [x, y + s]]; let d = 0;
  for (const q of turn ? [...L, ...at] : [...at, ...L]) if (d = core.depth(cam, q[0], q[1], solidly)) break; if (!d) return; const f = cam.getWorldDirection(new T.Vector3());
  if (turn) d = T.MathUtils.clamp(home ? home.clone().sub(cam.position).dot(f) : d, d + Math.min(d*.1, .4), d*1.1); ctl.target.copy(cam.position).addScaledVector(f, T.MathUtils.clamp(d, ctl.minDistance, ctl.maxDistance));
};
let framed = [], touched = false; // what was framed last, and whether the user has moved the picture since
function nudge() { // a panel opened or closed: refit the subject to the free area, or only slide it if the user has chosen the zoom
  if (!ready) return; if (!touched) return frame(framed, fly?.d1.toArray(), !fly); const q = pads(), d = cam.position.clone().sub(ctl.target), r = d.length();
  fly = {p0:cam.position.clone(), t0:ctl.target.clone(), t1:fly?.t1 || ctl.target.clone(), d1:fly?.d1 || d.normalize(), r0:r, r1:fly?.r1 || r, t:0, s:performance.now(), o0:{...shift}, o1:{x:(q.r-q.l)/2, y:(q.b-q.t)/2}}; wake();
}
function sheet(open) { // the left panel on phones and tablets
  if (innerWidth > 1000) return; const was = $('layers').classList.contains('open'); if (was === !!open) return; const keys = document.activeElement?.matches?.(':focus-visible');
  $('layers').classList.toggle('open', open); document.body.classList.toggle('sheet', open); $('menu').setAttribute('aria-expanded', !!open); if (open) $('layers').scrollTop = 0;
  if (keys) $(open ? 'sheetx' : 'menu').focus(); nudge();
}
let guide = false; /* the hint on the screen tells how to do something: the first thing done takes it away. A notice of a fault stays until the model is touched */
function hint(t, how) {guide = !!how; $('hint').textContent = t || ''; $('hint').hidden = !t;}
for (const n of ['click', 'input', 'wheel']) addEventListener(n, () => {if (guide && ready) hint();}, {capture:true, passive:true});

/* ---------- address: every view, part, movement and condition has its own link, and Back works ---------- */
let routing = true, here = location.hash; const slug = s => s.replace(/[^A-Za-z0-9]+/g, '-'); // only plain #names survive in a shared link
function link(h) {h = '#' + nainen.full(slug(h)); if (routing || location.hash === h || h === '#' && !location.hash) return; here = h === '#' ? '' : h; try {location.hash = h;} catch {}}
function route() {
  if (nainen.other(location.hash)) return location.reload();
  const [h, state] = share.split(nainen.plain(location.hash.slice(1))), i = h.indexOf('-'), k = i < 0 ? h : h.slice(0, i), end = h.endsWith('-liitos'), id = i < 0 ? '' : h.slice(i + 1, end ? -7 : undefined); let p; routing = true; here = location.hash;
  try {
    if (k === 'tietoa') {if (!view || !framed.length) setView('koko', 1); about.open(id, 1).catch(() => {});}
    else if (F.tabs.includes(k)) {const ok = !id || !/^(liike|keho|vaivat)$/.test(k) || /^(vapaa|koostumus.*)$/.test(id) || document.querySelector(`[data-c="${CSS.escape(F.realId(id))}"]`) || F.finds.some(o => o.id === F.realId(id)); F.go(k, 0, ok ? F.realId(id) : '', 1); if (!ok) lost();}
    else {if (F.tab !== 'rakenne') F.go('rakenne'); if (k === 'osa' && (p = P.find(p => p.m && slug(p.id) === id))) isolate(p, end); else {setView(h || 'koko', 1); if (h && !VIEWS[h]) lost();}}
  } finally {routing = false;}
  if (state) setTimeout(() => share.unpack(state), F.tab === 'rakenne' ? 60 : 900); // the exact view of a shared link, once the place itself is open
}
const lost = () => {hint('Linkin kohdetta ei löytynyt. Etsi se haulla.');};
let kept = null; // the view left behind when another tab is opened, so that it is there again on the way back
function comeBack() {
  if (routing || !kept || nainen.on) return false; const [h, s, b] = kept, p = h.startsWith('osa-') && P.find(p => p.m && 'osa-' + slug(p.id) === h.replace(/-liitos$/, '')); kept = null;
  if (p) {isolate(p, h.endsWith('-liitos')); before = b || before; info();} else setView(h || 'koko'); setTimeout(() => {if (F.tab === 'rakenne') share.unpack(s);}, 60); return true;
}
const hop = () => {const r = routing; routing = true; try {F.go('rakenne');} finally {routing = r;}}; // on the way to a part: the whole body between is not a step for Back
function setShift() {cam.setViewOffset(innerWidth, innerHeight, shift.x, shift.y, innerWidth, innerHeight);}
function lights(L) {if (F?.block) L = [{box:new T.Box3().setFromObject(F.block.group), off:new T.Vector3()}]; // fit the shadow camera to what is shown
  const b = new T.Box3(), t = new T.Vector3(); const lo = b.min, hi = b.max; for (let i = 0; i < L.length; i++) {const p = L[i], q = p.box.min, r = p.box.max, o = p.off; if (q.x + o.x < lo.x) lo.x = q.x + o.x; if (q.y + o.y < lo.y) lo.y = q.y + o.y; if (q.z + o.z < lo.z) lo.z = q.z + o.z; if (r.x + o.x > hi.x) hi.x = r.x + o.x; if (r.y + o.y > hi.y) hi.y = r.y + o.y; if (r.z + o.z > hi.z) hi.z = r.z + o.z;}
  if (b.isEmpty()) return; const C = b.getCenter(new T.Vector3()), R = b.getSize(t).length()/2;
  key.target.position.copy(C); key.position.copy(C).add(new T.Vector3(...(F?.valo || [-.75,.95,1.1])).normalize().multiplyScalar(R*2.2));
  Object.assign(key.shadow.camera, {left:-R, right:R, top:R, bottom:-R, near:R*.8, far:R*3.6}); key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = R*.0028; key.shadow.radius = 2.5;
  rim.target.position.copy(C); rim.position.copy(C).add(new T.Vector3(1.1,.45,-1.2)); rim2.target.position.copy(C); rim2.position.copy(C).add(new T.Vector3(-1.2,-.1,-.9)); under();
}

// looked at from below, such as the sole of the foot, one of the back lights comes from the viewer's side
function under() {const d = cam.position.clone().sub(ctl.target).normalize(), k = T.MathUtils.smoothstep(-d.y, .3, .75); if (k) rim2.position.copy(rim2.target.position).add(new T.Vector3(-1.2,-.1,-.9).lerp(d.add(new T.Vector3(-.35,.1,.1)), k)); return k;}

/* ---------- joint lines ---------- */
const lineG = new T.BufferGeometry(), lines = new T.LineSegments(lineG, new T.LineBasicMaterial({color:'#ffd9a8', transparent:true, opacity:.75, depthTest:false}));
const dots = new T.Points(lineG, new T.PointsMaterial({color:'#ffd9a8', size:5, sizeAttenuation:false, transparent:true, opacity:.95, depthTest:false}));
lines.renderOrder = dots.renderOrder = 9; lines.frustumCulled = dots.frustumCulled = false; scene.add(lines, dots);
function drawLines() {
  const v = []; const on = sel && exNow > .02 && sel.m && st(sel) === 2;
  if (on) for (const [k,x,y,z] of sel.c3) {const o = P[k]; if (!o.m || st(o) !== 2) continue; const a0 = new T.Vector3(x*.01, z*.01, -y*.01), b0 = a0.clone(); if (core.posed) {core.xf(sel.dom, a0); core.xf(o.dom, b0);}
    v.push(a0.x+sel.off.x, a0.y+sel.off.y, a0.z+sel.off.z, b0.x+o.off.x, b0.y+o.off.y, b0.z+o.off.z);}
  lines.visible = dots.visible = v.length > 0; if (!v.length) return;
  lineG.setAttribute('position', new T.Float32BufferAttribute(v, 3));
}

/* ---------- labels ---------- */
let pressAt = 0, frames0 = [0, 0]; const press = presses(n => {if (frames0[0] !== n) frames0 = [n, frameNo]; return !core?.making && !F?.working && (dirty <= 0 || frameNo > frames0[1]);}); for (const n of ['click', 'keydown', 'resize', 'hashchange']) addEventListener(n, () => {pressAt = performance.now(); room = null;}, true);
const pool = []; let room = null, roomAt = 0; const roomy = () => {const t = performance.now(); if (!room || t - roomAt > (t - moveAt < 700 && t - pressAt > 1000 ? 2000 : 250)) {room = pads(); roomAt = t;} return room;}; // reading the page layout every frame is slow
let shown = []; // names on screen; once the picture rests, those whose part is hidden behind another are taken off one by one
const masked = new Set(), clear = new Set(), aside = new Map(); let look = 0, rounds = 0, again = false; // parts found covered, until the picture changes; their places go to names of parts in sight
const touch1 = (x, y, p) => {const h = core.pick(cam, x, y, p => st(p) === 2); if (h?.p !== p) return false; const r = core.pick(cam, x, y, o => o === p, true)?.rest; if (r) aside.set(p.k, {v:new T.Vector3(r[0]*.01, r[2]*.01, -r[1]*.01), at:turn}); return !!r;};
const anchor = (p, v) => {const a = aside.get(p.k); if (a) {v.copy(a.v); if (core.posed) core.xf(p.dom, v);} else if (p.near) {v.copy(p.near); if (core.posed) core.xf(p.dom, v);} else v.copy(p.c); return v.add(p.off);}; // the place of the name, fixed to the part itself
function inSight(o) { // the middle of a large part is covered: some other place of it that shows
  const b = o.p.box, v = new T.Vector3(), q = roomy(); let a = 1e9, c = -1e9, d = 1e9, e = -1e9; for (let i = 0; i < 8; i++) {v.set(i&1 ? b.max.x : b.min.x, i&2 ? b.max.y : b.min.y, i&4 ? b.max.z : b.min.z).add(o.p.off).project(cam); const x = (v.x+1)/2*innerWidth, y = (1-v.y)/2*innerHeight; a = Math.min(a, x); c = Math.max(c, x); d = Math.min(d, y); e = Math.max(e, y);}
  if (Math.min(c - a, e - d) < 50) return null; for (const [i, j] of [[.3,.35],[.7,.35],[.5,.25],[.3,.65],[.7,.65],[.5,.75],[.2,.5],[.8,.5]]) {const x = a + (c-a)*i, y = d + (e-d)*j; if (x > q.l && x < innerWidth - q.r && y > q.t && y < innerHeight - q.b && touch1(x, y, o.p)) return aside.get(o.p.k).v;} return null;
}
const beyond = p => {const s = !aside.has(p.k) && core.span(p), y = s && (p.near || p.rc).y; return !!s && (y < s[0] || y > s[1]);}; // the middle of the part is outside the area on show
let turn = 0, tags = [], late = false, sig = ''; const was = new Set(), held = new Set(); // was: names in sight before the last movement; held: names on the screen now
function afresh() {turn++; was.clear(); for (const k of held) if (!masked.has(k)) was.add(k); masked.clear(); clear.clear(); look = rounds = 0; again = false; late = false;}
function settle() {if (late && performance.now() - moveAt > (ctl.state === -1 ? 120 : 500)) {afresh(); labels(1);}} // the picture came to rest: only now are names given new places
function sight() { // one name per resting frame
  if (F?.tab !== 'rakenne' || rounds > 5 || !shown.length) return; const o = shown[look++];
  if (o) {if (!o.gone && o.p !== sel && !clear.has(o.p.k)) {const h = core.pick(cam, o.x, o.y, p => st(p) === 2), a = aside.get(o.p.k); if (h?.p !== o.p && (h?.p || a)) {const s = a?.at === turn || THIN[o.p.s] ? null : inSight(o); if (s) {clear.add(o.p.k); if (was.has(o.p.k)) {const v = anchor(o.p, new T.Vector3()).project(cam); place(o.e, o.x = (v.x+1)/2*innerWidth, o.y = (1-v.y)/2*innerHeight);} else o.e.hidden = true;} else {masked.add(o.p.k); aside.delete(o.p.k); was.delete(o.p.k); held.delete(o.p.k); o.e.hidden = true;} o.gone = again = true;} else {clear.add(o.p.k); held.add(o.p.k); o.e.hidden = false;}} return;}
  look = 0; if (again || !rounds) {again = false; rounds++; labels(1);} else rounds = 9;
}
/* while the picture moves, the names on it only follow their parts; one that turns away or leaves the picture goes once and comes back at rest */
function follow() {
  const v = new T.Vector3(), q = roomy(); late = true; for (const g of tags) {if (g.e.hidden || g.gone) continue; g.at(v); const d = v3.copy(cam.position).sub(v).normalize().dot(g.d); v.project(cam); const x = (v.x+1)/2*innerWidth, y = (1-v.y)/2*innerHeight;
    if (d < .8 || v.z > 1 || x < q.l || x > innerWidth - q.r || y < q.t || y > innerHeight - q.b) {g.gone = g.e.hidden = true; if (g.p) held.delete(g.p.k); const s = shown.find(s => s?.e === g.e); if (s) s.gone = true;} else place(g.e, x, y);}
}
const tag = (e, p, at) => {const v = at(new T.Vector3()); tags.push({e, p, at, d:cam.position.clone().sub(v).normalize()});};
const THIN = {nerve:.35, nervep:.3, vein:.3, artery:.35, lymf:.3}; // long and thin: a large box, little to see
/* a name beside its dot: on the right, on the left when the right edge is near, on two lines when neither side has room. The dot stays on the part. */
function put(n, text, x, y, used, q, must, side, p) {
  const w = innerWidth, tw = text.length*6.7 + 6, R = w - q.r - x - 10, L = x - 10 - Math.max(8, q.l - 6); let left = !!(tw > R && L > R || side && tw <= L); if (p && p.lside !== undefined && tw <= (p.lside ? L : R)) left = p.lside; let room = left ? L : R, k = Math.ceil(tw*(tw > room ? 1.15 : 1)/room); if (room < 90 || k > (must ? 4 : 2)) return null;
  const at = l => {const m = Math.min(tw, l ? L : R); return [l ? x - 10 - m : x - 4, y - 9, l ? x + 4 : x + 10 + m, y - 9 + 17*k];}, hit = r => used.some(u => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]); let r = at(left);
  if (hit(r)) {if (k > 1 || tw > (left ? R : L)) return null; left = !left; r = at(left); if (hit(r)) return null;} used.push(r); if (p) p.lside = left;
  const e = take(text); if (e.textContent !== text) e.textContent = text; e.classList.toggle('v', left); e.classList.toggle('w', k > 1); e.classList.toggle('b', !!F?.block || nainen.on); e.style.maxWidth = k > 1 ? (left ? L : R) + 'px' : '';
  e.left = left; place(e, x, y); e.style.color = ''; e.hidden = false; return e;
}
const place = (e, x, y) => {e.style.transform = e.left ? `translate(calc(${x - 10 | 0}px - 100%),${y - 9 | 0}px)` : `translate(${x + 10 | 0}px,${y - 9 | 0}px)`;};
let pass = 0; function take(text) { // every name keeps its own element, so that one name never turns into another
  const t = performance.now(); let e = pool.find(e => e.pass !== pass && e.textContent === text) || pool.find(e => e.pass !== pass && e.hidden && t - e.last > 400 && e.pass < pass - 1); if (!e) pool.push(e = $('labels').appendChild(html('span'))); e.pass = pass; e.last = t; return e;
}
const LAYERS = ['sarveiskerros', 'orvaskesi', 'verinahka', 'ihonalaiskudos', 'karvatuppi', 'talirauhanen', 'hikirauhanen', 'karvankohottajalihas', 'hiussuonet', 'hermopaate', 'karva', 'hikitiehyt', 'pintapunos', 'nystykerros', 'pacini', 'meissner', 'valtimo', 'laskimo', 'hermo', 'karvasipuli', 'hikihuokonen', 'karvanysty', 'pullistuma', 'matriksi', 'melanosyytit']; // names on the cross-section of the skin, the ones explained in the text first
function layers(used) {
  const q = roomy(), g = F.block.group, D = F.block.parts, mz = Math.max(...D.map(d => d.anchor.z)), eye = g.worldToLocal(cam.position.clone()), v = new T.Vector3(); let n = 0; g.updateMatrixWorld();
  const chosen = F.block.chosen; const order = F.block.order || LAYERS; for (const id of chosen ? [chosen, ...order.filter(k => k !== chosen)] : order) {const d = D.find(d => d.id === id); if (!d || d.hidden || n >= (small ? 9 : 14) || /^karva$|tuppi|kohottaja/.test(id) && F.block.want?.hair < .3) continue; const a = d.anchor, front = a.z > mz - .45; if (F.block.tieto ? d.ulos && eye.clone().sub(a).dot(d.ulos) < .3 : (front ? eye.z - a.z : (eye.x - a.x)*Math.sign(a.x)) < .3) continue; // this face of the block is turned away
    v.copy(a); g.localToWorld(v).project(cam); const x = (v.x+1)/2*innerWidth, y = (1-v.y)/2*innerHeight; if (x < q.l || x > innerWidth - q.r || y < q.t || y > innerHeight - q.b) continue; if (put(n, d.n, x, y, used, q, false, d.w || /^(orvaskesi|tali|karvatuppi)/.test(id))) n++;} for (const e of pool) e.classList.toggle('osuma', !!chosen && e.pass === pass && e.textContent === D.find(d => d.id === chosen)?.n);
  return n;
}
const v3 = new T.Vector3(), pinE = []; // rings on the affected spots of the open condition
function labels(rest) {
  const LV = names && ready && !fly ? rest ? live() : onShow() : []; let full = !!rest;
  if (!rest) {let s = 7; for (const p of LV) s = (s*31 + p.k) % 1e9; s = [s, names, !!fly, sel?.k, joint, plane, F?.tab, view, exNow > .12, F?.block?.rev, F?.block?.chosen, U.uPl.value.w, F?.pins?.length, F?.hot?.size, F?.quiet, F?.block?.group.visible, innerWidth, innerHeight].join(); if (s !== sig || F?.block?.group.visible) {sig = s; full = true; afresh(); late = true;}} // something else was put on show
  const prev = full ? new Set(held) : held; if (full) {shown = []; tags = []; held.clear(); pass++;} const pins = F?.pins || [], pv = new T.Vector3(), keep = [], rings = [], spot = fly ? [] : pins.map(m => {pv.copy(m.at).project(cam); const x = (pv.x+1)/2*innerWidth, y = (1-pv.y)/2*innerHeight, r = Math.min(m.bare === 2 ? 9 : m.bare ? 40 : 26, Math.max(9, m.r*.01/pv.copy(m.at).distanceTo(cam.position)*innerHeight/(2*Math.tan(cam.fov*Math.PI/360)))); return [x - r, y - r, x + r, y + r];}); // a name keeps clear of the other rings while there is room
  pins.forEach((m, i) => {const e = pinE[i] || (pinE[i] = $('labels').appendChild(html('b'))); pv.copy(m.at).project(cam); const x = (pv.x+1)/2*innerWidth, y = (1-pv.y)/2*innerHeight, away = m.dir && pv.copy(cam.position).sub(m.at).normalize().dot(v3.fromArray(m.dir)) < -.12, q = roomy(); if (m.dir) pv.copy(m.at).project(cam); e.hidden = fly || away || pv.z > 1 || x < q.l || y < q.t || x > innerWidth - q.r || y > innerHeight - q.b; if (e.hidden) return;
    const r = Math.min(m.bare === 2 ? 9 : m.bare ? 40 : 26, Math.max(9, m.r*.01/pv.copy(m.at).distanceTo(cam.position)*innerHeight/(2*Math.tan(cam.fov*Math.PI/360)))); rings.push([x - r, y - r, x + r, y + r]); let o = m.n || '', way = ''; const w = o.length*7.5, dx = Math.max(8 - x, Math.min(-w/2, innerWidth - 8 - w - x));
    for (const free of [1, 0]) if (o && !way) {const hit = (a, y) => keep.some(k => Math.abs(k[2] - y) < 20 && a < k[1] && a + w > k[0]) || free && spot.some((k, j) => j !== i && a < k[2] && a + w > k[0] && y + 9 > k[1] && y - 9 < k[3]); way = (m.side !== 'vas' || x - r - 8 - w < 6) && m.side !== 'ala' && x + w + 40 <= innerWidth - q.r && !hit(x + r + 8, y) ? 'r' : m.side !== 'ala' && x - r - 8 - w > Math.max(6, q.l - 60) && !hit(x - r - 8 - w, y) ? 'vas' : !hit(x + dx, y + r + 14) ? 'ala' : ''; if (!way) {if (!free) o = '';} else keep.push(way === 'r' ? [x + r + 8, x + r + 8 + w, y] : way === 'vas' ? [x - r - 8 - w, x - r - 8, y] : [x + dx, x + dx + w, y + r + 14]);}
    o = o && '\u2066' + o + '\u2069'; if (e.textContent !== o) e.textContent = o; e.style.setProperty('--r', r + 'px'); e.style.opacity = .35 + .65*U.uSev.value; e.classList.toggle('paljas', !!(m.bare === 2 || m.bare && r > 11)); e.classList.toggle('vas', way === 'vas'); e.classList.toggle('ala', way === 'ala'); e.style.setProperty('--dx', dx + 'px'); e.style.transform = `translate(${x|0}px,${y|0}px)`;});
  for (let i = pins.length; i < pinE.length; i++) pinE[i].hidden = true;
  if (!full) {follow(); return;}
  let n = 0; const L = LV, w = innerWidth, h = innerHeight, v = new T.Vector3(), used = keep.map(([a, b, y]) => [a - 4, y - 11, b + 4, y + 11]).concat(rings, roomy().ob.map(o => [o.left - 4, o.top - 4, o.right + 4, o.bottom + 4]));
  if (names && ready && !fly && F?.block?.group.visible) n = layers(used); else if (names && ready) {
    const near = sel ? new Set([sel.k, ...(joint ? sel.c3.map(c => c[0]) : [])]) : null, all = (isolated() || exNow > .12) && !F?.quiet && !(F?.few && F.tab === 'vaivat' && exNow < .12);
    if (!all && !sel && F?.tab !== 'vaivat') {for (const e of pool) e.hidden = true; return;} // no names to place
    const q = roomy(), limit = F?.tab !== 'rakenne' ? 9 : small ? 12 : nainen.on && !scope && exNow > .5 ? 12 : 22;
    const sx = cam.position.x - ctl.target.x, side = exNow < .3 && Math.abs(sx) > .5*cam.position.distanceTo(ctl.target) ? Math.sign(sx) : 0; // seen from the side, the far one of a pair is behind the near one: only the near one is named
    const far = p => side && p !== sel && p.e && p.c.x*side < 0 && st(P[p.twin ??= P.find(o => o.n === p.n && o.e && o.e !== p.e && o.s === p.s)?.k ?? p.k]) === 2 && P[p.twin] !== p;
    const c = L.filter(p => !masked.has(p.k) && !far(p) && !beyond(p)).map(p => {anchor(p, v); const depth = v.distanceTo(cam.position), size = p.box.getSize(v.clone()).length()/depth*(p === sel ? 1 : THIN[p.s] || 1)*(prev.has(p.k) ? 1.6 : 1); anchor(p, v).project(cam); return {p, x:(v.x+1)/2*w, y:(1-v.y)/2*h, z:v.z, s:size + (near?.has(p.k) ? 10 : 0) + (p === sel || F?.tab === 'vaivat' && F.hot?.has(p.id) ? 10 : 0)};})
      .filter(o => o.z < 1 && !(plane && U.uPl.value.x*(o.p.c.x+o.p.off.x) + U.uPl.value.y*(o.p.c.y+o.p.off.y) + U.uPl.value.z*(o.p.c.z+o.p.off.z) > U.uPl.value.w) && o.x > q.l && o.x < w - q.r && o.y > q.t && o.y < h - q.b && (p => p === sel || F?.tab === 'vaivat' && F.hot?.has(p.id) || near?.has(p.k) && joint || all && o.s > .05*(THIN[o.p.s] || 1))(o.p)).sort((a,b) => b.s - a.s);
    for (const o of c) {
      if (n >= limit) break; const e = put(n, view === 'hammas' || o.p.ham !== undefined && F?.tab === 'vaivat' ? o.p.n.split(',')[0] : o.p.lab, o.x, o.y, used, q, o.p === sel, false, o.p); if (!e) continue; held.add(o.p.k); if (o.p === sel) e.style.color = 'var(--hot)'; if (F?.tab === 'rakenne' && o.p !== sel && !clear.has(o.p.k) && !was.has(o.p.k)) {e.hidden = true; held.delete(o.p.k);} shown[n] = {e, p:o.p, x:o.x, y:o.y}; tag(e, o.p, v => anchor(o.p, v)); n++; // at rest a new name waits until its part is seen to be in sight
    }
  }
  if (view === 'korva' && names && ready && !fly && !plane && exNow < .05) {const p = P.find(p => p.id === 'korvalehti_L'), q = roomy(); if (p && p.m && st(p) === 2) for (const [t, x, y, z] of EAR) {const at = v => {v.set(x, z, -y).multiplyScalar(.01); if (core.posed) core.xf(p.dom, v); return v.add(p.off);}; at(v); const d = v3.copy(cam.position).sub(v).normalize(); if (d.x*.85 + d.z*.53 < .25) continue; v.project(cam); const X = (v.x+1)/2*w, Y = (1-v.y)/2*h; if (X > q.l && X < w - q.r && Y > q.t && Y < h - q.b ) {const e = put(n, t, X, Y, used, q, false, false); if (e) {tag(e, null, at); n++;}}}}
  for (const e of pool) if (e.pass !== pass) e.hidden = true;
}

/* ---------- actions ---------- */
const CUTDIR = {pysty:[1,.1,.35], etu:[.2,.1,1], poikki:[.2,1,.6]}; // look at the cut face
function setView(k, quiet, side = 'L') {
  limbSide = side; if (!nainen.on && OLDVIEW[k]) k = OLDVIEW[k]; const zone = !nainen.on && ZONE.get(k) && zonesNow().get(k), of = L => sided(L, zone); before = null; if (!VIEWS[k]) k = 'koko'; if (plane && view !== k) setPlane(null); view = k; const f = VIEWS[k][1]; show(); hideAreas(0); joint = false; select(null, 1); // a cut belongs to the view it was made in
  scope = zone ? new Set(of([...zone.parts, ...zone.mukana ? P.filter(p => p.m && zone.mukana(p)) : []]).map(p => p.k)) : f ? new Set(P.filter(p => p.m && f(p)).map(p => p.k)) : null; if (zone?.raja) edges.set(scope, {lo:zone.raja[0], hi:zone.raja[1], own:new Set(zone.parts.map(p => p.k))}); // what runs on past the area fades away at its edge
  if (!f) SYS.forEach(y => {mode[y.k] = y.off ? 0 : y.k === 'iho' ? 1 : 2; dis[y.k].value = 0;});
  if (nainen.on) {nainen.dim(k, P, faint); nainen.cutting(k, plane, P, faint);}
  const limb = !zone && /^kasi$|^kasisiteet$|^jalkatera$|^jalkasiteet$/.test(k); if (limb || k === 'kasi') for (const p of P) if (p.id.startsWith('kasi_jannekalvo')) faint.add(p.k); if (limb) for (const p of P) if (p.m && f(p) && p.rbox.max.y - p.rbox.min.y > (k[0] === 'j' ? 3 : 1.9)) faint.add(p.k); // what reaches far up the limb is only an outline
  if (k === 'hammas') for (const p of P) if (p.en === 'mandible') faint.add(p.k);
  if (k === 'korva') for (const p of P) if (auricle(p)) {if (earMode === 1) faint.add(p.k); else if (!earMode) hidden.add(p.k);} // whole, as an outline round the small parts, or off
  if (zone) for (const p of P) if (p.s === 'lymf' && scope.has(p.k)) hidden.add(p.k); // as in the whole body: they come from the list
  if (k === 'paa') for (const p of P) if (auricle(p)) hidden.add(p.k); // the skin is off, so the ear is its cartilage; the auricle comes back from the list
  $('korva').hidden = k !== 'korva';
  if (!quiet) hint(); if (plane) $('cutpos').value = .5; setEx(k === 'hammas' ? .7 : f ? 0 : ex > .02 && !quiet ? 0 : ex); apply(); const near = zone && (k !== 'korva' || earMode > 1) ? of(zone.parts.filter(p => !zone.long.has(p))) : limb ? live().filter(p => p.s === 'bone') : nainen.on ? nainen.near(k, live()) : k === 'korva' && earMode < 2 ? [...live(), ...earMode ? P.filter(p => p.m && p.e === 'L' && auricle(p)) : []].filter(p => /cochlea|semicirc|malleus|incus|stapes|tympanic/.test(p.en) || auricle(p)) /* an outline is not among the live ones, but it must fit in the picture */ : k === 'hammas' ? live().filter(p => p.ham !== undefined) : k === 'polvi' ? live().filter(p => /patella/.test(p.en) || p.s === 'lig' && p.rbox.max.y - p.rbox.min.y < 1.5) : []; frame(near.length ? near : nainen.on && !f ? P.filter(p => p.m && st(p)) : live(), plane ? CUTDIR[plane] : k === 'korva' && earMode < 2 ? [.18,.22,1] : zone ? zone.puoli && limbSide === 'R' ? [-zone.suunta[0], zone.suunta[1], zone.suunta[2]] : zone.suunta : DIR[k] || DIR.koko); F?.kuvaView?.(k);
  if (!quiet) link(k === 'koko' ? '' : k);
}
function select(p, quiet) {
  const had = !!sel; sel = p; if (esiin && p !== esiin) {esiin = null; apply();} if (!p) joint = false; info(); if (p) $('say').textContent = p.lab; if (!quiet) {ui(); if (had !== !!p && innerWidth <= 1250) nudge();} wake();
}
/* in a movement the bar for spreading and cutting waits behind a button, unless it is in use; closing it puts the body back whole */
function tools(on) {if (document.body.classList.contains('palkki') === on) return; document.body.classList.toggle('palkki', on); $('tyon').setAttribute('aria-expanded', on); nudge();}
$('tyon').onclick = () => {const on = !document.body.classList.contains('palkki'); if (!on) {if (ex) setEx(0); setPlane(null);} tools(on);};
function setEx(v) {ex = +v; if (ex && !document.body.classList.contains('palkki')) tools(true); if (ex && stale) layout(); $('ex').value = ex; $('ex').style.setProperty('--p', ex*100 + '%'); wake(1);}
/* what was on the screen before a part was taken apart from it, so that the way back leads there and not to the bare part or the whole body */
let before = null, solo = false;
/* the slider that brings back the surroundings of a part or an injury */
let spreadFrom = null; const near = around({parts:() => P, set(S, skin, n) {if (!spreadFrom) spreadFrom = {ghosts:F ? [...F.ghosts] : [], ex}; scope = S; if (F) F.ghosts = new Set([...spreadFrom.ghosts, ...skin]); setEx(n ? 0 : spreadFrom.ex); apply();},
  moved(n, L, o) {if (o.moved) o.moved(n); else frame(n ? L.filter(p => p.s === 'bone' || p.k === sel?.k) : focus(), null, 1);}});
const phone = matchMedia('(max-width:640px) and (min-height:501px)'), nearSeat = () => {near.box.hidden = !nearShown(); near.place(!$('ala') && !near.box.hidden && phone.matches && F?.tab === 'vaivat');}; phone.addEventListener('change', nearSeat);
const nearShown = () => near.on && !!scope && (F?.tab === 'rakenne' ? !view : F?.tab === 'vaivat');
const apart = () => !view && !!scope && !!before && F?.tab === 'rakenne';
function keepBefore() {if (F?.tab === 'rakenne' && (view || !scope)) before = {view:view || 'koko', hidden:new Set(hidden), faint:new Set(faint), mode:{...mode}, areas:patches.all, ex, plane:fixed ? null : plane, cut:$('cutpos').value, p:cam.position.clone(), t:ctl.target.clone()};}
function goBack(p) {
  const b = before; if (!b) return setView('koko'); setView(b.view); show(); for (const k of b.hidden) hidden.add(k); for (const k of b.faint) faint.add(k); if (!scope) Object.assign(mode, b.mode); hideAreas(...b.areas);
  setEx(b.ex); if (b.plane) {setPlane(b.plane); $('cutpos').value = b.cut; cutAt();} apply(); if (p && st(p)) select(p); if (fly) {const d = b.p.clone().sub(b.t); fly.t1 = b.t; fly.r1 = d.length(); fly.d1 = d.normalize();} wake(1);
}
function isolate(p, withN, card) {
  solo = !card || !view && !!scope && !joint; keepBefore();
  $('korva').hidden = true; joint = !!withN; scope = new Set([p.k, ...(withN ? nainen.touch(p, P).map(c => c[0]) : [])]); show(); view = null; sel = p; setPlane(null); setEx(withN ? .8 : 0); apply(); info(); spreadFrom = null; if (F && F.tab === 'rakenne') F.ghosts.clear(); near.start(P.filter(q => scope.has(q.k))); nearSeat(); if (p.s === 'skin') near.box.hidden = true; frame(focus(), null, 1); link('osa/' + encodeURIComponent(p.id) + (withN ? '/liitos' : ''));
}
const alone = (...L) => {SYS.forEach(o => {mode[o.k] = L.includes(o.k) ? 2 : 0; dis[o.k].value = 0;}); if (F) F.kerros = {...mode}; apply();}; // in a movement: only these layers, the movement goes on
function setMode(k, v) {
  if (scope) { // inside a view such as the knee the switches act on that view only
    for (const p of P) if (scope.has(p.k) && rowOf(p).k === k) {hidden[v ? 'delete' : 'add'](p.k); faint[v === 1 ? 'add' : 'delete'](p.k);}
    if (sel && hidden.has(sel.k)) select(null, 1); apply(); return;
  }
  if (k === 'iho' && v && shed) hint('Iho näkyy, kun räjäytys on nollassa.');
  const was = mode[k]; mode[k] = v; if (F?.tab === 'liike') F.kerros = {...mode}; if (was === 2 && v === 0) dis[k].value = .001; else if (v === 2 && was !== 2) dis[k].value = calm ? 0 : .999; else dis[k].value = 0;
  apply();
}
let fixed = null; // a cut of its own direction, set by a condition
function setPlane(k, fix) {if (k && !document.body.classList.contains('palkki')) tools(true);
  fixed = fix || null; plane = k; if (nainen.on) {const v = nainen.cutting(view, k, P, faint); if (v !== null) $('cutpos').value = v; if (view === 'rasva') apply();} U.uCut.value = k ? 1 : 0; $('cutpos').hidden = !k || !!fixed;
  [...$('planes').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === (k || ''))); cutAt();
  if (k && view === 'hammas') {setEx(0); $('cutpos').value = k === 'poikki' ? .3 : .5; cutAt(); frame(live().filter(p => p.ham !== undefined), CUTDIR[k]);}
}
function through(at) { // moves the cut to a point
  const a = {pysty:'x', etu:'z', poikki:'y'}[plane], b = new T.Box3(); for (const p of live()) b.union(p.box); let v = (at[a] - b.min[a])/(b.max[a] - b.min[a] || 1); if (plane !== 'pysty') v = 1 - v; $('cutpos').value = Math.max(0, Math.min(1, v)); cutAt();
}
let cutter = null; const sliced = () => plane && !uncut; // leikkaus.js: paints what the plane cuts through. Fetched at the first cut, on a computer also beforehand when all is quiet
function cutFace(now) {
  if (!cutter && allIn && ready && (sliced() || F?.cutSoon || !thrift && !lite && now - moveAt > 6000 && now > 25000)) {cutter = {}; import('./leikkaus.js').then(async m => {const c = new m.Cutface(core, {small:thrift || lite, later:true, wake:() => wake(1)}); brewing++; try {await c.warm(cam);} finally {brewing--;} cutter = c; wake(1); if (c.ok && !nainen.on) return c.load('data/leikkaus.bin');}).catch(e => console.warn('leikkaus', e));}
  if (plane && cutter?.setFat) {const s = P.find(p => p.en === 'skin'), full = filled(), on = (!scope || full) && !fixed && exNow < .01 && !!s; cutter.setFat(on && st(s) > 0, on && (full || mode.lih === 2));} // fat under the skin belongs to the skin, the rest shows only while the muscles are there
}
const brain = () => {const p = brain.p ??= P.find(p => p.id === 'FMA61822'); return !!p?.m && st(p) > 0;};
function cutAt() {
  if (fixed) {U.uPl.value.copy(fixed()); U.uCut.value = 2; wake(2); return;}
  const v = +$('cutpos').value, edge = F?.tab === 'liike' ? .4 : .001; /* hair and moving limbs reach past the boxes */ $('cutpos').style.setProperty('--p', v*100 + '%');
  const k = plane === 'pysty' ? v : 1 - v; uncut = !!plane && k >= 1; if (plane) U.uCut.value = uncut ? 0 : 1; // at the end of the slider the body is whole, also when it moves past the box it had when the plane was set
  if (plane) {const b = new T.Box3(); for (const p of live()) reach(b, p, p.off);
    const n = {pysty:[1,0,0,'x'], etu:[0,0,1,'z'], poikki:[0,1,0,'y']}[plane], a = n[3]; U.uPl.value.set(n[0], n[1], n[2], k <= 0 ? -1e3 : uncut ? 1e3 : T.MathUtils.lerp(b.min[a] - edge, b.max[a] + edge, k));
    const MID = -.0065; if (plane === 'pysty' && k > 0 && !uncut && !nainen.on && exNow < .02 && F?.tab === 'rakenne' && Math.abs(U.uPl.value.w - MID) < .03 && brain()) U.uPl.value.w = MID;} /* near the middle the plane stops exactly between the halves of the brain, or it would shave islands off their inner faces */ else U.uPl.value.w = 1e3;
  wake();
}

/* ---------- panels ---------- */
const EYE = {2:'<circle cx="9" cy="9" r="5.6" fill="currentColor"/>', 1:'<circle cx="9" cy="9" r="5.6" stroke-dasharray="2.4 2.4"/>', 0:'<path d="M4.5 4.5l9 9M13.5 4.5l-9 9"/>'};
const WORD = {2:'näkyvissä', 1:'läpikuultava', 0:'piilossa'};
function button(t, f, c) {const b = html('button'); b.type = 'button'; b.textContent = t; if (c) b.className = c; b.onclick = f; return b;}
SYS.forEach(y => {
  const r = html('div'); r.className = 'sy'; r.style.setProperty('--c', y.c);
  const only = button(y.n, () => {if (F?.tab === 'liike') {alone(y.k); return;} link(''); scope = null; view = 'koko'; joint = false; show(); select(null, 1); SYS.forEach(o => {mode[o.k] = o === y ? 2 : o.k === 'iho' ? 1 : 0; dis[o.k].value = 0;}); apply(); frame(live(), null, 1);}); only.title = 'Näytä vain: ' + y.n;
  const s = html('div'); s.className = 'st'; y.b = [2,1,0].map(v => {const b = button('', () => setMode(y.k, v)); b.innerHTML = `<svg viewBox="0 0 18 18" color="${y.c}">${EYE[v]}</svg>`; b.title = WORD[v]; b.setAttribute('aria-label', `${y.n}: ${WORD[v]}`); s.append(b); return b;});
  r.append(only, s); $('sys').append(r);
});
/* hair has a row of its own after the skin. It is on or off, never see-through, and turning it on brings the skin it grows from */
const FUR = 'Hiukset ja karvat', skinOn = () => {const s = P.find(p => p.en === 'skin'); return !!s && st(s) === 2;}, furB = [];
function setFur(v) {fur = v; if (v && !skinOn()) setMode('iho', 2); else apply();}
if (!nainen.on) {
  const r = html('div'), s = html('div'), c = '#7a5638'; r.className = 'sy'; r.id = 'karvat'; r.style.setProperty('--c', c); s.className = 'st';
  const only = button(FUR, () => {fur = true; $('sys').querySelector('button').click();}); only.title = 'Näytä vain: iho ja karvat';
  for (const v of [2, 0]) {const b = button('', () => setFur(!!v)); b.innerHTML = `<svg viewBox="0 0 18 18" color="${c}">${EYE[v]}</svg>`; b.title = WORD[v]; b.setAttribute('aria-label', `${FUR}: ${WORD[v]}`); furB.push(b); s.append(b);}
  r.append(only, s); $('sys').firstChild.after(r); const w = button('Näytä koko iho', () => {hideAreas(0); apply();}); w.id = 'ihokoko'; w.title = 'Osa ihosta on piilotettu alueittain'; r.after(w); // for the movements, which keep the hidden areas
}
Object.entries(VIEWS).forEach(([k, v]) => {const b = button(v[0], () => setView(k)); b.dataset.k = k; $('views').append(b);});
[[2, 'Näkyy'], [1, 'Ääriviiva'], [0, 'Piilossa']].forEach(([v, n]) => {const b = button(n, () => {earMode = v; [...$('korva').querySelectorAll('button')].forEach(x => x.setAttribute('aria-pressed', x === b)); setView('korva');}); b.setAttribute('aria-pressed', v === earMode); $('korva').append(b);});
[['', 'Ehjä'], ['pysty', 'Sivulta'], ['etu', 'Edestä'], ['poikki', 'Ylhäältä']].forEach(([k, n]) => {const b = button(n, () => {$('cutpos').value = .5; setPlane(k || null); if (k && F?.tab === 'vaivat') {if (F.pins?.[0]?.at) through(F.pins[0].at);} else if (k) frame(k === 'poikki' && view === 'rasva' ? P.filter(p => p.m && p.s === 'fatv') : live(), CUTDIR[k]);}); b.dataset.k = k; b.setAttribute('aria-pressed', !k); $('planes').append(b);});
let chip = null; // the view whose button was last brought into sight
/* ---------- the tree of parts (puu.js) ---------- */
/* The skin is one whole: its ears, lips and hair go and come with it, so that none of them is left in empty air. Only the hair can be taken off the skin. */
const skinned = L => L.some(rides) ? [...new Set([...L, ...P.filter(rides)])] : L, onlyHair = L => L.length > 0 && L.every(p => p.kind === 4 && rides(p));
function setParts(L, v) { // 2 solid, 1 faint, 0 hidden: the parts themselves, in a view as in the whole body
  if (!v && onlyHair(L)) {fur = false; if (sel && !st(sel)) select(null, 1); return apply();}
  const hair = onlyHair(L), s = L.some(rides) && P.find(p => p.en === 'skin'); if (v && L.some(p => p.kind === 4)) fur = true; L = skinned(L);
  if (s || v && L.some(p => p.s === 'fat')) {const [a, b, c] = patches.all, keep = hair && st(s) === 2; /* hair comes back to the skin that is there */ hideAreas(s && !keep ? 0 : a, s && !keep || v && L.some(p => p.s === 'fat') ? 0 : b, s ? 0 : c); if (keep) return apply();} // the whole layer: its areas are whole again
  if (!v) {for (const p of L) hidden.add(p.k); if (sel && !st(sel)) select(null, 1); return apply();}
  if (scope && v) {const cut = edges.get(scope), fat = fatted.has(scope) || L.some(p => p.s === 'fat'); scope = new Set([...scope, ...L.map(p => p.k)]); if (fat) fatted.add(scope); if (cut) edges.set(scope, L.every(p => cut.own.has(p.k)) ? cut : {...cut, own:new Set([...cut.own].filter(k => !L.some(p => p.k === k)))});} // what is brought in as a part of something else is shown whole
  for (const y of SYS) {
    const own = L.filter(p => rowOf(p) === y); if (!own.length) continue; dis[y.k].value = 0;
    if (!scope && v && mode[y.k] < 2) {const was = mode[y.k]; mode[y.k] = 2; for (const p of P) if (rowOf(p) === y) (was ? faint : hidden).add(p.k);} // the rest of the layer stays as it was
    for (const p of own) {hidden[v ? 'delete' : 'add'](p.k); faint[v === 1 ? 'add' : 'delete'](p.k);}
  }
  if (sel && !st(sel)) select(null, 1); apply();
}
let peeled = false;
function stripSkin() { // the skin and the fat out of the way; the change is drawn with the one that follows it
  const s = P.find(p => p.en === 'skin'), L = nainen.on ? [] : P.filter(p => rides(p) ? s && st(s) : p.s === 'fat' && st(p)); for (const p of L) hidden.add(p.k); peeled = L.length > 0; if (sel && !st(sel)) select(null, 1);
}
function onlyParts(L) {
  if (!L.length) return; if (L.some(p => p.kind === 4 && rides(p))) fur = true; L = skinned(L); keepBefore(); $('korva').hidden = true; joint = false; view = null; scope = new Set(L.map(p => p.k)); show(); if (F?.tab === 'rakenne') F.ghosts.clear(); spreadFrom = null; near.clear(); setPlane(null); setEx(0); if (sel && !scope.has(sel.k)) select(null, 1); apply(); if (live().length) frame(live(), null, 1);
}
function dimOthers(L) {L = skinned(L); const S = new Set(L.map(p => p.k)); setParts(L, 2); for (const p of P) if (!S.has(p.k) && own(p) === 2) faint.add(p.k); apply(); frameWide(L);}
function frameWide(L) {frame(L, null, 1); if (fly) fly.r1 *= T.MathUtils.clamp(3.2 - centre(L).getSize(new T.Vector3()).length()*.45, 1.15, 3);} // with what is around it, around a small part more
/* a part chosen by its name is shown in its own place, with the body around it */
function choosePart(p) {
  spot = 0; if (!own(p)) setParts([p], 2); else if (peeled) apply(); peeled = false; if (!own(p)) return isolate(p); select(p); frameWide([p]); if (!scope && !rides(p) && p.s !== 'fat' && !plane && covered(p)) {esiin = p; apply();}
}
function covered(p) { // would less than a quarter of it be seen from where the camera is going?
  const c = cam.clone(), v = new T.Vector3(), b = p.box, L = []; if (fly) {c.position.copy(fly.t1).addScaledVector(fly.d1, fly.r1); c.lookAt(fly.t1);} c.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < 8; i++) {v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).add(p.off).project(c); const x = (v.x + 1)/2*innerWidth, y = (1 - v.y)/2*innerHeight; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);}
  v.copy(p.near).add(p.off).project(c); L.push([(v.x + 1)/2*innerWidth, (1 - v.y)/2*innerHeight]); for (let i = 0; i < 35; i++) L.push([x0 + (x1 - x0)*((i%5) + .5)/5, y0 + (y1 - y0)*(Math.floor(i/5) + .5)/7]);
  const M = L.filter(([x, y]) => core.pick(c, x, y, q => q === p)).slice(0, 9); return M.length ? M.filter(([x, y]) => core.pick(c, x, y, solidly)?.p === p).length < M.length/4 : true;
}
const partsTree = () => tree({$, html, button, SYS, VIEWS, P:() => P, st, shown:areaShow, rowOf, RIVIT:nainen.on ? [] : RIVIT, areas:gone3, setAreas, frameArea, spot:() => spot, fold, auricle, rides, sel:() => sel, phone:() => innerWidth <= 1000, set:setParts, swapped:p => CUTTEETH.has(p.k) && layered(p), only:onlyParts, dim:dimOthers, view:(k, side) => setView(k, 0, side), side:() => limbSide, at:() => view, zones:zonesNow, whole:() => $('reset').onclick(), find:lookup, away:o => {sheet(false); o.go();}, tell:() => sheet(false),
  point(L) {if (L.length || lit.length) {lit = L.filter(p => p.m && st(p)); wake();}}, /* the row under the pointer shows its part on the model */
  peel:stripSkin, choose:choosePart,
  snap() {return {key:[view, plane, fur, SYS.map(y => mode[y.k]).join(''), [...hidden].sort().join(), [...faint].sort().join(), scope ? [...scope].sort().join() : '-', !!scope && fatted.has(scope), edges.get(scope)?.own.size, patches.all].join('|'), areas:patches.all, view, scope, hidden:new Set(hidden), faint:new Set(faint), mode:{...mode}, fur};},
  back(o) {const moved = o.scope !== scope && (view !== o.view || !o.scope !== !scope); fur = o.fur; view = o.view; scope = o.scope; joint = false; hidden = new Set(o.hidden); faint = new Set(o.faint); Object.assign(mode, o.mode); hideAreas(...o.areas); SYS.forEach(y => {dis[y.k].value = 0;}); if (sel && !st(sel)) select(null, 1); apply(); if (moved) frame(live(), null, 1);}
});
let browser = null;
const unasked = () => scope && ZONE.has(view) && !nainen.on ? P.filter(p => p.s === 'lymf' && scope.has(p.k) && hidden.has(p.k)).map(p => p.k) : []; // the nodes that a view of an area leaves out: nobody hid them
function ui() {
  browser?.sync();
  nearSeat();
  [...$('views').children].forEach(b => {const on = b.dataset.k === view; b.setAttribute('aria-pressed', on); if (on && chip !== view && $('views').clientWidth) {chip = view; $('views').scrollLeft = b.offsetLeft - ($('views').clientWidth - b.offsetWidth)/2;}});
  SYS.forEach(y => {const L = scope && P.filter(p => p.m && rowOf(p) === y && scope.has(p.k)), v = scope ? Math.max(0, ...L.map(st)) : mode[y.k]; y.b.forEach((b, i) => {b.setAttribute('aria-pressed', v === 2 - i); b.disabled = scope && !L.length;});}); {const s = P.find(p => p.en === 'skin'), on = !bald() && skinOn(); furB.forEach((b, i) => {b.setAttribute('aria-pressed', on === !i); b.disabled = !!scope && !(s && scope.has(s.k));});}
  if ($('ihokoko')) $('ihokoko').hidden = !!scope || !patches.some; {const n = hidden.size - unasked().length; $('unhide').hidden = !n; $('unhide').textContent = `Näytä piilotetut (${n})`;} putAway(); peelAt();
}
/* parts taken away one by one: the last one comes back with one press, any other from the list */
const gone = html('div'), goneL = html('div'), goneR = html('div'); gone.id = 'piilot'; gone.hidden = goneL.hidden = true; goneL.className = 'lista'; goneR.className = 'rivi'; gone.append(goneL, goneR); document.body.append(gone);
const nameOf = p => p.lab || p.n, bring = L => {for (const p of L) hidden.delete(p.k); apply(); $('say').textContent = L.length > 1 ? 'Osat palautettu' : 'Palautettu: ' + nameOf(L[0]);};
let steps = null; const backTo = () => 'Takaisin: ' + VIEWS[before.view][0];
function putAway() {
  if (browser) {const far = apart() && !sel, can = browser.can(); gone.hidden = !far && !can; goneL.hidden = true; if (!steps) {steps = html('div'); steps.className = 'askel'; steps.append(...browser.pair()); browser.sync();} steps.hidden = !can; if (!steps.parentNode) goneR.append(steps); for (const b of goneR.querySelectorAll(':scope>button')) b.remove(); if (far) goneR.append(button(backTo(), () => goBack())); return;} // the two stay in place, so that the keyboard keeps its button
  const far = apart() && !sel;
  const L = [...hidden].map(k => P[k]).filter(p => p && !((view === 'korva' || view === 'paa') && auricle(p))).reverse(); gone.hidden = !L.length && !far; if (L.length < 2) goneL.hidden = true; goneR.replaceChildren(...(far ? [button(backTo(), () => goBack())] : [])); if (!L.length) return;
  const last = button('Palauta ' + nameOf(L[0])[0].toLowerCase() + nameOf(L[0]).slice(1), () => bring([L[0]])); last.className = 'eka'; goneR.append(last);
  if (L.length > 1) {const n = button(`Piilotetut (${L.length})`, () => {goneL.hidden = !goneL.hidden; putAway();}); n.setAttribute('aria-expanded', !goneL.hidden); goneR.append(n);}
  if (goneL.hidden) return; const y = goneL.querySelector('ul')?.scrollTop || 0, u = html('ul'); for (const p of L) {const li = html('li'), s = html('span'), b = button('Palauta', () => bring([p])); s.textContent = nameOf(p); b.setAttribute('aria-label', 'Palauta ' + nameOf(p)); li.append(s, b); u.append(li);}
  const all = button('Palauta kaikki', () => bring(L)); all.className = 'kaikki'; goneL.replaceChildren(u, all); u.scrollTop = y;
}
function info() {
  const e = $('info'), p = sel; e.hidden = !p; if (!p) return; e.replaceChildren(); e.scrollTop = 0;
  const h = html('h2'), la = html('p'), k = html('p'), x = button('×', () => select(null), 'x'); x.setAttribute('aria-label', 'Sulje');
  h.textContent = p.n; h.className = /[^\s-]{21}/.test(p.n) ? 'pit2' : /[^\s-]{16}/.test(p.n) ? 'pit' : ''; la.className = 'la'; la.textContent = p.l; k.className = 'k';
  const size = p.rbox.getSize(new T.Vector3()), cm = auricle(p) ? 7 /* measured along its own tilted axis */ : Math.max(size.x, size.y, size.z)*10;
  k.textContent = [p.kind === 4 && !nainen.on ? FUR : rowOf(p).n, p.lab === p.n ? '' : p.e === 'L' ? 'kehon vasen puoli' : p.e === 'R' ? 'kehon oikea puoli' : '', p.x ? 'kaavamainen' : nainen.on && /Pituus keskiviivaa/.test(p.d) ? '' : 'pituus noin ' + cm.toLocaleString('fi', {maximumFractionDigits:cm < 10 ? 1 : 0}) + ' cm'].filter(Boolean).join(' · ');
  const top = html('div'); top.className = 'hd'; top.append(h, grower(e), x); e.append(top, la); if (p.d) {const d = html('p'); d.textContent = p.d; e.append(d);} e.append(k); if (nainen.on || p.mi) nainen.source(p, e, html); if (p.silta && !p.mi) {const s = html('p'); s.className = 'k'; s.textContent = 'Katkenneiden haarojen välit on yhdistetty lyhyillä mallinnetuilla osilla.'; e.append(s);} nainen.compared(p, e, html); F?.card?.(p, e);
  const a = html('div'); a.className = 'act';
  if (F && F.tab !== 'rakenne') {a.append(button('Avaa rakenteissa', () => {hop(); isolate(p, p.c3.length && !small);}, 'p')); e.append(a); return;} // the other tabs own their scene
  if (p.c3.length) a.append(button(joint ? 'Piilota liitokset' : 'Näytä liitokset', () => joint && !solo && apart() ? goBack(p) : isolate(p, !joint, 1), 'p'));
  a.append(button('Tarkenna', () => frame([p], null, 1)), button('Eristä', () => isolate(p, false, 1)), ...(byArea(p) ? [button(`Piilota ${p.s === 'fat' ? 'rasva' : 'iho'}: ${ALUEET[31 - Math.clz32(spot)].n.toLowerCase()}`, () => takeArea(p), 'p')] : []), button(!scope && rides(p) ? 'Piilota koko iho' : 'Piilota', () => takeOff(p)), ...(apart() ? [button(backTo(), () => goBack(p))] : [button('Koko keho', () => setView('koko'))])); e.append(a);
  for (const b of a.querySelectorAll('button')) {const k = /^Piilota/.test(b.textContent) ? 'piilota' : b.textContent === 'Eristä' ? 'erista' : ''; if (!k || a.querySelector(`[data-t=${k}]`)) continue; b.dataset.t = k; b.title = k === 'erista' ? 'Ctrl+I tai Cmd+I' : 'Askelpalautin tai Delete';} // the key takes what the first button takes: of the skin only the area that was pressed
  if (p.c3.length) {
    const t = html('h3'); t.textContent = `Koskettaa näitä (${p.c3.filter(([q]) => P[q].m).length})`; const n = html('div'); n.className = 'nb'; if (joint) a.firstChild.after(t, n); else e.append(t, n);
    for (const [q] of nainen.order(p, P)) {const o = P[q]; if (!o.m) continue; const b = button('', () => {if (st(o) !== 2) isolate(o); else {select(o); if (joint) isolate(o, 1);}}); b.style.setProperty('--c', sysOf(o.s).c); const s = html('span'), i = html('i'), g = html('u'); g.textContent = o.lab; i.textContent = o.l; s.append(g, i); b.append(s); n.append(b);}
  }
}
const byArea = p => !scope && spot && p.kind !== 4 && (rides(p) || p.s === 'fat'), takeArea = p => setAreas(spot, 0, p.s === 'fat' ? 'ira' : 'iho'), takeOff = p => {if (rides(p) && !apart()) return setParts([p], 0); hidden.add(p.k); if (apart()) {before.hidden.add(p.k); select(null, 1); if (live().length) apply(); else goBack(); return;} select(null, 1); if (scope && (!view || !live().length)) {const h = new Set(hidden); setView('koko'); for (const k of h) hidden.add(k);} apply();};
/* hiding by pressing: every part pressed on the model goes at once, of the skin and the fat the area under the finger */
let taking = false; function pluck(on) {if (taking === on) return; taking = on; document.body.classList.toggle('pois', on); $('pois').setAttribute('aria-pressed', on); hint(); if (on) {select(null); hint('Napauta osaa, niin se häviää.', 1);}}
$('pois').onclick = () => pluck(!taking);
let tabWas = ''; new MutationObserver(() => {const t = document.body.dataset.tab; if (t === tabWas) return; tabWas = t; if (t !== 'rakenne') pluck(false); tools(ex > 0 || !!plane); /* the bar of one tab does not stay open in the next one */}).observe(document.body, {attributes:true, attributeFilter:['data-tab']});
/* on a phone the card is low, so that the body shows; the arrow, or opening more text in it, makes it taller */
function tall(e, on) {if (innerWidth > 640 || e.classList.contains('tall') === on) return; e.classList.toggle('tall', on); const b = e.querySelector('.grow'); b?.setAttribute('aria-expanded', on); b?.setAttribute('aria-label', on ? 'Pienennä kortti' : 'Suurenna kortti'); nudge();}
function grower(e) {const on = e.classList.contains('tall'), b = button('', () => tall(e, !e.classList.contains('tall')), 'grow'); b.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 11.5l5-5 5 5"/></svg>'; b.setAttribute('aria-expanded', on); b.setAttribute('aria-label', on ? 'Pienennä kortti' : 'Suurenna kortti'); return b;}
for (const i of ['info', 'note']) $(i).addEventListener('toggle', e => e.target.open && e.target.offsetParent && tall($(i), true), true);
/* search */
let hits = [];
function lookup(text) { // for the tree: every part that answers, best first, and what the other tabs have
  const {L, vocab} = known(), typed = fold(text).replace(/[^a-z0-9. -]/g, ' ').trim().split(/\s+/).map(x => mend(x, vocab)).join(' '), raw = typed.split(/\s+/).filter(Boolean), w = raw.filter(x => raw.length < 2 || !SKIP.has(x)).map(x => LATIN[x] || ALT[x] || x); if (!w.length) return {parts:[], more:[]};
  const W = w.map(x => [x, [...meant(x, vocab), slips(x, vocab)].map(l => new Set(l))]); let A = P.map(p => [p.m ? answer(p.q, W) : -1, p]).filter(a => a[0] >= 0); if (A.some(a => a[0] < 2)) A = A.filter(a => a[0] < 2); // guesses only when nothing better was found
  const head = p => p.q.startsWith(w[0]) ? 0 : p.q.includes(' ' + w[0]) ? 1 : 2;
  return {parts:A.sort(([m, a], [n, b]) => m - n || head(a) - head(b) || a.q.length - b.q.length).map(a => a[1]), more:others(L.filter(o => o.l !== 'Näkymä'), W)};
}
const TOK = new Map(), split = s => {let L = TOK.get(s); if (!L) TOK.set(s, L = s.split(/[^a-z0-9]+/).filter(x => x.length > 2)); return L;};
/* how well a text answers all the words: 0 the words themselves, 1 in another form, 2 as the beginning of a longer word, 3 with a slip; -1 not at all */
const answer = (text, W) => {let s = 0, T = null; for (const [x, L] of W) {if (text.includes(x)) continue; T ||= split(text); const n = L.findIndex(l => T.some(t => l.has(t))); if (n < 0) return -1; s = Math.max(s, n + 1);} return s;};
let kept_ = null; const known = () => {let n = 0; for (const p of P) n += p.m ? 1 : 0; const k = [n, F?.finds, F?.finds?.length, nainen.on && {}]; if (!kept_ || k.some((x, i) => x !== kept_.k[i])) {const L = topics(); kept_ = {k, L, vocab:new Set([...P.filter(p => p.m).map(p => p.q), ...L.map(o => o.f + ' ' + o.x)].flatMap(split))};} return kept_;}; // the topics and their words, made again only when there are new ones
function topics() { // views, injuries, diseases, functions, movements
  return [...Object.entries(VIEWS).map(([k, v]) => ({n:v[0], l:'Näkymä', q:SYN[k], go:() => {if (F.tab !== 'rakenne') hop(); setView(k);}})), ...F?.finds || [], ...(nainen.on ? nainen.abroad(() => $('q').value && !$('hits').hidden && search()) : [])].map(o => ({...o, lab:o.n, f:fold(o.n).replace(/\u00ad/g, ''), x:fold((o.q || '') + ' ' + o.l)}));
}
function others(L, W) { // the name first, then the words people use for it
  return L.map(o => {const a = answer(o.f, W), b = a < 0 ? answer(o.f + ' ' + o.x, W) : 0; return [a >= 0 ? a*3 + (o.f.startsWith(W[0][0]) ? 0 : 1) : b >= 0 ? b*3 + 2 : -1, o];}).filter(a => a[0] >= 0).sort((a, b) => !!a[1].mies - !!b[1].mies || a[0] - b[0]).map(a => a[1]);
}
function search(all) {
  const {L, vocab} = known(), u = $('hits'), typed = fold($('q').value).replace(/[^a-z0-9. -]/g, ' ').trim().split(/\s+/).map(x => mend(x, vocab)).join(' '), raw = typed.split(/\s+/).filter(Boolean), w = raw.filter(x => raw.length < 2 || !SKIP.has(x)).map(x => LATIN[x] || ALT[x] || x); u.replaceChildren(); u.hidden = !w.length; hits = []; if (!w.length) return;
  const starts = (q, x) => q.startsWith(x) || q.includes(' ' + x) || q.includes('-' + x), W = w.map(x => [x, [...meant(x, vocab), slips(x, vocab)].map(l => new Set(l))]);
  const leads = (p, W) => W[0][1].some(l => l.has(split(p.q)[0])), find = W => P.map(p => [p.m ? answer(p.q, W) : -1, p]).filter(a => a[0] >= 0).sort(([m, a], [n, b]) => m - n || !m && (!starts(a.q, w[0]) - !starts(b.q, w[0]) || a.q.indexOf(w[0]) - b.q.indexOf(w[0])) || m && !leads(a, W) - !leads(b, W) || a.q.length - b.q.length).map(a => a[1]);
  const add = (p, c) => {const l = html('li'), b = button('', () => pick(p), c), i = html('i'); b.textContent = p.lab; i.textContent = p.l || ''; b.append(i); l.append(b); u.append(l);}, say = t => {const l = html('li'); l.textContent = t; l.className = 'say'; u.append(l);};
  let parts = find(W), more = others(L, W);
  const lay = LAY.find(o => o[0].test(typed)) || LAY.find(o => [...forms(typed)].some(f => o[0].test(f))); if (lay) {const f = p => {const s = fold(p.n); return lay[1].findIndex(x => s.startsWith(x));}, L = P.filter(p => p.m && p.n && f(p) >= 0).sort((a, b) => f(a) - f(b)); if (L.length) parts = [...L, ...parts.filter(p => !L.includes(p))];}
  const gap = nainen.on && !parts.length && nainen.lacking(typed); if (gap) {parts = []; say(`Puuttuu mallista vielä: ${gap}.`);}
  if (!parts.length && !more.length && w.length > 1) {const s = new Set(); for (const x of w.filter(x => x.length > 3 && !PAIN.test(x))) for (const o of others(L, W.filter(a => a[0] === x).map(a => [x, a[1].slice(0, 1)]))) if (!s.has(o.n)) {s.add(o.n); more.push(o);}} // no page has all the words
  const m = lay ? 6 : 4, base = forms(typed), said = parts.length && starts(parts[0].q, w[0]), same = o => {const n = fold(o.n); return n === typed ? 0 : base.has(n) ? 1 : !said && o.go && split(o.x).some(x => base.has(x)) ? 2 : 3;}; hits = [...parts.slice(0, m), ...more.slice(0, 6), ...parts.slice(m), ...more.slice(6)].sort((a, b) => same(a) - same(b)); // an exact name comes first, then the name that was typed in another form
  const near = hits.length ? null : NEAR.find(n => w.some(x => n[0].test(x)) && n[1].some(i => F?.finds.some(o => o.id === i))), lim = all ? Infinity : 12;
  if (!hits.length) {if (!gap) say(near ? `Atlaksessa ei ole sivua haulle ”${$('q').value.trim()}”. Lähimmät aiheet:` : `Ei osumia haulla ”${$('q').value.trim()}”. Kokeile toista sanaa tai jatka tästä:`);
    const L = [...(near ? near[1].map(i => F?.finds.find(o => o.id === i)).filter(Boolean).map(o => ({...o, lab:o.n})) : []), ...(F?.tabs?.includes('vaivat') ? [{lab:'Selaa sairauksia', l:'Vammat ja sairaudet', go:() => F.browse('sairaudet')}] : []), ...(nainen.on || !F?.tabs?.includes('vaivat') ? [] : [{lab:'Selaa vammoja', l:'Vammat ja sairaudet', go:() => F.browse('vammat')}]), ...(near || nainen.on ? [] : [{lab:'Selaa liikkeitä', l:'Liike', go:() => F.browse('liike')}])]; for (const o of L) add(o); return;}
  for (const p of hits.slice(0, lim)) add(p);
  if (hits.length > lim) {const l = html('li'); l.append(button(`Näytä kaikki ${hits.length}`, () => {search(1); u.querySelectorAll('button')[lim]?.focus();}, 'all')); u.append(l);}
}
$('q').oninput = () => search();
function pick(p) {$('hits').hidden = true; $('q').value = ''; $('q').blur(); sheet(false); if (p.go) return p.go(); if (nainen.on) {if (F.tab !== 'rakenne') hop(); return isolate(p, p.c3.length);} if (F.tab !== 'rakenne') hop(); setView('koko'); choosePart(p);}
$('q').onkeydown = e => {if (e.key === 'Enter' && hits[0]) pick(hits[0]); if (e.key === 'Escape') {$('hits').hidden = true; e.target.blur();}};
$('q').parentNode.addEventListener('keydown', e => {const s = {ArrowDown:1, ArrowUp:-1}[e.key], L = [$('q'), ...$('hits').querySelectorAll('button')], i = L.indexOf(document.activeElement); if (s && i >= 0) {e.preventDefault(); L[Math.max(0, Math.min(L.length - 1, i + s))].focus();} if (e.key === 'Escape') $('hits').hidden = true;});
addEventListener('pointerdown', e => {if (!e.target.closest('.find')) $('hits').hidden = true; if (e.target === canvas) sheet(false);});
{ // on a computer the left panel folds away to give the body more room
  const b = button('', () => fold(!document.body.classList.contains('kapea'))), fold = v => {document.body.classList.toggle('kapea', v); b.textContent = v ? '›' : '‹'; b.title = v ? 'Näytä paneeli' : 'Piilota paneeli'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', !v); store.set('atlas-paneeli', v ? '1' : ''); nudge();}; b.id = 'sivuun'; b.setAttribute('aria-controls', 'layers'); document.body.append(b); fold(!!store.get('atlas-paneeli'));
}
$('menu').onclick = () => {if (F?.tab !== 'rakenne') select(null); sheet(true);}; $('sheetx').onclick = () => sheet(false); $('unhide').onclick = () => {const L = unasked(); show(); for (const k of L) hidden.add(k); apply();};
/* one slider peels the whole body, from the skin to the bones. Between two layers the outer one is pale. The third stop is the view the page opens with. The lymph nodes are in no stop: they stay as they were chosen. */
const INNER = ['sid', 'luu', 'rus', 'syd', 'las', 'her', 'ais', 'hen', 'ruo', 'vir', 'umr'], BONES = ['luu', 'rus'];
const PEEL = [['Iho', 2, 0, 2, 2], ['Rasva', 1, 2, 2, 2], ['Rasva haaleana', 1, 1, 2, 2], ['Lihakset', 1, 0, 2, 2], ['Lihakset haaleina', 1, 0, 1, 2], ['Elimet ja suonet', 1, 0, 0, 2], ['Elimet haaleina', 1, 0, 0, 1], ['Luut', 1, 0, 0, 0]].map(([n, iho, ira, lih, sis]) => ({n, m:{iho, ira, lih, ...Object.fromEntries(INNER.map(k => [k, BONES.includes(k) ? 2 : sis]))}}));
const levels = () => {const o = {}; for (const p of P) if (p.m) {const k = rowOf(p).k; o[k] = Math.max(o[k] || 0, own(p));} if (shed) o.iho = mode.iho; return o;}; // what each layer shows at most: a layer can also be taken off part by part
function peelTo(i) {
  const o = PEEL[i], now = levels(); for (const p of P) {const k = rowOf(p).k; if (k in o.m && mode[k] && now[k] < mode[k]) {hidden.delete(p.k); faint.delete(p.k);}} // a layer that was hidden as a whole comes back, single parts stay hidden
  for (const p of P) if (rides(p) || p.s === 'fat') hidden.delete(p.k); hideAreas(0); for (const y of SYS) {mode[y.k] = o.m[y.k] ?? mode[y.k]; dis[y.k].value = 0;} if (i === 0) {fur = true; if (shed) setEx(0);} if (sel && !st(sel)) select(null, 1); apply();
}
function peelAt() { // where the slider stands follows what is on show, however it was chosen
  const e = $('kuori'); e.hidden = !!scope || nainen.on; if (e.hidden) return; const now = levels(), i = patches.some ? -1 : PEEL.findIndex(o => SYS.every(y => !(y.k in o.m) || now[y.k] === o.m[y.k])), s = $('kuoris'); if (i >= 0) s.value = i; const n = i < 0 ? 'Oma valinta' : PEEL[i].n; s.style.setProperty('--p', s.value/(PEEL.length - 1)*100 + '%'); s.setAttribute('aria-valuetext', n); $('kuorin').textContent = n;
}
$('kuoris').oninput = e => {browser?.hold(true); peelTo(+e.target.value);}; $('kuoris').onchange = () => {browser?.hold(false); putAway();};
$('reset').onclick = () => {fur = true; setPlane(null); setEx(0); setView('koko');};
$('lab').onclick = e => {names = !names; e.currentTarget.setAttribute('aria-pressed', names); wake();};
let exT = 0; /* the picture backs off as the parts spread */ $('ex').oninput = e => {setEx(e.target.value); const t = performance.now(); if (!touched && t - exT > 140) {exT = t; frame(focus(), null, 1);}}; $('ex').onchange = () => {if (!touched) frame(focus(), null, 1);};
$('cutpos').oninput = cutAt;
addEventListener('keydown', e => { // Esc closes the topmost thing, one step at a time
  if (e.key !== 'Escape' || e.target.closest?.('.find')) return;
  if (document.body.classList.contains('sheet')) sheet(false); else if (taking) pluck(false); else if (F?.tab !== 'rakenne') {if (sel) select(null); else F?.escape();} else if (joint || scope && !view) setView('koko'); else if (sel) select(null); else if (scope) setView('koko');
});
addEventListener('keydown', e => { // the chosen part: Backspace or Delete hides it, Ctrl+I or Cmd+I shows it alone
  const off = /^(Backspace|Delete)$/.test(e.key) && !e.ctrlKey && !e.metaKey, lone = e.key.toLowerCase() === 'i' && (e.ctrlKey || e.metaKey) && !e.shiftKey; if (!off && !lone || e.altKey || !sel || !ready || F?.tab !== 'rakenne' || e.target.closest?.('input:not([type=range]), textarea, dialog')) return;
  e.preventDefault(); if (!e.repeat) $('info').querySelector(off ? '[data-t=piilota]' : '[data-t=erista]')?.click();
});
addEventListener('hashchange', () => {if (!about.left() && ready && location.hash !== here) route();});
for (const i of ['tietoai', 'tietoab']) $(i).onclick = () => {sheet(false); about.open().catch(() => {hint('Tietoa mallista ei latautunut. Tarkista verkkoyhteys.');});};
canvas.addEventListener('keydown', e => {
  const m = {ArrowLeft:[-.15, 0, 1], ArrowRight:[.15, 0, 1], ArrowUp:[0, -.12, 1], ArrowDown:[0, .12, 1], '+':[0, 0, .87], '-':[0, 0, 1.15]}[e.key]; if (!m || !ready || e.ctrlKey || e.metaKey) return; e.preventDefault(); fly = null; touched = true; if (!e.repeat) seat(true);
  const s = new T.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)); s.theta += m[0]; s.phi = T.MathUtils.clamp(s.phi + m[1], .05, 3.09); s.radius = T.MathUtils.clamp(s.radius*m[2], ctl.minDistance, ctl.maxDistance); cam.position.setFromSpherical(s).add(ctl.target); wake();
});

/* picking */
let down = null, hoverAt = 0;
let veil = false, coat = false, peep = null; const bare = p => p.s === 'fat' || surface(p) || p.s === 'muscle' && /orbicularis/.test(p.en); // coat: whole fat on without the skin; bare: what it leaves in sight
const solidly = p => own(p) === 2 && !(nainen.on && veil && !surface(p)) && !(coat && !bare(p)) && !(peep && !p.hot && !peep(p)), hit = (e, ok, rest) => core.pick(cam, e.clientX, e.clientY, ok || solidly, rest); // what the skin covers cannot be touched
canvas.addEventListener('pointerdown', e => {down = [e.clientX, e.clientY]; fly = null; $('tip').hidden = true;
  if (fingers.size > 1) {const L = [...fingers.values()], n = L.length; seat(false, [L.reduce((a, q) => a + q[0], 0)/n, L.reduce((a, q) => a + q[1], 0)/n], ...L);} else seat(e.button < 1 && !e.ctrlKey && !e.metaKey && !e.shiftKey, down);});
addEventListener('pointerup', e => {if (e.pointerType === 'touch' && e.target === canvas && fingers.size === 1) seat(true);}); // one of two fingers was lifted: the other goes on turning
addEventListener('pointerdown', e => {if (e.target === canvas && ready && !$('hint').hidden) {hint(); store.set('atlas-ohje', 1);}}, true);
canvas.addEventListener('pointerup', e => {if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 6) touched = true;});
// Picking waits for click: on a touch screen a panel opened at pointerup would receive the click that follows.
canvas.addEventListener('click', e => {if (ready && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {const h = F?.click?.(e); if (!h) {const p = hit(e)?.p || null, r = p && !scope && F?.tab === 'rakenne' && (rides(p) || p.s === 'fat') && hit(e, null, true)?.rest; spot = r ? 1 << alue(r[0], r[2], -r[1]) : 0; if (!taking || F?.tab !== 'rakenne') select(p); else if (p) {(byArea(p) ? takeArea : takeOff)(p); spot = 0; $('say').textContent = 'Piilotettu: ' + nameOf(p);}}} down = null;});
canvas.addEventListener('dblclick', e => {const p = ready && !taking && !F?.busy?.() && F?.tab === 'rakenne' && hit(e)?.p; if (p) {select(p); frame([p], null, 1);}});
// Trackpads and wheels. A pinch on a trackpad comes as a wheel event with ctrlKey (Chrome, Brave, Firefox) or as gesture events (Safari on a Mac); two fingers up or down and a mouse wheel come as plain wheel events. The point under the pointer stays in place.
const glide = {s:0, x:0, y:0, at:[]}, zoomBy = (s, e) => {if (!ready || !ctl.enabled) return; fly = null; touched = true; if (!glide.s || Math.hypot(e.clientX - glide.at[0], e.clientY - glide.at[1]) > 24) {glide.at = [e.clientX, e.clientY]; seat(false, glide.at);} glide.s = T.MathUtils.clamp(glide.s + s, -1.6, 1.6); glide.x = e.clientX; glide.y = e.clientY; wake();}, onPage = e => e.target === canvas || e.target === document.body || e.target === document.documentElement || !!e.target?.closest?.('#labels');
addEventListener('wheel', e => {const pinch = e.ctrlKey || e.metaKey; if (!pinch && !onPage(e)) return; e.preventDefault(); e.stopPropagation(); // a panel under the pointer scrolls as usual
  const d = e.deltaY*(e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1), notch = Math.abs(d) >= 100; zoomBy(T.MathUtils.clamp(d*(pinch && !notch ? .011 : .0022), -.3, .3), e);}, {passive:false, capture:true});
let pinchAt = 1; if (!navigator.maxTouchPoints) {document.addEventListener('gesturestart', e => {pinchAt = e.scale || 1;}); document.addEventListener('gesturechange', e => {if (!(e.scale > 0)) return; zoomBy(-Math.log(e.scale/pinchAt), e); pinchAt = e.scale;});} // an iPhone sends these too, but there the fingers are followed as touches
const zoomV = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
function zoomStep(dt) {
  if (!glide.s) return; let s = Math.abs(glide.s) < .002 ? glide.s : glide.s*(calm ? 1 : 1 - Math.exp(-dt*20)); glide.s -= s; const [dir, at, p] = zoomV, r = cam.position.distanceTo(ctl.target);
  s = Math.log(T.MathUtils.clamp(r*Math.exp(s), ctl.minDistance, ctl.maxDistance)/r); if (!s) {glide.s = 0; return;} const k = Math.exp(s); cam.updateMatrixWorld();
  dir.copy(ctl.target).sub(cam.position).normalize(); p.set(glide.x/innerWidth*2 - 1, 1 - glide.y/innerHeight*2, .5).unproject(cam).sub(cam.position).normalize(); at.copy(cam.position).addScaledVector(p, r/Math.max(.2, p.dot(dir)));
  cam.position.sub(at).multiplyScalar(k).add(at); ctl.target.sub(at).multiplyScalar(k).add(at); wake();
}
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || e.buttons || !ready || F?.playing && slow > 24 || performance.now() - hoverAt < (slow > 30 ? 160 : 60)) return; hoverAt = performance.now();
  const p = hit(e)?.p || null; if (p !== hov) {hov = p; wake();} canvas.classList.toggle('on', !!p); const t = $('tip'); t.hidden = !p;
  if (p) {t.textContent = p.lab; t.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 270)}px,${e.clientY + 18}px)`;}
});
canvas.addEventListener('pointerleave', () => {hov = null; $('tip').hidden = true; wake();});
ctl.addEventListener('change', () => {dirty = Math.max(dirty, 2); moveAt = performance.now();});

/* ---------- sharing a view ---------- */
const blur = blurring({T, $, canvas, cam, store, wake:() => wake(), parts:() => P, shown:p => st(p) === 2 && !(p.en === 'skin' && bareLoins()) && !(hide.suku && p.suku && p.s !== 'uro'), within:(r, own) => core.within(cam, r, p => st(p) === 2, own), flat:() => !!F?.kuva, dressed:() => F?.tab === 'liike' || !!core?.shorts?.on});
const share = sharing({goal:() => fly ? [fly.t1.clone().addScaledVector(fly.d1, fly.r1), fly.t1] : [cam.position, ctl.target], /* on its way the camera counts as arrived: a view left in the middle of a flight came back half way */ blur:(g, k) => blur.picture(g, k), parts:() => P.length, lost:() => hint('Linkki on viallinen, joten näkymää ei voitu palauttaa kokonaan.'), old:() => hint('Linkki on tehty mallin eri versiolla. Piilotettuja osia ei voitu palauttaa.'), T, $, button, html, cam, ctl, gl, SYS, mode, hint, get hidden() {return hidden;}, get areas() {return patches.all;}, ex:() => ex, fur:() => fur, plane:() => fixed ? null : plane,
  restore(o) {
    fly = null; fur = o.fur; for (const k of o.hide) if (P[k]) hidden.add(k); if (!scope && o.modes.length === SYS.length) SYS.forEach((y, i) => {if (o.modes[i] <= 2) mode[y.k] = o.modes[i]; dis[y.k].value = 0;}); hideAreas(...o.areas);
    if (!fixed && (o.plane || plane && F?.tab === 'rakenne')) setPlane(o.plane || null); if (o.plane) {$('cutpos').value = o.cut; cutAt();} setEx(o.ex); if (o.sev !== null && !$('sevl').hidden) {$('sev').value = o.sev; $('sev').oninput();} apply(); fly = null; ctl.target.copy(o.t); cam.position.copy(o.p); ctl.update(); const q = pads(); shift = {x:(q.r-q.l)/2, y:(q.b-q.t)/2}; setShift(); /* the flight that would have moved the picture to the free area was stopped */ moveAt = performance.now(); wake(1);
  },
  redraw() {cam.updateMatrixWorld(); if (F?.kuva && F.kuvaus) F.kuvaus.render(cam, F.kuva, hidden); else if (acc > 0 && quad) {const m = quad.m.uniforms; m.a.value = aRT.sum[0].texture; m.out1.value = 1; gl.render(quad.s, quad.c);} else gl.render(scene, cam);}});

document.body.append(theme({store, html, nudge}));
const dock = mobile({$, button, html, nudge}); // the dock of the phones
$('hakun').addEventListener('click', e => {if (F?.tab !== 'rakenne' || !browser || document.body.classList.contains('haku')) return; e.stopImmediatePropagation(); sheet(true); browser.focus();}, true); // one search: in this tab it is the tree

/* ---------- loop ---------- */
const wanted = () => sharp ? ready || !small ? beat.rest : Math.min(1.5, beat.rest) : Math.min(beat.ratio, beat.rest);
function size() {ratio = wanted(); gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth/innerHeight; setShift(); wake();}
let wide = innerWidth; addEventListener('resize', () => {size(); if (!ready) return; if (ex) layout(); if (innerWidth !== wide || innerWidth > 1000) frame(F && F.tab !== 'rakenne' && framed.length ? framed : live(), null, 1); else nudge(); wide = innerWidth;}); // a phone keyboard or address bar must not reset the zoom
/* Without a graphics card one picture can take a second. There a still picture of the body is shown at once, the model loads behind it, and drawing begins at the first press, or by itself if the pictures turn out to come in under 300 ms. */
const poster = {on:false, trial:false, begin() {
  if (power || nainen.on || location.hash.length > 1 && location.hash !== '#koko') return; const e = this.e = html('img'); e.id = 'esikuva'; e.alt = 'Ihmiskeho edestä'; e.onerror = () => this.end(); e.src = 'kuvat/keho.webp'; canvas.before(e); this.on = true; document.body.classList.add('esikuva');
  this.stop = () => this.end(); for (const n of ['pointerdown', 'keydown', 'wheel', 'hashchange']) addEventListener(n, this.stop, {capture:true, passive:true});
}, end() {if (!this.on) return; this.on = false; for (const n of ['pointerdown', 'keydown', 'wheel', 'hashchange']) removeEventListener(n, this.stop, true); this.drop = true; pressAt = performance.now(); wake(1);},
/* two pictures behind the still one: the first builds the shaders, the second is timed */
async test() {if (!this.on) return; hint('Napauta, niin malli alkaa liikkua. Kuva on tällä laitteella karkea.'); const g = gl.getContext(); for (let i = 0; i < 2; i++) {await new Promise(r => setTimeout(r, 1500)); if (!this.on) return; const t = performance.now(); this.trial = true; beat.off = -1e9; wake(1); tick.now(); this.trial = false; const s = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush(); while (s && this.on && g.getSyncParameter(s, g.SYNC_STATUS) === g.UNSIGNALED && performance.now() - t < 5000) await new Promise(r => setTimeout(r, 10)); g.deleteSync(s); if (i && performance.now() - t < 300) this.end();}}};
let veiled = true; /* until the skin, the eyes and the hair have their true shapes, no picture is shown */ let swapping = false /* true shapes are going to the graphics card this very moment: no picture is started */; let turnN = 0, fence = null, sentAt = 0, told = '', firsts = 0, slow = 0, settled = 0, heavy = 0, moveAt = 0; const warm = new Set();
const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;
function tick(now) {
  requestAnimationFrame(tick); if (press.first && ready || swapping) return; /* the answer to a press comes before the next picture */ if (poster.on || veiled) return; /* nothing to show yet: all the power to loading */ const t0 = performance.now(); if (beat.heavy > 100 && (t0 - pressAt < 150 || t0 - pressAt < 1000 && navigator.scheduling?.isInputPending?.())) return; /* a press is answered on the screen before the next slow picture */ step(now);
}
tick.now = () => step(performance.now());
const fade = lapse();
function step(now) {
  const clip = !!F?.playing, t0 = performance.now(); if (fence) {const c = gl.getContext(); if (c.getSyncParameter(fence, c.SYNC_STATUS) === c.UNSIGNALED && t0 - sentAt < 3000) return; c.deleteSync(fence); fence = null; beat.late(t0 - sentAt, t0);} // a very slow device: never more than one picture on the way, so that the buttons answer in between
  if (fly && fly !== flown) {flown = fly; beat.scene();}
  if (!allIn && !allDone.stuck || brewing || core?.making) workAt = t0; beat.loading = t0 - workAt < 3000; // the graphics card is behind for a moment after the last of them
  if (!beat.tick(now, ready && !poster.trial && (clip || !!fly || t0 - moveAt < Math.max(250, Math.min(1500, slow*3))), clip) && !poster.trial) return;
  const gap = beat.iv, dt = Math.min(.05, beat.dt/1000); if (!calm) ctl.dampingFactor = 1 - Math.pow(.92, Math.min(4, beat.dt*.06)); // a turn slows down at the same speed at every pace
  if (!ready) heavy = Math.max(gap, heavy*.8); // slow machines redraw less while loading
  if (fly) {
    const f = fly; f.t = calm ? 1 : Math.min(1, (now - f.s)/pace); const k = ease(f.t), d0 = f.p0.clone().sub(f.t0).normalize();
    ctl.target.lerpVectors(f.t0, f.t1, k); const d = f.arc === undefined ? f.arc = d0.dot(f.d1) < .3 && arc(d0, f.d1) : 0, v = f.arc ? f.arc(k) : d0.lerp(f.d1, k).normalize();
    cam.position.copy(ctl.target).addScaledVector(v, Math.exp(T.MathUtils.lerp(Math.log(f.r0), Math.log(f.r1), k)));
    shift = {x:T.MathUtils.lerp(f.o0.x, f.o1.x, k), y:T.MathUtils.lerp(f.o0.y, f.o1.y, k)}; setShift(); if (f.t >= 1) fly = null; dirty = 2;
  }
  zoomStep(dt); ctl.update();
  if (ready) {
    exNow = Math.abs(ex - exNow) < .0006 ? ex : T.MathUtils.lerp(exNow, ex, calm ? 1 : 1 - Math.exp(-dt*9)); peel(); let moved = false; const g = calm ? 1 : 1 - Math.exp(-dt*11);
    if (patches.f < 1) patch(dt); if (F) {const k = F.tick(dt, now); if (k) {dirty = Math.max(dirty, 2); if (k > 1) shadowDirty = true;}}
    if (exNow !== ex || settled < 3) {let any = false;
      for (const p of P) {
        if (!p.m) continue; const o = p.off, w = turned(p, Rd.copy(p.to)).multiplyScalar(exNow), x = w.x - o.x, y = w.y - o.y, z = w.z - o.z;
        if (Math.abs(x) + Math.abs(y) + Math.abs(z) > .0015) {const k = F?.playing ? 1 : g; o.x += x*k; o.y += y*k; o.z += z*k; core.put(p, 0, o.x, o.y, o.z); moved = any = true;}
      } settled = any || exNow !== ex ? 0 : settled + 1;}
    for (const p of [sel, hov, ...lit, ...warm]) if (p) {const want = p === sel ? (joint ? .55 : 1) : p === hov || lit.includes(p) ? .4 : 0; if (Math.abs(want - p.hot) > .01) {p.hot += (want - p.hot)*Math.min(1, dt*12); if (Math.abs(want - p.hot) <= .01) p.hot = want; core.set1(p, 0, 3, p.hot); warm.add(p); dirty = Math.max(dirty, 1);} else if (!want) warm.delete(p);}
    const fades = SYS.some(y => dis[y.k].value > 0 && dis[y.k].value !== (off(y.k) ? 1 : 0)), fd = fade(now, fades, dt); // by the clock: on a slow device a layer that came by the picture stayed in patches for half a minute
    for (const y of SYS) {const d = dis[y.k], to = off(y.k) ? 1 : 0; if (d.value > 0 && d.value !== to) {d.value = to ? Math.min(1, d.value + fd*1.1) : Math.max(0, d.value - fd*1.1); dirty = 2; if (d.value === to) apply();}}
    const full = (scope ? !nainen.on && shelled() /* the body from outside has the same shade of the eyelids as the whole body */ : mode.lih === 2) ? 1 : scope && !joint ? (F?.tab === 'rakenne' ? .8 : .12) : .35, gw = full*(1 - Math.min(1, exNow*5)); if (Math.abs(U.uGrp.value - gw) > .004) {U.uGrp.value += (gw - U.uGrp.value)*Math.min(1, dt*8); dirty = Math.max(dirty, 1);}
    floor.material.uniforms.o.value = scope && view !== 'luuranko' ? 0 : Math.max(0, 1 - exNow*2.5); floor.position.y = -.085; floor.visible = !F?.noFloor;
    if (moved || fly || F?.playing) moveAt = now;
    if (moved) {shadowDirty = true; dirty = Math.max(dirty, 2); if (plane) cutAt();}
  }
  const calmly = now - moveAt > Math.max(700, Math.min(2000, slow*3)); sharp = calmly; if (ratio !== wanted()) size(); // full sharpness at rest, what the device can keep up with in motion
  if (shades) {const m = shades[!calmly && beat.shadow < 1 ? 1 : 0]; if (key.shadow.map !== m) {key.shadow.map = m; key.shadow.mapSize.setScalar(m.width); shadowDirty = true; dirty = Math.max(dirty, 1);}}
  if (core) {const q = calmly ? 1 : beat.hair, z = calmly ? 70 : plane ? 110 : beat.mesh; if (core.calmHair !== q || core.lodPx !== z) {core.calmHair = q; core.lodPx = z; core.tiny = calmly ? 0 : beat.tiny; dirty = Math.max(dirty, 1);}} // moving: fewer, wider hairs and lighter meshes where the device needs it
  if (dirty <= 0) {const n = acc; still(); if (acc !== n || sent.length) beat.busy(); return;} dirty--; acc = 0; frameNo++; const skim = clip && ready && ctl.state !== -1 && !anew && !plane && !scope && core.shown > 0 && turnN++ % 3 > 0; anew = false; // a hand turns the body in the middle of a movement: parts, light and names are chosen anew for every third picture
  if (!core?.solid) {gl.render(scene, cam); return;}
  if (F?.kuva && F.kuvaus) {cam.updateMatrixWorld(); F.kuvaus.render(cam, F.kuva, hidden); drawLines(); blur.draw(); labels(); return;}
  SYS.forEach((y, i) => {U.uDis.value[i] = dis[y.k].value < 1 ? dis[y.k].value : 0;}); core.cuts(SYS.some(y => dis[y.k].value > 0 && dis[y.k].value < 1)); cam.updateMatrixWorld(); if (ready && !core.ahead(cam)) {dirty = Math.max(1, dirty + 1); anew = true; return;} // a new kind of surface is still being made: the last picture stays and the buttons answer
  patch(0); const a = U.uAlu.value, open = a.x | a.z, torn = open | a.y | a.w; // areas without skin, and without skin or fat
  const skinned = !scope && mode.iho === 2 && !sliced() && !exNow && !dis.iho.value && !P.some(p => p.en === 'skin' && (hidden.has(p.k) || faint.has(p.k))) /* a skin that is only an outline covers nothing */, fatty = !nainen.on && !skinned && !scope && mode.ira === 2 && !dis.ira.value && !sliced() && !exNow && !P.some(p => p.s === 'fat' && (!p.m || hidden.has(p.k) || faint.has(p.k))); veil = skinned && !open; coat = fatty && !(a.y | a.w); // whole skin on: leave out what it covers (nothing pokes through, far less to draw)
  const flesh = mode.lih === 2 && !dis.lih.value; peep = !flesh ? null : skinned && open ? p => surface(p) || core.bared(p) : fatty && !coat ? p => bare(p) || !!(ulottuu(p) & (a.y | a.w)) : null; U.uAluR.value.set(skinned && open ? 20 : 0, skinned && open && flesh ? 50 : 0); // an area is hidden: what reaches it is drawn too. Without the muscles one sees far inside, and nothing is left out
  clothe();
  U.uKar.value = bald() ? 1 : 0; core.sun = F?.valo; core.quick = !!F?.playing; core.packed = ready && !esiin && !nainen.on && !veil && !coat && !scope && !ex && !exNow && !U.uAge2.value.x && core.without(P.filter(p => hidden.has(p.k) || faint.has(p.k) || moves() && loins(p))) && ['lih', 'sid', 'luu', 'rus'].every(k => mode[k] === 2 && !dis[k].value); cutFace(now); core.whole = ready && !esiin && !coat && !torn && !scope && !sliced() && !ex && !exNow && !hidden.size && !faint.size && !U.uAge2.value.x && SYS.every(y => y.off || y.k === 'iho' || y.k === 'vir' || moves() && !mode[y.k] && ASKED.has(y.k) || mode[y.k] === 2 && !dis[y.k].value); hide.suku = moves() || !scope && !mode.vir; U.uSyv.value = moves() && core.syva && core.posed && !scope && !plane && !ex && !exNow && !hidden.size && !faint.size && mode.lih === 2 && !dis.lih.value ? 1 : 0; if (!skim) core.gather(cam, veil ? p => surface(p) || p.hot ? st(p) : 0 : coat ? p => bare(p) || p.hot ? st(p) : 0 : peep ? p => p.hot || peep(p) ? st(p) : 0 : st, fading);
  if (shadowDirty) {if (!skim) lights(onShow()); gl.shadowMap.needsUpdate = true; shadowDirty = false;}
  const bk = T.MathUtils.smoothstep(ctl.target.z - cam.position.z, 0, cam.position.distanceTo(ctl.target)); rim.intensity = 1.5 + 1.3*bk; rim2.intensity = .8 + .5*bk + 1.8*under(); // seen from behind, the back lights take over as the main light
  scene.environmentIntensity = ENV; drawLines(); if (firsts < 3 && core.shown) {vaihe(`piirto, ${core.shown} osaa`); gl.getContext().flush();} blur.draw(); /* before the picture itself, so that its small picture need not wait for the large one */ const q = timer.begin(); gl.render(scene, cam); timer.end(q); if (firsts < 3 && core.shown) {vaihe('piirretty'); if (!firsts) gl.getContext().finish(); /* only the first: waiting for the graphics card stops the page */ vaihe('kuva ' + ++firsts);} if (!skim) labels(); if (poster.drop) {poster.drop = false; poster.e.remove(); document.body.classList.remove('esikuva');}
  if (!ready) return; const t1 = performance.now(), js = t1 - t0; if (!calmly) {slow = slow*.9 + Math.min(gap, 3000)*.1; gauges.add(now, gap, js, () => ({gpu:timer.ms, w:canvas.width, h:canvas.height, parts:core.shown, tri:core.triangles, power, q:beat.q, fps:beat.fps, hz:Math.round(1000/beat.beat)}));}
  beat.drew(clip, timer.ms ? Math.max(js, timer.ms) : 0, t1, js); const s = beat.q + ' ' + beat.fps; if (slow > 60 || !power) {const c = gl.getContext(); fence = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0); c.flush(); sentAt = t0;} if (s !== told) {if (told) keepPace(); told = s;}
}

/* ---------- the pace and the setting for it ---------- */
const gauges = meter(), keepPace = () => {const v = beat.state; store.set('atlas-tahti3', JSON.stringify({...v, drop:v.drop ?? saved.drop, t:Date.now()}));};
{
  const d = html('details'), h = html('summary'), l = html('label'), s = html('select'), n = html('label'), c = html('input'), p = html('p'); d.id = 'sujuvuus'; h.textContent = 'Kuvan sujuvuus'; l.append('Tahti ja tarkkuus', s); s.setAttribute('aria-describedby', 'sujuvuusp'); p.id = 'sujuvuusp';
  for (const [v, t] of MODES) s.append(new Option(t, v)); s.value = beat.mode; const TELL = {auto:'Kuva pysyy tasaisena, ja tarkkuus sovitetaan laitteeseen.', sujuva:'Kevyt kuva ja tasainen 30 kuvan tahti. Säästää myös akkua.', tasainen:'Tarkkuus laskee liikkeessä niin paljon kuin tahti vaatii.', tarkka:'Paras kuva myös liikkeessä. Voi olla hidas.' + (power < 3 && !small ? ' Tulee kokonaan käyttöön, kun avaat sivun uudelleen.' : '')};
  const tell = () => {p.textContent = TELL[beat.mode];}; tell(); s.onchange = () => {delete saved.drop; beat.reset(s.value); keepPace(); tell(); wake(1);};
  c.type = 'checkbox'; n.className = 'valinta'; n.append(c, 'Näytä kuvanopeus'); c.onchange = () => {store.set('atlas-mittari', c.checked ? '1' : ''); gauges.show(c.checked);}; c.checked = !!store.get('atlas-mittari'); gauges.show(c.checked);
  d.append(h, l, p, n); if (fall.n) {const b = button('Lataa tarkka kuva', () => {fall.clear(); location.reload();}); d.append(b);} $('layers').append(d);
}

const bareLoins = () => patches.on && patches.f === 1 && !!(patches.iho & LANTIO); // the pelvis has no skin: the shorts are taken off, and there is no skin to blur
let sewn = 0; // the shorts: in the movement tab only, over the whole skin
function clothe() {
  const want = ready && !nainen.on && F?.dressed && !sliced() && !ex && !exNow || ready && !nainen.on && F?.tab === 'liike' && !scope && !fixed && !ex && !exNow && (mode.iho === 2 || !mode.iho && dis.iho.value > 0 && dis.iho.value < 1) && !P.some(p => p.en === 'skin' && (hidden.has(p.k) || faint.has(p.k)));
  const skin = clothe.skin ||= P.find(p => p.en === 'skin'); if ((want || ready && !nainen.on && (allIn || /^(keho|liike)$/.test(F?.tab))) && !sewn && skin?.m && !skin.full && !skin.next) {sewn = 1; import('./housut.js').then(h => h.wear(core)).then(() => wake(1)).catch(e => {console.warn('housut', e); clothe.torn = true; setTimeout(() => {sewn = 0;}, 5000);}).then(() => clothe.told?.());} // they are cut to the true skin, and are ready before somebody opens a tab that needs them
  const s = core.shorts, on = !!(want && s) && !bareLoins(); U.uHou.value = on ? veil ? 2 : 1 : 0; if (s && s.on !== on) {s.set(on); shadowDirty = true;} return want && !s && !clothe.torn; // still waiting for them
}

// How long the graphics card really works on a picture, where the browser tells it (Chrome). Elsewhere only the time between frames is known.
const timer = {ms:0, n:0, x:gl.getContext().getExtension('EXT_disjoint_timer_query_webgl2'), q:null,
  begin() {const c = gl.getContext(), x = this.x; if (!x) return null; if (this.q) {if (c.getQueryParameter(this.q, c.QUERY_RESULT_AVAILABLE)) {if (!c.getParameter(x.GPU_DISJOINT_EXT)) {const v = c.getQueryParameter(this.q, c.QUERY_RESULT)/1e6; if (++this.n > 5) this.ms = this.ms ? this.ms*.8 + v*.2 : v;} c.deleteQuery(this.q); this.q = null;} return null;} const q = c.createQuery(); c.beginQuery(x.TIME_ELAPSED_EXT, q); return q;},
  end(q) {if (q) {gl.getContext().endQuery(this.x.TIME_ELAPSED_EXT); this.q = q;}}};

/* ---------- the resting picture ----------
   When nothing moves, frames are averaged while the lights wander over a softbox and the whole sky dome: soft area shadows, true ambient shadowing and clean edges.
   The first of them is the very picture that was on the screen, and the average takes its place little by little. An average of only a few lights shown as such made the shadows tremble (issue 104). */
const ENV = .62; let weigh = null; /* times one picture at rest, so that the next turn begins as light as this view needs */ let acc = 0, goal = 0, aRT = null, quad = null;
const seen = new T.Matrix4(), seenP = new T.Vector3(), seenQ = new T.Quaternion(), halton = (i, b) => {let f = 1, r = 0; while (i > 0) {f /= b; r += f*(i % b); i = Math.floor(i/b);} return r;}, SHOTS = small ? 24 : power < 2 ? 16 : 48;
function timed(s) { // asks again and again for a few tens of ms: a timer would answer only every 4 ms
  const c = gl.getContext(), m = new MessageChannel(); m.port1.onmessage = () => {const ms = performance.now() - s.at; if (c.isContextLost() || ms > 200) {c.deleteSync(s); return m.port1.close();} if (c.getSyncParameter(s, c.SYNC_STATUS) === c.UNSIGNALED) return m.port2.postMessage(0); c.deleteSync(s); m.port1.close(); beat.weigh(ms);}; m.port2.postMessage(0);
}
const sent = []; // resting pictures that the graphics card still works on
function still() {
  const c = gl.getContext(); while (sent.length && (c.getSyncParameter(sent[0], c.SYNC_STATUS) !== c.UNSIGNALED || performance.now() - sent[0].at > 3000)) c.deleteSync(sent.shift());
  if (ready && !document.hidden && !fly) settle(); if (ready && !document.hidden && !F?.playing && !fly && performance.now() - moveAt > (ctl.state === -1 ? 160 : 600)) {const t = performance.now(); do sight(); /* not while a finger only pauses: reading back stops everything until the graphics card is done */ while (performance.now() - t < 6 && shown.length && rounds < 6);} // as many names as fit in the time of one frame
  if (!sharp) return; // a short pause of the fingers is not rest yet, and an average begun before the sharpness of rest would have to begin again
  if (F?.kuva || lite || !ready || acc && acc >= goal || document.hidden || slow > 200 || F?.playing) return;
  const W = canvas.width, H = canvas.height; cam.updateMatrixWorld(); if (!acc) {seen.copy(cam.matrixWorld); seenP.copy(cam.position); seenQ.copy(cam.quaternion); goal = slow > 60 ? SHOTS/2 : SHOTS;} else if (!seen.equals(cam.matrixWorld)) { // the view changed under the averaged picture: start over
    if (drift(seen.elements, cam.matrixWorld.elements, cam.position.distanceTo(ctl.target), H/2/Math.tan(cam.fov*Math.PI/360)) > .025) {wake(1); return;} cam.position.copy(seenP); cam.quaternion.copy(seenQ); cam.updateMatrixWorld(); // a turn dies away for many seconds after the eye sees it stand still, and the average began again and again: such a remnant is taken back
  }
  if (!aRT || aRT.image.width !== W || aRT.image.height !== H) {aRT?.sum.forEach(s => s.dispose()); aRT?.first.dispose(); aRT?.dispose(); aRT = new T.FramebufferTexture(W, H); aRT.first = new T.FramebufferTexture(W, H); const o = {type:T.HalfFloatType, depthBuffer:false}; aRT.sum = [new T.WebGLRenderTarget(W, H, o), new T.WebGLRenderTarget(W, H, o)];
    quad ||= (() => {const m = new T.ShaderMaterial({depthTest:false, depthWrite:false, blending:T.NoBlending, uniforms:{a:{value:null}, b:{value:null}, k:{value:1}}, vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 u;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(b,u),texture2D(a,u),k);}'}); const s = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return {s, m, c:new T.Camera()};})();}
  if (sent.length > 1) return; // never more than two on the way: close to a surface one can take 80 ms, and a turn that began had to wait for all of them, over a second
  if (acc === 1 && weigh) {if (c.getSyncParameter(weigh, c.SYNC_STATUS) === c.UNSIGNALED && performance.now() - weigh.at < 500) return; c.deleteSync(weigh); weigh = null;} // the graphics card is free: the second picture is timed alone
  const t0 = performance.now(), i = ++acc, L = live(); lights(L); const R = key.position.distanceTo(key.target.position), kp = key.position.clone(), h2 = halton(i - 1, 2), h3 = halton(i - 1, 3), a = h2*6.283, r = Math.sqrt(h3)*.05*R, d = kp.clone().sub(key.target.position).normalize(), u = new T.Vector3(0,1,0).cross(d).normalize(), w = d.clone().cross(u);
  key.position.addScaledVector(u, Math.cos(a)*r).addScaledVector(w, Math.sin(a)*r);
  if (i !== 2) gl.shadowMap.needsUpdate = true; /* a moving picture draws no shadows anew, so the timed one does not either */ // the light is the same as in motion: only the edges and the shadow borders get smoother, so that nothing seems to change when the picture stops
  cam.setViewOffset(innerWidth, innerHeight, shift.x + (i > 1 ? h2 - .5 : 0)/gl.getPixelRatio(), shift.y + (i > 1 ? h3 - .5 : 0)/gl.getPixelRatio(), innerWidth, innerHeight);
  U.uRaj.value.y = i & 63; gl.render(scene, cam); if (i < 3 && power > 1) {const s = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0); c.flush(); if (s) {s.at = t0; if (i === 1) weigh = s; else timed(s);}} gl.copyFramebufferToTexture(aRT); if (i === 1) gl.copyFramebufferToTexture(aRT.first); setShift(); key.position.copy(kp); const S = aRT.sum, m = quad.m.uniforms; // the very picture that is drawn in motion is averaged, so that colours and see-through parts stay the same at rest
  m.a.value = aRT; m.b.value = S[0].texture; m.k.value = 1/i; gl.setRenderTarget(S[1]); gl.render(quad.s, quad.c); S.reverse(); gl.setRenderTarget(null);
  m.a.value = S[0].texture; m.b.value = aRT.first; m.k.value = T.MathUtils.smoothstep(i, 1, goal); gl.render(quad.s, quad.c); shadowDirty = true; const f = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0); if (f) {f.at = performance.now(); sent.push(f); c.flush();}
}

/* ---------- start ---------- */
(async () => {
  if (fall.n > 2) {loadFail(`Lataus katkesi useita kertoja (${fall.why}). Kokeile toista selainta tai tietokonetta.`, () => {fall.clear(); location.reload();}); return;}
  size(); cam.position.set(9, 10, 40); ctl.target.set(0, 8.3, 0);
  try {
    const json = f => fetch(`data/${f}.json`).then(r => {if (!r.ok) throw Error(f + ' ' + r.status); return r.json();});
    const [m, rig, mus, buried, D] = await Promise.all([json(nainen.on ? 'nainen' : 'osat'), json('luusto'), json('lihasmalli'), nainen.on ? [] : json('piilossa').catch(() => []), decoder()]), early = nainen.on ? null : whole('data/alku.bin').catch(e => {console.warn('alku', e); return null;}), skin = nainen.on ? null : fetched('data/iho.bin').then(r => r.arrayBuffer()).catch(() => null) /* on its way while the light body is being opened */; vaihe('tiedot luettu');
    P = m.parts = alike(m.parts); P.forEach((p, k) => {p.k_ = p.k; p.k = k; p.c3 = p.c;}); core = new Core(gl, scene, m, rig.groups.length, lite ? fall.n > 1 || !power ? 2 : 1 : 0); core.start(); vaihe('muisti varattu');
    const breath = () => new Promise(r => {const busy = ready && !document.hidden && (F?.playing || performance.now() - moveAt < 500); if (busy) requestAnimationFrame(() => setTimeout(r)); else setTimeout(r);}), slot = () => !ready ? 14 : F?.playing || performance.now() - moveAt < 500 ? 4 : 10; // ms of work at a time: while the picture moves, one short piece after each picture
    /* The whole body as light meshes from one small file (alku.mjs), so that it can be turned and used long before the 35 megabytes of true shapes are here. The surfaces are compiled meanwhile. */
    const sketch = async () => {
      const b = early && await early; if (!b) return false; vaihe('kevyt keho luettu'); const h = new Uint32Array(b, 0, 2 + P.length*6), buf = new Uint8Array(b); let o = h.byteLength, t = performance.now(); if (h[0] !== P.length || h[1] !== P.reduce((a, p, k) => (a + (p.v*31 + p.fine*7 + p.f1 + p.o)*(k + 1)) % 4294967291, 0)) {console.warn('alku.muoto.json ei kuulu näihin muotoihin'); return false;}
      if (!nainen.on) for (const f of ['liikkeet', ...(window.VAIVAT ? ['sairaudet', 'vammat'] : []), 'fysiologia', 'lihastiedot', 'ruoansulatus', 'ika', 'iho', 'koostumus', 'emg', 'virheet']) soon[f] = fetch(`data/${f}.json`); // needed right after the body
      for (let j = 0; j < P.length; j++) {const [k, v, f, ...n] = h.subarray(2 + j*6, 8 + j*6), p = P[k]; core.sketch(p, D, buf, o, v, f, n); o += n[0] + n[1] + n[2]; outfit(p); if (performance.now() - t > 45) {$('loadb').style.transform = `scaleX(${.3 + .6*j/P.length})`; await new Promise(r => setTimeout(r)); t = performance.now();}}
      vaihe('kevyt keho purettu'); return true;
    }, soon = {}, drawn = sketch().catch(e => {console.warn('alku', e); return false;}); await core.warm(cam, vaihe); vaihe('pinnat valmiit'); $('loadb').style.transform = 'scaleX(.3)'; const light = await drawn; if (light) {core.flush(); dirty = Math.max(dirty, 1); shadowDirty = true; vaihe('kevyt keho näkyy');} const sights = nainen.on ? null : json('nakyvat').catch(() => null), deep = nainen.on ? null : whole('data/syva.bin').then(b => core.deep(b)).catch(e => console.warn('syva', e)); const total = m.chunks.reduce((a, c) => a + c.n, 0); let done = 0, t = performance.now(), shade = 0;
    const face = P.filter(p => p.s === 'skin' || !nainen.on && p.g === 2 && /^(Korvat|Värikalvo|Kovakalvo \(s|Sarveiskalvo|Mykiö|Huulet)/.test(p.n)), need = nainen.on ? total : m.chunks[5].n + Math.max(...face.filter(p => p.g === 2).map(p => p.b.reduce((a, b) => a + b, p.o)));
    const come = n => { // bytes are arriving: the bar tells first how far the first picture is, then the rest of the body
      done += n; vaihe.elossa(); if (!light || !$('load')) return; const k = Math.min(1, done/(veiled ? need : total)), s = Math.round(k*100); $('loadb').style.transform = `scaleX(${veiled ? .3 + .65*k : k})`; $('loadp').setAttribute('aria-valuenow', s); if (!veiled) $('loadt').textContent = `Tarkennetaan muita kerroksia ${s} %`;
    };
    // Each file is opened as its bytes arrive.
    const load = async (c, g, again) => {
      const Q = P.filter(p => p.g === g && (!light || p.full)).sort((a, b) => a.o - b.o), end = p => p.b.reduce((a, b) => a + b, p.o); let i = 0;
      await stream(c.f, c.n, async (buf, have, n) => {
        come(n); if (!light) $('loadb').style.transform = `scaleX(${.08 + .92*Math.min(1, done/total)})`; if (!light) $('loadp').setAttribute('aria-valuenow', Math.min(100, Math.round(done/total*100))); 
        while (i < Q.length && end(Q[i]) <= have) {(light ? renew : build)(Q[i++], D, buf); if (core.qn > (light ? 8e6 : 24e6)) {core.flush(); if (light) {dirty = Math.max(dirty, 1); shadowDirty = true;}} if (performance.now() - t > slot()) {await breath(); t = performance.now();}}
      }, again); vaihe('siirto ' + c.f.replace(/data\/|\.bin/g, '')); core.flush(); gl.getContext().finish(); vaihe('siirretty'); dirty = Math.max(dirty, 1); shadowDirty = true;
    };
    /* The true shapes behind the light ones. A worker opens them (purkaja.js); here they only move to the graphics card, a lot at a time, when the picture is finished, nothing moves and no finger is on the screen.
       Nothing is drawn in between: the picture is made anew for each file, or about every 16 megabytes, so that the graphics card is idle when its memory changes and nobody has to wait for it. */
    const again = n => new Promise(r => {const go = () => {clearTimeout(t); removeEventListener('online', go); r();}, t = setTimeout(go, Math.min(30000, 1000*2**n)); addEventListener('online', go);}); // the next try: after a while, or at once when the network returns
    let patience = 1500; const nap = ms => new Promise(r => setTimeout(r, ms)), quiet = async () => {if (veiled) return nap(0); /* until the first picture there is nobody to disturb */ const t = performance.now(); for (let n = 0; ; n++) {const now = performance.now(), hand = fingers.size || ctl.state !== -1, plays = !!F?.playing, going = hand || fly || !plays && now - moveAt < 400; if (document.hidden || !hand && now - t > 5000) return; if (!going && !press.first) {if (plays ? n > 0 : dirty <= 0 && (acc >= SHOTS || lite || slow > 60)) {patience = 1500; return;} if (now - t > patience) {patience = 100; return;}} /* a device that finishes its pictures slowly is waited for once, not again for every lot: that made the loading five times as long */ if (plays) await breath(); else await nap(going ? 60 : 16);}}; // while a movement plays, one short piece after each picture
    const put = async () => {await quiet(); const c = gl.getContext(), s = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0); c.flush(); swapping = true; try {for (let i = 0; i < 60; i++) {await nap(4); if (!s || c.isContextLost() || c.getSyncParameter(s, c.SYNC_STATUS) === c.SIGNALED) break;} core.flush();} finally {swapping = false; c.deleteSync(s);}}; // memory that a picture is still using would be copied whole
    const renewAll = order => new Promise((done, fail) => {
      let w, chain = Promise.resolve(), shown = 0, up = false, deaf = 0; const alive = setInterval(() => {if (document.hidden) deaf = 0; else if (++deaf > (up ? 6 : 3)) stop(Error('purkaja ei vastaa'));}, 5000), stop = e => {clearInterval(alive); w?.terminate(); w = null; e ? chain.then(() => fail(e)) : done();}, url = f => import.meta.resolve('./' + f);
      try {w = new Worker(url('purkaja.js'), {type:'module'});} catch (e) {stop(e); return;} w.onerror = e => stop(Error(e.message || 'purkaja'));
      const lot = async d => {
        let t = -1e9; for (const u of d.lot) {if (performance.now() - t > 4) {await quiet(); t = performance.now();} renew(P[u.k], null, null, u); if (core.qn > 1e6) {await put(); t = -1e9;}} if (core.q.length) await put(); hair(); unveil();
        shown += d.size; w?.postMessage({done:d.size}); vaihe.elossa(); if (d.last) vaihe('siirretty ' + m.chunks[d.g].f.replace(/data\/|\.bin/g, '')); if (d.last || shown > 16e6 || F?.playing) {shown = 0; dirty = Math.max(dirty, 1); shadowDirty = true;}
      };
      w.onmessage = async ({data:d}) => {
        deaf = 0; if (d.tick) return; if (d.came) {come(d.came); return;} if (d.up) {up = true; const text = await Promise.race([skin, nap(20000)]), J = i => P.filter(p => p.g === i && p.full).sort((a, b) => a.o - b.o).map(p => core.job(p)); w?.postMessage({marks:globalThis.LEIMAT, room:2e6, sc:core.sc, lo:[...core.lo], code:['muoto.js', 'avaus.js', 'meshopt-varalla.js'].map(url), files:order.map(i => ({g:i, f:m.chunks[i].f, url:new URL(m.chunks[i].f, document.baseURI).href, n:m.chunks[i].n, jobs:J(i), now:i === 5 || i === 2, ...i === 5 && text && {text}}))}, text ? [text] : []); wish.go = L => w?.postMessage({first:L}); wish();}
        else if (d.error) stop(Object.assign(Error(d.error), {g:d.g})); else if (d.ready) chain.then(() => stop()); else chain = chain.then(() => lot(d)).catch(e => stop(e));
      };
    });
    if (deep) await Promise.race([deep, new Promise(r => setTimeout(r, 5000))]); // small, and asked for long ago: it goes to the graphics card with the points of each part
    if (!light) await load(m.chunks[0], 0); setView('koko', 1); cam.position.copy(ctl.target).add(new T.Vector3(-14, 3, 34)); fly.p0.copy(cam.position); fly.r0 = 37;
    const hair = () => { // hair needs the true skin and nothing else of the body: it starts to grow as soon as that is there
      if (!nainen.on && !lite && core.skin && !hair.on) {hair.on = true; import('./karvat.js').then(h => h.grow(core, {small:small || power < 2})).then(() => {U.uKal.value.w = 1; wake(1);}).catch(e => console.warn('hiukset', e)).then(() => {hair.done = true; unveil();});}};
    const unveil = () => { // the first picture: what is seen from outside comes all at once, never half light and half true (the layers of the eye would cut through each other)
      if (!veiled || !ready || face.some(p => p.full || p.next || !p.m) || !lite && !nainen.on && !hair.done || clothe()) return; veiled = false; moveAt = performance.now(); if (fly) fly.s = moveAt; /* the camera comes in now, in sight; its first pictures also tell how fast the device is */ vaihe('iho, silmät ja karvat valmiit'); dirty = Math.max(dirty, 2); shadowDirty = true; const l = $('load'); l.className = 'mini'; $('retry').hidden = true; document.body.classList.remove('odottaa'); if (allIn) gone(); come(0);
    }; clothe.told = unveil; const gone = () => {const l = $('load'); if (!l || veiled) return; $('loadb').style.transform = 'none'; l.classList.add('valmis'); setTimeout(() => l.remove(), 900);};
    if (!light) {if (thrift) for (const [i, c] of m.chunks.entries()) {if (i) await load(c, i);} else await Promise.all(m.chunks.slice(1).map((c, i) => load(c, i + 1))); hair(); allIn = true; told1();}
    for (const p of P) if (p.ham !== undefined) CUTTEETH.add(p.ham); const ids = new Set(buried); for (const p of P) if (ids.has(p.id)) core.buried.add(p.k); sights?.then(o => {core.sights(o); wake(1);});
    const ac = {}; for (const p of P) if (p.s === 'bone') {const l = ['kasi','kasivarsi','jalka','jalkatera'].includes(p.r), s = p.c.x > .25 ? 1 : p.c.x < -.25 ? -1 : 0, k = p.r + (l ? s : ''); (ac[k] ||= []).push(p.rc);}
    for (const k in ac) axisC[k] = ac[k].reduce((a, c) => a.add(c), new T.Vector3()).divideScalar(ac[k].length);
    const ctx = {soon, whole:allDone, $, look:lookFrom, flying:() => !!fly, plane:() => plane, T, around:(L, o) => {spreadFrom = null; if (L) near.start(L, o); else near.clear(); nearSeat();}, core, comeBack, keep:() => {if (!routing && ready) kept = [(here || location.hash).slice(1).split('-nakyma-')[0], share.pack(), before];}, setMode, alone, ASKED, ground, U, touches:() => fingers.size, twoFingers(a, b) {for (const id of fingers.keys()) if (id !== a && id !== b) fingers.delete(id); recount(); const L = [...fingers]; if (L.length < 2) return; const [id, q] = L.pop(); ctl._pointers.pop(); try {canvas.setPointerCapture(a);} catch {} ctl._onTouchStart({pointerId:L[0][0], pageX:L[0][1][0], pageY:L[0][1][1]});}, cam, ctl, gl, scene, rig, mus, small, calm, layout, flow:m.flow, html, button, get P() {return P;}, st, live, coated, auricle, wake, frame, setView, setEx, setPlane, hideAreas, patches, through, cutAt, CUTDIR, select, sysOf, SYS, mode, dis, apply, ui, hit, get sel() {return sel;}, get ratio() {return ratio;}, setScope(s, v) {if (s) keepBefore(); scope = s; joint = false; show(); view = v || null;}, get scope() {return scope;}, info, link, sheet, nudge, hint, grower, slide(d) {if (fly) for (const k of ['p0', 't0', 't1']) fly[k].add(d);}, keho:{without:nainen.without, only:nainen.only, open:(b, h) => nainen.open(b, h, routing)}, nainen:nainen.on && nainen.conditions}; F = await features(ctx); Object.defineProperties(ctx, {exploded:{value:() => ex}, pick:{value:pick}}); if (!nainen.on) (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => import('./kiinnitys.js').then(k => k.start(ctx, F)).catch(() => {}), {timeout:4000}); if (!nainen.on) import('./kamera.js').then(k => k.start(ctx)).catch(() => {});
    nainen.panel({button, html}); if (nainen.on) {nainen.about(m, html, hint); nainen.start({P, VIEWS, SYS, U, core, apply, button, html}); nainen.tabs(F, {button, html, names:F.names, select});}
    ready = true; if (!nainen.on) {browser = partsTree(); dock.grip(document.querySelector('#puu .ylos'));} let d = hot?.data || {}; hot?.snapshot?.(() => ({view, ex})); hot?.ready?.(x => {d = x || d;});
    if (scope && view || d.view) setView(d.view || view, 1); else if (view === 'koko' && !touched) setView('koko', 1); else apply(); if (d.ex) setEx(d.ex); // a view chosen while loading stays
    routing = false; if (!d.view && location.hash.length > 1) route();
    else if (!store.get('atlas-ohje')) {hint(matchMedia('(pointer:coarse)').matches ? 'Pyöritä vetämällä, zoomaa nipistämällä, napauta osaa' : 'Pyöritä vetämällä, zoomaa rullalla, napsauta osaa', 1); nudge();}
    const after = f => light ? allDone.then(f) : f(); // the skin and the big surfaces first, one file at a time
    if (light) (async () => {const order = [5, 2, 1, 0, 3, 4, 6]; /* the skin and the eyes are small, and the first picture waits for them */ try {await renewAll(order);} catch (e) {console.warn('purkaja', e); const broken = e.g; for (const i of order) for (let n = 0; P.some(p => p.g === i && p.full); n++) try {await load(m.chunks[i], i, n > 0 || i === broken /* only a file that failed is fetched past the kept copy */); hair(); unveil();} catch (e) {console.warn('muodot', e); if (gl.getContext().isContextLost()) throw e; if (n === 2) {allDone.stuck = true; if (veiled) {$('loadt').textContent = 'Lataus takkuaa. Tarkista verkkoyhteys. Latausta yritetään uudelleen.'; $('retry').hidden = false;} else hint('Tarkkoja muotoja ei saatu ladattua. Keho näkyy karkeampana, ja latausta yritetään uudelleen.');} await again(n);}} /* without the worker the page does it itself */ if (ex) layout(); allIn = true; vaihe('koko keho tarkkana'); hair(); unveil(); gone(); wake(1); told1();})().catch(e => {console.error(e); if (veiled) loadFail('Mallin lataus epäonnistui. Tarkista verkkoyhteys.'); else hint('Tarkkoja muotoja ei saatu ladattua. Keho näkyy karkeampana.');});
    after(() => setTimeout(() => {steady = performance.now(); fall.ok(); vaihe.ok(); if (fall.n) hint('Kevyt kuva ilman karvoja, koska edellinen lataus katkesi. Tarkan kuvan saa takaisin: Kerrokset, Kuvan sujuvuus.');}, light ? 2000 : 6000));
    after(() => setTimeout(async () => {if (thrift) return; brewing++; try {if (!core.sl) {core.slices(); await gl.compileAsync(scene, cam); dirty = Math.max(dirty, 1);} await core.rest(cam);} finally {brewing--;}}, 2500));
    poster.test(); vaihe('käynnissä'); if (nainen.on) {hair.done = true; face.length = 0;} unveil();
    if (!nainen.on) after(() => setTimeout(() => keep(['data/alku.bin', ...m.chunks.map(c => c.f), ...['housut', 'kiinnitykset', 'koostumus', 'leikkaus', 'pinta', 'vanha', 'syva'].map(f => `data/${f}.bin`)]).catch(() => {}), thrift ? 4000 : 12000)); // also what the other tabs need, so that they open at once
  } catch (e) {console.error(e); loadFail('Mallin lataus epäonnistui. Tarkista verkkoyhteys.');}
})();
size(); poster.begin(); requestAnimationFrame(tick);
if (location.hostname === 'localhost' || /[?&]testi\b/.test(location.search)) window.atlas = {hint, choosePart, get esiin() {return esiin;}, ihoalueet:{ALUEET, alue, piilota:hideAreas, get iho() {return patches.iho;}, get ira() {return patches.ira;}, get karva() {return patches.karva;}, aseta:setAreas, get valmis() {return patches.f === 1;}}, info, st, share, blur, get hidden() {return hidden;}, get P() {return P;}, setView, isolate, setEx, setPlane, setMode, select, frame, live, cam, ctl, gl, get F() {return F;}, get core() {return core;}, U, get slow() {return slow;}, beat, get acc() {return acc;}, get light() {return ready && !allIn;}, get busy() {return !!fly || !ready || !allIn || Math.abs(ex-exNow) > .001;}};

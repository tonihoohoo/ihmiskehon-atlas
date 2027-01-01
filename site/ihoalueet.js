// Areas of the skin, the fat under it and the hair, which can be hidden one at a time (issue 236). The mesh is never cut: a point belongs to the area its place in the scanned pose tells, so the edge follows the skin when the body bends.
// The rules are one table. alue() reads it here and GLSL is written from the same numbers, so the page and the graphics card cannot disagree. The edges are drawn by eye.
// No browser objects here, so that testit/yksikko.mjs can run it.
const PAIRED = [['olkapaa', 'Olkapää'], ['olkavarsi', 'Olkavarsi'], ['kyynarpaa', 'Kyynärpää'], ['kyynarvarsi', 'Kyynärvarsi'], ['kasi', 'Käsi'], ['reisi', 'Reisi'], ['polvi', 'Polvi'], ['saari', 'Sääri'], ['jalkatera', 'Jalkaterä']];
export const ALUEET = [...PAIRED.flatMap(([id, n]) => [{id:id + '_L', n:n + ', vasen'}, {id:id + '_R', n:n + ', oikea'}]), {id:'paa', n:'Pää'}, {id:'kaula', n:'Kaula'}, {id:'rinta', n:'Rinta'}, {id:'vatsa', n:'Vatsa'}, {id:'selka', n:'Selkä'}, {id:'lantio', n:'Lantio ja pakarat'}]; // the place in the list is the number of the area
const N = id => {const i = ALUEET.findIndex(a => a.id === id); return i < 0 ? ALUEET.findIndex(a => a.id === id + '_L') : i;};
/* a limit [a, y, z, c] holds where a*|x| + y*y + z*z + c > 0, in mm: |x| from the midline, y up, z forwards. [limits that must all hold, then, else]; an end is the name of an area */
/* In the fold under the hanging arm the skins of arm and trunk run through each other, so a place alone does not tell them apart. There |x| is moved by the share w of the bones of the arm in the weights of the point, 0..1 (.5: not known) */
const FOLD = [140, 1090, 20, 1290, 40], clamp = v => Math.max(0, Math.min(1, v)), fold = (y, w) => FOLD[0]*clamp((y - FOLD[1])/FOLD[2])*clamp((FOLD[3] - y)/FOLD[4])*(w - .5);
const along = h => [-.17, 1, 0, 34 - h]; // across the arm, which hangs a little outwards
const RULES = [[[1, 0, 0, -157, 1], [1, -.216, 0, 108.7, 1], [1, .1222, 0, -291.4, 1], [0, -1, 0, 1365]], // the arm: outside the trunk. 1: |x| is moved by fold()
  [[along(1235)], 'olkapaa', [[along(1095)], 'olkavarsi', [[along(1000)], 'kyynarpaa', [[along(835)], 'kyynarvarsi', 'kasi']]]],
  [[[1, -1, 0, 684], [0, -1, 0, 860]], // below the groin
    [[[0, 1, 0, -668], [-1, 0, 0, 42], [0, 0, 1, -108]], 'lantio', // the outer genitals hang below the line of the groin
      [[[0, 1, 0, -495]], 'reisi', [[[0, 1, 0, -390]], 'polvi', [[[0, 1, 0, -80]], 'saari', 'jalkatera']]]],
    [[[0, 1, .33, -1496.6]], 'paa', [[[0, 1, .4, -1415], [-.5, 1, .4, -1387.5]], 'kaula', [[[0, -1, -.4, 924]], 'lantio', [[[0, 0, -1, 60]], 'selka', [[[0, 1, 0, -1130]], 'rinta', 'vatsa']]]]]]];

export function alue(x, y, z, w = .5) { // number of the area of a point: x to the left of the body, y up, z forwards, mm
  const a = Math.abs(x), f = fold(y, w); let r = RULES; while (typeof r !== 'string') r = r[0].every(l => l[0]*(l[4] ? a + f : a) + l[1]*y + l[2]*z + l[3] > 0) ? r[1] : r[2]; const i = N(r); return ALUEET[i].id === r ? i : i + (x > 0 ? 0 : 1);
}
const num = v => {const s = String(v); return /[.e]/.test(s) ? s : s + '.';}, side = l => [l[4] ? 'f' : 'a', 'q.y', 'q.z'].map((n, i) => l[i] ? `${num(l[i])}*${n}+` : '').join('') + `(${num(l[3])})>0.`, tree = r => typeof r !== 'string' ? `(${r[0].map(side).join('&&')}?${tree(r[1])}:${tree(r[2])})` : ALUEET[N(r)].id === r ? String(N(r)) : `${N(r)}+s`;
/* uAlu: bits of the areas hidden from the skin and from the fat, and of those that are just now going away or coming back. uAluF: width of the soft edge mm, how far the change is 0..1, and how much deeper (dm) what the skin covers and what the fat covers is drawn. uAluR: how far from the edge, mm, the fat and the other parts are still drawn under skin that is there (0: everywhere) */
export const ALUE = `
uniform highp ivec4 uAlu;uniform highp vec4 uAluF;uniform highp vec2 uAluR;
int alue(vec3 q,float w){float a=abs(q.x),f=a+${num(FOLD[0])}*clamp((q.y-${num(FOLD[1])})/${num(FOLD[2])},0.,1.)*clamp((${num(FOLD[3])}-q.y)/${num(FOLD[4])},0.,1.)*(w-.5);int s=q.x>0.?0:1;return ${tree(RULES)};}
`;
const WAY = [-.8, 1, .8]; // the way a point is moved across an edge: no edge runs along it
const way = `vec3(q.x<0.?${num(-WAY[0])}:${num(WAY[0])},${num(WAY[1])},${num(WAY[2])})`;
export const POISSA = ALUE + `bool poissa(vec3 q,float w,int m,int k){if((m|k)==0)return false;float r=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+uRaj.y*5.588238,vec2(.06711056,.00583715))));int b=1<<alue(q+${way}*(r-.5)*uAluF.x,w);
 if((k&b)!=0){float f=fract(r+.37);return (m&b)!=0?f<uAluF.y:f>=uAluF.y;}return (m&b)!=0;} // is this point of the skin or the fat hidden? Points are left out, nothing is see-through; the pattern changes in the pictures averaged at rest (needs uRaj)
`;
/* does the skin cover this point so far from every hidden area that it cannot be seen? In a bent body the fat and the muscles go centimetres through the skin in places, which nobody saw while the whole skin hid them */
export const ALLA = `bool alla(vec3 q,float w,float r){if(r<=0.)return false;vec3 d=${way}*r;return ((uAlu.x|uAlu.z)&(1<<alue(q,w)|1<<alue(q+d,w)|1<<alue(q-d,w)))==0;}
`;
export const TAAKSE = ALUE + `float taakse(vec3 q,float w,bool fat){vec3 d=${way}*15.;int b=1<<alue(q,w)|1<<alue(q+d,w)|1<<alue(q-d,w);return ((uAlu.x|uAlu.z)&b)==0?uAluF.z+(fat?0.:uAluF.w):fat||((uAlu.y|uAlu.w)&b)!=0?0.:uAluF.w;} // dm: under skin that is there, a part lies this much deeper than its shape says, so that nothing pokes through
`;

export const maski = L => [L].flat().reduce((m, id) => {const i = ALUEET.findIndex(a => a.id === id); if (i >= 0) return m | 1 << i; const two = ALUEET.reduce((s, a, k) => a.id.slice(0, -2) === id ? s | 1 << k : s, 0); if (!two) throw Error('tuntematon ihon alue: ' + id); return m | two;}, 0); // names into bits; a name without its side means both
export const KAIKKI = (1 << ALUEET.length) - 1;
export const LANTIO = 1 << N('lantio'), PAA = 1 << N('paa');
/* the rows of the list of parts, from the head down; the two sides share a row. box: x, y and z of the skin of the area in the scanned pose, mm (left side): what the camera looks at */
export const RIVIT = Object.entries({paa:[-94, 94, 1437, 1638, -4, 212], kaula:[-78, 77, 1355, 1487, 22, 183], rinta:[-184, 183, 1130, 1403, 60, 224], vatsa:[-157, 157, 848, 1130, 60, 225], selka:[-182, 184, 907, 1406, -33, 60], lantio:[-162, 161, 668, 925, -45, 206], olkapaa:[158, 232, 1230, 1357, -10, 126], olkavarsi:[157, 244, 1090, 1240, -2, 117], kyynarpaa:[171, 270, 998, 1101, 18, 108], kyynarvarsi:[178, 277, 840, 1009, 34, 130], kasi:[216, 328, 662, 847, 89, 194], reisi:[3, 175, 495, 842, -30, 168], polvi:[17, 141, 390, 495, 4, 151], saari:[29, 141, 81, 390, -15, 129], jalkatera:[41, 150, -12, 80, -6, 239]})
  .map(([id, box]) => {const i = N(id), two = ALUEET[i].id !== id; return {id, n:ALUEET[i].n.split(',')[0], m:two ? 3 << i : 1 << i, L:two ? 1 << i : 0, R:two ? 2 << i : 0, box:two ? [-box[1], ...box.slice(1)] : box};});

const KASI = g => g > 10 && g < 30 || g > 36 && g < 56; // the bones of the arm from the shoulder joint outwards, as limbW() in ydin.js
/* which areas a part may reach: bits, from the boxes its bones carry (part.sub, dm). pad: mm around them */
export function ulottuu(p, pad = 30) {
  if (p.alat?.sub === p.sub) return p.alat.m; let m = 0; const STEP = 25;
  for (const {g, c, h} of p.sub || []) {const arm = KASI(g) ? 1 : 0; const n = ['x', 'y', 'z'].map(k => Math.max(1, Math.ceil((h[k]*200 + 2*pad)/STEP))), at = (k, i, d) => c[k]*100 - h[k]*100 - pad + (h[k]*200 + 2*pad)*i/n[d];
    for (let i = 0; i <= n[0]; i++) for (let j = 0; j <= n[1]; j++) for (let l = 0; l <= n[2]; l++) {const x = at('x', i, 0), y = at('y', j, 1), z = at('z', l, 2); m |= 1 << alue(x, y, z); if (y > FOLD[1] && y < FOLD[3]) m |= 1 << alue(x, y, z, arm);}}
  p.alat = {sub:p.sub, m}; return m;
}

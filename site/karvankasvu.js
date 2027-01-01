// Growth of one hair as a function of the slider: which phase, which day, and the shape of the follicle that ihopala.js draws. No browser here, so that the times can be tested.
// Times come from data/iho.json (kasvu.jaksot); the slider gives every phase room to be seen, so it does not run evenly in days.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a)*t, ease = (a, b, x) => {const t = clamp((x - a)/(b - a)); return t*t*(3 - 2*t);};
export const CASES = {
  paa:{n:'Hiukset', vaiheet:[['kasvu', .4], ['siirtyma', .56], ['lepo', .68], ['vaihto', .88], ['uusi', 1]]}
};
export function phase(kind, x) {const V = CASES[kind].vaiheet; let a = 0; for (const [id, b] of V) {if (x < b || b === 1) return {id, u:clamp((x - a)/(b - a))}; a = b;}}
/* The growing phase starts with two weeks in even time, so that the hair is seen to push out at its true length; after that every step is longer than the one before. */
const NEAR = 14, SPLIT = .45, grown = (u, D) => u < SPLIT ? NEAR*u/SPLIT : NEAR*(D/NEAR)**((u - SPLIT)/(1 - SPLIT));
export const LONG = 16; // mm: longer than this the tip is far outside the picture
/* days since the hair began to grow; null when no source gives a time */
export function day(kind, x, J) {
  const j = J[kind], {id, u} = phase(kind, x); if (!j) return null; const rest = j.siirtyma_d + j.lepo_d;
  return id === 'kasvu' ? grown(u, j.kasvu_d) : id === 'siirtyma' ? j.kasvu_d + j.siirtyma_d*u : id === 'lepo' ? j.kasvu_d + j.siirtyma_d + j.lepo_d*u : j.kasvu_d + rest;
}
/* Shape. ext: lower follicle, 0 only the lasting upper part, 1 down in the fat; act: matrix cells at work; stem: stem cells of the bulge at work.
   Hairs are measured in mm of the picture along the follicle, 0 at the skin: tip above it; root 'pohja' rides on the bottom of the follicle, otherwise the root is lifted by 'up'. fall: 0..1 drops off. */
export function shape(kind, x, J) {
  const {id, u} = phase(kind, x), S = {ext:1, act:1, stem:0, old:null, neu:null}, B = .12, G = J?.[kind]?.mm_d ? Math.min(LONG, B + J[kind].kasvu_d*J[kind].mm_d) : 1.45, far = 1.8; // B: a hair that has just come out, G: full length in the picture, far: lift that brings the root of a club hair out of the skin
  if (id === 'kasvu') S.old = {tip:J?.[kind]?.mm_d ? Math.min(G, B + day(kind, x, J)*J[kind].mm_d) : mix(B, G, u), up:0, club:0};
  if (id === 'siirtyma') {S.act = 1 - ease(0, .3, u); S.ext = 1 - ease(.15, 1, u); S.old = {tip:G, up:0, club:ease(.2, .8, u)};}
  if (id === 'lepo') {S.act = S.ext = 0; S.old = {tip:G, up:0, club:1};}
  if (id === 'vaihto') {S.stem = ease(0, .15, u)*(1 - ease(.5, .9, u)); S.ext = ease(.05, .6, u); S.act = ease(.2, .6, u); if (u < .97) S.old = {tip:G, up:far*ease(.4, .85, u), club:1, fall:ease(.78, .97, u)}; if (u > .3) S.neu = {grown:ease(.3, 1, u)};}
  if (id === 'uusi') S.neu = {tip:mix(0, B, u)};
  return S;
}
const fi = (v, d = 0) => v.toLocaleString('fi-FI', {maximumFractionDigits:d, minimumFractionDigits:0});
export const span = d => d < 60 ? `${fi(d)} ${fi(d) === '1' ? 'päivä' : 'päivää'}` : d < 700 ? `${fi(d/30.4)} kuukautta` : `${fi(d/365.25, 1)} vuotta`;
const len = v => v < 10 ? `${fi(v, 1)} mm` : `noin ${fi(v/10, v < 30 ? 1 : 0)} cm`;
export function status(kind, x, J) {
  const {id} = phase(kind, x), d = day(kind, x, J), j = J[kind];
  if (id === 'kasvu') return `Kasvuvaihe, ${span(Math.max(1, d))}${j.mm_d ? `, hius ${len(d*j.mm_d)}` : ''}`;
  if (id === 'siirtyma') return `Siirtymävaihe, ${fi(Math.max(1, d - j.kasvu_d))}. päivä`;
  if (id === 'lepo') return `Lepovaihe, ${fi(Math.max(1, d - j.kasvu_d - j.siirtyma_d))}. päivä`;
  return {vaihto:'Uusi hius kasvaa, vanha irtoaa', uusi:'Uusi hius tulee esiin'}[id];
}

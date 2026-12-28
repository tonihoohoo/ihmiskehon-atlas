// Chooses how light the page has to be after a crash: 0 the whole picture, 1 light meshes and no strands of hair, less sharp; 2 no shadows either; 3 stop and say so.
// No browser objects here, so that testit/yksikko.mjs can run it. v is what is kept between the visits: n the level, c how many crashes one after another, t when, why, open: loading was going on and in sight, ok: the light page ran well.
const DAY = 864e5, REST = [0, 0, DAY, 3*DAY]; // how long the light page stays after the first, second, third crash: one crash costs one light visit, no more

/* Graphics memory that the browser took from a tab in the background is no crash: the page writes that as "vapautettu", and the errors round it, some of them before the page is told, are only its consequence. */
export function level(v, log = '', now = Date.now()) {
  let {n = 0, c = 0, t = 0, why = '', ok, open} = v || {};
  if (now - t > 3*DAY && !open) {n = c = 0; why = '';}
  if (open) {n = Math.min(3, n + 1); c++; why ||= 'sivu sulkeutui kesken'; t = now;}
  else if (n && ok && now - t >= REST[Math.min(c, 3)]) {n = 0; why = '';}
  else if (!n && !log.includes('grafiikkamuisti vapautettu') && /grafiikka (katkesi|poikki)|virhe: .*(null|webgl)/i.test(log)) {n = 1; c++; why = 'grafiikka katkesi aiemmin'; t = now;}
  return {n, c, t, why};
}
export const crashed = (v, why, now = Date.now()) => ({n:Math.min(3, v.n + 1), c:v.c + 1, t:now, why});
export const fine = (v, now = Date.now()) => v.n ? {n:v.n, c:v.c, t:v.t || now, why:v.why, ok:1} : {n:0, c:0, t:0, why:''};

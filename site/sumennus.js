// The external genitals out of focus on the screen, and the button for it. On at first, with the skin or without it; the button is there whenever they are drawn, and the choice is kept.
// Nothing in the model changes: a soft oval lies on the picture of the body, only where they really show: an arm or a thigh in front stays sharp. A saved picture (jaa.js) gets the same oval.
const OWN = /penis|testis|scrotum|foreskin|spermatic|epididymis|pampiniform|cremaster|cavernosus|spongiosus/, BOX = [-.4, 6.7, 1.1, .4, 7.95, 2.15]; // decimetres of the view
export function oval(L) { // the smallest oval on the middle of the points, which are the middles of 48 x 48 squares: middle and half-axes as shares of the rectangle. A few single squares are nothing to cover
  if (L.length < 4) return null; let l = 1, t = 1, r = 0, d = 0; for (const [x, y] of L) {l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); d = Math.max(d, y);}
  const x = (l + r)/2, y = (t + d)/2, a = (r - l)/2 + 1/48, b = (d - t)/2 + 1/48, k = Math.max(1, ...L.map(p => Math.hypot((p[0] - x)/a, (p[1] - y)/b)))*1.06; return {x, y, a:a*k, b:b*k};
}
export function ovals(L) { // the same for places apart from each other, such as the skin and the body beside it: one oval for each group of points with three empty columns of squares between them
  const G = []; let was = -9; for (const p of [...L].sort((a, b) => a[0] - b[0])) {if (p[0] - was > 3.5/48) G.push([]); G.at(-1).push(p); was = p[0];} return G.map(oval).filter(Boolean);
}
export function blurring(A) {
  const {T, $, canvas, cam, store, wake} = A, e = document.createElement('div'), b = $('sum'), q = new T.Vector3(), v = new T.Vector3(); e.id = 'sumennus'; e.hidden = true; canvas.after(e); const E = [e]; let there = false, now = [], was = '', on = store.get('atlas-sumennus') !== '0', last = null, asking = false, again = false, answers = 0;
  const paint = () => {const s = there + '' + on; if (s === was) return; was = s; b.hidden = !there; b.setAttribute('aria-pressed', on);};
  b.onclick = () => {on = !on; store.set('atlas-sumennus', on ? '1' : '0'); draw(); wake();};
  function area() { // the rectangle of the screen they could be in, or null
    const P = A.parts(), skin = P.find(p => p.en === 'skin'), L = P.filter(p => p.m && OWN.test(p.en || '') && A.shown(p)), bare = !!skin?.m && A.shown(skin); there = !A.dressed() && (bare || L.length > 0); paint(); if (!there || !on) return null;
    const boxes = [...(bare || A.flat() ? [[BOX, skin.off]] : []), ...(A.flat() ? [] : L).map(p => [[p.box.min.x, p.box.min.y, p.box.min.z, p.box.max.x, Math.min(p.box.max.y, 8), p.box.max.z], p.off])], apart = bare && skin.off.lengthSq() > .01, own = {skin:bare ? skin.k : -9, parts:new Set(L.map(p => p.k))}; let l = 1e9, t = 1e9, r = -1e9, d = -1e9;
    all: for (const [c, off] of boxes) {if (c[4] <= c[1]) continue;
      for (let i = 0; i < 8; i++) {q.set(c[i & 1 ? 3 : 0], c[i & 2 ? 4 : 1], c[i & 4 ? 5 : 2]).add(off); if (v.copy(q).applyMatrix4(cam.matrixWorldInverse).z > -.02) {l = t = 0; r = innerWidth; d = innerHeight; break all;} /* right at the camera: all of the picture */ q.project(cam); const x = (q.x + 1)/2*innerWidth, y = (1 - q.y)/2*innerHeight; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); d = Math.max(d, y);}}
    l = Math.max(0, l - 4); t = Math.max(0, t - 4); r = Math.min(innerWidth, r + 4); d = Math.min(innerHeight, d + 4); return r - l > 1 && d - t > 1 ? {l, t, w:r - l, h:d - t, own, apart} : null;
  }
  function show(r, L = []) {
    now = L.map(o => ({x:r.l + o.x*r.w, y:r.t + o.y*r.h, a:o.a*r.w + 1, b:o.b*r.h + 1})).filter(o => Math.min(o.a, o.b) >= 5.5); /* less is a sliver behind an arm */ while (E.length < now.length) {const n = document.createElement('div'); n.className = 'sumennus'; E.at(-1).after(n); E.push(n);}
    E.forEach((e, i) => {e.hidden = !now[i]; if (!now[i]) return; const {x, y, a, b} = now[i], s = e.style; s.transform = `translate(${(x - a).toFixed(1)}px,${(y - b).toFixed(1)}px)`; s.width = 2*a + 'px'; s.height = 2*b + 'px'; s.setProperty('--sum', Math.min(40, Math.max(4, Math.min(a, b)*.4)).toFixed(1) + 'px');});
  }
  const FULL = [{x:.5, y:.5, a:.55, b:.55}], fit = (L, r) => r.apart ? ovals(L) : [oval(L)].filter(Boolean); // until the first answer, and on a computed X-ray or MR image, which has no front and back
  function draw() { // after every picture. The oval of the last answer goes along with the body at once, and a new answer corrects it
    const r = area(); if (!r) {last = null; return show();} if (A.flat()) {last = null; return show(r, FULL);} show(r, last ? last.o : FULL); if (asking) {again = true; return;} asking = true; again = false;
    A.within(r, r.own).then(L => {last = {o:fit(L, r)};}, () => {last = {o:FULL};}).then(() => {asking = false; answers++; if (again) return draw(); const r = area(); show(r, r ? last.o : []);});
  }
  return {draw,
    get at() {return now[0] || null;}, get all() {return now;}, get there() {return there;}, get busy() {return asking;}, get answers() {return answers;},
    picture(g, k) { // the same on a saved picture, k points of it to a pixel of the screen. Small and large again: Safari has no blur filter on a canvas
      for (const {x, y, a, b} of now) {const X = Math.max(0, (x - a)*k), Y = Math.max(0, (y - b)*k), W = Math.min(g.canvas.width, (x + a)*k) - X, H = Math.min(g.canvas.height, (y + b)*k) - Y; if (W < 1 || H < 1) continue; let c = g.canvas, box = [X, Y, W, H]; const n = 7/Math.min(2*a*k, 2*b*k);
      for (let w = W, h = H, last = false; !last;) {last = w*.5 <= W*n; w = last ? Math.max(1, W*n) : w*.5; h = last ? Math.max(1, H*n) : h*.5; const s = document.createElement('canvas'); s.width = Math.ceil(w); s.height = Math.ceil(h); const z = s.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(c, ...box, 0, 0, s.width, s.height); c = s; box = [0, 0, s.width, s.height];}
      g.save(); g.beginPath(); g.ellipse(x*k, y*k, a*k, b*k, 0, 0, 7); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, ...box, X, Y, W, H); g.restore();}}
  };
}

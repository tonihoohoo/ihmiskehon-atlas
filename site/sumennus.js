// The external genitals out of focus on the screen, and the button for it. On at first, with the skin or without it; the button is there whenever they are in the picture, and the choice is kept.
// Nothing in the model changes: a soft oval lies on the picture of the body and follows it. A saved picture (jaa.js) gets the same oval.
const OWN = /penis|testis|scrotum|foreskin|spermatic|epididymis|pampiniform|cremaster|cavernosus|spongiosus/, BOX = [-.62, 6.42, 1.1, .62, 7.95, 2.1]; // decimetres of the view
export function blurring(A) {
  const {T, $, canvas, cam, store, wake} = A, e = document.createElement('div'), b = $('sum'), q = new T.Vector3(), v = new T.Vector3(); e.id = 'sumennus'; e.hidden = true; canvas.after(e); let there = false, now = null, was = '', on = store.get('atlas-sumennus') !== '0';
  const paint = () => {const s = there + '' + on; if (s === was) return; was = s; b.hidden = !there; b.setAttribute('aria-pressed', on);};
  b.onclick = () => {on = !on; store.set('atlas-sumennus', on ? '1' : '0'); draw(); wake();};
  function place() { // where the oval is on the screen, or null
    const P = A.parts(), skin = P.find(p => p.en === 'skin'), L = P.filter(p => p.m && OWN.test(p.en || '') && A.shown(p)), bare = !!skin?.m && A.shown(skin); there = !A.dressed() && (bare || L.length > 0); paint(); if (!there || !on) return null;
    const boxes = [...(bare ? [[BOX, skin.off]] : []), ...L.map(p => [[Math.max(p.box.min.x, -.9), Math.max(p.box.min.y, 6.3), p.box.min.z, Math.min(p.box.max.x, .9), Math.min(p.box.max.y, 8.05), p.box.max.z], p.off])]; let l = 1e9, t = 1e9, r = -1e9, d = -1e9, seen = false;
    for (const [c, off] of boxes) {if (c[4] <= c[1] || c[3] <= c[0]) continue; v.set((c[0] + c[3])/2, (c[1] + c[4])/2, (c[2] + c[5])/2).add(off); v.subVectors(cam.position, v).normalize(); if (!bare || v.z > -.3 || v.y < -.45) seen = true; // behind the whole skin the thighs and the buttocks cover the place
      for (let i = 0; i < 8; i++) {q.set(c[i & 1 ? 3 : 0], c[i & 2 ? 4 : 1], c[i & 4 ? 5 : 2]).add(off); if (v.copy(q).applyMatrix4(cam.matrixWorldInverse).z > -.02) return {x:innerWidth/2, y:innerHeight/2, a:innerWidth, b:innerHeight}; /* right at the camera: all of the picture */ q.project(cam); const x = (q.x + 1)/2*innerWidth, y = (1 - q.y)/2*innerHeight; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); d = Math.max(d, y);}}
    return seen && r > 0 && l < innerWidth && d > 0 && t < innerHeight ? {x:(l + r)/2, y:(t + d)/2, a:(r - l)*.66, b:(d - t)*.66} : null;
  }
  function draw() {now = place(); e.hidden = !now; if (!now) return; const {x, y, a, b} = now, s = e.style; s.transform = `translate(${(x - a).toFixed(1)}px,${(y - b).toFixed(1)}px)`; s.width = 2*a + 'px'; s.height = 2*b + 'px'; s.setProperty('--sum', Math.min(40, Math.max(5, Math.min(a, b)*.3)).toFixed(1) + 'px');}
  return {draw,
    get at() {return now;}, get there() {return there;},
    picture(g, k) { // the same on a saved picture, k points of it to a pixel of the screen. Small and large again: Safari has no blur filter on a canvas
      now = place(); if (!now) return; const {x, y, a, b} = now, X = Math.max(0, (x - a)*k), Y = Math.max(0, (y - b)*k), W = Math.min(g.canvas.width, (x + a)*k) - X, H = Math.min(g.canvas.height, (y + b)*k) - Y; if (W < 1 || H < 1) return; let c = g.canvas, box = [X, Y, W, H]; const n = 7/Math.min(2*a*k, 2*b*k);
      for (let w = W, h = H, last = false; !last;) {last = Math.max(.5, n) >= .5 || w*.5 <= W*n; w = last ? Math.max(1, W*n) : w*.5; h = last ? Math.max(1, H*n) : h*.5; const s = document.createElement('canvas'); s.width = Math.ceil(w); s.height = Math.ceil(h); const z = s.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(c, ...box, 0, 0, s.width, s.height); c = s; box = [0, 0, s.width, s.height];}
      g.save(); g.beginPath(); g.ellipse(x*k, y*k, a*k, b*k, 0, 0, 7); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(c, ...box, X, Y, W, H); g.restore();}
  };
}

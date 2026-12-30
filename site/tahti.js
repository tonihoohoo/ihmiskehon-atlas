// Keeps the pictures coming at an even pace and lowers the quality only as far as this device needs. No browser objects in the pacing itself, so that testit/yksikko.mjs can run it with made-up frame times.
// The steps, in the order they are taken: smaller shadow map, lighter meshes, fewer hairs together with less sharp in motion, and last 30 pictures a second. Fewer hairs come late, because close to the skin everybody sees the rest of them appear when the body stops. (Smoothing of edges and wet reflections can only be chosen when the page opens: see strength.)
export const MODES = [['auto', 'Automaattinen'], ['sujuva', 'Sujuva, 30 kuvaa/s'], ['tasainen', 'Tasainen, 60 kuvaa/s'], ['tarkka', 'Tarkka kuva']];
const SOFT = 3, SCALE = [1, 1, 1, 1, .85, .72, .6, .5, .4];

/* How strong the device is: 3 strong, 2 ordinary, 1 weak (old integrated graphics, few cores), 0 no graphics card at all. ms = the timed drawing of probe(), cpu = the timed sum of probe(); either may be missing. */
export function strength({cores = 0, mem = 0, gpu = '', ms = 0, cpu = 0, phone = false, drop = 9} = {}) {
  let k = phone ? 2 : 3; if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(gpu)) return 0;
  if (ms > 60) return 0; if (ms > 14) k = 1; else if (ms > 5) k = Math.min(k, 2);
  if (/intel/i.test(gpu) && !/\barc\b/i.test(gpu)) k = Math.min(k, /iris|xe\b/i.test(gpu) ? 2 : 1); // Intel graphics inside the processor
  if (/mali-(4|t|g[357][12]\b)|adreno \(tm\) [2-5]|powervr|videocore/i.test(gpu)) k = 1;
  if (cpu > 45) return 0; if (cpu > 24) k = Math.min(k, 1); else if (cpu > 12) k = Math.min(k, 2); if (mem && mem <= 2 || cores && cores <= 2) k = Math.min(k, 1); else if (mem && mem <= 4 && !phone) k = Math.min(k, 2);
  return Math.max(0, Math.min(k, drop));
}

/* The real time between the pictures of a short change, in seconds, however slow the pictures are. The first one counts as an ordinary picture (dt): before it the screen may have stood still for minutes. */
export function lapse() {let at = null; return (now, on, dt) => {const s = !on ? 0 : at === null ? dt : Math.max(0, now - at)/1000; at = on ? now : null; return s;};}

/* How far a picture moves on the screen between two places of the camera, at most about, in points. a, b: the matrices of the camera, r: its distance to what it looks at, px: the points in one radian */
export const drift = (a, b, r, px) => {let m = 0; for (let i = 0; i < 16; i++) m = Math.max(m, Math.abs(a[i] - b[i])/(i > 11 ? r : 1)); return m*px;};

export function pacer({mode = 'auto', power = 3, max = 2, phone = false, saved = null, light = false} = {}) { // light: a processor so slow that the lightest picture comes first
  light ||= !power;
  let T = 1000/60, q, fps, base, pending, hold, good, wait, tryUp, skip, win, sum, late, slots = 0, prev = 0, drawn = 0, calm = 0, moving = false, bank = 0, quick = 0, haste = 0, lapse = false, stuck = 0, load = 0, cost = 0, done = 0, was = false, full = 0, eased = -1, tried = null, back = null, seen = -1e9, blind = false;
  const rest = power ? power === 1 ? Math.min(max, 1.5) : max : Math.min(max, 1), idle = [];
  const clear = (n = 3) => {win = []; sum = late = 0; skip = n;};
  const floor = () => mode === 'tarkka' ? base : Math.min(base, fps === 60 && mode === 'auto' ? max > 1.5 ? 1 : .8*Math.min(1, max) : phone ? .7 : .5);
  const ratioAt = n => Math.max(floor(), base*SCALE[n]), more = () => q < SCALE.length - 1 && ratioAt(q + 1) < ratioAt(q) - .005;
  function reset(m) {
    mode = MODES.some(x => x[0] === m) ? m : 'auto'; base = mode === 'tarkka' ? max : [.6, Math.min(max, 1), Math.min(max, phone ? 1.25 : 1.5), max][power]; if (mode === 'sujuva') base = Math.min(base, 1.25);
    q = mode === 'tarkka' ? 0 : light ? SCALE.length - 1 : mode === 'sujuva' || phone || power < 2 ? SOFT : power === 2 ? 1 : 0; fps = mode === 'sujuva' || mode === 'auto' && light ? 30 : 60; pending = 0; tried = back = null; hold = light; good = 0; wait = 15000; tryUp = 0;
    if (saved && saved.mode === mode && mode !== 'tarkka') {q = Math.max(q, Math.min(SCALE.length - 1, saved.q | 0)); if (mode === 'auto' && saved.fps === 30) {fps = 30; hold = true;}} clear();
  }
  reset(mode);
  const EASY = SOFT + 2, guess = n => full*(.36*(ratioAt(n)/rest)**2 + .64*(n > SOFT ? .5 : 1)); // ms: about a third of the time goes by the sharpness and most of the rest to the hairs (measured on a MacBook Air M1, 28.12.2026)
  const heavy = () => power ? load : Math.max(cost, load);
  const every = () => Math.max(1, Math.round(1000/fps/T));
  // The beat read at rest may be wrong in motion: a phone screen changes it by itself (83 Hz at rest, 60 when drawing, iPhone 17 Pro 29.12.2026). So a picture is also due when its time has passed, and none is late that keeps to the goal.
  function start(rested = true) { // a movement or a turn begins or the camera flies to a new view: the only times when the sharpness may change unseen
    const q0 = q, f0 = fps; tried = null; if (back) {q = Math.max(q, back.q); if (!hold) ({fps, hold} = back); back = null; good = 0;} // what was tried when the camera flew was too much; what was learned after it stays
    if (pending && rested) {q = Math.min(SCALE.length - 1, q + pending); pending = 0;} const cheap = cost > 0 && cost < 8, due = good > (cheap ? Math.min(wait, 4000) : wait) && !(cost > 13);
    if (fps === 30 && mode !== 'sujuva' && !hold) {fps = 60; good = 0;} else if (fps === 30 && mode !== 'sujuva' && due) {fps = 60; hold = false; good = 0; tryUp = 1;}
    else if (due && q > low()) {q--; good = 0; tryUp = 1;}
    if (rested && full && mode === 'auto' && fps === 60) { // the picture at rest told how heavy this view is: light from the first picture, not after two seconds of 30
      if (eased >= 0 && full < 17) {q = Math.min(q, eased); eased = -1;} // back in a light view
      else if (eased < 0 && full > 19 && q < EASY && guess(EASY) < 21) {eased = q; q = EASY; tryUp = 0;} /* one step and only once: the rest is learned from the motion itself, as a picture timed at rest takes a little longer each time. Views weighed at 37 ms still ran at 57–60 pictures a second with this step; far above that it is not enough, and sharpness is not given away for nothing */
    } if (blind && q === q0 && fps === f0) skip = 2; else clear(); // while loading, short swipes of the same quality are judged together
  }
  const low = () => mode === 'sujuva' || phone || power < 2 ? SOFT : 0;
  function worse(s, clip) { // s: how many times too long the pictures take
    if (tryUp) {wait = Math.min(3e5, wait*2.5); tryUp = 0;} good = 0;
    if (mode === 'tarkka') {if (fps === 60) {fps = 30; hold = true;} return;}
    const t = tried; tried = null; if (t && mode === 'auto') {if (clip) ({q, fps, hold} = t); else {back = t; fps = 30; hold = false;} return;} // the old quality comes back at the next view or movement, on play at once
    if (q < SOFT) {q = s > 1.5 ? SOFT : Math.min(SOFT, q + (s > 1.25 ? 2 : 1)); if (s > 1.7 && mode === 'auto') fps = 30; return;}
    if (more()) {
      const n = s > 1.6 ? 2 : 1; if (clip || s > 1.6 && (fps === 30 || mode !== 'auto')) {q = Math.min(SCALE.length - 1, q + n); return;} // a movement on play has no pause to wait for; and a picture this slow is worse than the change
      pending = Math.max(pending, n); if (mode === 'auto') fps = 30; return;
    }
    if (mode === 'auto' && fps === 60) {fps = 30; hold = true; pending = 0;}
  }
  function judge(iv, clip) { // blind: something is loading and the time of the graphics card is not known. Then single hitches tell nothing, but a picture that is late most of the time does
    if (iv > 250) {if (++stuck > (blind ? 3 : 1)) {stuck = 0; if (mode === 'auto') fps = 30; worse(iv/every()/T, clip); if (mode !== 'tarkka') q = Math.min(SCALE.length - 1, q + 2); clear();} return;} stuck = 0; // two such pictures in a row are no hitch (four while loading): do not wait for more
    if (skip > 0) {skip--; return;} const P = Math.max(every()*T, 1000/fps), l = iv > P + T*.4 ? 1 : 0, v = Math.min(iv, 4*P); win.push([v, l]); sum += v; if (l) late += v;
    const need = blind ? 1500 : 450; while (sum - win[0][0] >= need && win.length > 4) {const [a, b] = win.shift(); sum -= a; if (b) late -= a;}
    if (sum < need - 30 || win.length < 4) return; const n = win.reduce((a, w) => a + w[1], 0), mid = win.map(w => w[0]).sort((a, b) => a - b)[win.length >> 1], avg = sum/win.length;
    if (blind ? mid > P*1.5 : n >= 3 && late/sum > .3 || mid > P*1.17) {worse(avg/P, clip); clear();} else if (!blind || mid <= P*1.17) good += iv;
  }
  return {
    /* Every tick of the screen. on: something moves, clip: a movement or a function plays. Answers whether to draw now; dt is then the time since the last picture, ms, freed from the small unevenness of the clock. */
    tick(now, on, clip = false) {
      const raw = prev ? now - prev : T; prev = now; const n = on ? 0 : ++calm; if (on) calm = 0;
      if (!on && !was && n > 2 && raw > 3 && raw < 60) {idle.push(raw); if (idle.length > 15) idle.shift(); if (idle.length > 8) {const m = [...idle].sort((a, b) => a - b)[idle.length >> 1]; T = m < 6 ? 6 : Math.min(34, m);}} // the beat of the screen itself, seen when nothing is drawn
      if (raw > 3 && raw < T*.75) {haste += raw; if (++quick > 5) {T = Math.max(6, haste/quick); quick = haste = 0; clear();}} else quick = haste = 0; was = false; // six short ones in a row: single ones only catch up after a late picture
      if (on && !moving) {lapse = true; if (now - this.off > 700) start();} if (moving && !on) this.off = now; moving = on;
      slots += Math.max(1, Math.round(raw/T)); if (slots < every() && now - drawn < 1000/fps - 2.5 || heavy() > 60 && now - done < heavy()*.5) return false; // a machine whose processor draws, or is this slow itself, leaves time for the buttons. A graphics card does not need it: the buttons answer while it works, and the pause halved the pictures close to a surface
      slots = 0; const iv = drawn ? now - drawn : T; drawn = now; let k = iv; const near = Math.max(1, Math.round(iv/T))*T; if (Math.abs(iv - near) < T*.3) {k = near; bank += iv - near; const b = Math.max(-T*.3, Math.min(T*.3, bank*.1)); k += b; bank -= b;} else bank = 0; this.dt = k; this.iv = iv;
      return true;
    },
    /* A picture was drawn: how long after the previous one, and what it cost if that is known (longer of the script and the graphics card). */
    drew(clip, ms = 0, end = 0, js = 0) {was = true; cost = ms; load = js; done = end; if (lapse) {lapse = false; return;} if (!moving) return; if (this.loading && ms && !(ms > js && ms > 1000/fps + 17)) {stuck = 0; if (this.iv < 1.17*Math.max(every()*T, 1000/fps)) good += this.iv; return clear();} if (blind !== (this.loading && !ms)) {blind = !blind; clear();} judge(this.iv, clip);},
    late(ms, end) {cost = ms; done = end;}, // the graphics card needed this long for the last picture
    scene() {const again = prev - seen < 700; seen = prev; if (!moving || again || mode === 'tarkka' || !back && (pending || fps === 30 && !hold && mode !== 'sujuva')) return; const o = {q, fps, hold}, undo = !!back; if (!undo && !(good > 4000)) return; start(false); if (!undo && (q < o.q || fps > o.fps)) tried = o;}, // a tour, a turn and a movement on play never rest: when the camera flies to a new view, the picture may become sharper again unseen. Never less sharp than before the flight: that still waits for a rest. A slider that moves the camera all the time is one flight
    weigh(ms) {full = ms;}, // the same view in full quality took this long at rest
    busy() {was = true;}, // drawn at rest: the beat of the screen is not read from it
    get heavy() {return Math.max(cost, load);}, // ms the last picture took
    loading:false, // shapes are arriving or surfaces are being compiled: late pictures tell nothing of the device then. The time of the graphics card itself does, but it too grows while the card has other work, so only one that is a whole picture too long counts
    dt:0, iv:0, off:-1e9, rest, reset, power,
    get ratio() {return ratioAt(q);}, get q() {return q;}, get fps() {return fps;}, get mode() {return mode;}, get every() {return every();}, get beat() {return T;},
    get hair() {return q > SOFT || power < 2 ? .4 : 1;}, get mesh() {return q > 2 ? 110 : 70;}, get shadow() {return q > 0 ? .5 : 1;}, get tiny() {return q > 2 ? power ? 1 : 3 : 0;}, get state() {return {mode, q, fps:hold ? 30 : 60, drop:mode === 'auto' && hold && q >= SCALE.length - 3 && power > 1 ? power - 1 : undefined};},
  };
}

/* A short timed job for the graphics card and one for the processor, about 20 ms together on an ordinary device. */
export function probe(g) {
  const o = {ms:0, cpu:0, gpu:'', cores:navigator.hardwareConcurrency || 0, mem:navigator.deviceMemory || 0};
  try {
    const x = g.getExtension('WEBGL_debug_renderer_info'); o.gpu = String(x && g.getParameter(x.UNMASKED_RENDERER_WEBGL) || g.getParameter(g.RENDERER) || '');
    const p = g.createProgram(), sh = (t, s) => {const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); g.attachShader(p, h); return h;};
    const a = sh(g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}');
    const b = sh(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform float s;out vec4 c;void main(){vec4 v=gl_FragCoord*.01+s;for(int i=0;i<48;i++){v=fract(v.yzwx*v.wxyz*1.37+v+.31);v=sqrt(v*v+.02)*inversesqrt(dot(v,v)+.5);}c=v;}'); g.linkProgram(p);
    const t = g.createTexture(), f = g.createFramebuffer(), px = new Uint8Array(4), N = 512; g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, N, N); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    g.viewport(0, 0, N, N); g.useProgram(p); const u = g.getUniformLocation(p, 's'), run = n => {const t0 = performance.now(); for (let i = 0; i < n; i++) {g.uniform1f(u, i); g.drawArrays(g.TRIANGLES, 0, 3);} g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return performance.now() - t0;};
    run(1); const one = run(1); o.ms = one > 25 ? one*8 : run(8); // eight rounds; a machine without a graphics card is known from one
    g.useProgram(null); g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindTexture(g.TEXTURE_2D, null); g.deleteFramebuffer(f); g.deleteTexture(t); g.deleteShader(a); g.deleteShader(b); g.deleteProgram(p);
  } catch {}
  const t = performance.now(); let s = 0; for (let i = 1; i < 2e6; i++) s += Math.sqrt(i)*(i & 7); o.cpu = performance.now() - t + (s < 0 ? 1 : 0); return o;
}

/* The small readout: what the owner of a phone can take a picture of. */
export function meter() {
  const L = [], e = document.createElement('output'); e.id = 'mittari'; e.setAttribute('aria-label', 'Kuvanopeus'); e.hidden = true; document.body.append(e); let at = 0;
  return {
    show(v) {e.hidden = !v; L.length = 0;}, get on() {return !e.hidden;},
    add(now, iv, js, more) {
      if (e.hidden) return; if (iv < 1000) L.push([iv, js]); if (L.length > 180) L.shift(); if (now - at < 500 || L.length < 5) return; at = now; const a = L.map(x => x[0]).sort((x, y) => x - y), j = L.reduce((x, y) => x + y[1], 0)/L.length, m = more(), mean = a.reduce((x, y) => x + y, 0)/a.length, f = v => v.toFixed(1).replace('.', ',');
      e.textContent = `${Math.round(1000/mean)} kuvaa/s, 95 %: ${Math.round(a[Math.min(a.length - 1, Math.floor(a.length*.95))])} ms\nlaskenta ${f(j)} ms, piirto ${m.gpu ? f(m.gpu) + ' ms' : 'ei tiedossa'}\n${m.w} × ${m.h}, ${m.parts} osaa, ${Math.round(m.tri/1000)} t. kolmiota\nteho ${m.power}, porras ${m.q}, tavoite ${m.fps}, näyttö ${m.hz} Hz`;
    }};
}

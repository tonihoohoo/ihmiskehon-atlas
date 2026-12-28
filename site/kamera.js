// Camera buttons (front, back, sides, above, below, slow turn) and guided tours that move the camera by themselves. The tours are in data/esittelyt.json.
export async function start(A, F) {
  const {T, $, html, button, cam, ctl} = A, calm = A.calm, el = (t, c, x) => {const e = html(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e;};
  const L = (await (await fetch('data/esittelyt.json')).json()).esittelyt;
  /* ---------- camera ---------- */
  const DIRS = [['Edestä', [0,.04,1]], ['Takaa', [0,.04,-1]], ['Ylhäältä', [0,1,.02]], ['Vasen kylki', [1,.04,0]], ['Oikea kylki', [-1,.04,0]], ['Alhaalta', [0,-1,.02]]];
  const pan = el('div'); pan.id = 'kamp'; pan.hidden = true; pan.setAttribute('role', 'group'); pan.setAttribute('aria-label', 'Kamera ja esittelyt');
  const open = button('', () => show(pan.hidden)); open.id = 'kam'; open.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 5.5h3l1.2-2h4.6l1.2 2h3v9h-13z"/><circle cx="9" cy="9.7" r="2.7"/></svg><span class="nimi">Kamera</span>'; open.setAttribute('aria-expanded', false); open.setAttribute('aria-controls', 'kamp');
  const show = (v, only = 'kamera') => {pan.dataset.osa = only; pan.hidden = !v; open.setAttribute('aria-expanded', v);};
  const grid = el('div', 'suunnat'); for (const [n, d] of DIRS) grid.append(button(n, () => {spin(false); A.look(d);}));
  const turn = button('Kierrä', () => spin(!spinning)); turn.setAttribute('aria-pressed', false); grid.append(button('Lähemmäs', () => A.look(null, .7)), button('Kauemmas', () => A.look(null, 1.4)), turn);
  const list = el('div', 'lista'); for (const t of L) {const b = button('', () => play(t.id)); b.append(el('b', '', t.n), el('span', '', t.k)); list.append(b);}
  pan.append(grid, button('Esittelyt', () => show(true, 'esittelyt'), 'avaa'), el('h3', '', 'Esittelyt'), list); document.body.append(open, pan);
  addEventListener('pointerdown', e => {if (!pan.hidden && !e.target.closest?.('#kamp,#kam,#esitn') && innerWidth <= 1000) show(false);}, true);
  addEventListener('keydown', e => {if (e.key !== 'Escape') return; if (tour) stop(); else if (!pan.hidden) {show(false); open.focus();} else return; e.stopPropagation();}, true);
  const first = button('Esittelyt', () => show(pan.hidden || pan.dataset.osa !== 'esittelyt', 'esittelyt')); first.id = 'esitn'; $('views').prepend(first);
  /* ---------- slow turn ---------- */
  const down = new Set(); let spinning = false, raf = 0, was = 0; const canvas = A.gl.domElement;
  canvas.addEventListener('pointerdown', e => {down.add(e.pointerId);}, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => {down.delete(e.pointerId);}, true); document.addEventListener('visibilitychange', () => {if (document.hidden) down.clear();});
  canvas.addEventListener('pointerdown', () => {if (tour) hold(true);});
  const spin = v => {spinning = v; turn.setAttribute('aria-pressed', v); run();}, run = () => {if (!raf) {was = performance.now(); raf = requestAnimationFrame(step);}};
  function step(now) {
    raf = 0; const dt = Math.min(.05, (now - was)/1000); was = now; if (!spinning && !tour) return; raf = requestAnimationFrame(step);
    if (spinning && !tour && !down.size) A.orbit(dt*.35);
    if (tour && !paused) {if (!calm && !A.flying()) A.orbit(dt*.35/total*(at % 2 ? -1 : 1)) /* 20 degrees in a scene: what the text points at stays in sight */; if (!A.loading()) left -= dt; fill.style.transform = `scaleX(${Math.max(0, Math.min(1, 1 - left/total))})`; if (left <= 0) {if (at < tour.a.length - 1) go(at + 1); else hold(true);}}
  }
  /* ---------- tours ---------- */
  let tour = null, at = 0, left = 0, total = 1, paused = false, base = '';
  const box = el('section'); box.id = 'kierros'; box.hidden = true; box.setAttribute('aria-label', 'Esittely'); const bar = el('div', 'palkki'), fill = el('i'); bar.append(fill);
  const name = el('p', 'la'), head = el('h2'), text = el('p'), row = el('div', 'napit'), prev = button('Edellinen', () => go(at - 1)), pause = button('Tauko', () => hold(!paused)), next = button('Seuraava', () => at < tour.a.length - 1 ? go(at + 1) : stop()), end = button('Lopeta', () => stop()); next.className = 'p'; text.setAttribute('role', 'status'); row.append(prev, pause, next, end); box.append(bar, name, head, text, row); document.body.append(box);
  const hold = v => {if (!v && tour && at === tour.a.length - 1 && left <= 0) return go(0); paused = v; pause.textContent = v ? (at === tour?.a.length - 1 && left <= 0 ? 'Alusta' : 'Jatka') : 'Tauko'; run();};
  const match = (r, e) => {const x = new RegExp(r, 'i'); return A.P.filter(p => p.m && (!e || p.e === e || !p.e && p.c.x > 0) && x.test(`${p.n}|${p.en || ''}`));};
  let own = null; // the outlines this tour has set
  function go(i) {
    at = Math.max(0, Math.min(tour.a.length - 1, i)); const s = tour.a[at], key = JSON.stringify([s.v, s.only, s.f, s.ghost, s.e]); left = total = calm ? 1e9 : s.s || Math.max(7, 3 + s.t.length/15);
    name.textContent = `${tour.n}, ${at + 1}/${tour.a.length}`; head.textContent = s.o; text.textContent = s.t; prev.disabled = !at; next.textContent = at < tour.a.length - 1 ? 'Seuraava' : 'Valmis'; hold(false);
    if (s.f) {if (key !== base) F.go(s.f[0], 0, s.f[1], 1); if (!F.playing) setTimeout(() => {if (tour && !F.playing) $('play').click();}, 60);}
    else {
      if (F.tab !== 'rakenne') F.go('rakenne'); if (A.plane()) A.setPlane(null);
      if (key !== base) {A.setView(s.v || 'koko', 1); F.ghosts.clear(); if (s.only) {A.setScope(new Set(match(s.only, s.e).map(p => p.k)), 'esittely'); F.ghosts = own = new Set(s.ghost ? match(s.ghost, s.e).map(p => p.k) : []); A.apply();}}
      A.setEx(s.ex || 0); if (s.cut) {A.setPlane(s.cut[0]); $('cutpos').value = s.cut[1]; A.cutAt();}
    }
    F.tour = s.hi || s.nimet ? {hot:new Set(s.hi ? match(s.hi, s.e).map(p => p.k) : []), names:new Set(match(s.nimet || s.hi, s.e).map(p => p.k))} : null; // hi: parts coloured, nimet: the only parts named (without it the coloured ones)
    base = key; const f = s.fit && match(s.fit, s.e), dir = s.d; A.pace(2200); if (f?.length) A.frame(f, dir); else if (s.only) A.frame(A.live(), dir); else A.look(dir, 1, 1); A.link('esittely-' + tour.id); // the scenes change the address of their own
  }
  function play(id) {
    const t = L.find(t => t.id === id); if (!t) return false; show(false); spin(false); A.sheet(false); A.select(null); A.hint(); tour = t; base = ''; box.hidden = false; document.body.classList.add('kierros'); go(0); next.focus({preventScroll:true}); run(); return true;
  }
  function stop(quiet) { // the last scene stays on the screen, so that it can be looked at further
    if (!tour) return; const s = tour.a[at]; tour = null; F.tour = null; box.hidden = true; document.body.classList.remove('kierros'); A.pace(1100); if (F.ghosts === own) {F.ghosts = new Set(); if (quiet) A.apply();} own = null; if (quiet) return;
    if (s.only) A.setView('koko'); else if (!s.f) A.link(s.v === 'koko' ? '' : s.v); else A.link(s.f.join('/')); A.nudge(); open.focus({preventScroll:true});
  }
  addEventListener('hashchange', () => {if (!pan.hidden) show(false); if (tour && !location.hash.startsWith('#esittely-')) stop(true);});
  F.finds.push(...L.map(t => ({n:t.n, l:'Esittely', q:'esittely kierros demo ' + t.k, go:() => play(t.id)})));
  return {play};
}

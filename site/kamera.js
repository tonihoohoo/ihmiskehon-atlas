// Camera buttons: front, back, sides, above, below, closer and further.
export function start(A) {
  const {html, button} = A;
  const DIRS = [['Edestä', [0,.04,1]], ['Takaa', [0,.04,-1]], ['Ylhäältä', [0,1,.02]], ['Vasen kylki', [1,.04,0]], ['Oikea kylki', [-1,.04,0]], ['Alhaalta', [0,-1,.02]]];
  const pan = html('div'); pan.id = 'kamp'; pan.hidden = true; pan.setAttribute('role', 'group'); pan.setAttribute('aria-label', 'Kamera');
  const open = button('', () => show(pan.hidden)); open.id = 'kam'; open.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 5.5h3l1.2-2h4.6l1.2 2h3v9h-13z"/><circle cx="9" cy="9.7" r="2.7"/></svg><span class="nimi">Kamera</span>'; open.setAttribute('aria-expanded', false); open.setAttribute('aria-controls', 'kamp');
  const show = v => {pan.hidden = !v; open.setAttribute('aria-expanded', v);};
  const grid = html('div'); grid.className = 'suunnat'; for (const [n, d] of DIRS) grid.append(button(n, () => A.look(d)));
  grid.append(button('Lähemmäs', () => A.look(null, .7)), button('Kauemmas', () => A.look(null, 1.4))); pan.append(grid); document.body.append(open, pan);
  addEventListener('pointerdown', e => {if (!pan.hidden && !e.target.closest?.('#kamp,#kam') && innerWidth <= 1000) show(false);}, true);
  addEventListener('keydown', e => {if (e.key !== 'Escape' || pan.hidden) return; show(false); open.focus(); e.stopPropagation();}, true);
  addEventListener('hashchange', () => {if (!pan.hidden) show(false);});
}

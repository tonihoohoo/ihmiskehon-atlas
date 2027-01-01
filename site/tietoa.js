// Tietoa mallista: how the model was made, what is measured and what is drawn, sources and licences. The text is in data/tietoa.json.
const el = (n, t, c) => {const e = document.createElement(n); if (t) e.textContent = t; if (c) e.className = c; return e;};
let box = null, back = null, ready = null;
export const isOpen = () => !!box?.open;
function build(d) {
  box = el('dialog'); box.id = 'tietoa'; box.setAttribute('aria-labelledby', 'tietoah'); const top = el('div', '', 'th'), h = el('h2', 'Tietoa mallista'), x = el('button', '×', 'x'), body = el('div', '', 'tb'), toc = el('nav', '', 'toc'); h.id = 'tietoah'; x.type = 'button'; x.setAttribute('aria-label', 'Sulje'); x.onclick = () => close(); toc.setAttribute('aria-label', 'Sisällys'); top.append(h, x); const fold = el('details'); fold.className = 'fold'; fold.open = innerWidth > 640; fold.append(el('summary', 'Sisällys'), toc); body.append(fold); if (d.versio) body.append(el('p', `Versio ${d.versio.n}, ${d.versio.pvm}. `, 'versio')); box.append(top, body); // which version is open
  for (const s of d.osiot) { // vaivat: a section, or the beginnings of the texts in it, about injuries and diseases, which are off the page (see index.html)
    if (!window.VAIVAT && s.vaivat) {if (s.vaivat === true) continue; const on = x => !s.vaivat.some(v => x.startsWith(v)); s.t = s.t.filter(on); s.luvut = s.luvut?.filter(l => on(l[0])); s.src = s.src?.filter(a => on(a.t));}
    const q = el('section'), t = el('h3', s.n), b = el('button', s.n); q.id = 'tietoa-' + s.id; t.tabIndex = -1; b.type = 'button'; b.onclick = () => go(s.id); toc.append(b); q.append(t); for (const p of s.t) q.append(el('p', p));
    if (s.luvut?.length) {const l = el('dl'); for (const [k, v] of s.luvut) {const r = el('div'); r.append(el('dt', k), el('dd', v)); l.append(r);} q.append(l);}
    if (s.src?.length) {const o = el('details'), u = el('ul'); o.open = s.src.length < 9 || s.id === 'lisenssit'; o.append(el('summary', `${s.id === 'lisenssit' ? 'Aineistot' : 'Lähteet'} (${s.src.length})`), u); for (const a of s.src) {const i = el('li'), k = el('a', a.t); k.href = a.u; k.target = '_blank'; k.rel = 'noopener'; i.append(k); u.append(i);} q.append(o);}
    body.append(q);
  }
  box.addEventListener('keydown', e => e.stopPropagation()); box.addEventListener('cancel', e => {e.preventDefault(); close();}); box.addEventListener('click', e => {if (e.target === box) close();}); document.body.append(box);
}
function go(id) {const t = document.getElementById('tietoa-' + id)?.querySelector('h3'); if (t) {t.scrollIntoView({block:'start'}); t.focus({preventScroll:true});}}
export async function open(id, linked) { // linked: the address already points here
  ready ||= fetch('data/tietoa.json').then(r => {if (!r.ok) throw Error(r.status); return r.json();}).then(build).catch(e => {ready = null; throw e;}); await ready;
  if (!box.open) {back = linked ? null : location.hash; if (!linked) try {history.pushState(null, '', '#tietoa');} catch {} box.showModal(); box.querySelector('.tb').scrollTop = 0; const h = box.querySelector('#tietoah'); h.tabIndex = -1; h.focus({preventScroll:true});} if (id) go(id);
}
export function close() {if (!isOpen()) return; if (back !== null && location.hash.startsWith('#tietoa')) history.back(); else {try {history.replaceState(null, '', location.pathname + location.search);} catch {}} box.close();}
export function left() {const same = back !== null && location.hash === back; if (isOpen()) box.close(); back = null; return same;} // the address moved on: true if it is back where it was, and the view needs nothing

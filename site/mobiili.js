// Phones: one dock at the bottom holds the card, the tools and their buttons, so that the body gets the rest of the screen. The parts are the same ones as on a computer, only moved.
const ICON = {
  haku:'<circle cx="8" cy="8" r="5.2"/><path d="M12 12l4 4"/>', kiinni:'<path d="M4 4l10 10M14 4L4 14"/>',
  jaa:'<path d="M9 11V2.5M5.8 5.4L9 2.2l3.2 3.2M5 8H3.5v7.5h11V8H13"/>', koko:'<path d="M2.5 6.5v-4h4M11.5 2.5h4v4M15.5 11.5v4h-4M6.5 15.5h-4v-4"/>'
};
const svg = k => `<svg viewBox="0 0 18 18" aria-hidden="true">${ICON[k]}</svg>`;
export function mobile({$, button, html, nudge}) {
  const body = document.body, upright = matchMedia('(max-width:640px) and (min-height:501px)'), side = matchMedia('(max-height:500px) and (max-width:1000px)');
  const dock = html('div'), row = html('div'), chips = {}; dock.id = 'ala'; row.id = 'tyo'; row.setAttribute('role', 'toolbar'); row.setAttribute('aria-label', 'Työkalut');
  let tool = '', on = false, tab = '', aged = false;
  const choose = k => {tool = tool === k ? '' : k; sync();};
  for (const [k, n] of [['kuori', 'Kuori'], ['ilme', 'Säädä ilmettä'], ['nivel', 'Nivelet'], ['asento', 'Asennot'], ['notkeus', 'Liikkuvuus'], ['saadot', 'Säädöt'], ['osat', 'Lisää osia'], ['auki', 'Räjäytä'], ['halki', 'Leikkaa']]) {const b = chips[k] = button(n, () => choose(k)); b.dataset.k = k; row.append(b);}
  const names = button('Nimet', () => $('lab').click(), 'vaihto'), soft = button('Sumennus', () => $('sum').click(), 'vaihto'); const flesh = button('Lihakset', () => {document.querySelector('.ilmekerros button[aria-pressed=false]')?.click(); sync();}, 'vaihto'); const off = button('Piilota', () => $('pois').click(), 'vaihto pois'); row.append(off, flesh, names, soft);
  /* more tools than fit: an arrow at the edge tells it, and brings the rest */
  const rest = button('›', () => row.scrollBy({left:row.clientWidth*.7, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'})), edge = () => {rest.hidden = true; const d = row.scrollWidth - row.clientWidth - row.scrollLeft; rest.hidden = !(d > 6); row.classList.toggle('alusta', row.scrollLeft > 6);}; rest.id = 'tyolisaa'; rest.tabIndex = -1; rest.setAttribute('aria-hidden', true); row.append(rest); row.addEventListener('scroll', edge, {passive:true}); new ResizeObserver(edge).observe(row);
  /* only the model on the screen, and one button back */
  const only = v => {body.classList.toggle('vain', v); full.setAttribute('aria-pressed', v); nudge();}, full = button('', () => only(!body.classList.contains('vain'))); full.id = 'vainm'; full.setAttribute('aria-pressed', false);
  full.innerHTML = svg('koko') + '<span class="nimi">Vain malli</span><span class="paluu">Näytä valikot</span>'; full.hidden = true; body.append(full);
  $('jaa').innerHTML = svg('jaa') + '<span class="nimi">Jaa</span>';
  /* the search opens over the tabs */
  const find = v => {body.classList.toggle('haku', v); seek.setAttribute('aria-expanded', v); seek.setAttribute('aria-label', v ? 'Sulje haku' : 'Etsi'); seek.innerHTML = svg(v ? 'kiinni' : 'haku'); if (v) $('q').focus(); else {$('hits').hidden = true; $('q').value = '';}}, seek = button('', () => find(!body.classList.contains('haku'))); seek.id = 'hakun'; find(false); document.querySelector('header').append(seek);
  const LEAD = ['info', 'note', 'run', 'kuori', 'bar', 'ymp'], home = new Map();
  function seat() { // to the dock on a phone, back to their own places elsewhere
    const v = upright.matches || side.matches; body.classList.toggle('pysty', upright.matches); body.classList.toggle('vaaka', side.matches); if (v === on) return sync(); on = v; body.classList.toggle('puh', v); full.hidden = !v; body.classList.remove('vain'); find(false);
    if (v) {for (const i of [...LEAD, 'menu']) {const m = document.createComment(i); home.set(i, m); $(i).before(m);} body.append(dock); for (const i of LEAD) dock.append($(i)); dock.append(row); row.prepend($('menu')); size.observe(dock);}
    else {size.disconnect(); for (const [i, m] of home) m.replaceWith($(i)); home.clear(); dock.remove();} sync();
  }
  const shows = i => !$(i).hidden; let spot = null;
  function pose() { // the joint sliders of the free pose stand in the dock, under the body they move
    const f = $('free'), v = on && !!f && !f.hidden && body.dataset.tab === 'liike'; if (v && f.parentNode !== dock) {spot = document.createComment('free'); f.before(spot); dock.insertBefore(f, row);} else if (!v && f && f.parentNode === dock) {spot.isConnected ? spot.replaceWith(f) : f.remove();} return v;
  }
  function sync() {
    if (!on) return; if (!body.classList.contains('sheet') && body.classList.contains('koko')) tall(false); const t = body.dataset.tab; if (t !== tab) {tab = t; tool = '';}
    const P = pose(), L = shows('run') ? ['spdl', 'ratel', 'agel', 'kgl', 'sevl'].filter(shows) : [], age = L.includes('agel'); if (age && !aged) tool = 'saadot'; aged = age;
    const face = body.classList.contains('ilmeet') && shows('note') && !shows('info'); flesh.hidden = !face; flesh.setAttribute('aria-pressed', !!document.querySelector('.ilmekerros button:last-child[aria-pressed=true]')); const there = {kuori:t === 'rakenne' && shows('kuori'), ilme:face, nivel:P, asento:P, notkeus:P, saadot:L.length && !face, osat:shows('ymp') && !$('ymp').classList.contains('paljas'), auki:!face, halki:!face}; if (tool && !there[tool]) tool = '';
    chips.saadot.textContent = L.length === 1 && !body.classList.contains('pyoraily') ? {spdl:'Nopeus', ratel:$('raten').textContent, agel:'Ikä', kgl:'Paino', sevl:'Vaikeus'}[L[0]] : 'Säädöt';
    for (const k in chips) {chips[k].hidden = !there[k]; chips[k].setAttribute('aria-pressed', tool === k);} names.setAttribute('aria-pressed', $('lab').getAttribute('aria-pressed')); off.hidden = t !== 'rakenne'; off.setAttribute('aria-pressed', $('pois').getAttribute('aria-pressed')); soft.hidden = $('sum').hidden; soft.setAttribute('aria-pressed', $('sum').getAttribute('aria-pressed')); dock.dataset.tool = tool; edge();
    for (const i of ['info', 'note']) if (!$(i).classList.contains('tall')) $(i).scrollTop = 0;
  }
  let was = 0; const size = new ResizeObserver(() => {const h = body.classList.contains('vain') ? 0 : dock.offsetHeight; if (!h || h === was) return; was = h; body.style.setProperty('--ala', h + 'px'); nudge();});
  const eye = new MutationObserver(sync), see = {attributes:true, attributeFilter:['hidden', 'class', 'data-tab', 'aria-pressed']}; for (const i of ['info', 'note', 'run', 'ymp', 'lab', 'sum', 'pois', 'kuori', 'spdl', 'ratel', 'agel', 'kgl', 'sevl']) eye.observe($(i), see); eye.observe(body, see);
  new MutationObserver(() => {if ($('hits').hidden && !$('q').value && document.activeElement !== $('q') && body.classList.contains('haku')) find(false);}).observe($('hits'), {attributes:true, attributeFilter:['hidden']}); // something was picked
  addEventListener('pointerdown', e => {if (body.classList.contains('haku') && !e.target.closest('header')) find(false);}, true);
  addEventListener('hashchange', () => {if (body.classList.contains('vain')) only(false);});
  addEventListener('keydown', e => {if (e.key !== 'Escape') return; if (body.classList.contains('vain')) only(false); else if (body.classList.contains('haku')) {find(false); seek.focus();} else return; e.stopPropagation();}, true);
  /* the card opens and closes by its heading, or by a swipe up or down */
  for (const i of ['info', 'note']) {
    const c = $(i), flip = up => {if (upright.matches && c.classList.contains('tall') !== up) c.querySelector('.grow')?.click();}; let y0 = null;
    c.addEventListener('click', e => {if (e.target.closest('.hd, .la') && !e.target.closest('button, a')) flip(!c.classList.contains('tall'));});
    c.addEventListener('touchstart', e => {y0 = e.touches.length === 1 && (!c.classList.contains('tall') || e.target.closest('.hd')) ? [e.touches[0].clientX, e.touches[0].clientY] : null;}, {passive:true});
    c.addEventListener('touchend', e => {if (!y0) return; const t = e.changedTouches[0], dx = t.clientX - y0[0], dy = t.clientY - y0[1]; y0 = null; if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx)*1.5) flip(dy < 0);}, {passive:true});
  }
  /* the list from below rests at two heights, half and whole: pulled by its top edge, or pressed there. Pulled down it closes. */
  const lay = $('layers'), grips = [], tall = v => {lay.style.height = ''; body.classList.toggle('koko', v); for (const g of grips) {g.setAttribute('aria-expanded', v); g.setAttribute('aria-label', v ? 'Pienennä luettelo' : 'Suurenna luettelo');}};
  const grip = top => {const g = button('', () => tall(!body.classList.contains('koko')), 'kahva'); g.setAttribute('aria-controls', 'layers'); g.dataset.heti = ''; grips.push(g); top.prepend(g); tall(false);}; grip(document.querySelector('.sheeth'));
  let pull = null, pulled = false; const room = () => innerHeight - 52, top = e => e.target.closest?.('#layers .sheeth, #layers .ylos');
  lay.addEventListener('pointerdown', e => {pulled = false; pull = e.isPrimary && !e.button && upright.matches && body.classList.contains('sheet') && top(e) ? {x:e.clientX, y:e.clientY, h:lay.offsetHeight, id:e.pointerId, at:[[e.timeStamp, e.clientY]]} : null;});
  addEventListener('pointermove', e => { // a mouse leaves the list at once when it pulls up
    if (!pull || e.pointerId !== pull.id) return; const d = e.clientY - pull.y; if (!pull.on) {if (Math.hypot(d, e.clientX - pull.x) < 8) return; if (Math.abs(d) < Math.abs(e.clientX - pull.x)) {pull = null; return;} pull.on = pulled = true; lay.setPointerCapture(e.pointerId); document.activeElement?.blur?.();}
    pull.at.push([e.timeStamp, e.clientY]); if (pull.at.length > 5) pull.at.shift(); lay.style.height = Math.max(60, Math.min(room(), pull.h - d)) + 'px';
  });
  const drop = e => { // where it was going decides: a quick flick needs no long way
    if (!pull || e.pointerId !== pull.id) return; const p = pull; pull = null; if (!p.on) return; if (e.type === 'pointercancel') return tall(body.classList.contains('koko'));
    const [t0, y0] = p.at[0], v = (e.clientY - y0)/Math.max(16, e.timeStamp - t0), h = lay.offsetHeight - v*160, half = innerHeight*.53; if (h < half*.62) {lay.style.height = ''; pulled = false; $('sheetx').click(); pulled = true;} else tall(h > (half + room())/2);
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop); lay.addEventListener('click', e => {if (pulled) {pulled = false; e.stopPropagation(); e.preventDefault();}}, true); // the end of a pull presses nothing
  lay.addEventListener('focusin', e => {if (on && upright.matches && e.target.id === 'puuq') tall(true);}); // the keyboard takes the lower half: what is found shows above it
  lay.addEventListener('click', e => {if (e.target.closest('.lehti .nimi, .lehti .teot button:not([data-v]), .muu')) tall(false);}); // a part was chosen: the body comes to sight
  upright.addEventListener('change', seat); side.addEventListener('change', seat); seat(); return {grip};
}

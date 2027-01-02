// The tree of parts: one panel for browsing, searching, filtering and hiding, the same on a computer and on a phone.
// The areas of the skin (ihoalueet.js) are rows of their own: they are no parts, so they ask A.areas and tell A.setAreas.
// atlas.js owns the model; this file only asks what is on show (A.st) and tells what should be (A.set, A.only, A.dim).
import {forms} from './haku.js';
import {AREAS, KINDS as SORTS, DIGITS, HOMES, all, homes} from './alueet.js';
const KINDS = {bone:'Luut', tooth:'Hampaat', heart:'Sydän', artery:'Valtimot', nerve:'Aivot ja selkäydin', nervep:'Hermot'};
const IMAGES = ['rontgen', 'magneetti'], MANY = 24; // a group with more rows than this is divided by the area of the body
const SVG = (p, c = '') => `<svg viewBox="0 0 20 20" aria-hidden="true" class="${c}">${p}</svg>`, LID = '<path d="M2 10q8-10.5 16 0-8 10.5-16 0z"/>';
const EYE = {2:SVG(LID + '<circle cx="10" cy="10" r="2.7" fill="currentColor"/>'), 3:SVG(LID + '<path d="M10 4.750q-4 0-8 5.250 4 5.250 8 5.250z" fill="currentColor"/>'), 1:SVG(LID.replace('/>', ' stroke-dasharray="2.2 2"/>') + '<circle cx="10" cy="10" r="2.2"/>'), 0:SVG('<path d="M2.5 9q7.5 7 15 0M5 11.800l-1.6 2.300M10 13v2.800M15 11.800l1.6 2.3"/>')};
const ARROW = SVG('<path d="M7.5 5l5 5-5 5"/>', 'nuoli'), UNDO = SVG('<path d="M7.5 4L3.5 8l4 4M4 8h7.500a4.5 4.5 0 0 1 0 9H8"/>'), SUN = SVG('<circle cx="10" cy="10" r="3.4"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.300l1.5 1.500M14.2 14.200l1.5 1.500M4.3 15.700l1.5-1.500M14.2 5.800l1.5-1.5"/>'), MOON = SVG('<path d="M16.5 12.200A7 7 0 0 1 7.8 3.500a7 7 0 1 0 8.7 8.700z"/>');

export function theme({store, html, nudge}) { // light or dark: as the device, until chosen
  const b = html('button'), auto = matchMedia('(prefers-color-scheme:light)'); b.id = 'teema'; b.type = 'button';
  const kept = () => {const t = store.get('atlas-teema'); return t === 'vaalea' || t === 'tumma' ? t : auto.matches ? 'vaalea' : 'tumma';};
  const wear = t => {document.documentElement.dataset.teema = t; const next = t === 'vaalea' ? 'tumma' : 'vaalea'; b.innerHTML = t === 'vaalea' ? MOON : SUN; b.title = 'Vaihda: ' + next; b.setAttribute('aria-label', b.title); document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--pinta').trim());};
  b.onclick = () => {const t = kept() === 'vaalea' ? 'tumma' : 'vaalea'; store.set('atlas-teema', t); wear(t); nudge();}; auto.addEventListener('change', () => wear(kept())); wear(kept()); return b;
}

export function tree(A) {
  const {$, html, SYS, VIEWS} = A, root = $('t-rakenne'), box = html('div'), top = html('div'), q = html('input'), list = html('div'), foot = html('div');
  box.id = 'puu'; top.className = 'ylos'; list.className = 'lista'; foot.className = 'alas'; list.setAttribute('role', 'tree'); list.setAttribute('aria-label', 'Kehon osat');
  Object.assign(q, {type:'search', id:'puuq', placeholder:'Etsi osa, alue tai liike', autocomplete:'off', spellcheck:false, enterKeyHint:'search'}); q.setAttribute('aria-label', q.placeholder);
  const words = (t, f, c) => {const b = A.button(t, f, c); b.dataset.heti = ''; return b;};
  const ways = html('div'), chips = html('div'); ways.className = 'tapa2'; chips.className = 'suodin';
  let by = 'sys', show = '', side = '', open = new Set(), act = null, typing = false; const rows = new Map();
  for (const [k, n] of [['sys', 'Kerrokset'], ['alue', 'Alueet']]) {const b = words(n, () => {by = k; act = null; draw();}); b.dataset.k = k; ways.append(b);}
  for (const [w, k, n] of [['show', 'on', 'Näkyvät'], ['show', 'off', 'Piilossa'], ['side', 'L', 'Vasen'], ['side', 'R', 'Oikea']]) {const b = words(n, () => {if (w === 'show') show = show === k ? '' : k; else side = side === k ? '' : k; draw();}); b.dataset.k = k; b.title = {on:'Listaa vain osat, jotka näkyvät mallissa', off:'Listaa vain piilotetut osat', L:'Listaa kehon vasemman puolen osat', R:'Listaa kehon oikean puolen osat'}[k]; chips.append(b);}
  const shut = A.button('×', () => $('sheetx').click(), 'sulje'); shut.setAttribute('aria-label', 'Sulje'); top.append(q, shut, ways, chips);

  /* ---------- the nodes ---------- */
  const aside = p => p.ham !== undefined || p.taso === 103 || p.taso === 104 || p.kuori || A.auricle(p) || A.swapped(p); // shown only in a cut or by themselves: they do not count when a group is on or off
  const colour = new Map(SYS.flatMap(y => y.s.map(s => [s, y]))), cmp = (a, b) => a.n.localeCompare(b.n, 'fi', {numeric:true});
  const leaves = (L, id) => { // the left and the right one of a pair share a row
    const m = new Map(); for (const p of L) {const k = p.n + '|' + p.l + '|' + p.s + '|' + (p.e ? '' : p.k); const o = m.get(k); if (o && !o.parts.some(r => r.e === p.e)) o.parts.push(p); else m.set(o ? k + p.k : k, {id:id + '/' + p.id, n:p.n, c:A.rowOf(p).c, parts:[p], leaf:true});}
    for (const o of m.values()) {if (o.parts.length === 1) o.n = o.parts[0].lab; o.parts.sort((a, b) => a.e < b.e ? -1 : 1);} return [...m.values()].sort(cmp);
  };
  let home = null, homeOf = null; const area = p => {const z = A.zones(); if (homeOf !== z) {homeOf = z; home = homes(z);} return home.get(p) || '';}; // in a list of one layer every part has one place only
  const group = (id, n, c, parts, kids, more) => parts.length ? {id, n, c, parts, kids, ...more} : null;
  const areas = (L, id, c) => {const one = leaves(L, id); return one.length <= MANY ? one : [...HOMES, ['', 'Koko kehossa']].map(([r, n]) => group(id + '/' + r, n, c, L.filter(p => area(p) === r), g => leaves(g.parts, g.id))).filter(Boolean);};
  const inside = (y, L, id) => { // under a system: its kinds, then the areas
    const kinds = y.s.filter(s => L.some(p => p.s === s)); if (kinds.length < 2 || !kinds.every(s => KINDS[s])) {const roots = L.filter(p => /^periodontal lig/.test(p.en)); return roots.length ? [...areas(L.filter(p => !roots.includes(p)), id, y.c), group(id + '/juuri', 'Hampaiden juurikalvot', y.c, roots, g => leaves(g.parts, g.id))] : areas(L, id, y.c);}
    return kinds.map(s => group(id + '/' + s, KINDS[s], y.c, L.filter(p => p.s === s), g => areas(g.parts, g.id, y.c)));
  };
  const areaRows = (id, L = A.RIVIT, pre = '') => L.map(a => ({id:id + '/ala-' + a.id, n:pre + a.n, c:SYS[0].c, parts:[], ala:a, leaf:true}));
  const skin = (L, id) => [['iho', 'Iho', p => A.rides(p) && p.kind !== 4], ['karvat', 'Hiukset ja karvat', p => p.kind === 4]].map(([k, n, f]) => group(id + '/' + k, n, SYS[0].c, L.filter(f), g => areaRows(g.id), k === 'iho' && A.RIVIT.length && !narrowed() ? {iho:true} : {leaf:true})).filter(Boolean); // the skin is one whole: its ears and lips are not taken off one by one, but it comes off area by area
  const layers = [...SYS].sort((a, b) => (a.k === 'ira' ? .5 : SYS.indexOf(a)) - (b.k === 'ira' ? .5 : SYS.indexOf(b))); // from the outside in: the fat is last in SYS only because old links count the layers
  const systems = (L, id, whole) => layers.map(y => group(id + y.k, y === SYS[0] && L.some(A.rides) ? 'Iho ja karvat' : y.n, y.c, L.filter(p => A.rowOf(p) === y), g => y === SYS[0] && L.some(A.rides) ? skin(g.parts, g.id) : whole ? inside(y, g.parts, g.id) : leaves(g.parts, g.id), y === SYS[0] ? {auki:id + y.k + '/iho'} : null)).filter(Boolean);
  // Under an area come its named groups, which cover all of it, and under a part of a limb its kinds of parts
  const zoneNode = (a, L, id) => {const z = A.zones().get(a.k), S = L && new Set(L); return group(id + 'a-' + a.k, a.n, '', S ? z.parts.filter(p => S.has(p)) : z.parts, g => a.osat ? a.osat.map(o => zoneNode(o, S && g.parts, g.id + '/')).filter(Boolean) : a.lajit ? SORTS.flatMap(([k, n, s]) => {const D = k === 'siteet' && DIGITS[a.k]; return D ? [[k, n, s, p => !D[1].test(p.n)], [k + '2', D[0], s, p => D[1].test(p.n)]] : [[k, n, s, () => true]];}).map(([k, n, s, f]) => group(g.id + '/' + k, n, A.SYS.find(y => y.s.includes(s[0])).c, g.parts.filter(p => s.includes(p.s) && f(p)), h => leaves(h.parts, h.id))).filter(Boolean) : leaves(g.parts, g.id), {view:a.k, puoli:z.puoli});};
  const cache = new Map(), kidsOf = g => {const key = g.id + '|' + show + side + q.value; let L = cache.get(key); if (!L) cache.set(key, L = g.kids(g)); return L;};
  const narrowed = () => q.value || show || side;
  const roots = L => by === 'sys' ? systems(L, '', 1) : AREAS.map(a => zoneNode(a, narrowed() ? L : null, '')).filter(Boolean);

  /* ---------- rows ---------- */
  const asked = L => L.some(p => p.s !== 'lymf') ? L.filter(p => p.s !== 'lymf' || A.st(p)) : L; // an area is whole without its lymph nodes, and they come only from a row of their own
  const state = all => {let a = 0, g = 0, n = 0; const L = asked(all), M = L.some(p => !aside(p)) ? L.filter(p => !aside(p)) : L; for (const p of M) {const v = A.shown(p); if (v === 3) return 3; n++; if (v === 2) a++; else if (v) g++;} return !a && !g ? 0 : a === n ? 2 : !a ? 1 : 3;}; // 3: some of them
  const ownArea = (g, p) => A.rides(p) && p.kind !== 4 && !!(g.ala.m & A.spot()); // the area that was pressed on the model
  const TELL = {2:'näkyvissä', 1:'haalea', 0:'piilossa', 3:'osa näkyvissä'};
  const areaState = (m, what) => {const z = A.areas(), b = z[what] & m; return !b ? 2 : b !== m ? 3 : what === 'iho' && z.pale ? 1 : 0;};
  function paint(r) {const v = r.g.ala ? areaState(r.g.ala.m, 'iho') : state(r.g.parts); if (r.v !== v) {r.v = v; r.eye.innerHTML = EYE[v]; r.e.dataset.v = v; r.eye.title = v === 2 ? 'Piilota' : v ? 'Näytä kokonaan' : 'Näytä'; r.eye.setAttribute('aria-label', `${r.g.n}: ${TELL[v]}. ${r.eye.title}`);} r.e.classList.toggle('valittu', !!A.sel() && r.g.leaf === true && (r.g.parts.includes(A.sel()) || !!r.g.ala && ownArea(r.g, A.sel()))); r.act?.();}
  // The areas are places under the skin: whatever is done to one of them, the skin and the fat step aside. They are in the list of layers.
  const does = Object.fromEntries(['set', 'only', 'dim', 'choose', 'view'].map(k => [k, (...a) => {if (by === 'alue') A.peel(); A[k](...a);}]));
  function row(g, level, into) {
    const e = html('div'), line = html('div'), name = words('', () => press(g)), eye = words('', () => g.ala ? A.setAreas(g.ala.m, areaState(g.ala.m, 'iho') === 2 ? 0 : 1) : does.set(asked(g.parts), state(g.parts) === 2 ? 0 : 2) /* only what is wholly on show is put away: showing a group always brings all of it, solid */), n = html('span'), kids = g.leaf ? null : html('div'), r = {g, e, eye, kids, level};
    e.className = 'oksa' + (g.leaf ? ' lehti' : ''); line.className = 'rivi'; name.className = 'nimi'; eye.className = 'silma'; e.style.setProperty('--t', level); if (g.c) e.style.setProperty('--c', g.c); else e.classList.add('alue'); e.setAttribute('role', 'treeitem'); e.setAttribute('aria-level', level + 1);
    n.textContent = g.n; name.innerHTML = g.leaf ? '' : ARROW; if (g.c && !level) name.append(html('i')); name.append(n);
    if (g.leaf ? g.parts.length > 1 : true) {const c = html('small'), pair = g.leaf && g.parts[0].e; c.textContent = g.leaf ? pair ? 'V + O' : '' : g.iho ? 'alueittain' : g.parts.length; if (pair) c.title = 'Vasen ja oikea'; name.append(c);}
    line.append(name, eye); e.append(line); if (kids) {kids.setAttribute('role', 'group'); e.append(kids);} into.append(e); rows.set(g.id, r); if (kids && open.has(g.id)) spread(r); if (act === g.id) tools(r); paint(r); return r;
  }
  function spread(r) {r.e.setAttribute('aria-expanded', true); r.e.classList.add('auki'); if (!r.kids.childElementCount) for (const k of kidsOf(r.g)) {row(k, r.level + 1, r.kids);}}
  function fold(r) {r.e.setAttribute('aria-expanded', false); r.e.classList.remove('auki'); for (const [k, o] of rows) if (o !== r && r.kids.contains(o.e)) rows.delete(k); r.kids.replaceChildren(); open.delete(r.g.id);}
  function press(g) {
    const r = rows.get(g.id), was = act; if (!g.leaf) {if (open.has(g.id)) {fold(r); act = null;} else {open.add(g.id); if (g.auki) open.add(g.auki); spread(r); act = g.id;}} else act = g.id;
    if (was !== act) {const o = rows.get(was); o?.tools?.remove(); if (o) o.tools = o.act = null;} if (act === g.id && !r.tools) tools(r);
    if (g.ala) {if (act === g.id) A.frameArea(g.ala);} else if (g.leaf) does.choose(g.parts.find(p => side ? p.e === side : p === A.sel()) || g.parts[0]);
  }
  function areaTools(r) { // each side, the fat and the hair of an area have a button with an eye of its own
    const a = r.g.ala, t = html('div'), L = []; t.className = 'teot ihoala'; for (const [m, what, n] of [...a.L ? [[a.L, 'iho', 'Vasen'], [a.R, 'iho', 'Oikea']] : [], [a.m, 'ira', 'Rasva'], [a.m, 'karva', 'Karvat']]) {
      const at = () => what === 'iho' ? m : what === 'ira' ? m & A.areas().iho : m & ~A.areas().iho, b = words('', () => {const k = at(); if (k) A.setAreas(k, areaState(k, what) === 2 ? 0 : 1, what);}); t.append(b); // the fat is seen where the skin is off, the hair where it is on
      L.push(() => {const k = at(), v = k ? areaState(k, what) : 0; b.disabled = !k; b.innerHTML = EYE[v]; b.append(n); b.dataset.v = v; b.title = !k ? what === 'ira' ? 'Rasva näkyy vasta, kun iho on piilossa' : 'Karvat näkyvät vain ihon kanssa' : v === 2 ? 'Piilota' : v ? 'Näytä kokonaan' : 'Näytä'; b.setAttribute('aria-label', `${r.g.n}, ${n.toLowerCase()}: ${TELL[v]}. ${b.title}`);});}
    r.act = () => L.forEach(f => f()); r.act(); r.tools = t; r.e.firstChild.after(t);
  }
  function tools(r) { // what can be done to the row that was pressed last
    if (r.g.ala) return areaTools(r);
    const g = r.g, t = html('div'), some = () => {if (g.leaf && g.parts.includes(A.sel()) && r.one) return [A.sel()]; const on = g.leaf ? g.parts.filter(p => A.st(p)) : []; return on.length ? on : asked(g.parts);}; /* in a view of one knee the other one is not brought along */ t.className = 'teot';
    if (g.leaf && g.parts.length > 1 && g.parts[0].e) for (const [k, n] of [['', 'Molemmat'], ['L', 'Vasen'], ['R', 'Oikea']]) {const b = words(n, () => {r.one = k; does.choose(g.parts.find(p => p.e === k) || g.parts[0]);}, 'puoli'); b.dataset.k = k; t.append(b);}
    if (g.puoli) for (const [k, n] of [['', 'Molemmat'], ['L', 'Vasen'], ['R', 'Oikea']]) {const b = words(n, () => {r.one = k; does.view(g.view, k); r.act();}, 'puoli'); b.dataset.k = k; t.append(b);}
    if (t.childElementCount) t.append(html('hr'));
    t.append(words('Vain tämä', () => g.view ? does.view(g.view, r.one) : does.only(some())), words('Korosta', () => does.dim(some())), r.dim = words('Haalea', () => does.set(some(), state(some()) === 1 ? 2 : 1)));
    t.children[t.childElementCount - 3].title = 'Piilota kaikki muu'; t.children[t.childElementCount - 2].title = 'Tee muista haaleita';  if (g.leaf) t.append(words('Tiedot', () => A.tell(), 'puh-vain'));
    r.act = () => {for (const b of t.querySelectorAll('.puoli')) b.setAttribute('aria-pressed', (g.view ? A.at() === g.view ? A.side() : '-' : r.one || '') === b.dataset.k); const pale = state(some()) === 1; r.dim.textContent = pale ? 'Kokonaan' : 'Haalea'; r.dim.title = pale ? 'Näytä kokonaan' : 'Tee tästä haalea';}; r.act();
    r.tools = t; r.e.firstChild.after(t);
  }

  /* ---------- the list ---------- */
  function draw(keep) {
    const text = q.value.trim(), y = $('layers').scrollTop; list.replaceChildren(); rows.clear(); if (!keep) cache.clear();
    for (const b of ways.children) b.setAttribute('aria-pressed', b.dataset.k === by); for (const b of chips.children) b.setAttribute('aria-pressed', b.dataset.k === show || b.dataset.k === side);
    const hit = text ? A.find(text) : null; let L = (hit ? hit.parts : A.P()).filter(p => p.m && (!side || p.e === side) && (!show || !aside(p) && (show === 'on') === !!A.st(p)));
    if (hit) {
      const W = A.fold(text).split(/[^a-z]+/).filter(Boolean), ofSkin = w => /^(iho|ihon|ihoa|nahka|nahan|rasva|rasvan|karva|karvat|karvan)$/.test(w), Q = W.filter(w => !ofSkin(w)).map(w => [...forms(w)].filter(f => f.length > 2)); // "polven iho"
      const own = Q.length && Q.length < W.length ? A.RIVIT.filter(a => {const N = A.fold(a.n).split(' '); return Q.every(F => F.some(f => N.some(n => n.startsWith(f))));}) : []; for (const g of areaRows('h', own, 'Iho: ')) row(g, 0, list);
      const f = A.fold(text), spots = all.filter(a => A.fold(a.n).split(' ').some(w => w.startsWith(f))); if (spots.length) {head('Alueet'); for (const a of spots) {const g = zoneNode(a, null, 'h-'); if (g) row(g, 0, list);}}
      if (L.length) {
        const s = html('div'), n = html('b'); s.className = 'joukko'; n.textContent = L.length === 1 ? '1 osa' : L.length + ' osaa'; s.append(n, words('Vain nämä', () => A.only(L)), words('Näytä', () => A.set(L, 2)), words('Piilota', () => A.set(L, 0))); list.append(s);
        const best = leaves(L.slice(0, 40), 'h'), order = new Map(L.map((p, i) => [p, i])); best.sort((a, b) => Math.min(...a.parts.map(p => order.get(p))) - Math.min(...b.parts.map(p => order.get(p))));
        if (best.length <= 14) for (const g of best) row(g, 0, list); else {for (const g of best.slice(0, 5)) row(g, 0, list); head('Kaikki osumat'); for (const g of roots(L)) row(g, 0, list);}
      }
      if (hit.more.length) {head('Muualla atlaksessa'); for (const o of hit.more.slice(0, 6)) {const b = A.button(o.lab, () => {q.value = ''; draw(); A.away(o);}, 'muu'), i = html('small'); i.textContent = o.l || ''; b.append(i); list.append(b);}}
      if (!list.childElementCount) head('Ei osumia. Kokeile lyhyempää sanaa' + (show || side ? ' tai poista suodatin.' : '.'));
    } else {
      const off = show === 'off' && !side ? A.RIVIT.filter(a => areaState(a.m, 'iho') === 3 || areaState(a.m, 'iho') === 0 && A.areas().on) : []; if (off.length) for (const g of areaRows('p', off, 'Iho: ')) row(g, 0, list);
      for (const g of roots(L)) row(g, 0, list); if (!L.length && !off.length) head(show === 'off' ? 'Mitään ei ole piilotettu.' : 'Ei osia.');
      if (by === 'alue' && !show && !side) {head('Kuvantaminen'); for (const k of IMAGES) list.append(A.button(VIEWS[k][0], () => A.view(k), 'muu'));}
    }
    if (keep) $('layers').scrollTop = y;
  }
  const head = t => {const h = html('p'); h.className = 'otsake'; h.textContent = t; list.append(h);};
  let wait = 0; q.oninput = () => {clearTimeout(wait); wait = setTimeout(() => {act = null; draw(); $('layers').scrollTop = 0;}, 90);};
  q.onkeydown = e => {if (e.key === 'Escape') {e.stopPropagation(); if (q.value) {q.value = ''; draw();} else q.blur();} if (e.key === 'Enter') {clearTimeout(wait); draw(); list.querySelector('.lehti .nimi, .muu')?.click(); if (A.phone()) q.blur();} if (e.key === 'ArrowDown') {e.preventDefault(); list.querySelector('button')?.focus();}};
  list.onkeydown = e => { // arrows as in a file tree
    const b = e.target.closest('.nimi, .silma'), o = b?.closest('.oksa'); if (!o) return; const g = [...rows.values()].find(r => r.e === o), all = [...list.querySelectorAll('.nimi')], i = all.indexOf(o.querySelector('.nimi')), go = n => n?.focus();
    if (e.key === 'ArrowDown') go(all[i + 1]); else if (e.key === 'ArrowUp') go(all[i - 1] || q); else if (e.key === 'ArrowRight' && !g.g.leaf) open.has(g.g.id) ? go(all[i + 1]) : press(g.g); else if (e.key === 'ArrowLeft') !g.g.leaf && open.has(g.g.id) ? press(g.g) : go(o.parentElement.closest('.oksa')?.querySelector('.nimi')); else return; e.preventDefault();
  };
  addEventListener('keydown', e => {if (document.body.dataset.tab === 'rakenne' && !e.target.closest?.('input, textarea, dialog') && e.key === '/') {e.preventDefault(); q.focus(); q.select();}});
  addEventListener('keydown', e => { // Ctrl+Z or Cmd+Z, with Shift (or Ctrl+Y) the other way; in a field of text the keys belong to the text
    const k = e.key.toLowerCase(), z = k === 'z', y = k === 'y' && e.ctrlKey; if (!(e.ctrlKey || e.metaKey) || e.altKey || !z && !y || document.body.dataset.tab !== 'rakenne' || e.target.closest?.('input:not([type=range]), textarea, dialog')) return;
    e.preventDefault(); if (y || e.shiftKey) step(forth, back); else step(back, forth);
  });
  let under = null; const point = r => {if (r === under) return; under = r; A.point(r ? r.g.parts : []);}; // the part of the row under the mouse lights up on the model
  list.addEventListener('pointerover', e => {if (e.pointerType !== 'mouse') return; const o = e.target.closest('.oksa.lehti'); point(o && [...rows.values()].find(r => r.e === o && !r.g.ala) || null);}); list.addEventListener('pointerleave', () => point(null));

  /* a part pressed on the model is looked up in the tree */
  let last = null, lastAt = 0;
  function reveal(p) {
    if (q.value || show || side || !box.offsetParent) return; const has = g => g.parts.includes(p) || !!g.ala && ownArea(g, p); if (A.rides(p) && p.kind !== 4 && A.RIVIT.length && !A.spot()) return; if ([...rows.values()].some(r => r.g.leaf && has(r.g))) return see(p); let L = roots(A.P().filter(p => p.m)), g;
    for (let i = 0; i < 6 && (g = L.find(has)) && !g.leaf; i++) {open.add(g.id); L = kidsOf(g);} if (g) {const o = rows.get(act); act = g.id; draw(1); see(p);}
  }
  const see = p => {const r = [...rows.values()].find(r => r.g.leaf && (r.g.parts.includes(p) || !!r.g.ala && ownArea(r.g, p))); if (!r) return; const b = r.e.getBoundingClientRect(), v = $('layers').getBoundingClientRect(); if (b.top < v.top + top.offsetHeight + 40 || b.bottom > v.bottom - 60) $('layers').scrollTop += b.top - v.top - v.height*.45;};

  /* ---------- undo: every change of what is on show, whoever made it ---------- */
  const back = [], forth = []; let now = null;
  const pairs = [], pair = () => { // the same two buttons under the list and beside the model
    const o = [words('', () => step(back, forth)), words('', () => step(forth, back))]; o.forEach((b, i) => {b.innerHTML = UNDO; b.title = ['Kumoa', 'Tee uudelleen'][i]; b.setAttribute('aria-label', b.title);}); o[1].className = 'uudelleen'; pairs.push(o); return o;
  }, whole = words('Koko keho', () => A.whole());
  foot.append(...pair(), whole);
  let held = false; // a slider on its way is one change
  function note() {if (held) return; const s = A.snap(); if (now && s.key === now.key) {now = s; return;} if (now) {back.push(now); if (back.length > 40) back.shift(); forth.length = 0;} now = s;}
  function step(a, b) {if (!a.length) return; b.push(now); now = a.pop(); A.back(now); sync();}
  function sync() {
    if (document.body.dataset.tab !== 'rakenne') return; if (typing) return; note(); for (const [u, r] of pairs) {u.disabled = !back.length; r.disabled = !forth.length;} for (const r of rows.values()) paint(r);
    if (A.sel() !== last || A.spot() !== lastAt) {last = A.sel(); lastAt = A.spot(); if (last) reveal(last);}
  }
  box.append(top, list, foot); root.prepend(box); draw(); note(); sync();
  return {sync, hold(v) {held = v; if (!v) sync();}, pair, can:() => back.length + forth.length > 0, focus() {q.focus();}, hidden() {show = 'off'; q.value = ''; draw();}, foot};
}

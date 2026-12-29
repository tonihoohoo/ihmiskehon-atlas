// The female body: an atlas of its own (data/nainen.json + nainen.bin), built only from imaging of women. It takes the place of the male body in the same viewer,
// so search, exploded view, cuts, labels and links work alike. Only the chosen body is ever downloaded. The link tells which one: #nainen, #nainen-lantio, #nainen-osa-N-...
export const SHOWN = false; // the female body is put aside for now: true here and in index.html brings back the switch, the links and her conditions
const KEY = 'atlas-keho', tok = {get() {try {const v = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); return v;} catch {return null;}}, set(v) {try {sessionStorage.setItem(KEY, v);} catch {}}};
const PRE = /^#?nainen(?:-|$)/, HERS_ONLY = /^(munasarjasyopa|kohdunrunkosyopa|kohdunkaulasyopa|rintasyopa)$/; // conditions shown only in the female body (the same list is in index.html)
export const only = id => HERS_ONLY.test(id);
{const m = SHOWN && location.hash.match(/^#vaivat-(.+)$/); if (m && only(m[1])) try {history.replaceState(null, '', '#nainen-vaivat-' + m[1]);} catch {}} // an old link goes straight to her
if (!SHOWN && PRE.test(location.hash)) try {history.replaceState(null, '', location.pathname + location.search);} catch {}
const want = tok.get();
export const on = SHOWN && (PRE.test(location.hash) || !location.hash && want === 'nainen');
export const plain = h => h.replace(PRE, ''); // the link without the body
export const other = h => SHOWN && PRE.test(h) !== on;
export const without = d => {if (!SHOWN && d?.sairaudet) {d.sairaudet = d.sairaudet.filter(c => !only(c.id)); for (const c of d.sairaudet) delete c.nainen;} return d;};
export const full = h => on ? h ? 'nainen-' + h : 'nainen' : h;
export function change(body, h = '') { // the other body: load the page anew, so that only one body is in memory
  const f = body === 'nainen'; tok.set(body); try {history.replaceState(null, '', '#' + (f ? h ? 'nainen-' + h : 'nainen' : h));} catch {location.hash = f ? 'nainen' : h;}
  location.reload();
}
// two layers of fat, off until asked for
export function layers(SYS, LOOK, SURFS) {
  SYS[0].n = 'Iho'; SYS.splice(1, 0, {k:'ira',n:'Ihonalainen rasva',c:'#e3c07c',s:['fat'],off:1}, {k:'vra',n:'Vatsaontelon rasva',c:'#d9a94e',s:['fatv'],off:1});
  LOOK.fat = {a:'#e6c887', b:'#d3ab66', r:.5, cc:.3, kind:2}; LOOK.fatv = {a:'#dfb565', b:'#c39245', r:.46, cc:.35, kind:2}; SURFS.fat = SURFS.fatv = [3,.3,.8];
}
const thigh = p => /^(left|right) femur$|femoral head/.test(p.en); // without the thigh bones the cartilage of the hip joint would float
const inner = p => !/^(skin|fat|fatv)$/.test(p.s), pelvic = p => p.r === 'lantio' && inner(p) && p.s !== 'muscle' && !/(ascending|transverse|descending) colon|jejunum|femoral vein/.test(p.en), organ = /uter(us|ine)|ovar|vagina|cervix|vulva|clitor|labi(a|um) (maj|min)|urinary bladder|urethra|ureter|rectum/i;
export const VIEWS = {
  lantionelimet:['Lantion elimet', p => organ.test(p.en) && !/artery|vein/.test(p.s)],
  rinnat:['Rinnat', p => /mammary|breast|nipple|areola|lactifer/i.test(p.en) || /pectoralis|rib$|sternum|manubrium|clavicle|costal cart|^skin$/.test(p.en)],
  rasva:['Rasvakudos', p => /^fatv?$/.test(p.s) || p.s === 'bone'],
  kaula:['Kaula', p => /thyroid|cricoid|arytenoid|epiglottis|trachea|oesophagus|carotid|jugular|hyoid|cervical vertebra|^(atlas|axis)$|dis[ck] (C\d|T1\/)|first thoracic vertebra|sternocleido|deep posterior neck|levator scapulae|scalen|clavicle|manubrium/.test(p.en) || /kaulavalt|kaulalask/.test(p.id)],
};
const HERS = { // the common views, with the parts as they are named here
  paa:p => p.s !== 'skin' && !/^fatv?$/.test(p.s) && (p.r === 'paa' || p.r === 'kaula' && !/clavicle|rib$|scapula|deltoid|spinatus|axillary/.test(p.en)),
  aivot:p => p.s === 'nerve' && p.en !== 'spinal cord',
  selkaranka:p => /vertebra|^(atlas|axis|sacrum|coccyx)$|intervertebral|^spinal cord$/.test(p.en),
  vatsa:p => /^(digest|uro|endo)$/.test(p.s) && /^(vatsa|lantio)$/.test(p.r) && !(organ.test(p.en) && !/ureter/.test(p.en)) || /^(aorta|inferior vena cava|coeliac|hepatic portal|splenic vein|superior mesenteric|(left|right) renal vein)/.test(p.en),
  polvi:p => p.e === 'L' && (/^left (femur|tibia|fibula|patella)$|menisc|patellar tendon|cruciate|collateral|popliteus|vastus|rectus femoris|gastrocnemius|plantaris|biceps femoris|semi(membr|tend)|popliteal/.test(p.en) || /cartilage of (distal femur|patella|(lateral|medial) tibial)/.test(p.en)),
  rintakeha:p => /^(bone|cart|resp|heart|artery|vein|digest)$/.test(p.s) && p.r === 'rinta' && !/scapula|humerus|jejunum|liver|stomach/.test(p.en) || /rib$|costal cart|sternum|xiphoid|manubrium|clavicle|oesophagus/.test(p.en),
  kasivarsi:p => p.e === 'L' && p.s !== 'skin' && (p.r === 'kasivarsi' || p.r === 'kasi' || /scapula|clavicle|spinatus|subscap/.test(p.en)),
  lantio:p => pelvic(p) || thigh(p),
};
export const DIR = {lantionelimet:[1,.12,.3], rasva:[.32,.05,1], kaula:[.6,.05,1], polvi:[.75,.1,1]};
const NEAR = {polvi:/menisc|patella/, kaula:/^(thyroid|cricoid)|hyoid|carotid|jugular|cervical vertebra/, lantionelimet:/uter(us|ine)|ovar|vagina|bladder|rectum/, rinnat:/mammary|sternum/, lantio:/hip bone|sacrum/};
export const near = (k, L) => NEAR[k] ? L.filter(p => NEAR[k].test(p.en)) : []; // what the picture is centred on, when the view also has long parts
export function cutting(view, plane, P, faint) { // the layers of fat are seen best in a cut: solid there, across the waist
  if (view !== 'rasva') return null; for (const p of P) if (p.s === 'fat') faint[plane ? 'delete' : 'add'](p.k); return plane === 'poikki' ? .4 : null;
}
export function dim(k, P, faint) { // parts that are only an outline in a view
  const f = {rasva:p => p.s === 'fat', polvi:p => p.s === 'muscle' || /^left popliteal vein/.test(p.en), kaula:p => p.s === 'muscle', rinnat:p => p.s === 'muscle' || p.s === 'skin', aivot:p => /^cerebrum$/.test(p.en)}[k]; if (f) for (const p of P) if (f(p)) faint.add(p.k);
}
export function views(V) { // the ready-made views, in the order of the male body, with the female ones after the whole body
  const o = {koko:V.koko, ...VIEWS, ...V}; for (const k in HERS) o[k] = [V[k][0], HERS[k]]; for (const k in V) delete V[k]; Object.assign(V, o);
}
// colours and surfaces of parts that the male body does not have, matched on the English name before the common tables
export const OWN = [[/sclera$/,'#f0ece3','#ddd6c9'],[/cornea$/,'#d8d2c6','#cdc6b9'],[/(left|right) lens$/,'#e3cf8a','#cbb56c'],[/^(left|right) (ventricle|atrium)|interventricular|papillary/,'#8c362c','#642019'],[/round ligament|cruciate|collateral/,'#e9e1cf','#cfc2a6'],[/lateral ventricles/,'#7fb6c9','#5c96ad'],[/lentiform/,'#b9777e','#96555f'],[/pulmonary trunk/,'#566ea6','#3e5383'],[/pulmonary vein/,'#b84238','#962c26'],[/portal vein|splenic vein|mesenteric vein/,'#6b5d94','#504474'],[/thyroid gland/,'#b8574a','#94402f'],[/oesophagus/,'#d99a88','#bf7366'],[/thyroid cartilage|cricoid|arytenoid|epiglottis/,'#d9e0dc','#bccac9'],[/renal cortex/,'#84453a','#643027'],[/renal pyramid/,'#6e2f2c','#4f1f20'],[/renal pelvis|ureter/,'#d9b79a','#bf9575'],[/uterus|cervix/,'#c4776e','#a45a55'],[/vagina/,'#cf8d88','#b0706d'],[/urethra/,'#d8a58c','#be8069'],
  [/ovar/,'#e6cdb4','#cfae90'],[/uterine tube|fallopian/,'#d08a80','#b36c65'],[/glandular|mammary|breast/,'#dcb48c','#c09367']];
export const SURF = [[/sclera$/,0,.05,.6],[/cornea$/,0,0,.6],[/round ligament|cruciate|collateral/,0,1,.6],[/thyroid cartilage|cricoid|arytenoid|epiglottis/,8,.35,.8],[/thyroid gland/,1,.2,.4],[/oesophagus/,4,.45,.8],[/renal|uterus|cervix/,1,.16,.4],[/vagina|urethra|ureter/,4,.35,.7],[/ovar/,0,.4,.6],[/glandular|mammary|breast/,3,.4,.8]];
const two = []; // parts that come in two shapes: corrected and as scanned
export function keep(p, D, buf) {const at = i => p.b.slice(0, i).reduce((a, b) => a + b, p.o), get = i => {const r = new Uint8Array(p.v*16); D.decodeVertexBuffer(r, p.v, 16, buf.subarray(at(i), at(i) + p.b[i])); return r;}; two.push({p, now:get(0), raw:get(4)});}
export function start({P, VIEWS:V, SYS, U, core, apply, button, html}) { // called when all parts are in
  const $ = i => document.getElementById(i); document.body.classList.add('nainen');
  U.uFront.value = .1; // the scan of the skin and the bones differ by some millimetres
  if (two.length) { // she was scanned lying on her back: both shapes can be seen
    const g = html('div'), t = html('p'); g.id = 'asento'; g.className = 'chips'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Kehon muoto'); t.className = 'k'; t.textContent = 'Selkä painui kuvattaessa litteäksi. Oikaistu muoto on arvio.';
    for (const [k, n] of [['raw', 'Kuvattu makuulla'], ['now', 'Oikaistu']]) {const b = button(n, () => {for (const o of two) core.send(core.b.v, o.p.v0*16, o[k]); for (const x of g.children) x.setAttribute('aria-pressed', x === b); apply();}); b.setAttribute('aria-pressed', k === 'now'); g.append(b);}
    const at = $('t-rakenne').querySelector('#sys'); at.before(g, t);
  }
  for (const p of P) for (const [r, w] of WORDS) if (r.test(p.id)) p.q = w + p.q;
  for (const p of P) if (p.mo === 'mitoista') p.lab += ' (mallinnettu)'; // made from published measures: told next to the name everywhere
  for (const y of SYS) if (!P.some(p => y.s.includes(p.s))) y.b[0].closest('.sy').hidden = true; // systems that have no female data yet
  for (const b of [...$('views').children]) {const f = V[b.dataset.k]?.[1]; if (f && P.filter(f).length < 2) {b.remove(); delete V[b.dataset.k];}}
}
// conditions that have a female version: the English names in the data are matched with her own parts, and what she lacks is said in words
const LACK = [[/ovar/, 'munasarjat'], [/uterine tube/, 'munanjohtimet'], [/labi|vulva/, 'ulkosynnyttimet'], [/mammary/, 'rintarauhanen'], [/nipple/, 'nänni'], [/lymph/, 'imusolmukkeet'], [/thymus/, 'kateenkorva'], [/spleen/, 'perna'], [/liver/, 'maksa'], [/perineum/, 'väliliha']];
const ALIAS = {'mammary lobes':'mammary gland tissue', 'uterine tube':'uterine tube and mesosalpinx', 'uterine cervix':'cervix of uterus', cervix:'cervix of uterus', 'fundus of uterus':'body of uterus', urethra:'female urethra', rectum:'rectum and anal canal', anus:'rectum and anal canal', 'pubic skin':'skin', 'mons pubis':'skin'};
const HIS = /^(trikomonas|satiaiset|hiv|polven_nivelrikko)$/, bare0 = t => t.split(/(?<=[.!?])\s+/).filter(s => !/^Mallissa /.test(s)).join(' '); // sentences that tell what is marked in the male model
export function conditions(d, P) {
  const bare = t => t.replace(/^(left|right) /, ''), one = t => {const side = t.match(/^(left|right) /)?.[0] || '', n = ALIAS[bare(t)] || bare(t), L = P.filter(p => bare(p.en) === n); return side && L.some(p => /^(left|right) /.test(p.en)) ? L.filter(p => p.en.startsWith(side)) : L;}, find = t => t === 'uterus' ? P.filter(p => /^(body|cervix) of uterus$/.test(p.en)) : one(t);
  const all = L => [...new Set((L || []).flatMap(find))], half = p => Math.max(...p.rbox.getSize(p.mid.clone()).toArray())*50, room = p => p.ke || [p.mid.x, -p.mid.z, p.mid.y, half(p)*.5], no = new Set(['skin', 'fat', 'fatv']);
  const at = (p, k) => {const [x, y, z, r] = room(p); return k === 'tulehdus' ? {osa:p.id, p:[p.mid.x, -p.mid.z, p.mid.y], r:Math.min(45, half(p)*.8), c:'#d8402f', k, b:0, n:''} : k === 'kasvain' ? {osa:p.id, p:[x, y, z], r:Math.max(5, Math.min(13, r*.9)), c:'#7a1f6b', k, b:3, n:'Kasvain'} : {osa:p.id, p:[x, y, z], r:Math.max(3.5, Math.min(7, r*.8)), c:'#d9c27a', k, b:0, n:'Kivi'};};
  const L = d.sairaudet.filter(c => c.nainen).map(c => {
    const o = c.nainen, want = o.organs || o.show, skin = find('skin'), hot = all(o.hot || o.organs).filter(p => !no.has(p.s)), body = (o.ghost || []).includes('skin') || !o.organs && want.includes('skin'); let solid = all(want).filter(p => p.s !== 'skin'), ghost = all(o.ghost).filter(p => p.s !== 'skin');
    const lack = [...new Set(want.filter(t => !find(t).length).map(t => LACK.find(([r]) => r.test(t))?.[1]).filter(Boolean))]; if (!solid.length) solid = skin; if (solid !== skin && o.organs && solid.some(p => /cervix|vagina|urethra|rectum/.test(p.en))) ghost = all(['urinary bladder', 'rectum', 'uterus', 'vagina']).filter(p => !solid.includes(p));
    if (body && solid !== skin) ghost = [...ghost, ...skin];
    const sav = {}; for (const [t, v] of Object.entries(o.sav || {})) for (const p of find(t)) sav[p.id] = v;
    if (o.kasvain || o.kivi) {const T = find(o.kasvain || o.kivi); for (const p of T) sav[p.id] = {peitto:.4, ...sav[p.id]}; solid = solid.filter(p => !T.includes(p)); ghost = [...new Set([...ghost, ...T])]; if (!solid.length) {solid = T; for (const p of T) delete sav[p.id];}} // the organ turns see-through so the tumour in it shows
    const spot = m => {const p = find(m.en)[0]; return p && {...m, osa:p.id, p:[p.mid.x + m.d[0], -p.mid.z + m.d[1], p.mid.y + m.d[2]]};}; // a drawn example: its place is told from the middle of her own part
    const marks = Array.isArray(o.merkit) ? o.merkit.map(spot).filter(Boolean) : o.kasvain ? find(o.kasvain).map(p => at(p, 'kasvain')) : o.kivi ? find(o.kivi).map(p => at(p, 'kivi')) : o.sav || o.merkit === 0 ? [] : hot.map(p => at(p, 'tulehdus'));
    return {...c, t:HIS.test(c.id) ? bare0(c.t) : c.t, show:solid.map(p => p.id), ghost:ghost.map(p => p.id), hot:hot.map(p => p.id), marks, cam:solid === skin ? [.3, -1, .05] : o.cam || [1, -.35, .15], fit:0, pose:null, fys:null, sav, nimet:Array.isArray(o.merkit) ? [] : null, kuva:o.rajaa && marks.length ? [...marks[0].p, o.rajaa] : o.lahi && hot.length ? [hot.reduce((a, p) => a + p.mid.x, 0)/hot.length, hot.reduce((a, p) => a - p.mid.z, 0)/hot.length, hot.reduce((a, p) => a + p.mid.y, 0)/hot.length, o.lahi] : null, huom:null, naisella:[o.t, lack.length ? `Mallista puuttuu vielä: ${lack.join(', ')}. Miehen osia ei käytetä niiden paikalla.` : '', marks.length && (o.kasvain || o.kivi) ? `${o.kasvain ? 'Kasvaimen' : 'Kiven'} paikka ja koko ovat esimerkkejä.` : ''].filter(Boolean).join(' ')};
  });
  return {...d, sairaudet:L, kansa:null};
}
const OPEN = ['rakenne', 'vaivat'], WHY = {liike:'Liikkeet ja lihasten kuormitus on laskettu miehen lihas- ja luumallilla.', keho:'Elintoimintojen animaatiot on rakennettu miehen malliin.'};
export function tabs(F, {button, html, names, select}) { // the other tabs need parts that only the male body has
  const $ = i => document.getElementById(i);
  const ask = k => {
    select(null); const n = $('note'); n.hidden = false; n.replaceChildren(); const h = html('h2'), p = html('p'), a = html('div'), x = button('×', () => {n.hidden = true; mark(F.tab);}, 'x'); x.setAttribute('aria-label', 'Sulje');
    h.textContent = names[k]; p.textContent = WHY[k] + ' Niitä ei näytetä naisen mallissa, koska mittaukset puuttuvat.'; a.className = 'act'; a.append(button('Vaihda miehen malliin', () => change('mies', k), 'p'), button('Pysy naisen mallissa', () => {n.hidden = true; mark(F.tab);}, 'q')); n.append(x, h, p, a); mark(k);
  };
  const mark = k => [...$('modes').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
  for (const b of $('modes').children) {const k = b.dataset.k, f = b.onclick; b.onclick = OPEN.includes(k) ? () => {$('note').hidden = true; mark(k); f();} : () => ask(k);}
  F.finds = F.finds.filter(o => o.l === 'Sairaus'); F.tabs = ['vaivat']; $('t-vaivat').before(Object.assign(html('p'), {className:'k vain', textContent:'Nämä sairaudet voi näyttää naisen mallissa. Muut sairaudet ja vammat löytyvät miehen mallista.'})); return ask;
}
export function panel({button, html}) {if (!SHOWN) return; // the switch on top of the layers panel
  const g = html('div'); g.id = 'keho'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Keho');
  for (const [k, n] of [['mies', 'Mies'], ['nainen', 'Nainen']]) {const me = (k === 'nainen') === on, b = button(n, () => me || change(k, same())); b.setAttribute('aria-pressed', me); g.append(b);}
  const q = matchMedia('(max-width:1000px)'), put = () => q.matches ? document.body.append(g) : document.getElementById('t-rakenne').prepend(g); put(); q.addEventListener('change', put); if (on) new MutationObserver(() => {const v = document.body.dataset.tab === 'vaivat'; g.classList.toggle('sisalla', v); if (v) document.getElementById('t-vaivat').before(g); else put();}).observe(document.body, {attributes:true, attributeFilter:['data-tab']}); // on phones the layers panel is closed, so the switch floats
}
export function open(body, h, instead) { // the same page in the other body. It is a step of its own, so Back returns to where the person was
  const u = '#' + (body === 'nainen' ? 'nainen' + (h ? '-' + h : '') : h); if (instead) location.replace(u); else location.hash = u;
}
let abroadL = null;
export function abroad(done) { // for search in the female body: names of what only the male body shows, fetched when something is typed
  if (abroadL) return abroadL; abroadL = []; const get = f => fetch(`data/${f}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  Promise.all([get('vammat'), get('iho'), get('sairaudet'), import('./haku.js')]).then(([v, i, s, {SYN}]) => {
    const put = (L, l) => {for (const c of L || []) if (!c.nainen) abroadL.push({id:c.id, n:c.n, l:l + ', miehen malli', q:[c.q, c.ryhma, SYN[c.id]].filter(Boolean).join(' '), mies:1, go:() => open('mies', 'vaivat-' + c.id.replace(/[^A-Za-z0-9]+/g, '-'))});};
    put(s?.sairaudet, 'Sairaus'); put(v?.vammat, 'Vamma'); put(i?.taudit, 'Ihosairaus'); done();}); return abroadL;
}
const LOOSE = /^(skin|fat|fatv)$/; // skin and fat touch nearly everything and are huge: they are named last and left out of the picture of joined parts
export const touch = (p, P) => on && !LOOSE.test(p.s) ? p.c3.filter(([k]) => !LOOSE.test(P[k].s)) : p.c3;
export const order = (p, P) => on ? [...p.c3].sort((a, b) => LOOSE.test(P[a[0]].s) - LOOSE.test(P[b[0]].s)) : p.c3;
const WORDS = [[/kohottajalihas|antaluulihas|ulkoinen_sulkija/, 'lantionpohja lantionpohjan lihakset '], [/Lapaluu|Solisluu|Deltoideus|spinatus|Subscapularis/, 'olkapaa hartia ']]; // words that people use for a group of parts
export function lacking(typed) { // what is asked for is in the list of what the model does not have yet
  let best = '', n = 0; const f = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); if (typed.length < 4) return '';
  for (const g of man?.puuttuu || []) for (const t of g.replace(/^[^:]*: /, '').replace(/\([^)]*\)/g, '').split(/, | ja /)) for (const w of f(t).split(/\s+/)) {let k = 0; while (k < w.length && w[k] === typed[k]) k++; if (k >= Math.max(4, typed.length - 2) && k > n) {n = k; best = t.trim();}}
  return best;
}
const COMMON = ['paa','kallo','aivot','selkaranka','rintakeha','sydan','vatsa','lantio','kasivarsi','kasi','polvi','jalkatera','luuranko','verenkierto','hermosto']; // views that both bodies have
const same = () => {const h = plain(location.hash).replace(/^#/, ''); return COMMON.includes(h) ? h : on && /^vaivat/.test(h) ? only(h.slice(7).replace(/-/g, '_')) ? 'vaivat' : h : '';};
let man = null;
export function compared(p, e, html) { // a part's shape against published measurements; works for either body, wherever the part record has `vertailu`
  const L = [p.vertailu || []].flat(); if (!L.length && !p.mo) return;
  const d = html('details'), s = html('summary'), put = (t, c, to = d) => {const x = html('p'); x.textContent = t; if (c) x.className = c; to.append(x); return x;}, val = v => v == null ? '' : typeof v === 'number' ? v.toLocaleString('fi', {maximumFractionDigits:2}) : Array.isArray(v) ? v.map(val).join('–') : String(v);
  d.className = 'vert'; s.textContent = 'Vertailu mitattuun'; d.append(s); if (!L.length) put('Vertailuarvoa ei löytynyt.', 'k');
  for (const o of L) {
    put(o.suure || 'Mitta', 'su'); if (val(o.malli_arvo)) put('Mallissa: ' + val(o.malli_arvo)); const ref = val(o.viite_arvo), span = val(o.viite_vaihtelu);
    put(ref || span ? 'Mitattu: ' + [ref, span && (ref ? `(${/^[\d−-]/.test(span) ? 'vaihtelu ' : ''}${span})` : span)].filter(Boolean).join(' ') + (o.ryhma ? `, ${val(o.ryhma)}` : '') : 'Vertailuarvoa ei löytynyt.'); if (o.tulos) put({vastaa:'Vastaa viitettä.', poikkeaa:'Poikkeaa viitteestä.'}[o.tulos] || val(o.tulos)); if (o.huom) put(o.huom, 'k');
    for (const q of [o.src || []].flat()) {const t = typeof q === 'string' ? q : q.t || q.u || '', u = (typeof q === 'string' ? q : q.u || '').match(/https?:\/\/[^\s,;)]+/)?.[0] || (/\b10\.\d{4,}\/[^\s,;)]+/.exec(t) ? 'https://doi.org/' + /\b10\.\d{4,}\/[^\s,;)]+/.exec(t)[0] : ''), x = put('Lähde: ', 'k'); if (/^https:/.test(u)) {const a = html('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = t.replace(u, '').trim().replace(/[,:;(]+$/, '') || u.replace('https://', ''); x.append(a);} else x.append(t);}
  }
  if (on && L.some(o => o.tulos === 'poikkeaa')) put('Poikkeaa tarkoittaa, että mitta on yli kahden keskihajonnan päässä keskiarvosta tai julkaistun vaihtelun ulkopuolella. Jos vaihtelua ei ole julkaistu, rajana on 20 %.', 'k');
  e.append(d);
}
const MADE = {kuvista:'Rajattu hänen omista kuvistaan.', rajapinnoista:'Mallinnettu hänen viereisten osiensa pintojen mukaan.', peilattu_itsesta:'Peilattu hänen toiselta puoleltaan.', mitoista:'Mallinnettu julkaistuista mitoista, ei hänen kuvistaan.'};
export function source(p, e, html) {if (p.mi) {const x = html('p'); x.className = 'k'; x.textContent = p.mi; e.append(x); for (const q of p.lah || []) {const u = /https:\/\/[^\s,;)]+/.exec(q)?.[0], y = html('p'); y.className = 'k'; y.textContent = 'Lähde: '; if (u) {const a = html('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = u.replace('https://', '').replace(/\/$/, ''); y.append(q.replace(u, '').trim().replace(/,$/, '') + ' ', a);} else y.append(q); e.append(y);}} else if (MADE[p.mo]) {const x = html('p'); x.className = 'k'; x.textContent = MADE[p.mo]; e.append(x);} if (p.mo === 'mitoista') {const h = e.querySelector('h2'), x = html('small'); x.className = 'tehty'; x.textContent = 'mallinnettu'; h.append(' ', x);} const t = man?.src?.[p.src]; if (!t) return; const x = html('p'); x.className = 'k'; x.textContent = 'Lähde: ' + t; e.append(x);}
export function about(m, html) { // the honest part: whose anatomy this is and what is missing
  man = m; const $ = i => document.getElementById(i), box = [...$('t-rakenne').querySelectorAll('details')].at(-1), s = box.querySelector('summary'); s.textContent = 'Mistä naisen malli on tehty'; box.replaceChildren(s); $('q').placeholder = 'Etsi osa'; $('q').setAttribute('aria-label', 'Etsi kehon osa');
  const p = t => {const e = html('p'); e.textContent = t; box.append(e); return e;}, h = t => {const e = html('h3'); e.textContent = t; box.append(e);}, list = L => {const u = html('ul'); u.className = 'lic'; for (const t of L) {const l = html('li'), [, a, url] = t.match(/^(.*?)\s*(https:\S+)?$/s); l.textContent = a; if (url) {const k = html('a'); k.href = url; k.textContent = url.replace('https://', ''); l.append(' ', k);} u.append(l);} box.append(u);};
  const own = m.parts.filter(p => /^(mitoista|rajapinnoista|peilattu_itsesta)$/.test(p.mo)), kinds = [[/intervertebral|interpubic/, 'välilevyt'], [/cartilage/, 'osa nivelrustoista']].filter(([r]) => own.some(p => r.test(p.en))).map(k => k[1]);
  p([m.alku, m.parts.some(p => p.alt) && m.oikaisu, own.length && `Suurin osa on rajattu hänen omista kuvistaan. Mallinnettuja osia on ${own.length}${kinds.length ? ', esimerkiksi ' + kinds.join(' ja ') : ''}: ne on tehty viereisten osien pinnoista tai mitoista. Miehen osia ei ole käytetty.`].filter(Boolean).join(' ')); if (m.tarkkuus) p(m.tarkkuus); p('Malli on opetuskäyttöön, ei diagnoosiin tai hoidon suunnitteluun.');
  if (m.puuttuu?.length) {h('Mallista puuttuu vielä'); list(m.puuttuu.map(t => t[0].toUpperCase() + t.slice(1))); p('Näitä ei erottunut hänen kuvistaan luotettavasti, eikä oikeasta naisesta tehtyä avointa mallia löytynyt. Miehen osia ei käytetty paikkana.');}
  if (m.src?.length) {h('Osien alkuperä'); list([...new Set(m.src.filter(Boolean))]);}
  if (m.lic?.length) {h('Aineistot ja lisenssit'); list(m.lic);}
  p('Tämä muokattu malli jaetaan lisenssillä CC BY-SA 4.0.');
  const n = html('p'); n.className = 'puute'; n.textContent = [m.lyhyt, m.paa?.length ? 'Mallista puuttuu vielä muun muassa ' + (m.paa.length > 1 ? m.paa.slice(0, -1).join(', ') + ' ja ' : '') + m.paa.at(-1) + '.' : ''].filter(Boolean).join(' '); if (n.textContent) {const b = html('button'); b.type = 'button'; b.textContent = 'Lue lisää'; b.onclick = () => {box.open = true; box.scrollIntoView({block:'start'});}; n.append(' ', b); $('t-rakenne').querySelector('#sys').before(n);}
}

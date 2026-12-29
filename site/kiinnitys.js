// Muscle attachment areas on the bones, the way of a nerve or an artery to its muscle, and the named points of the bones.
// Nothing is loaded before it is needed. The data: data/kiinnitykset.muoto.json (areas), data/hermotus.json (nerves, arteries, what is available), data/luunkohdat.json (points).
import {whole} from './muoto.js';
export function start(A, F) {
  const {T, core, cam, U} = A, $ = id => document.getElementById(id), el = (n, c, t) => {const e = document.createElement(n); if (c) e.className = c; if (t !== undefined) e.textContent = t; return e;};
  const RED = '#e0483a', BLUE = '#3f86e8', norm = new Map(A.P.map(p => [p.id, p])), once = f => {let p; return () => p ||= f().catch(e => {p = null; throw e;});}, json = u => fetch(u).then(r => {if (!r.ok) throw Error(u); return r.json();});
  const low = s => /^[A-ZÅÄÖ][a-zåäö]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
  let N = null, K = null, Z = null; // tables: nerves, points, areas
  const loadN = once(async () => N = await json('data/hermotus.json')), loadK = once(async () => K = await json('data/luunkohdat.json')), loadZ = once(async () => Z = unpack(await whole('data/kiinnitykset.muoto.json')));
  const button = (t, f, on) => {const b = el('button', '', t); b.type = 'button'; b.onclick = f; if (on !== undefined) b.setAttribute('aria-pressed', !!on); return b;};
  function unpack(buf) {
    const b = new Uint8Array(buf), n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let o = 4 + n; const nv = h.a.reduce((s, a) => s + a[3], 0), nt = h.a.reduce((s, a) => s + a[4], 0), xyz = [];
    for (let c = 0; c < 3; c++) {const v = new Float32Array(nv); let i = 0; for (const a of h.a) {let q = 0; for (let j = 0; j < a[3]; j++, i++) {const z = b[o + i] | b[o + nv + i] << 8; q = q + (z >> 1 ^ -(z & 1)) & 65535; v[i] = h.lo[c] + q*h.q;}} o += nv*2; xyz.push(v);}
    const L = []; let v0 = 0, i0 = 0; for (const a of h.a) {const n = a[3], m = a[4]*3, P = new Float32Array(n*3), I = new Uint32Array(m); let hi = 0; for (let j = 0; j < n; j++) {P[j*3] = xyz[0][v0 + j]*.01; P[j*3 + 1] = xyz[2][v0 + j]*.01; P[j*3 + 2] = -xyz[1][v0 + j]*.01;} for (let j = 0; j < m; j++) {const d = b[o + i0 + j] | b[o + nt*3 + i0 + j] << 8; I[j] = hi - d; if (!d) hi++;} L.push({bone:a[0], k:a[1], m:a[2], q:a[5] || 0, P, I}); /* q: 0 Z-Anatomy, 1 another dataset, 2 modelled */ v0 += n; i0 += m;}
    for (const a of L) {const u = new T.Vector3(), v = new T.Vector3(), w = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(); let s = 0; for (let j = 0; j < a.I.length; j += 3) {u.fromArray(a.P, a.I[j]*3); v.fromArray(a.P, a.I[j+1]*3); w.fromArray(a.P, a.I[j+2]*3); const g = v.clone().sub(u).cross(w.clone().sub(u)), r = g.length(); n.add(g); s += r; c.addScaledVector(u.add(v).add(w), r/3);} a.s = s/2; a.n = n.normalize(); c.divideScalar(s || 1); let best = 1e9; a.c = new T.Vector3(); for (let j = 0; j < a.P.length; j += 3) {u.fromArray(a.P, j); const d = u.distanceToSquared(c); if (d < best) {best = d; a.c.copy(u);}} a.box = new T.Box3().setFromArray(a.P);}
    return L;
  }

  /* ---------- drawing the areas ---------- */
  const group = new T.Group(); group.name = 'kiinnitysalueet'; group.visible = false; A.scene.add(group); let mat = null;
  const material = () => mat ||= Object.assign(new T.MeshStandardMaterial({vertexColors:true, roughness:.8, metalness:0}), {onBeforeCompile(s) {
    s.uniforms.uPl = U.uPl; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKi; attribute float mal, taso; varying float vMal;').replace('#include <project_vertex>', '#include <project_vertex>\nvKi = (modelMatrix*vec4(transformed, 1.)).xyz; vMal = mal; {vec4 q = mvPosition; q.xyz -= normalize(q.xyz)*(.016 + taso*.0015); vec4 g = projectionMatrix*q; gl_Position.z = g.z/g.w*gl_Position.w;}'); // drawn 1.6 mm nearer, as the bone may be shown in a lighter shape
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKi; varying float vMal; uniform vec4 uPl;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (dot(vKi, uPl.xyz) > uPl.w) discard;').replace('#include <color_fragment>', '#include <color_fragment>\nif (vMal > .5) {float h = dot(vKi, vec3(22., 26., 19.)), f = fwidth(h), g = abs(fract(h) - .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .84, .74), .62*mix(smoothstep(.25 - f, .25 + f, g), .5, clamp(f*1.6 - .4, 0., 1.)));}'); // modelled areas are striped
  }});
  function clear() {for (const m of [...group.children]) {group.remove(m); m.geometry.dispose();} group.visible = false;}
  function paint(list) { // one mesh for each bone, so that it can follow the bone
    clear(); const by = new Map(); for (const a of list) by.set(a.bone, [...by.get(a.bone) || [], a]);
    for (const [id, L] of by) {const n = L.reduce((s, a) => s + a.P.length, 0), P = new Float32Array(n), C = new Float32Array(n), Q = new Float32Array(n/3), R = new Float32Array(n/3), I = []; let o = 0; L.sort((a, b) => b.s - a.s).forEach((a, i) => {R.fill(Math.min(i, 9), o/3, (o + a.P.length)/3); /* small areas on top of large ones */ const c = new T.Color(a.k === 'a' ? RED : BLUE), h = {}; c.getHSL(h); c.setHSL(h.h, h.s, h.l*(list.length > 4 ? [1, .8, 1.18][i % 3] : 1)); P.set(a.P, o); if (a.q === 2) Q.fill(1, o/3, (o + a.P.length)/3); for (let j = 0; j < a.P.length; j += 3) c.toArray(C, o + j); for (const k of a.I) I.push(k + o/3); o += a.P.length;});
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('mal', new T.BufferAttribute(Q, 1)); g.setAttribute('taso', new T.BufferAttribute(R, 1)); g.setIndex(I); g.computeVertexNormals(); const m = new T.Mesh(g, material()); m.userData.p = norm.get(id); m.receiveShadow = true; m.renderOrder = 1; group.add(m);}
    group.visible = true;
  }

  /* ---------- what is on show ---------- */
  let on = null, back = null, raf = 0, seen = '', chosen = null; // on: {kind, p, scope, ...}, back: the scope before
  const side = (p, q) => !q.e || !p.e || q.e === p.e, mus = (p, id) => norm.get(id), parts = (name, p) => A.P.filter(q => q.m && q.n === name && side(p, q));
  function off(quiet) {if (!on) return; const p = on.p, was = back; on = null; back = null; clear(); F.ghosts.clear(); if (!quiet) {A.setScope(was?.scope || null, was?.scope ? null : 'koko'); A.apply(); A.frame([p], null, 1); A.info(); A.ui();} tags([]); A.wake(1);}
  function put(o, solid, ghost, near, dir) {
    if (A.exploded?.() !== 0) A.setEx(0); if (!on) back = {scope:A.scope}; on = o; o.scope = new Set(solid.map(p => p.k)); F.ghosts.clear(); A.setPlane(null); A.setScope(o.scope, null); for (const p of ghost) if (!o.scope.has(p.k)) F.ghosts.add(p.k); if (A.sel !== o.p) A.select(o.p, 1); A.link('osa/' + encodeURIComponent(o.p.id)); A.apply(); A.frame(near, dir || null, !dir); A.info(); A.ui(); A.wake(1); run();
  }
  const asPart = box => ({rbox:0, box, to:new T.Vector3(), dom:0});
  async function areas(p) { // a muscle: its own areas, a bone: every area on it
    if (on?.kind === 'alue' && on.p === p) return off(); await loadZ(); if (F.tab !== 'rakenne') return;
    if (p.s !== 'muscle') {const L = Z.filter(a => a.bone === p.id); put({kind:'alue', p, L}, [p], [], [p]); paint(L); tags(L.map(a => ({at:a.c, n:a.n, off:p.off, s:a.s, t:p2n(a), c:a.k === 'a' ? 'al' : 'kn', go:() => tap(a)})).sort((a, b) => b.s - a.s)); A.wake(1); return;}
    const L = Z.filter(a => a.m.includes(p.id)), bones = [...new Set(L.map(a => norm.get(a.bone)))].filter(b => b?.m), box = new T.Box3(), d = new T.Vector3(), t = new T.Vector3(); let top = -9; for (const a of L) box.union(a.box); box.expandByScalar(.25); for (const y of [.08, .35, .6, -.3]) for (let i = 0; i < 24; i++) {t.set(Math.sin(i*Math.PI/12), y, Math.cos(i*Math.PI/12)).normalize(); const g = L.map(a => Math.min(.75, a.n.dot(t))), s = Math.min(...g) + .3*g.reduce((x, y) => x + y, 0)/g.length + .06*t.z - .12*Math.abs(y); if (s > top) {top = s; d.copy(t);}} // the direction from which every area is seen best
    put({kind:'alue', p, L}, bones, [p], [asPart(box)], d.toArray()); paint(L); tags(L.map(a => ({at:a.c, n:a.n, off:norm.get(a.bone).off, s:a.s, t:a.k === 'a' ? 'Lähtökohta' : 'Kiinnityskohta', c:a.k === 'a' ? 'al' : 'kn'})).sort((a, b) => b.s - a.s)); A.wake(1);
  }
  const p2n = a => {const M = a.m.map(i => norm.get(i)).filter(Boolean), u = [...new Set(M.map(p => p.n))]; return u.length > 2 ? `${u[0]} ja ${u.length - 1} muuta` : u.map((n, i) => i ? low(n) : n).join(' ja ');};
  function tap(a) {const M = a.m.map(i => norm.get(i)).filter(p => p?.m); if (M.length === 1) return open(M[0]); chosen = M; A.info(); $('info').querySelector('.valitse')?.scrollIntoView({block:'nearest'});}
  function open(p) {chosen = null; on && (on = null); A.select(p, 1); areas(p);}
  function find(e) { // the area under the pointer
    const h = A.hit(e, null, true); if (!h) return null; const q = new T.Vector3(h.rest[0], h.rest[2], -h.rest[1]).multiplyScalar(.01), t = new T.Triangle(), c = new T.Vector3(); let best = .035, r = null;
    for (const a of on.L) if (a.bone === h.p.id && a.box.distanceToPoint(q) < best) for (let j = 0; j < a.I.length; j += 3) {t.a.fromArray(a.P, a.I[j]*3); t.b.fromArray(a.P, a.I[j+1]*3); t.c.fromArray(a.P, a.I[j+2]*3); t.closestPointToPoint(q, c); const d = c.distanceTo(q); if (d < best) {best = d; r = a;}} return r;
  }

  /* ---------- nerves and arteries ---------- */
  const goal = (p, v) => N?.[v ? 'v' : 'h'][p.n], up = (n, v, e) => {const U_ = N[v ? 'vy' : 'hy'], o = [n]; while (U_[o.at(-1)]) {let q = U_[o.at(-1)]; if (q === '*') q = e === 'R' ? 'Käsivarren ja pään valtimorunko' : 'Aortan kaari'; o.push(q);} return o;};
  const chain = (p, v, targets) => {const s = new Set(); for (const t of targets) for (const n of up(t, v, p.e)) for (const q of parts(n, p)) s.add(q); return [...s];};
  const fed = (p, v) => {const T_ = N[v ? 'v' : 'h'], own = [], far = []; for (const n in T_) {const t = T_[n][0]; if (t.includes(p.n)) own.push(n); else if (t.some(x => up(x, v, p.e).includes(p.n))) far.push(n);} const list = L => L.flatMap(n => {const q = A.P.filter(m => m.m && m.s === 'muscle' && m.n === n && side(p, m)); return p.e ? q.slice(0, 1) : q.length ? [q[0]] : [];}); return {own:list(own), far:list(far)};};
  const bones = () => A.P.filter(p => p.m && p.s === 'bone');
  function trace(p, v) {if (on?.kind === (v ? 'valtimo' : 'hermo') && on.p === p) return off(); const [t] = goal(p, v), C = chain(p, v, t); put({kind:v ? 'valtimo' : 'hermo', p}, [p, ...C], bones(), [p, ...C], seenFrom(p, C)); tags([]);}
  function seenFrom(p, C) {const b = new T.Box3(), c = new T.Vector3(); b.union(p.box); b.getCenter(c); const B = new T.Box3(); for (const q of C) B.union(q.box); const m = B.getCenter(new T.Vector3()); return [p.e === 'R' ? -.45 : p.e ? .45 : .25, .08, c.z < m.z - .25 ? -1 : 1];} // from behind when the muscle is behind its nerve
  function all(p, v) {const k = v ? 'kaikki-v' : 'kaikki-h'; if (on?.kind === k && on.p === p) return off(); const f = fed(p, v), M = f.own.length ? f.own : f.far, both = p.e ? M : A.P.filter(q => q.m && q.s === 'muscle' && M.some(m => m.n === q.n)), C = chain(p, v, [p.n]); put({kind:k, p}, [p, ...C, ...both], bones(), [p, ...both], seenFrom(both[0] || p, [p])); tags([]);}

  /* ---------- the card ---------- */
  const card0 = F.card; F.card = (p, e) => {card0(p, e); if (F.tab !== 'rakenne' || A.nainen) return; const d = el('div', 'kiinni'), k = e.querySelector('p.k'); k ? k.after(d) : e.append(d); /* above the longer text, so that a phone shows the buttons */ if (!N) {if (/muscle|bone|cart|nerve|artery/.test(p.s)) loadN().then(() => {if (d.isConnected && A.sel === p) fill(p, d);}).catch(() => {});} else fill(p, d); if (p.s === 'bone') queueMicrotask(() => points(p));};
  const err = d => () => {d.append(el('p', 'k', 'Tietoja ei saatu ladattua. Yritä uudelleen.'));};
  function fill(p, d) {
    const go = (t, f, k) => button(t, () => {const r = f(); r?.catch?.(err(d));}, on?.kind === k && on.p === p), row = el('div', 'chips'); d.replaceChildren(row);
    if (p.s === 'muscle') {
      const a = N.a[p.id], h = goal(p, 0), v = goal(p, 1); if (a) row.append(go('Kiinnitysalueet', () => areas(p), 'alue')); if (h?.[0].length && chain(p, 0, h[0]).length) row.append(go(h[0].includes('Selkäydinhermojen juuret') || h[1] ? 'Näytä hermon reitti' : h[0].length > 1 ? 'Näytä hermot' : 'Näytä hermo: ' + low(h[0][0]), () => trace(p, 0), 'hermo')); if (v) row.append(go(v[0][0].length > 28 ? 'Näytä valtimo' : v[0].length > 1 || v[1] ? 'Näytä valtimot' : 'Näytä valtimo: ' + low(v[0][0].replace(/ haaroineen$/, '')), () => trace(p, 1), 'valtimo'));
      if (h && !h[0].length) d.append(el('p', 'k', h[1]));
      if (on?.p === p && on.kind === 'alue') {d.append(legend(on.L)); [...N.e[p.id]].forEach((c, i) => {const w = ['Lähtökohta', 'Kiinnityskohta'][i]; if (c === 'e') d.append(el('p', 'k', `${w} ei ole suoraan luussa: ${low(N.t[p.n][i ? 'k' : 'a'])}.`)); if (c === '-') d.append(el('p', 'k', `${w} puuttuu, koska mallin lihas ei ulotu oikeaan luuhun asti.`));}); notes(on.L, d);}
      if (!a && N.e[p.id] === 'ee') d.append(el('p', 'k', 'Tämä lihas ei kiinnity suoraan luuhun, joten luissa ei ole kiinnitysalueita.'));
      if (on?.p === p && /^(hermo|valtimo)$/.test(on.kind)) {const v = on.kind === 'valtimo', g = goal(p, v); for (const t of g[0]) {const L = up(t, v, p.e).filter(n => parts(n, p).length).reverse(), q = el('p', 'reitti'); L.forEach((n, i) => {if (i) q.append(' → '); const o = parts(n, p)[0], b = button(n.replace(/ haaroineen$/, ''), () => {on = null; F.ghosts.clear(); A.pick(o);}); q.append(b);}); d.append(q);} if (g[1]) d.append(el('p', 'k', g[1])); if (v) d.append(el('p', 'k', 'Lihas voi saada verta myös muista valtimoista.'));}
    } else if (p.s === 'bone' || p.s === 'cart') {
      if (p.s === 'cart' && !N.b[p.id]) {d.remove(); return;}
      if (N.b[p.id]) row.append(go('Kiinnitysalueet', () => areas(p), 'alue'));
      if (on?.p === p && on.kind === 'alue') {d.append(legend(on.L), el('p', 'k', 'Napauta aluetta, niin lihas avautuu.')); notes(on.L, d); if (chosen) {const s = el('div', 'valitse'); s.append(el('h3', '', 'Tähän kohtaan kiinnittyvät')); for (const m of chosen) s.append(button(m.n, () => open(m))); d.append(s);}}
      const slot = el('div'); d.append(slot); loadK().then(() => {if (slot.isConnected) list(p, slot);}).catch(() => {});
    } else if (/nerve|artery/.test(p.s)) {
      const v = p.s === 'artery', f = fed(p, v), M = f.own.length ? f.own : f.far; if (!M.length) {d.remove(); return;}
      row.append(go('Näytä kaikki', () => all(p, v), v ? 'kaikki-v' : 'kaikki-h')); const s = el('div', 'valitse'); s.append(el('h3', '', (v ? 'Vie verta näihin lihaksiin' : 'Hermottaa') + (f.own.length ? '' : ' haarojensa kautta') + ` (${M.length})`), row);
      const put_ = L => {for (const m of L) s.append(button(m.n, () => {on = null; F.ghosts.clear(); A.select(m, 1); trace(m, v);}));}; put_(M.slice(0, 8)); if (M.length > 8) {const b = button(`Näytä loput ${M.length - 8}`, () => {b.remove(); put_(M.slice(8));}); b.className = 'lisaa'; s.append(b);} d.append(s);
      if (v) d.append(el('p', 'k', 'Luettelossa ovat vain lihakset, joiden valtimo on tarkistettu lähteestä.'));
    }
    if (!row.children.length) row.remove();
  }
  function legend(L) {const l = el('p', 'selite'); for (const [c, t, ok] of [['al', 'lähtökohta', L.some(a => a.k === 'a')], ['kn', 'kiinnityskohta', L.some(a => a.k !== 'a')], ['ma', 'mallinnettu', L.some(a => a.q === 2)]]) if (ok) {const s = el('span'); s.append(el('i', c), t); l.append(s);} return l;}
  function notes(L, d) {if (L.some(a => a.q === 2)) d.append(el('p', 'k', 'Viivoitettu alue on mallinnettu. Se on kohta, jossa tämän mallin lihas koskettaa luuta.')); if (L.some(a => a.q !== 2)) d.append(el('p', 'k', `${L.some(a => a.q === 2) ? 'Yhtenäinen alue' : 'Alue'} tulee anatomian aineistosta ja on sovitettu tämän kehon luuhun.`)); d.append(el('p', 'k', 'Ihmisillä on eroja.'));}

  /* ---------- the named points of the bones ---------- */
  let kp = null; const V = o => new T.Vector3(o[2], o[4], -o[3]).multiplyScalar(.001), NV = o => new T.Vector3(o[5], o[7], -o[6]).normalize(), title = o => o[1] || o[0];
  const points = async p => { // shown when the bone is alone on the screen
    if (on || F.tab !== 'rakenne' || A.scope?.size !== 1 || !A.scope.has(p.k)) return; await loadK(); const L = K[p.id]; if (!L || on || A.sel !== p || A.scope?.size !== 1 || !A.scope.has(p.k)) return; kp = {p, scope:A.scope}; const few = L.filter(o => o[8] === 1).length < 6; tags([...L].sort((a, b) => a[8] - b[8]).map(o => ({at:V(o), n:NV(o), off:p.off, t:title(o), c:o[1] ? 'pt' : 'pt la', far:o[8] === 2 && !few, o})), p); run();
  };
  function list(p, d) {const L = K[p.id]; if (!L) return; const x = el('details'), u = el('div', 'valitse'); x.append(el('summary', '', `Luun kohdat (${L.length})`), u); for (const o of [...L].sort((a, b) => a[8] - b[8] || title(a).localeCompare(title(b), 'fi'))) {const b = button('', () => show(p, o)); if (o[1]) b.append(el('span', '', o[1]), ' '); b.append(el('i', '', o[0])); u.append(b);} d.replaceChildren(x);}
  function show(p, o) { // turn the bone so that the point is seen
    const c = V(o), n = NV(o); if (on || A.scope?.size !== 1 || !A.scope.has(p.k)) {on = null; F.ghosts.clear(); clear(); A.setScope(new Set([p.k]), null); A.apply();} if (n.lengthSq() < .5) n.set(.2,.9,.4); n.y = Math.max(-.85, Math.min(.85, n.y)); const r = p.box.getSize(new T.Vector3()).length()*.22 + .1; A.frame([asPart(new T.Box3().setFromCenterAndSize(c.clone(), new T.Vector3(r, r, r)))], [n.x, n.y + .05, n.z]); points(p).then(() => {for (const t of pool) t.hot = t.o === o; seen = '';});
  }

  /* ---------- names on the picture ---------- */
  let pool = [], spans = [], still = 0, block = null; const box = $('labels');
  function tags(L, p) {pool = L.map(o => ({...o, free:true})); block = p || null; for (const s of spans) s.remove(); spans = []; seen = ''; if (!L.length) kp = null; else for (const t of pool) {t.e = el('em', t.c, t.t); t.e.hidden = true; box.append(t.e); spans.push(t.e);}}
  const v = new T.Vector3(), w = new T.Vector3(); let at = 0, again = 0;
  function layout(done) { // the place of each name; those that would cover others wait until there is room
    const W = innerWidth, H = innerHeight, small = W <= 1000, info = $('info').hidden ? null : $('info').getBoundingClientRect(), bar = $('bar')?.getBoundingClientRect(), used = []; for (const e of ['info', 'ala', 'vainm', 'bar', 'menu', 'keho', 'layers', 'modes', 'views', 'hint']) {const n = $(e); if (n && !n.hidden) {const r = n.getBoundingClientRect(); if (r.width) used.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]);}} for (const s of box.querySelectorAll('span:not([hidden])')) {const r = s.getBoundingClientRect(); used.push([r.left, r.top, r.right, r.bottom]);}
    const show = document.querySelector('#lab')?.getAttribute('aria-pressed') !== 'false', lim = on?.L && on.p.s === 'muscle' ? on.L.length > 9 ? 5 : 9 : small ? 11 : 24; let n = 0, size = 0; if (block) {w.setFromMatrixPosition(cam.matrixWorld); size = block.box.getSize(v).length()/block.box.getCenter(v).distanceTo(w)/(2*Math.tan(cam.fov*Math.PI/360));}
    for (const t of [...pool].sort((a, b) => !!b.hot - !!a.hot)) {
      v.copy(t.at).add(t.off); const cut = U.uPl.value.x*v.x + U.uPl.value.y*v.y + U.uPl.value.z*v.z > U.uPl.value.w; w.copy(cam.position).sub(v).normalize(); const face = t.n.lengthSq() < .5 ? 1 : w.dot(t.n); v.project(cam); t.x = (v.x + 1)/2*W; t.y = (1 - v.y)/2*H; t.ok = show && !cut && face > .12 && v.z < 1 && t.x > 4 && t.x < W - 4 && t.y > 4 && t.y < H - 4 && !(t.far && size < 1.05 && !t.hot); if (!t.e) continue;
      let good = t.ok && t.free && n < lim; if (good) {const wd = t.w ||= (t.e.hidden = false, t.e.offsetWidth), at = [[t.x + 9, t.y - 9], [t.x - 9 - wd, t.y - 9], [t.x - wd/2, t.y + 8], [t.x - wd/2, t.y - 27]].findIndex(([x, y]) => x > 4 && x + wd < W - 4 && !used.some(u => x < u[2] + 3 && x + wd > u[0] - 3 && y < u[3] && y + 18 > u[1])); good = at >= 0; if (good) {const [x, y] = [[t.x + 9, t.y - 9], [t.x - 9 - wd, t.y - 9], [t.x - wd/2, t.y + 8], [t.x - wd/2, t.y - 27]][at]; used.push([x, y, x + wd, y + 18], [t.x - 4, t.y - 4, t.x + 4, t.y + 4]); t.e.style.transform = `translate(${x|0}px,${y|0}px)`; t.e.style.setProperty('--x', (t.x - x|0) + 'px'); t.e.style.setProperty('--y', (t.y - y|0) + 'px'); n++;}}
      t.e.hidden = !good; t.e.classList.toggle('hot', !!t.hot);
    }
  }
  function test() { // at rest: is the point behind another part of the same bone?
    const t = pool[at++]; if (!t) {at = -1; seen = ''; return;} if (!t.ok) return test(); if (t.n.lengthSq() < .5) return; const h = core.pick(cam, t.x, t.y, p => A.st(p) === 2, true); let f = true; if (h?.rest) {v.set(h.rest[0], h.rest[2], -h.rest[1]).multiplyScalar(.01); w.copy(v).add(h.p.off).distanceTo(cam.position); f = v.distanceTo(t.at) < .1 || v.add(h.p.off).distanceTo(cam.position) > w.copy(t.at).add(t.off).distanceTo(cam.position) - .06;} t.free = f;
  }
  function run() {if (!raf) raf = requestAnimationFrame(tick);}
  function tick() {
    raf = 0; const s = on?.scope || kp?.scope; if (!s) return; if (A.scope !== s || F.tab !== 'rakenne') {const was = on; on = null; back = null; kp = null; clear(); if (was && F.ghosts.size && F.tab === 'rakenne') {F.ghosts.clear(); A.apply();} tags([]); A.wake(1); return;} // something else was put on show
    for (const m of group.children) {m.position.copy(m.userData.p.off); m.visible = A.st(m.userData.p) === 2;} if (group.children.length) group.visible = !core.posed;
    const e = cam.matrixWorld.elements, k = [e[0], e[1], e[2], e[8], e[12], e[13], e[14], cam.view?.offsetX, cam.view?.offsetY, innerWidth, innerHeight, U.uPl.value.w, U.uPl.value.x, $('lab')?.getAttribute('aria-pressed') === 'true', $('info').hidden, $('info').offsetHeight].map(x => +(+x || 0).toFixed(4)).join(), t = performance.now(); if (k !== seen.k) {if (seen.k) for (const q of pool) q.free = true; seen = {k}; still = t; at = 0; layout();} else if (seen.k && t - still > 260 && at >= 0 && pool.length) {const t1 = performance.now(); while (at >= 0 && performance.now() - t1 < 6) test(); if (at < 0) {seen = {k}; layout(); again = t + 700;}} else if (again && t > again) {again = 0; layout();} run();
  }

  const click0 = F.click; F.click = e => {if (F.tab === 'rakenne' && on?.kind === 'alue' && on.p.s !== 'muscle') {const a = find(e); if (a) {tap(a); return true;}} return click0(e);};
  if (A.sel && F.tab === 'rakenne') A.info(); // a part opened before this file had come
  F.kiinni = {areas:id => areas(norm.get(id)), trace:(id, v) => loadN().then(() => trace(norm.get(id), v)), all:(id, v) => loadN().then(() => all(norm.get(id), v)), off, get on() {return on;}, get tags() {return pool;}, find, Z:loadZ}; // for tests
}

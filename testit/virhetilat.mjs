// What happens when something goes wrong: a file does not arrive, a link is broken, the browser has no WebGL 2. Also the whole list of the search and the hidden parts of a shared link.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {createRequire} from 'node:module';
const {chromium} = createRequire(import.meta.url)('playwright'), at = process.argv.indexOf('--sivusto'), S = at > 0 ? path.resolve(process.argv[at+1]) : path.join(import.meta.dirname, '..', 'site'), T = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json'};
const fail = new Map(), hits = [], srv = http.createServer((q, r) => {const u = q.url.split(/[?#]/)[0]; hits.push(path.basename(u)); const f = path.join(S, path.normalize(decodeURIComponent(u).replace(/\/$/, '/index.html'))), k = path.basename(f); if (fail.get(k) > 0) {fail.set(k, fail.get(k) - 1); r.writeHead(503); return r.end();} if (!f.startsWith(S) || !fs.existsSync(f)) {r.writeHead(404); return r.end();} r.writeHead(200, {'content-type':T[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r);});
await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`, bad = [], ok = (c, t) => {if (!c) bad.push(t);};
const b = await chromium.launch({args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const lib = async p => {if (process.env.KIRJASTOT) await p.route('https://cdn.jsdelivr.net/npm/**', r => r.fulfill({path:path.join(process.env.KIRJASTOT, r.request().url().replace('https://cdn.jsdelivr.net/npm/', '').replace(/@[\d.]+\//, '/')), contentType:'text/javascript', headers:{'access-control-allow-origin':'*'}}));};
const page = async init => {const c = await b.newContext({viewport:{width:402, height:780}}), p = await c.newPage(); p.on('pageerror', e => bad.push('virhe: ' + e.message)); if (init) await p.addInitScript(init); await lib(p); return p;};

/* no WebGL 2: the text about the model still opens */
for (const [n, f] of [['ei tukea', () => {delete window.WebGL2RenderingContext;}], ['ei kuvaa', () => {const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) {return /webgl/.test(k) ? null : g.call(this, k, ...a);};}]]) {
  const p = await page(f); await p.goto(url); try {await p.locator('#tietoav').click({timeout:40000}); await p.waitForSelector('#tietoa[open] section', {timeout:8000});} catch (e) {bad.push(`WebGL (${n}): Tietoa mallista ei auennut`);} await p.context().close();
}

/* the browser takes the graphics memory from a tab in the background and the page opens again: that is no crash, and the whole picture with its hair comes back (issue 83) */
{const p = await page(), hair = () => p.waitForFunction(() => window.atlas?.F && atlas.core.strands && !document.body.classList.contains('odottaa'), null, {timeout:60000}).then(() => 1, () => 0); await p.goto(url); ok(await hair(), 'karvat: eivät tulleet ensimmäisellä avauksella');
  p.removeAllListeners('pageerror'); /* work that was going on may fail when the memory goes */ await p.evaluate(() => {window.vanha = 1; Object.defineProperty(document, 'hidden', {get:() => true, configurable:true}); document.dispatchEvent(new Event('visibilitychange')); const x = atlas.gl.getContext().getExtension('WEBGL_lose_context'); x.loseContext(); setTimeout(() => x.restoreContext(), 300);}); await p.waitForFunction(() => !window.vanha, null, {timeout:20000}).catch(() => bad.push('taustalla vapautettu grafiikka: sivu ei avautunut uudelleen')); ok(await hair(), 'karvat: puuttuvat, kun grafiikkamuisti oli vapautettu taustalla ' + await p.evaluate(() => localStorage['atlas-kevyt4'] + ' ' + localStorage['atlas-loki3'])); await p.context().close();}

/* after a real crash the light page has no strands, but the skin is the true one: the light lids covered an eye */
{const p = await page(() => {if (!localStorage['atlas-kevyt4']) localStorage['atlas-kevyt4'] = JSON.stringify({n:0, c:0, t:Date.now(), open:1});}); await p.goto(url); await p.waitForFunction(() => window.atlas?.F && !document.body.classList.contains('odottaa'), null, {timeout:60000}).catch(() => bad.push('kevyt tila: kuva ei tullut näkyviin'));
  const r = await p.evaluate(() => {const s = atlas.P.find(p => p.en === 'skin'); return {tarkka:s.f === s.fine, karvat:!!atlas.core.strands, muu:atlas.P[0].f === atlas.P[0].fine, alku:/kevyt keho näkyy/.test(localStorage['atlas-loki3'])};}); ok(r.tarkka && !r.karvat && !r.muu && r.alku, 'kevyt tila: ' + JSON.stringify(r)); await p.context().close();}

/* the network fails: first a text file once, then the shapes in the worker and in the page */
const files = JSON.parse(fs.readFileSync(path.join(S, 'data/osat.json'))).chunks.map(c => path.basename(c.f).replace('.bin', '.muoto.json')); fail.set('lihastiedot.json', 1); for (const f of files) fail.set(f, 1); fail.set(files[1], 3);
const p = await page(); await p.goto(url); await p.waitForFunction(() => window.atlas?.F, null, {timeout:120000}); await p.waitForFunction(() => !atlas.P.some(q => q.full || q.next), null, {timeout:150000}).catch(() => bad.push('muodot: latausta ei yritetty uudelleen'));
ok([...fail.values()].every(v => !v), 'muodot: pyytämättä jäi ' + JSON.stringify([...fail].filter(a => a[1]))); await p.evaluate(() => {atlas.F.go('visa');}); await p.waitForTimeout(500);
await p.evaluate(() => [...document.querySelectorAll('#t-visa .chips button')].find(b => b.textContent === 'Lihakset').click()); await p.waitForTimeout(600); ok(await p.evaluate(() => !!document.querySelector('#t-visa .ask')), 'visa: lihaskysymystä ei tullut, kun tiedosto epäonnistui kerran');

/* the search shows as many as it promises */
await p.evaluate(() => atlas.F.go('rakenne')); const h = await p.evaluate(() => {const q = document.getElementById('q'); q.value = 'oikea'; q.dispatchEvent(new Event('input', {bubbles:true})); return new Promise(r => setTimeout(() => {const a = document.querySelector('#hits .all'), n = +a?.textContent.match(/\d+/)?.[0]; const t = performance.now(); a?.click(); setTimeout(() => r({n, shown:document.querySelectorAll('#hits li').length, ms:performance.now() - t}), 300);}, 600));}); ok(h.n > 200 && h.shown === h.n, `haku: lupaa ${h.n}, näyttää ${h.shown}`);
await p.evaluate(() => {const q = document.getElementById('q'); q.value = ''; q.dispatchEvent(new Event('input', {bubbles:true}));});

/* a shared link keeps every hidden part; a broken one is refused */
const r = await p.evaluate(async () => {
  const s = atlas.share, w = ms => new Promise(r => setTimeout(r, ms)), hid = () => [...atlas.hidden].sort((a, b) => a - b).join(), hint = () => document.getElementById('hint').textContent, o = {}; atlas.setView('koko', 1); await w(300);
  const L = atlas.P.map((p, k) => k).filter(k => k%7 === 0 || k > 300 && k < 700 || k === atlas.P.length - 1); atlas.hidden.clear(); for (const k of L) atlas.hidden.add(k); const link = s.pack(); o.n = L.length; o.len = link.length; atlas.hidden.clear(); s.unpack(link); o.all = hid() === L.join();
  atlas.hidden.clear(); const none = s.pack(); s.unpack(none); o.none = atlas.hidden.size === 0; const head = none.split('-')[0]; s.unpack(head + '00a01k'); o.old = hid() === '10,56';
  const refused = t => {atlas.hidden.clear(); document.getElementById('hint').textContent = ''; const c = atlas.cam.position.toArray().join(); s.unpack(t); return /viallinen/.test(hint()) && atlas.cam.position.toArray().join() === c && !atlas.hidden.size;};
  o.broken = {lyhyt:refused('abc'), katkennut:refused(head.slice(0, -5)), merkki:refused(head.slice(0, 5) + '!' + head.slice(6)), kerros:refused(head.slice(0, 30) + 'z'.repeat(head.length - 30)), piilotetut:refused(link + 'zzzz')};
  atlas.hidden.clear(); const [x, y] = link.split('-'); s.unpack(x + '-' + '001' + y.slice(3)); o.other = !atlas.hidden.size && /eri versiolla/.test(hint()); return o;
});
ok(r.all, `linkki: ${r.n} piilotetusta osasta kaikki eivät palautuneet`); ok(r.none, 'linkki: piilotti osia turhaan'); ok(r.old, 'linkki: vanha linkki ei toimi'); ok(r.other, 'linkki: mallin eri versio ei tunnistu'); for (const [k, v] of Object.entries(r.broken)) ok(v, `linkki: viallinen (${k}) hyväksyttiin`);

/* the second visit takes the shapes from the device; after an update only the changed file is fetched, and the old one is thrown away */
{const q = await p.context().newPage(); let kept = 0; for (let i = 0; i < 80 && kept < files.length + 7; i++) {await p.waitForTimeout(500); kept = await p.evaluate(async () => (await (await caches.open('atlas-muodot')).keys()).length);} ok(kept === files.length + 7, 'välimuisti: tallessa vain ' + kept); /* the body, its light copy and what the other tabs need */ await p.close();
  await lib(q); await q.route('**/', async r => {const a = await r.fetch(), t = await a.text(); await r.fulfill({response:a, body:t.replace(/("suonet\.muoto\.json": ")\w+/, '$1uusi1234')});}); const before = hits.length;
  await q.goto(url); await q.waitForFunction(() => window.atlas?.F && !atlas.P.some(q => q.full || q.next), null, {timeout:90000}).catch(() => bad.push('välimuisti: toinen avaus jäi kesken')); const again = [...new Set(hits.slice(before).filter(f => files.includes(f) || f === 'alku.muoto.json'))]; ok(again.join() === 'suonet.muoto.json', 'välimuisti: päivityksen jälkeen haettiin ' + again.join(', ')); await q.context().close();}

/* the questions of the quiz are missing altogether: a message instead of a crash */
fail.set('lihastiedot.json', 9); const v = await page(); await v.goto(url); await v.waitForFunction(() => window.atlas?.F, null, {timeout:120000}); await v.evaluate(() => atlas.F.go('visa')); await v.waitForTimeout(500); await v.evaluate(() => [...document.querySelectorAll('#t-visa .chips button')].find(b => b.textContent === 'Lihakset').click()); await v.waitForTimeout(500);
ok(await v.evaluate(() => /ei saatu ladattua/.test(document.getElementById('t-visa').textContent)), 'visa: puuttuvista tiedoista ei kerrota');
await b.close(); srv.close(); if (bad.length) {console.error(bad.join('\n')); process.exit(1);} console.log('Kunnossa', {hakuosumia:h.n, ms:Math.round(h.ms), piilotettuja:r.n, linkki:r.len}); process.exit(0);

// The resting picture: when the model stops, its shadows and edges get softer without trembling (issue 104). Not in CI, about half a minute.
// KIRJASTOT=<node_modules> node testit/lepokuva.mjs [--sivusto kansio]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {createRequire} from 'node:module'; import {SITE as S} from './apu.mjs';
const {chromium} = createRequire(import.meta.url)('playwright'), TYPE = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json'}, LIMIT = .5; // % of the body that may change by more than 8/255 from one picture to the next; 5–10 % before the fix, 0 after it
const srv = http.createServer((q, r) => {const f = path.join(S, path.normalize(decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/\/$/, '/index.html'))); if (!f.startsWith(S) || !fs.existsSync(f)) {r.writeHead(404); return r.end();} r.writeHead(200, {'content-type':TYPE[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r);}); await new Promise(r => srv.listen(0, r));
const b = await chromium.launch({args:['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), bad = [];
const p = await (await b.newContext({viewport:{width:402, height:780}, hasTouch:true, isMobile:true, deviceScaleFactor:2})).newPage(); p.on('pageerror', e => bad.push('virhe: ' + e.message));
await p.addInitScript(() => { // a clock of its own, so that a slow machine draws the same pictures as a phone
  try {localStorage.setItem('atlas-ohje', '1');} catch {} let now = 1000, id = 0, Q = new Map(); performance.now = () => now; window.requestAnimationFrame = f => {Q.set(++id, f); return id;}; window.cancelAnimationFrame = i => Q.delete(i);
  window.askel = ms => {now += ms; const q = [...Q.values()]; Q = new Map(); for (const f of q) f(now);}; window.ohi = true;
  window.pumppu = setInterval(() => {const g = window.atlas?.gl; if (g && !g.testi) {g.testi = 1; const r = g.render; g.render = function (...a) {if (!ohi || this.getRenderTarget()) return r.apply(this, a);};} askel(40);}, 30); // nothing is drawn on the screen while the page loads: here that takes minutes
});
if (process.env.KIRJASTOT) await p.route('https://cdn.jsdelivr.net/npm/**', r => r.fulfill({path:path.join(process.env.KIRJASTOT, r.request().url().replace('https://cdn.jsdelivr.net/npm/', '').replace(/@[\d.]+\//, '/')), contentType:'text/javascript', headers:{'access-control-allow-origin':'*'}}));
await p.route('https://fonts.g**', r => r.abort()); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.atlas && !atlas.busy && !atlas.P.some(p => p.full || p.next), null, {timeout:240000, polling:200});
const r = await p.evaluate(async () => {
  clearInterval(pumppu); const A = atlas, wait = () => new Promise(r => setTimeout(r)); for (let i = 0; i < 40; i++) {askel(40); await wait();}
  ohi = false; const t = A.ctl.target, c = A.cam, k = 2.6/Math.tan(c.fov*Math.PI/360), l = Math.hypot(.35, .2, 1); t.set(0, 1.5, .4); for (let i = 5; i >= 0; i--) {c.position.set(t.x + (.35 + i*.02)/l*k, t.y + .2/l*k, t.z + k/l); askel(16.7); await wait();} A.ctl._sphericalDelta.theta = .004; // the feet from close by, at the end of a turn that dies away slowly
  const cv = document.getElementById('c'), o = document.createElement('canvas'), x = o.getContext('2d', {willReadFrequently:true}); let was = null, size = 0, acc = 0, n = 0, worst = 0, at = 0, again = 0;
  for (let i = 0; i < 160 && n < 24; i++) {
    const f = A.gl.info.render.frame; askel(16.7); await 0; if (A.gl.info.render.frame === f) {await wait(); continue;} if (A.acc < acc) again++; acc = A.acc; if (acc) n = acc; if (size !== cv.width) {size = o.width = cv.width; o.height = cv.height; was = null;}
    x.clearRect(0, 0, o.width, o.height); x.drawImage(cv, 0, 0); const d = x.getImageData(0, 0, o.width, o.height).data; if (was && acc) {let body = 0, m = 0; for (let j = 0; j < d.length; j += 4) {if (d[j+3] > 200) body++; if (Math.abs(d[j+1] - was[j+1]) > 8) m++;} if (100*m/body > worst) {worst = 100*m/body; at = acc;}} was = d; await wait();
  } return {n, worst, at, again};
});
if (r.n < 24) bad.push(`lepokuva jäi kesken: ${r.n} kuvaa`); if (r.again) bad.push(`lepokuva alkoi alusta ${r.again} kertaa, vaikka mikään ei muuttunut`); if (r.worst > LIMIT) bad.push(`varjot väpättävät: kuvassa ${r.at} muuttui ${r.worst.toFixed(1)} % kehosta, raja ${LIMIT} %`);
await b.close(); srv.close(); console.log(bad.length ? 'VIKA lepokuva:\n  ' + bad.join('\n  ') : `lepokuva kunnossa: kuvasta toiseen muuttuu enintään ${r.worst.toFixed(2)} % kehosta`); process.exit(bad.length ? 1 : 0);

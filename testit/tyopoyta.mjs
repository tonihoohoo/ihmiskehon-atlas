// The browser of parts and views in the side panel of a wide window. node testit/tyopoyta.mjs [--sivusto folder]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createRequire} from 'node:module';
import {SITE} from './apu.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');

const TYPES = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json'};
const server = http.createServer((q, r) => {
  const f = path.join(SITE, path.normalize(decodeURIComponent(q.url.split(/[?#]/)[0]).replace(/\/$/, '/index.html')));
  if (!f.startsWith(SITE) || !fs.existsSync(f)) {r.writeHead(404); return r.end();}
  r.writeHead(200, {'content-type':TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(r);
});
await new Promise(r => server.listen(0, r));

const browser = await chromium.launch({args:['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport:{width:1280, height:760}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(180000);
  if (process.env.KIRJASTOT) await page.route('https://cdn.jsdelivr.net/npm/**', r => r.fulfill({
    path:path.join(process.env.KIRJASTOT, r.request().url().split('/npm/')[1].replace(/@[\d.]+\//, '/')),
    contentType:'text/javascript', headers:{'access-control-allow-origin':'*'}
  }));
  await page.route('https://fonts.g**', r => r.abort());
  await page.goto(`http://localhost:${server.address().port}/?testi`);
  const panel = page.locator('#selaus'), list = page.locator('#luettelo');
  await panel.getByText('Näkymät').click();
  await list.getByText('Polvi', {exact:true}).click();
  await page.locator('#views [data-k=polvi][aria-pressed=true]').waitFor();
  await panel.getByText('Osat').click();
  await panel.locator('input').fill('patella');
  for (const side of ['vasen', 'oikea']) {
    const name = 'Polvilumpio, ' + side;
    await list.getByText(name, {exact:true}).click();
    await page.locator('#info .k').filter({hasText:'kehon ' + side + ' puoli'}).waitFor();
    assert.equal(await page.locator('#info h2').textContent(), 'Polvilumpio');
    assert.equal(await list.locator('[aria-pressed=true]').textContent(), name);
  }
  await page.setViewportSize({width:402, height:780});
  await panel.waitFor({state:'detached'});
  await page.setViewportSize({width:1024, height:690});
  await panel.waitFor();
  await page.locator('#sys').waitFor();
  assert.deepEqual(errors, []);
  console.log('Kunnossa: näkymä, osien suodatus ja valinta sekä ikkunan koon vaihto');
} finally {await browser.close(); server.close();}

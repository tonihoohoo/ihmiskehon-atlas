// The tree of parts: layers, areas, the skin as one whole, hiding and undo, search. node testit/tyopoyta.mjs [--sivusto folder]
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
  const asked = []; page.on('request', r => asked.push(r.url()));
  await page.goto(`http://localhost:${server.address().port}/?testi`);
  await page.waitForFunction(() => window.atlas && !atlas.busy, null, {timeout:120000});
  const tree = page.locator('#puu'), row = t => tree.locator('.oksa').filter({has:page.locator(':scope>.rivi .nimi>span', {hasText:new RegExp('^' + t + '$')})}).last(), name = t => row(t).locator('.nimi').first().click(), eye = t => row(t).locator('.silma').first().click();
  const does = (t, b) => row(t).locator(':scope>.teot').getByText(b, {exact:true}).click(), by = k => tree.locator(`.tapa2 [data-k=${k}]`).click(), top = () => tree.locator('.lista>.oksa>.rivi .nimi>span').allTextContents();
  const st = (...L) => page.evaluate(L => L.map(n => atlas.st(atlas.P.find(p => p.n === n))).join(''), L), snap = () => page.evaluate(() => atlas.P.map(p => atlas.st(p)).join('')), SKIN = ['Iho', 'Korvat', 'Huulet', 'Hiukset', 'Kulmakarvat'];

  /* the layers go from the outside in; the skin, its ears, lips and hair go and come as one */
  assert.deepEqual((await top()).slice(0, 3), ['Iho ja karvat', 'Ihonalainen rasva', 'Lihakset']);
  await eye('Iho ja karvat'); assert.equal(await st(...SKIN), '22222', 'haalea iho tulee silmästä ensin kokonaan näkyviin');
  await name('Iho ja karvat'); await eye('Hiukset ja karvat'); assert.equal(await st(...SKIN), '22200', 'vain karvat pois');
  await eye('Hiukset ja karvat'); await eye('Iho'); assert.equal(await st(...SKIN), '00000', 'ihon mukana lähtevät korvat, huulet ja karvat');
  await eye('Iho'); assert.equal(await st(...SKIN), '22222');

  /* the skin comes off area by area: the fat and the hair go with it, one side alone too, the fat can come back without the skin; undo, the link and the whole skin */
  const bits = () => page.evaluate(() => {const {ALUEET, iho, ira, karva} = atlas.ihoalueet, L = m => ALUEET.filter((a, i) => m >> i & 1).map(a => a.id).join(); return [iho, ira, karva].map(L).join('|');}), tool = (t, b) => row(t).locator(':scope>.teot button').filter({hasText:new RegExp('^' + b + '$')}), sees = t => row(t).getAttribute('data-v'), undo = () => tree.locator('.alas button').first().click();
  const P2 = 'polvi_L,polvi_R'; assert.equal(await sees('Polvi'), '2'); await eye('Polvi'); assert.equal(await bits(), `${P2}|${P2}|`); assert.deepEqual([await sees('Polvi'), await sees('Iho'), await sees('Sääri')], ['0', '3', '2']); assert.equal(await st(...SKIN), '22222');
  await undo(); assert.equal(await bits(), '||', 'alueen kumoaminen'); await name('Polvi'); await tool('Polvi', 'Vasen').click(); assert.equal(await bits(), 'polvi_L|polvi_L|'); assert.equal(await sees('Polvi'), '3');
  await tool('Polvi', 'Karvat').click(); assert.equal(await bits(), 'polvi_L|polvi_L|polvi_R', 'karvat lähtevät siltä puolelta, jolla iho on');
  await tool('Polvi', 'Rasva').click(); assert.equal(await bits(), 'polvi_L|' + await page.evaluate(() => atlas.ihoalueet.ALUEET.map(a => a.id).filter(k => k !== 'polvi_L').join()) + '|polvi_R', 'rasva tulee vain sinne, mistä iho on pois'); assert.equal(await st('Iho'), '2'); assert.equal(await tool('Polvi', 'Rasva').getAttribute('data-v'), '2');
  const left = await bits(), link = await page.evaluate(() => atlas.share.pack()), lay = await page.evaluate(() => atlas.P.filter(p => p.s === 'fat').map(p => atlas.st(p)).join('')); await eye('Iho'); assert.equal(await bits(), '||', 'koko iho takaisin'); assert.equal(await sees('Iho'), '2');
  await page.evaluate(s => {atlas.setView('koko'); atlas.share.unpack(s);}, link); assert.equal(await bits(), left, 'linkki muistaa alueet'); assert.equal(await page.evaluate(() => atlas.P.filter(p => p.s === 'fat').map(p => atlas.st(p)).join('')), lay);
  await page.evaluate(() => {atlas.F.go('liike'); atlas.F.go('rakenne');}); await page.waitForFunction(() => atlas.ihoalueet.iho, null, {timeout:20000}).catch(() => {}); /* the return comes a moment late */ assert.equal(await bits(), left, 'paluu toiselta välilehdeltä');
  await page.evaluate(() => atlas.setView('koko')); assert.equal(await bits(), '||'); await eye('Iho'); await eye('Iho'); assert.equal(await st('Iho'), '0'); await eye('Käsi'); assert.equal(await st('Iho'), '2'); assert.equal((await bits()).split('|')[0].split(',').length, 22, 'ihon ollessa piilossa alueen silmä näyttää vain sen alueen'); assert.ok(!/kasi/.test((await bits()).split('|')[0]));
  await tree.locator('input').fill('polven iho'); await row('Iho: Polvi').waitFor(); await tree.locator('input').fill(''); await tree.locator('.lista>.oksa').first().waitFor();
  await page.evaluate(() => atlas.setView('koko')); await eye('Iho');
  /* an area that comes back is pressed at once, before any new picture: what is found is the skin, not the tendon under it */
  await page.waitForFunction(() => !atlas.busy); assert.deepEqual(await page.evaluate(() => {const {cam, ctl, ihoalueet:k} = atlas, at = () => {ctl.target.set(.9, 4.45, .8); cam.position.set(.9, 4.45, 6); ctl.update(); cam.updateMatrixWorld(); const v = cam.position.clone().set(.9, 4.45, 1.3).project(cam); return atlas.core.pick(cam, (v.x + 1)/2*innerWidth, (1 - v.y)/2*innerHeight, p => atlas.st(p) === 2)?.p.n;}; k.piilota(['polvi_L']); const pois = at(); k.piilota([]); return [pois === 'Iho', at()];}), [false, 'Iho'], 'osoitus menee palaavan ihon läpi');
  /* the skin pressed on the model: the card takes off that area */
  await page.waitForFunction(() => !atlas.busy); /* a flight still going would take the camera away from the knee */ await page.evaluate(() => {const {cam, ctl} = atlas; ctl.target.set(.9, 4.45, .8); cam.position.set(.9, 4.45, 6); ctl.update(); /* turns the camera now: on a slow machine the next picture comes after the click */ ctl.dispatchEvent({type:'change'});}); await page.waitForTimeout(400); assert.ok(await page.evaluate(() => Math.abs(atlas.cam.position.z - 6) < .01), 'kamera pysyy polvessa');
  const at = await page.evaluate(() => {atlas.cam.updateMatrixWorld(); const v = atlas.cam.position.clone().set(.9, 4.45, 1.3).project(atlas.cam); return [(v.x + 1)/2*innerWidth, (1 - v.y)/2*innerHeight];}); assert.ok(Math.abs(at[0] - 640) < 320 && at[1] > 0 && at[1] < 760, 'polvi on ikkunassa: ' + at); await page.mouse.click(...at); await page.locator('#info').getByText('Piilota iho: polvi, vasen', {exact:true}).click({timeout:30000}).catch(async () => assert.fail('kortista puuttuu polven ihon nappi: ' + await page.evaluate(at => JSON.stringify({at, kortti:document.querySelector('#info').hidden ? 'kiinni' : document.querySelector('#info').innerText.slice(0, 300), alla:document.elementFromPoint(...at)?.id, kamera:atlas.cam.position.toArray(), kohde:atlas.ctl.target.toArray(), iho:atlas.st(atlas.P.find(p => p.n === 'Iho')), alueet:atlas.ihoalueet.iho, rajattu:!!atlas.core.scope, lento:atlas.busy}), at))); await page.waitForFunction(() => atlas.ihoalueet.iho); assert.equal((await bits()).split('|')[0], 'polvi_L');
  /* in the view that follows, parts are found under the pointer at once: the hidden areas once held until its first picture, and the gullet was not found in the neck */
  await page.waitForFunction(() => atlas.U.uAluR.value.y > 0); assert.deepEqual(await page.evaluate(() => {atlas.setView('koko'); atlas.setView('kaula'); const {uAlu, uAluR} = atlas.U; return [...uAlu.value.toArray(), ...uAluR.value.toArray()];}), [0, 0, 0, 0, 0, 0], 'alueet jäävät voimaan rajattuun näkymään'); await page.evaluate(() => atlas.setView('koko')); await eye('Iho');

  /* the lymph nodes are off in the whole body and in its areas until they are asked for; the slider leaves them as they are, and the whole body puts them away again */
  const nodes = () => page.evaluate(() => atlas.P.filter(p => p.m && p.s === 'lymf' && atlas.st(p)).length); assert.equal(await nodes(), 0, 'imusolmukkeet näkyvät avattaessa'); await eye('Imusolmukkeet ja imutiet'); assert.ok(await nodes() > 20, 'imusolmukkeet eivät tule luettelosta');
  await page.evaluate(() => atlas.setView('kaula')); assert.equal(await nodes(), 0, 'imusolmukkeet näkyvät kaulan näkymässä'); assert.equal(await page.evaluate(() => document.getElementById('unhide').hidden), true, 'kukaan ei ole piilottanut mitään'); await eye('Imusolmukkeet ja imutiet'); assert.ok(await nodes() > 0, 'imusolmukkeet eivät tule kaulan näkymään'); await page.evaluate(() => atlas.setView('koko')); assert.equal(await nodes(), 0, 'Koko keho palauttaa oletuksen'); await eye('Iho');

  /* the areas: every part under the skin has its place, and in the trunk only one of the groups of an area has it */
  await by('alue'); assert.deepEqual(await top(), ['Pää', 'Kaula', 'Selkä', 'Rinta', 'Vatsa', 'Lantio', 'Kädet', 'Jalat']);
  const holes = await page.evaluate(async () => {
    const {AREAS, KINDS, covering, sort} = await import('./alueet.js'), P = atlas.P.filter(p => p.m), Z = sort(P, p => ({z0:p.rbox.min.y*100, z1:p.rbox.max.y*100, r:p.r})), bad = [], kinds = KINDS.flatMap(k => k[2]), parts = a => Z.get(a.k).parts;
    const down = a => {if (!a.osat) {if (a.lajit) for (const p of parts(a)) if (!kinds.includes(p.s)) bad.push(`${a.n}: ${p.n} ei ole missään lajissa`); return;} const n = new Map(); for (const o of a.osat) for (const p of parts(o)) n.set(p, (n.get(p) || 0) + 1);
      for (const p of parts(a)) if (!n.has(p)) bad.push(`${a.n}: ${p.n} ei ole missään ryhmässä`); for (const [p, i] of n) {if (!Z.get(a.k).set.has(p)) bad.push(`${a.n}: ${p.n} ei kuulu alueelle`); if (i > 1 && a.has) bad.push(`${a.n}: ${p.n} on ${i} ryhmässä`);} a.osat.forEach(down);};
    AREAS.forEach(down); for (const z of Z.values()) if (z.raja) for (const p of z.parts) if (p.e !== 'R' && (p.rbox.max.y*100 < z.raja[0] + 14 || p.rbox.min.y*100 > z.raja[1] - 14)) bad.push(`${z.n}: ${p.n} jää kokonaan rajan ulkopuolelle`); const all = new Set(AREAS.flatMap(parts)); for (const p of P) if (all.has(p) === covering(p)) bad.push(`${p.n}: ${covering(p) ? 'peittää kehon mutta on alueella' : 'ei ole millään alueella'}`); return bad;
  }); assert.deepEqual(holes, []);

  /* what is done in the areas takes the skin off, opening a row does not; undo brings both back; an area put away comes back as it was */
  await name('Kaula'); assert.equal(await st('Iho'), '2'); const was = await snap();
  await eye('Kaula'); assert.equal(await st('Iho', 'Kieliluu'), '00', 'alue on kokonaan näkyvissä ilman imusolmukkeita, joten silmä piilottaa sen heti'); await tree.locator('.alas button').first().click(); assert.equal(await snap(), was, 'kumoaminen');
  await does('Kaula', 'Korosta'); assert.equal(await st('Iho', 'Kieliluu', 'Maksa'), '021'); await tree.locator('.alas button').last().click();
  await name('Kaula'); await name('Kaula'); await does('Kaula', 'Haalea'); await does('Kaula', 'Kokonaan'); const before = await snap(); for (const a of ['Pää', 'Kädet']) {await eye(a); assert.notEqual(await snap(), before); await eye(a); assert.equal(await snap(), before, a + ': piilotus ja palautus');}

  /* the eye of a group that is partly on show brings all of it, solid; the next press puts it away. It once went round between nothing and the part that was there, and the rest stayed hidden or an outline */
  const whole = () => tree.locator('.alas button').last().click(), eyeOf = t => row(t).locator('.silma').first(), told = t => eyeOf(t).getAttribute('title');
  const legs = () => page.evaluate(async () => {const {sort} = await import('./alueet.js'), L = sort(atlas.P.filter(p => p.m), p => ({z0:p.rbox.min.y*100, z1:p.rbox.max.y*100, r:p.r})).get('alaraaja').parts.filter(p => p.s !== 'lymf'); return [...new Set(L.map(p => atlas.st(p)))].sort().join('');});
  await whole(); await name('Jalat'); await name('Polvi'); await does('Polvi', 'Vain tämä'); assert.equal(await legs(), '02'); assert.equal(await told('Jalat'), 'Näytä kokonaan');
  for (const want of ['2', '0', '2']) {await eye('Jalat'); assert.equal(await legs(), want, 'Vain tämä: Polvi, sitten Jalat-silmä');}
  await whole(); await name('Kaula'); await name('Kaula'); await does('Kaula', 'Korosta'); await eye('Reisi'); assert.equal(await legs(), '12');
  for (const want of ['2', '0', '2']) {await eye('Jalat'); assert.equal(await legs(), want, 'Korosta: Kaula, sitten Jalat-silmä');}
  /* in the picture of one area nothing is an outline: what runs on past it fades away at the edge, is not found under the pointer there and has no name there. It is whole again when it comes with another area; undo brings the edge back */
  const edged = () => page.evaluate(() => {const {core, P} = atlas, on = P.filter(p => p.m && atlas.st(p) && core.span(p)); return {n:on.length, faint:P.some(p => p.m && atlas.st(p) === 1), splenius:on.some(p => p.n === 'Kaulan ohjaslihas')};});
  await whole(); assert.equal((await edged()).n, 0); await name('Kaula'); await name('Kaula'); await does('Kaula', 'Vain tämä'); const neck = await edged(); assert.ok(neck.n > 10 && !neck.faint && neck.splenius, 'kaulan rajalla häipyvät osat: ' + JSON.stringify(neck));
  assert.deepEqual(await page.evaluate(() => {const {core, cam, P} = atlas, p = P.find(p => p.n === 'Ruokatorvi'), [lo] = core.span(p); cam.updateMatrixWorld(); const at = y => {const x = (p.box.min.x + p.box.max.x)/2, z = (p.box.min.z + p.box.max.z)/2, near = []; for (let i = -6; i <= 6; i++) {const v = cam.position.clone().set(x + i*.03, y, z).project(cam); if (core.pick(cam, (v.x + 1)/2*innerWidth, (1 - v.y)/2*innerHeight, q => q === p)) near.push(i);} return near.length > 0;}; return [at(lo + .3), at(lo - .5)];}), [true, false], 'ruokatorvi löytyy rajan sisältä muttei ulkopuolelta');
  await eye('Selkä'); assert.equal((await edged()).splenius, false, 'selän mukana tuotu lihas on kokonainen'); await tree.locator('.alas button').first().click(); assert.deepEqual(await edged(), neck, 'kumoaminen palauttaa rajan'); await whole(); assert.equal((await edged()).n, 0);
  /* a cut tooth has its layers in place of it: the group can still be put away */
  await whole(); await page.evaluate(() => atlas.setPlane('pysty')); await eye('Pää'); if (await told('Pää') !== 'Näytä') await eye('Pää'); assert.equal(await told('Pää'), 'Näytä', 'pään saa piiloon leikattunakin'); await page.evaluate(() => atlas.setPlane(null));
  /* the fat comes when it is asked for, also into a view of one area, and undo takes it away */
  await does('Kaula', 'Vain tämä'); await by('sys'); const fat = () => page.evaluate(() => atlas.P.filter(p => p.s === 'fat').map(p => atlas.st(p)).join('')); assert.match(await fat(), /^0+$/);
  await eye('Ihonalainen rasva'); assert.match(await fat(), /^2+$/, 'rasva rajattuun näkymään'); await tree.locator('.alas button').first().click(); assert.match(await fat(), /^0+$/, 'rasvan kumoaminen'); await by('alue'); await whole();

  /* the button that folds the panel away is within reach on every tab */
  const cover = () => {const r = document.getElementById('sivuun').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2); return e?.closest('button')?.id === 'sivuun' ? '' : `${e?.tagName} ${e?.id || e?.parentElement?.id} (${Math.round(r.x)}, ${Math.round(r.y)})`;};
  for (const t of ['keho', 'liike']) {await page.evaluate(t => atlas.F.go(t), t); await page.waitForFunction(`atlas.F.tab === '${t}' && !(${cover})()`, null, {timeout:20000}).catch(async () => assert.fail(`${t}: paneelin sulkunapin päällä on ${await page.evaluate(cover)}`));}
  await page.evaluate(() => {atlas.F.go('rakenne'); atlas.setView('koko');});

  /* on the way back from another tab the body stands where it was left, also with the panel folded away: the head once stayed under the top bar */
  const place = () => page.evaluate(() => {atlas.cam.updateMatrixWorld(); const b = atlas.P.find(p => p.en === 'skin').box, v = b.max.clone().add(b.min).multiplyScalar(.5), at = y => {const q = v.clone(); q.y = y; q.project(atlas.cam); return [(q.x + 1)/2*innerWidth, (1 - q.y)/2*innerHeight].map(Math.round);}; return [...at(b.max.y), ...at(b.min.y)];});
  const still = () => page.waitForFunction(() => !atlas.busy && !document.querySelector('.valitaan')), tab = async t => {await page.locator(`#modes [data-k=${t}]`).click(); await page.waitForFunction(t => atlas.F.tab === t, t); await page.waitForTimeout(300); await still();};
  /* a tab opened while the camera is still on its way: the way back ends where the camera was going, not where it was */
  const flown = () => page.waitForFunction(() => !atlas.busy, null, {timeout:30000});
  for (let i = 0; i < 5; i++) {await page.waitForTimeout(150); await page.evaluate(() => atlas.setView('polvi')); await flown(); if (await page.evaluate(() => atlas.ctl.target.y) < 7) break;} /* the way back above puts its view in place after a moment, on a slow computer later, and stops the flight to the knee */ const near = await page.evaluate(async () => {const y = atlas.ctl.target.y; atlas.setView('koko'); atlas.F.go('keho'); atlas.F.go('rakenne'); await new Promise(r => setTimeout(r, 150)); return y;}); await flown();
  const mid = await page.evaluate(() => atlas.ctl.target.y); assert.ok(near < 7 && mid > 7, `paluu kesken kameran matkan: kamera katsoo korkeudelle ${mid.toFixed(2)} (lähtö ${near.toFixed(2)}), koko keho on noin 8,2`);
  for (const folded of [false, true]) {
    if (folded) await page.locator('#sivuun').click(); await still(); const left = await place(), bar = await page.evaluate(() => document.getElementById('modes').getBoundingClientRect().bottom); assert.ok(left[1] > bar, `päälaki ${left[1]} px on yläpalkin (${bar} px) alla jo lähtiessä`);
    for (const t of ['keho', 'liike']) {await tab(t); await tab('rakenne'); const back = await place(); assert.ok(back.every((x, i) => Math.abs(x - left[i]) <= 3), `paluu välilehdeltä ${t}${folded ? ', paneeli piilossa' : ''}: keho siirtyi, päälaki ja jalat ${left} -> ${back}`);}
  }
  await page.locator('#sivuun').click();

  /* keys: undo and redo, also while the pointer has just pressed a button; in the search field the keys belong to the text */
  await page.evaluate(() => {atlas.F.go('rakenne'); atlas.setView('koko');}); await by('sys'); await eye('Lihakset'); assert.equal(await sees('Lihakset'), '0'); await page.keyboard.press('Control+z'); assert.equal(await sees('Lihakset'), '2', 'Ctrl+Z kumoaa'); await page.keyboard.press('Control+Shift+z'); assert.equal(await sees('Lihakset'), '0', 'Ctrl+Shift+Z tekee uudelleen');
  await tree.locator('input').focus(); await page.keyboard.press('Control+z'); assert.equal(await sees('Lihakset'), '0', 'hakukentässä Ctrl+Z ei koske mallia'); await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('Meta+z'); assert.equal(await sees('Lihakset'), '2', 'Cmd+Z kumoaa');
  /* the row under the mouse lights up its part on the model, and only as long as the mouse is there */
  const hot = () => page.evaluate(() => atlas.P.filter(p => p.hot > .2).map(p => p.n).join()); await tree.locator('input').fill('patella'); await row('Polvilumpio').waitFor(); await row('Polvilumpio').locator('.nimi').first().hover(); await page.waitForFunction(() => atlas.P.some(p => p.n === 'Polvilumpio' && p.hot > .2), null, {timeout:20000}).catch(() => assert.fail('luettelon rivi ei korosta osaa mallissa'));
  await page.mouse.move(700, 30); await page.waitForFunction(() => !atlas.P.some(p => p.hot > .2), null, {timeout:20000}).catch(async () => assert.fail('korostus jäi päälle: ' + await hot())); await tree.locator('input').fill('');
  /* the space bar stops and starts a movement, and does not press again the button that was pressed with the mouse */
  await page.evaluate(() => atlas.F.go('liike')); await page.locator('#t-liike button').filter({hasText:/^Kävely/}).first().click(); await page.waitForFunction(() => atlas.F.playing, null, {timeout:30000});
  await page.keyboard.press('Space'); assert.equal(await page.evaluate(() => atlas.F.playing), false, 'välilyönti pysäyttää'); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => atlas.F.playing), false, 'liike ei ala alusta'); await page.keyboard.press('Space'); assert.equal(await page.evaluate(() => atlas.F.playing), true, 'välilyönti jatkaa');
  await page.evaluate(() => {atlas.F.go('rakenne'); atlas.setView('koko');});

  /* an instruction leaves with the first thing done, a notice of a fault stays */
  const hinted = (how, t = 'koe') => page.evaluate(([t, how]) => {atlas.hint(t, how); document.getElementById('lab').click(); return !document.getElementById('hint').hidden;}, [t, how]); assert.equal(await hinted(1), false, 'ohje jäi näkyviin'); assert.equal(await hinted(), true, 'vikailmoitus hävisi'); await page.evaluate(() => atlas.hint());

  /* a phone: when all the tools do not fit, an arrow tells it, and it brings the last one */
  await page.setViewportSize({width:402, height:780}); await page.evaluate(() => {atlas.F.go('liike'); document.getElementById('sheetx').click();}); const arrow = page.locator('#tyolisaa'); await arrow.waitFor({timeout:20000}).catch(() => assert.fail('mikään ei kerro, että työkaluja on lisää'));
  await page.emulateMedia({reducedMotion:'reduce'}); /* the row moves at once: on a slow machine a smooth roll may not even have begun before the next press */ for (let i = 0; i < 4 && await arrow.isVisible(); i++) {await arrow.evaluate(e => e.click()); await page.waitForTimeout(700);}
  await arrow.waitFor({state:'hidden', timeout:20000}).catch(() => {}); /* the arrow leaves with the next picture, which a slow machine draws late */ assert.equal(await arrow.isVisible(), false, 'nuoli ei vie rivin loppuun: ' + await page.evaluate(() => {const r = document.getElementById('tyo'); return [r.scrollLeft, r.clientWidth, r.scrollWidth].join();})); await page.emulateMedia({reducedMotion:null}); assert.ok(await page.evaluate(() => {const r = [...document.querySelectorAll('#tyo>button')].filter(b => b.offsetWidth && b.id !== 'tyolisaa').pop().getBoundingClientRect(); return r.right <= innerWidth + 1;}), 'viimeinen työkalu jää ruudun ulkopuolelle');
  /* the list on a phone: the handle and a pull change its height, a pull down closes it, and choosing a part brings the body back to sight */
  await page.evaluate(() => {atlas.F.go('rakenne'); atlas.setView('koko'); document.getElementById('menu').click();}); const high = () => page.evaluate(() => Math.round(document.getElementById('layers').getBoundingClientRect().height/innerHeight*100)), grow = async (ok, m) => {let h; for (let i = 0; i < 20; i++) {await page.waitForTimeout(500); h = await high(); if (ok(h)) return;} assert.fail(`${m}: luettelon korkeus on ${h} % ruudusta`);} /* the height glides, on a slow machine slowly */, half = h => h > 50 && h < 62, full = h => h > 88;
  const pull = async dy => {const b = await page.locator('#puu .kahva').boundingBox(), x = b.x + b.width/2, y = b.y + 8; await page.mouse.move(x, y); await page.mouse.down(); for (let i = 1; i <= 8; i++) {await page.mouse.move(x, y + dy*i/8); await page.waitForTimeout(30);} await page.waitForTimeout(150); await page.mouse.move(x, y + dy + 1); await page.mouse.up();};
  await grow(half, 'avattaessa'); await pull(-300); await grow(full, 'ylös vedettynä'); await page.locator('#puu .kahva').click(); await grow(half, 'kahvasta painettuna'); await tree.locator('input').focus(); await grow(full, 'haettaessa'); await tree.locator('input').fill('reisiluu'); await name('Reisiluu'); await grow(half, 'osan valinnan jälkeen');
  await pull(330); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => document.body.classList.contains('sheet')), false, 'alas vetäminen sulkee luettelon'); await tree.locator('input').evaluate(e => {e.value = ''; e.dispatchEvent(new Event('input'));});
  await page.setViewportSize({width:1280, height:760}); await page.evaluate(() => atlas.setView('koko'));

  /* a part chosen by its name stands in its own place. What covers it turns pale and comes back when the card is closed; a part in plain sight needs none of that. The list and undo know nothing of it */
  const pale = () => page.evaluate(() => atlas.P.filter(p => p.s === 'muscle' && atlas.st(p) === 1).length), none = await pale(); await page.evaluate(() => atlas.choosePart(atlas.P.find(p => p.n === 'Munuainen' && p.m))); assert.ok(await pale() > 100, 'peitossa oleva osa ei tule esiin'); assert.equal(await sees('Lihakset'), '2'); assert.equal(await page.evaluate(() => document.getElementById('ex').value), '0', 'osa on paikallaan, ei räjäytettynä');
  await page.evaluate(() => atlas.select(null)); assert.equal(await pale(), none, 'keho ei palannut'); await page.evaluate(() => atlas.choosePart(atlas.P.find(p => /^Iso rintalihas/.test(p.n) && p.m))); assert.equal(await pale(), none, 'näkyvä osa haalensi kehon turhaan');
  await page.evaluate(() => atlas.F.go('liike')); await page.locator('#q').fill('munuainen'); await page.locator('#hits button').first().click(); await page.waitForFunction(() => atlas.F.tab === 'rakenne' && atlas.esiin?.n === 'Munuainen', null, {timeout:20000}).catch(() => assert.fail('haku Liikkeestä ei tuo osaa esiin paikallaan')); await page.evaluate(() => atlas.setView('koko')); assert.equal(await pale(), none, 'Koko keho ei palauttanut kehoa');

  /* undo beside the model, and the keys of the chosen part */
  const gone = () => page.evaluate(() => atlas.hidden.size), till = async (f, want, m) => {let v; for (let i = 0; i < 40; i++) {if ((v = await f()) === want) return; await page.waitForTimeout(250);} assert.equal(v, want, m);} /* a press of a button is carried out a moment later */, remain = (n, m) => till(gone, n, m), side = page.locator('#piilot .askel button'); await page.evaluate(() => {atlas.setView('koko'); atlas.choosePart(atlas.P.find(p => /^Iso rintalihas/.test(p.n) && p.m)); document.activeElement.blur();}); const had = await gone();
  await page.keyboard.press('Backspace'); await remain(had + 1, 'askelpalautin ei piilota valittua osaa'); await side.nth(0).click(); await remain(had, 'kumoa mallin vieressä'); await side.nth(1).click(); await remain(had + 1, 'tee uudelleen mallin vieressä'); await side.nth(0).click();
  await page.evaluate(() => {atlas.choosePart(atlas.P.find(p => /^Iso rintalihas/.test(p.n) && p.m)); document.activeElement.blur();}); await page.keyboard.press('Control+i'); assert.equal(await page.evaluate(() => atlas.P.filter(p => p.m && atlas.st(p) === 2).length), 1, 'Ctrl+I ei eristä'); await page.evaluate(() => atlas.setView('koko'));

  /* the slider peels the body: each stop shows its own layers, one pull is one step of undo, and the slider follows what is chosen elsewhere */
  const stop = () => page.evaluate(() => [document.getElementById('kuoris').value, document.getElementById('kuorin').textContent].join()), to = (v, end = true) => page.locator('#kuoris').evaluate((e, [v, end]) => {e.value = v; e.dispatchEvent(new Event('input', {bubbles:true})); if (end) e.dispatchEvent(new Event('change', {bubbles:true}));}, [v, end]), on = () => page.evaluate(() => ['skin', 'fat', 'muscle', 'digest', 'bone'].map(s => Math.max(...atlas.P.filter(p => p.m && p.s === s && !atlas.hidden.has(p.k)).map(p => atlas.st(p)))).join(''));
  assert.equal(await stop(), '3,Lihakset'); for (const [v, w] of [[0, '20222'], [1, '12222'], [3, '10222'], [4, '10122'], [5, '10022'], [7, '10002']]) {await to(v); assert.equal(await on(), w, 'kuori ' + v);} await to(3); for (const v of [4, 5, 6]) await to(v, false); await to(7); await side.nth(0).click(); await till(stop, '3,Lihakset', 'yksi veto on yksi kumottava muutos'); await eye('Imusolmukkeet ja imutiet'); await to(5); await to(3); assert.ok(await page.evaluate(() => atlas.P.some(p => p.s === 'lymf' && atlas.st(p) === 2)), 'liuku jättää valitut imusolmukkeet'); assert.equal(await stop(), '3,Lihakset'); await eye('Imusolmukkeet ja imutiet');
  await eye('Lihakset'); await till(stop, '5,Elimet ja suonet', 'liuku seuraa luettelon silmiä'); await page.evaluate(() => atlas.setView('koko')); await page.evaluate(() => {atlas.choosePart(atlas.P.find(p => p.n === 'Sääriluu')); document.activeElement.blur();}); await page.keyboard.press('Control+i'); assert.equal(await page.locator('#kuori').isVisible(), false, 'liuku koskee vain koko kehoa'); await page.evaluate(() => atlas.setView('koko'));

  /* hiding by pressing: each part pressed goes at once, no card opens, and Esc ends it */
  await page.locator('#pois').click(); await page.locator('#hint').filter({hasText:'Napauta osaa'}).waitFor({timeout:20000}).catch(() => assert.fail('piilotus ei kerro, mitä tehdä')); await page.waitForTimeout(1500); await page.waitForFunction(() => !atlas.busy); const spotAt = await page.evaluate(() => {const on = (x, y) => atlas.core.pick(atlas.cam, x, y, p => atlas.st(p) === 2)?.p.n; for (let y = 160; y < 300; y += 10) for (let x = 600; x < 1000; x += 5) if ([-4, 0, 4].every(d => /^Iso rintalihas/.test(on(x + d, y)))) return [x, y]; return null;}); assert.ok(spotAt); const n0 = await gone();
  await page.mouse.click(...spotAt); await remain(n0 + 1, 'piilotettuja osia'); assert.equal(await page.locator('#info').isVisible(), false, 'kortti avautui'); await page.waitForTimeout(600); await page.mouse.click(...spotAt); await remain(n0 + 2, 'toinen napautus ei vie seuraavaa osaa'); await page.keyboard.press('Escape'); assert.equal(await page.locator('#pois').getAttribute('aria-pressed'), 'false'); await side.nth(0).click(); await side.nth(0).click(); await remain(n0, 'piilotusten kumoaminen');

  /* in a movement the tools for the body wait behind one button, and closing them puts the body back whole */
  await page.evaluate(() => {atlas.setPlane('etu'); atlas.setPlane(null); atlas.F.go('liike');}); await page.locator('#tyon').waitFor(); await page.locator('#bar').waitFor({state:'hidden', timeout:20000}).catch(() => assert.fail('Rakenteessa käytetty palkki jää auki Liikkeeseen')); await page.locator('#tyon').click(); await page.locator('#bar').waitFor(); await page.locator('#planes button').nth(1).click(); await page.locator('#planes button[aria-pressed=true]').nth(0).filter({hasText:'Sivulta'}).waitFor(); await page.locator('#tyon').click(); await page.locator('#bar').waitFor({state:'hidden'}); assert.equal(await page.locator('#planes button').first().getAttribute('aria-pressed'), 'true', 'leikkaus jäi päälle'); await page.evaluate(() => {atlas.F.go('rakenne'); atlas.setView('koko');});

  /* search, and the two sides of a pair */
  await tree.locator('input').fill('patella'); await name('Polvilumpio');
  for (const [b, side] of [['Vasen', 'vasen'], ['Oikea', 'oikea']]) {await does('Polvilumpio', b); await page.locator('#info .k').filter({hasText:'kehon ' + side + ' puoli'}).waitFor(); assert.equal(await page.locator('#info h2').textContent(), 'Polvilumpio');}
  await tree.locator('input').fill(''); await page.setViewportSize({width:402, height:780}); await page.locator('#menu').click(); await tree.waitFor(); await page.setViewportSize({width:1024, height:690}); await tree.waitFor();
  await page.evaluate(() => {atlas.F.go('rakenne'); atlas.setView('kallo');}); assert.equal(await page.evaluate(() => atlas.P.filter(p => p.s === 'tooth' && p.m && !p.ham).every(p => atlas.st(p) === 2) && atlas.P.some(p => p.s === 'tooth' && atlas.st(p) === 2)), true, 'kallon kuvassa on hampaat');
  /* the readout of the frame rate can be read in both looks, whatever is behind it: it was once white on white */
  const contrast = teema => page.evaluate(teema => {
    const root = document.documentElement, was = root.dataset.teema, e = document.getElementById('mittari'), hid = e.hidden; root.dataset.teema = teema; e.hidden = false;
    const c = Object.assign(document.createElement('canvas'), {width:1, height:1}).getContext('2d'), {color, backgroundColor} = getComputedStyle(e), light = (...L) => {for (const x of L) {c.fillStyle = x; c.fillRect(0, 0, 1, 1);} const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map(v => (v /= 255) <= .04045 ? v/12.92 : ((v + .055)/1.055)**2.4); return .2126*r + .7152*g + .0722*b;};
    const worst = Math.min(...['#000', '#fff'].map(back => {const [a, b] = [light(back, backgroundColor), light(back, backgroundColor, color)].sort((x, y) => x - y); return (b + .05)/(a + .05);})); root.dataset.teema = was; e.hidden = hid; return worst;
  }, teema);
  for (const t of ['vaalea', 'tumma']) {const c = await contrast(t); assert.ok(c >= 4.5, `kuvanopeuden teksti ei erotu taustastaan (${t}): kontrasti ${c.toFixed(1)}, pitäisi olla vähintään 4,5`);}

  /* injuries and diseases are off the page (VAIVAT in index.html): no tab, no search hits, no way in by an old link, no download, no word about them in the texts */
  assert.deepEqual(await page.locator('#modes button').evaluateAll(L => L.map(b => b.dataset.k)), ['rakenne', 'liike', 'keho']);
  assert.deepEqual(await page.evaluate(() => atlas.F.finds.filter(o => /vamma|sairau/i.test(o.l + o.q) || ['akne', 'melanooma', 'sydäninfarkti'].includes(o.n.toLowerCase())).map(o => o.n)), []);
  for (const h of ['vaivat', 'vaivat-akne', 'vaivat-sydaninfarkti']) {await page.evaluate(h => {location.hash = '#liike-kyykky'; location.hash = '#' + h;}, h); await page.waitForFunction(() => atlas.F.tab === 'rakenne', null, {timeout:20000}).catch(() => assert.fail(`vanha linkki #${h} ei vie Rakenteeseen`)); assert.equal(await page.locator('#note').isVisible(), false, `vanha linkki #${h} näyttää selityksen`);}
  await page.evaluate(() => {document.getElementById('tietoab').click();}); await page.locator('#tietoa-lisenssit').waitFor({state:'attached'}); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#tietoa :is(h3, p, dt, nav button, #tietoa-mika a)')].map(e => e.textContent).filter(t => /vammat|vammoja|vammojen|sairau|potilask|päivystysapu/i.test(t))), []);
  assert.deepEqual(asked.filter(u => /data\/(sairaudet|vammat|kuvat)\.json/.test(u)), []);

  assert.deepEqual(errors, []);
  console.log('Kunnossa: kerrokset, alueet, iho kokonaisuutena, piilotus ja kumoaminen, haku ja ikkunan koon vaihto');
} finally {await browser.close(); server.close();}

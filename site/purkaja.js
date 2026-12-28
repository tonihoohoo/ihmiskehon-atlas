// Runs beside the page: fetches the files of the true shapes one at a time, opens them and hands the parts over in small lots. The page answers each lot when it is on the graphics card; no more than `room` bytes wait there, so that the memory stays as small as when the page did this itself.
let at = -1 /* the file being read */, given = 0, room = 0, go = null, wish = []; // wish: the files of what the user is looking at, which go before the others
onmessage = async e => {
  const d = e.data; if (d.first) {wish = d.first; return;} if (d.done !== undefined) {given -= d.done; go?.(); return;}
  try {
    globalThis.LEIMAT = d.marks; room = d.room; const [{next, shape}, {unpack, buffers, size}, {MeshoptDecoder:D}] = await Promise.all(d.code.map(u => import(u))); await D.ready;
    for (const L = d.files, turn = f => wish.indexOf(f.g) + 1 || 99; L.length;) {const [c] = L.splice(L[0].now ? 0 : L.reduce((b, f, i) => turn(f) < turn(L[b]) ? i : b, 0), 1); at = c.g;
      const rd = (await shape(c.url, false, c.text)).getReader(); const J = c.jobs; let buf = new Uint8Array(Math.min(c.n, J.reduce((m, j) => Math.max(m, j.end - j.o), 0) + 5e5)), from = 0, have = 0, i = 0, lot = [], n = 0; // only the bytes of parts not yet opened are kept: buf starts at byte `from` of the file
      const send = async last => {const give = lot, s = n; lot = []; n = 0; given += s; postMessage({g:c.g, lot:give, size:s, last}, give.flatMap(buffers)); while (given > room) {await new Promise(r => {go = r;}); go = null;}};
      for (;;) {const {done, value} = await next(rd); if (done) break; postMessage({came:value.length}); if (have + value.length > c.n) throw Error(c.f + ' on väärän kokoinen'); if (i >= J.length) {have += value.length; continue;}
        if (have + value.length - from > buf.length) {const at = Math.min(J[i].o, have), left = buf.subarray(at - from, have - from); if (left.length + value.length <= buf.length) buf.copyWithin(0, at - from, have - from); else {const b = new Uint8Array(left.length + value.length + 5e5); b.set(left); buf = b;} from = at;} buf.set(value, have - from); have += value.length;
        while (i < J.length && J[i].end <= have) {const j = J[i++], u = unpack({...j, o:j.o - from}, D, buf, d.sc, d.lo); lot.push(u); n += size(u); if (n > 8e5) await send(false);}}
      if (have < c.n || i < J.length) throw Error(c.f + ' jäi kesken'); buf = null; await send(true);
    }
    postMessage({ready:true});
  } catch (x) {postMessage({error:String(x?.message || x), g:at});}
};
postMessage({up:true}); setInterval(() => postMessage({tick:true}), 3000); // the page notices if this stops: a phone short of memory may end a worker without a word

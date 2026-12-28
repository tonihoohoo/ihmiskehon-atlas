// node unbin.mjs <site> <out>: unpacks the shape files
import fs from 'fs';import zlib from 'zlib';const [,,S,O]=process.argv;const m=JSON.parse(fs.readFileSync(S+'/data/osat.json'));fs.mkdirSync(O+'/data',{recursive:true});fs.copyFileSync(S+'/data/osat.json',O+'/data/osat.json');
for(const c of m.chunks){const t=JSON.parse(fs.readFileSync(S+'/'+c.f.replace('.bin','.muoto.json')));fs.writeFileSync(O+'/'+c.f,zlib.gunzipSync(Buffer.from(t.data,'base64')))}

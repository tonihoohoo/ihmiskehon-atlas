// pictures of chosen parts before and after: node kuva.mjs siteA siteB out shots.json  (genital parts are never drawn)
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {execSync} from 'node:child_process';
const req=createRequire(execSync('npm root -g').toString().trim()+'/');const {chromium}=req('playwright');const [,,A,B,OUT,SH]=process.argv,shots=JSON.parse(fs.readFileSync(SH));fs.mkdirSync(OUT,{recursive:true});
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await b.newPage({viewport:{width:760,height:900}});page.on('pageerror',e=>console.log('ERR',e.message));
await page.setContent('<canvas id=c width=760 height=900></canvas>');
await page.addScriptTag({path:process.env.THREE});
for(const [tag,dir] of [['a',A],['b',B]])for(const s of shots){const D=JSON.parse(fs.readFileSync(path.join(dir,s.n+'.json')));
 await page.evaluate(([D,s])=>{const T=window.THREE;window.R??=new T.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true});const S=new T.Scene();S.background=new T.Color(0xf4f1ec);S.add(new T.HemisphereLight(0xffffff,0x776655,.55));const l=new T.DirectionalLight(0xffffff,.6);l.position.set(...s.d.map((x,i)=>x+[.5,0,.5][i]));S.add(l);
 for(const p of D){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p.v),3));g.setIndex(p.f);g.computeVertexNormals();S.add(new T.Mesh(g,new T.MeshStandardMaterial({color:p.c,roughness:.7,side:2})));}
 const h=s.h,cam=new T.OrthographicCamera(-h*76/90,h*76/90,h,-h,1,3000);cam.up.set(0,0,1);cam.position.set(...s.at.map((x,i)=>x+s.d[i]*900));cam.lookAt(...s.at);R.render(S,cam);},[D,s]);
 await page.locator('#c').screenshot({path:path.join(OUT,s.n+'_'+tag+'.jpg'),type:'jpeg',quality:85});}
await b.close();

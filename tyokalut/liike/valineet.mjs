// The hands on the ball or the box in the movements of site/data/liikkeet.json (issue 145). Arms, prop and fingers are not measured: they are fitted to the recorded movement.
// node tyokalut/liike/valineet.mjs <liikkeet.json before the fit, e.g. from git show 'f0b9d31:site/data/liikkeet.json'>; then python3 tyokalut/leima.py site
// 1. solve(): for the whole clip at once (Gauss-Newton) the seven joints of each arm and the path of the prop: the palm touches and faces it, the arm stays near the recording, a ball in the air has the acceleration of gravity and bounces at the frames in pom,
//    and it does not go into legs, trunk or head. Contact frames (Rs, Ls), release (rel) and launch speed (v, mm per frame) are read off the recorded hands.
// 2. close(): each finger bone turns until its skin touches the ball or the box. 3. pallo.pomppu are the bounces, pallo.kierto the turn in degrees (only in the air), sormet the finger angles.
import fs from 'node:fs'; import path from 'node:path'; import * as A from '../../testit/apu.mjs'; const ALKU = process.argv[2];
const L=await A.load('liike.js'),{M}=L,C=JSON.parse(fs.readFileSync(ALKU)),body=new L.Body(A.json('luusto'),A.json('lihasmalli')),ix=body.ix,D=Math.PI/180;
const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(...a),unit=a=>{const n=len(a);return a.map(v=>v/n)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clip=id=>C.klipit.find(c=>c.id===id);
const pose=(c,f)=>{const n=c.k.length,q={...body.rest};c.k.forEach((k,i)=>q[k]=c.q[f*n+i]*D/10);const s=c.r.slice(f*6,f*6+6);return {q,r:s};};
// root as on the page
const src=A.text('toiminnot.js'),a0=src.indexOf('const frameAt = '),a1=src.indexOf('return {q, root:R};};',a0);
const frameAt=new Function('clamp','body','D','M',src.slice(a0,a1)+'return {q, root:R};}; return frameAt;')((v,a,b)=>Math.max(a,Math.min(b,v)),body,D,M);
const FK=(s)=>{body.root=s.root;return body.fk(s.q);};
const names=body.g.map(g=>g.n);
// joints and palm frame
const J=n=>body.g[ix[n]].j[0].p;
const PN={};for(const s of 'LR'){const a=J('d2a'+s),e=J('d5a'+s),c=a.map((v,i)=>(v+e[i])/2),p=body.palm[s];/* normal: the palm point is 10 back, 21 out*/ const f=unit(sub(c,[s==='L'?246:-246,-115,815]));let n=unit(cross(f,unit(sub(a,e))));if(s==='R')n=n.map(v=>-v);PN[s]={c,f,n};}
const dir=(m,v)=>sub(M.pt(m,v),M.pt(m,[0,0,0]));
const ARM=['aP','aE','aR','eF','pS','wF','wD'],SIG={aP:9,aE:7,aR:10,eF:9,pS:25,wF:25,wD:10},g=9810/900;
// c: contact frames per hand; off: where on the hand the ball lies (along the fingers); roll: last frames before the release; pom: bounce frames; v: launch speed mm/frame
const SPEC={
 kuljetus:{r:120,c:{R:[[-9,-9]]},R:[1,19],pom:[25],down:{R:.75},legs:1},
 hyppyheitto:{r:120,Rs:[[4,14],[29,41]],Ls:[[29,38]],pom:[18],down:{R:[4,14,.8]},shoot:['R',33,41],rel:41,v:[60,-85,140],legs:1},
 vapaaheitto:{r:120,Rs:[[0,42]],Ls:[[0,39]],pom:[],shoot:['R',28,42],rel:42,v:[-22,-115,160],legs:1},
 layup:{r:120,Ls:[[0,10],[44,55]],Rs:[[19,27],[44,60]],pom:[14,31],down:{L:[1,10,.8],R:[20,27,.8]},shoot:['R',56,60,[.35,-.2,.9]],rel:60,v:[45,-40,100],legs:1},
 syotto:{r:37,Rs:[[0,61]],Ls:[[0,32]],pom:[],rel:61,v:[345,-85,-5],off:28,cover:24}};
SPEC.nosto={box:[300,300,236],Rs:[[48,102]],Ls:[[48,102]],lift:59,hz:30,back:70,pom:[],r:0};SPEC.nostoselka={box:[440,300,161],Rs:[[40,99]],Ls:[[40,99]],lift:51,hz:8,back:20,pom:[],r:0};
SPEC.kuljetus.Rs=[[1,19]];SPEC.kuljetus.Ls=[];SPEC.kuljetus.down={R:[4,19,.8]};
const {away}=await A.load('painauma.js');
const {P}=await A.parts(p=>p.id==='FMA7163'),S=P.find(p=>p.id==='FMA7163'&&p.w),V={};for(let i=0;i<S.v;i++){let b=0,w=0;for(let k=0;k<4;k++)if(S.w[i*8+4+k]>w){w=S.w[i*8+4+k];b=S.w[i*8+k];}const n=names[b];if(/^d\d/.test(n))(V[n]||=[]).push([S.x[i*3],S.x[i*3+1],S.x[i*3+2]]);}
// skin of the trunk, front and sides, a point about every 30 mm: the prop stays outside it
const TR=[];{const seen=new Set();for(let i=0;i<S.v;i++){const x=[S.x[i*3],S.x[i*3+1],S.x[i*3+2]];let b=0,w=0;for(let k=0;k<4;k++)if(S.w[i*8+4+k]>w){w=S.w[i*8+4+k];b=S.w[i*8+k];}if(w<200||x[1]>0||!/^(pelvis|L\d|chest)$/.test(names[b]))continue;const k=x.map(v=>Math.round(v/30)).join();if(!seen.has(k)){seen.add(k);TR.push([b,x]);}}}
const HP={};for(const s of 'LR')HP[s]=Object.keys(V).filter(n=>/^d[1-5][bc]/.test(n)&&n.endsWith(s)).flatMap(n=>V[n].filter((_,i)=>i%25===0)); // fingers of the relaxed hand, for the way to the box and back
const seg=(p,a,b)=>{const d=sub(b,a),t=Math.max(0,Math.min(1,dot(sub(p,a),d)/dot(d,d)));return len(sub(p,add(a,d,t)));};
const inR=(L,f)=>(L||[]).some(([a,b])=>f>=a&&f<=b);
function solve(id,iters=40){
 const c=clip(id),S=SPEC[id],N=c.f,hands=['L','R'].filter(s=>(S[s+'s']||[]).length),K=hands.flatMap(s=>ARM.map(k=>k+s)),nk=K.length,nb=S.box?4:3,nv=nk+nb,n=N*nv,F=[...Array(N).keys()].map(f=>frameAt(c,f)),lim=Object.fromEntries(K.map(k=>[k,body.lim(k)]));
 const at=(f)=>c.loop?(f+N)%N:f,x=new Float64Array(n),held=f=>hands.some(s=>inR(S[s+'s'],f)),end=S.rel??N,last=N;
 if(S.box)for(let f=0;f<N;f++)for(let i=0;i<4;i++)x[f*nv+nk+i]=c.laatikko.q[f*4+i];else for(let f=0;f<N;f++){const b=c.pallo.q.slice(f*3,f*3+3);const o=b[2]<-9000?[0,-3000,1500]:b;for(let i=0;i<3;i++)x[f*nv+nk+i]=o[i];}
 const x0=[...Array(N*3).keys()].map(i=>x[(i/3|0)*nv+nk+i%3]);
 if(S.rel)for(let f=S.rel+1;f<S.rel+5;f++)for(let i=0;i<3;i++)x[f*nv+nk+i]=x[S.rel*nv+nk+i]+S.v[i]*(f-S.rel);
 const Pp=(s,roll)=>{const P=PN[s];return add(add(P.c,P.f,(S.off??-8)+roll),P.n,S.box?18:13);};
 const stat=F.map(s=>{const G=FK(s),jt=(n)=>M.pt(G[ix[n]],J(n));return {tr:TR.map(([b,x])=>M.pt(G[b],x)),sg:[...'LR'].flatMap(s=>[[jt('thigh'+s),jt('shin'+s),82],[jt('shin'+s),jt('foot'+s),58],[jt('foot'+s),jt('toes'+s),45]]).concat([[M.pt(G[ix.pelvis],[0,-60,930]),M.pt(G[ix.chest],[0,-40,1350]),135],[M.pt(G[ix.head],[0,-70,1500]),M.pt(G[ix.head],[0,-75,1640]),95]])};});
 const loc=(f,y)=>{const r=[],q={...F[f].q};K.forEach((k,i)=>{const v=F[f].q[k]+y[i];q[k]=v;r.push(y[i]/D/SIG[k.slice(0,-1)]);const [a,b]=lim[k],lo=Math.min(a,F[f].q[k]),hi=Math.max(b,F[f].q[k]);r.push(Math.max(0,lo-v,v-hi)/D*2);});
  const G=FK({q,root:F[f].root}),b=[y[nk],y[nk+1],y[nk+2]],pts={};
  if(S.box){const w=y[nk+3]/1000,co=Math.cos(w),si=Math.sin(w),R=d=>[d[0]*co+d[1]*si,-d[0]*si+d[1]*co,d[2]];for(const s of hands){const on=inR(S[s+'s'],f),e=s==='L'?1:-1,m=G[ix['hand'+s]],p=R(sub(M.pt(m,Pp(s,0)),b)),nn=R(dir(m,PN[s].n));if(!on){const o={c:b,s:S.box.map(v=>v/2),yaw:w,r:0};let h=1e9;for(const v of HP[s]){const d=away(o,M.pt(m,v))[0];if(d<h)h=d;}const n=Math.min(...S[s+'s'].flat().map(k=>Math.abs(k-f)));/* close to the grip the relaxed fingers may reach in: they open there */r.push(Math.min(0,h-4+Math.max(0,6-n)*5)/3,0,0,0,0,0,0);continue;}r.push((e*p[0]-S.box[0]/2)/2,(p[1]-S.back)/12,(p[2]-S.hz)/6,nn[1]/.12,nn[2]/.12,Math.min(0,-e*nn[0])*4,0);}r.push(f<=S.lift?(b[2]-S.box[2]/2)/.3:Math.min(0,b[2]-S.box[2]/2)/3);{const o={c:b,s:S.box.map(v=>v/2),yaw:w,r:0};let m=1e9;for(const p of stat[f].tr){const d=away(o,p)[0];if(d<m)m=d;}r.push(Math.min(0,m-3)/4);}return r;}const kn=(S.pom||[]).includes(f);
  for(const s of hands){const m=G[ix['hand'+s]],on=inR(S[s+'s'],f),rl=S.shoot?.[0]===s||(id==='syotto'&&s==='R')?Math.max(0,f-(S.rel-3))*(S.r>50?22:10):0,p=M.pt(m,Pp(s,rl)),nn=dir(m,PN[s].n),d=sub(b,p),l=len(d),u=d.map(v=>v/l),cv=s==='L'&&S.cover?S.cover:0;pts[s]={p,u};
   r.push(on?(l-S.r-cv)/(cv?4:2):Math.min(0,l-S.r-12)/3);const x=cross(u,nn);for(let i=0;i<3;i++)r.push(on?x[i]/(cv?.4:.22):0);r.push(on?Math.min(0,dot(u,nn)-.4)*(cv?14:4):0);
   const dn=S.down?.[s];r.push(dn&&f>=dn[0]&&f<=dn[1]?Math.min(0,-u[2]-dn[2])*8:0);
   const sh=S.shoot;r.push(sh&&sh[0]===s&&f>=sh[1]&&f<=sh[2]?Math.min(0,dot(u,unit(sh[3]||S.v))-.8)*10:0);}
  const two=hands.length===2&&hands.every(s=>inR(S[s+'s'],f));r.push(two&&S.r>50?Math.max(0,dot(pts.L.u,pts.R.u)+.15)*6:0);r.push(two&&S.r>50?Math.min(0,pts.L.u[2]+pts.R.u[2]-.1)*5:0);
  {let m=1e9;for(const p of stat[f].tr){const d=(p[0]-b[0])**2+(p[1]-b[1])**2+(p[2]-b[2])**2;if(d<m)m=d;}r.push(Math.min(0,Math.sqrt(m)-S.r-5)/3);}
  if(S.legs)for(const [a,e,rr] of stat[f].sg)r.push(Math.min(0,seg(b,a,e)-S.r-rr)/8);
  r.push(kn?(b[2]-S.r)/.3:f>end?0:Math.min(0,b[2]-S.r)/3);if(S.rel&&f>S.rel+4)for(let i=0;i<3;i++)r.push((b[i]-x0[f*3+i])/500);return r;};
 // linear terms: [ [index,coef]... , const, weight ]
 const lin=[];const lo=c.loop?0:1,hi=c.loop?N:N-1;
 for(let f=lo;f<hi;f++){const a=at(f-1),e=at(f+1);for(let i=0;i<nk;i++){lin.push([[a*nv+i,1],[f*nv+i,-2],[e*nv+i,1],0,1/(1.3*D)]);}
  if((S.pom||[]).includes(f)){for(let i=0;i<2;i++)lin.push([[a*nv+nk+i,1],[f*nv+nk+i,-2],[e*nv+nk+i,1],0,1/12]);continue;}
  if(S.box){for(let i=0;i<4;i++){lin.push([[a*nv+nk+i,1],[f*nv+nk+i,-2],[e*nv+nk+i,1],0,1/(i<3?6:20)]);if(f<=S.lift)lin.push([[a*nv+nk+i,1],[f*nv+nk+i,-1],0,1/.2]);}continue;}
  const free=!held(f);if(S.rel&&f>S.rel+3)continue;for(let i=0;i<3;i++)lin.push([[a*nv+nk+i,1],[f*nv+nk+i,-2],[e*nv+nk+i,1],free&&i===2?g:0,free?1/.4:1/(id==='syotto'?(f>50?80:20):9)]);}
 if(S.rel)for(let i=0;i<3;i++)lin.push([[S.rel*nv+nk+i,-1],[(S.rel+1)*nv+nk+i,1],-S.v[i],1/6]);
 if(!c.loop)for(let i=0;i<nk;i++)for(const [a,b] of [[0,1],[N-1,N-2]])lin.push([[a*nv+i,1],[b*nv+i,-1],0,1/(3*D)]);
 const cost=x=>{let s=0;for(let f=0;f<N;f++)for(const v of loc(f,x.subarray(f*nv,f*nv+nv)))s+=v*v;for(const t of lin){let v=t[t.length-2];for(let k=0;k<t.length-2;k++)v+=x[t[k][0]]*t[k][1];v*=t.at(-1);s+=v*v;}return s;};
 let cur=cost(x),lam=1e-3;
 for(let it=0;it<iters;it++){const H=new Float64Array(n*n),B=new Float64Array(n);
  for(let f=0;f<N;f++){const y=x.slice(f*nv,f*nv+nv),r0=loc(f,y),Jc=[];for(let i=0;i<nv;i++){const h=i<nk?1e-5:1e-2,z=y.slice();z[i]+=h;Jc.push(loc(f,z).map((v,k)=>(v-r0[k])/h));}
   for(let i=0;i<nv;i++){let s=0;for(let k=0;k<r0.length;k++)s+=Jc[i][k]*r0[k];B[f*nv+i]-=s;for(let j=0;j<=i;j++){let s=0;for(let k=0;k<r0.length;k++)s+=Jc[i][k]*Jc[j][k];H[(f*nv+i)*n+f*nv+j]+=s;}}}
  for(const t of lin){const w=t.at(-1),m=t.length-2;let v=t[m];for(let k=0;k<m;k++)v+=x[t[k][0]]*t[k][1];for(let a=0;a<m;a++){B[t[a][0]]-=w*w*v*t[a][1];for(let b=0;b<m;b++)if(t[b][0]<=t[a][0])H[t[a][0]*n+t[b][0]]+=w*w*t[a][1]*t[b][1];}}
  let ok=false;const old=cur;for(let tr=0;tr<6&&!ok;tr++){const A=H.slice(),b=B.slice(),bw=c.loop?n:3*nv;for(let i=0;i<n;i++)A[i*n+i]*=1+lam,A[i*n+i]+=1e-9;
   for(let j=0;j<n;j++){const a0=Math.max(0,j-bw);let s=A[j*n+j];for(let k=a0;k<j;k++)s-=A[j*n+k]**2;const d=Math.sqrt(s);A[j*n+j]=d;for(let i=j+1;i<Math.min(n,j+bw);i++){let s=A[i*n+j];for(let k=Math.max(a0,i-bw);k<j;k++)s-=A[i*n+k]*A[j*n+k];A[i*n+j]=s/d;}}
   for(let i=0;i<n;i++){let s=b[i];for(let k=Math.max(0,i-bw);k<i;k++)s-=A[i*n+k]*b[k];b[i]=s/A[i*n+i];}for(let i=n-1;i>=0;i--){let s=b[i];for(let k=i+1;k<Math.min(n,i+bw);k++)s-=A[k*n+i]*b[k];b[i]=s/A[i*n+i];}
   const x2=x.map((v,i)=>v+b[i]),e=cost(x2);if(e<cur){x.set(x2);cur=e;lam=Math.max(1e-7,lam/5);ok=true;}else lam=Math.max(lam,1e-6)*8;}
  if(!ok||old-cur<1e-4*old)break;}
 const out={K,q:[],b:[]};
 if(S.rel){const o=S.rel+2,B=f=>[0,1,2].map(i=>x[f*nv+nk+i]),p=B(o),v=B(o+1).map((a,i)=>a-B(o-1)[i]).map(a=>a/2);out.pom=[];let q=p.slice(),w=v.slice();w[2]-=0;for(let f=o+1;f<N;f++){q=[q[0]+w[0],q[1]+w[1],q[2]+w[2]-g/2];w[2]-=g;if(q[2]<S.r){q[2]=S.r;w=[w[0]*.8,w[1]*.8,-w[2]*(S.r<50?.45:.75)];out.pom.push(f);}for(let i=0;i<3;i++)x[f*nv+nk+i]=q[i];}}for(let f=0;f<N;f++){out.q.push(K.map((k,i)=>(F[f].q[k]+x[f*nv+i])/D));out.b.push([...x.slice(f*nv+nk,f*nv+nv)]);}return out;}
for(const n in V)V[n]=V[n].filter((_,i)=>i%2===0);
const F1={a:[-22,85],b:[-12,95],c:[-8,60]},TH={a:[45,-40],b:[15,-45],c:[10,-60]};
const mul=M.mul,rot=(g,a)=>M.rot(g.j[0].a,a,g.j[0].p);
function close(G,s,box){ // angles of the 15 finger bones, degrees
 const out={};for(let d=1;d<6;d++){let m=G[ix['hand'+s]];for(const p of 'abc'){const n='d'+d+p+s,g=body.g[ix[n]],[lo,hi]=(d===1?TH:F1)[p],gap=a=>{const t=mul(m,rot(g,a*D));let q=1e9;for(const v of V[n]){const h=away(box,M.pt(t,v))[0];if(h<q)q=h;}return q;};
   // from the open end towards the closed end: the first angle at which the skin touches
   let a=null,was=gap(lo),st=(hi-lo)/24;if(was<-1)a=lo;else for(let i=1;i<=24;i++){const x=lo+st*i,h=gap(x);if(h<-1){let u=x-st,w=x;for(let k=0;k<7;k++){const z=(u+w)/2;if(gap(z)<-1)w=z;else u=z;}a=u;break;}}
   if(a===null)a=d===1?0:p==='a'?12:p==='b'?22:10;
   out[n]=a;m=mul(m,rot(g,a*D));}}return out;}
const HUOM={pallo:'Käsien ote, sormet ja pallon rata ovat havainnollistus: ne on sovitettu mitattuun liikkeeseen niin, että kädet koskevat palloon ja lento noudattaa painovoimaa. Käsien asentoa on siksi muutettu hieman.',laatikko:'Laatikko ja ote ovat havainnollistus: ne on sovitettu mitattuun liikkeeseen, ja käsien asentoa on siksi muutettu hieman.'};
for(const id of Object.keys(SPEC)){const c=clip(id),sp=SPEC[id],R=solve(id),n=c.k.length,N=c.f;
 for(let f=0;f<N;f++)R.K.forEach((k,i)=>{const j=c.k.indexOf(k);if(j<0)throw Error(k);c.q[f*n+j]=Math.round(R.q[f][i]*10);});
 const inn=(L,f)=>(L||[]).some(([a,b])=>f>=a&&f<=b),hands=['L','R'].filter(s=>(sp[s+'s']||[]).length),K=hands.flatMap(s=>[1,2,3,4,5].flatMap(d=>[...'abc'].map(p=>'d'+d+p+s))),q=Array.from({length:N},()=>ones());function ones(){return new Array(K.length).fill(0);}
  const boxAt=(f,s)=>sp.box?{c:R.b[f].slice(0,3),s:sp.box.map(v=>v/2),yaw:R.b[f][3]/1000,r:0}:{c:R.b[f],s:[0,0,0],yaw:0,r:sp.r+(s==='L'&&sp.cover?sp.cover:0)};
 for(const s of hands){const w=[],ang=[];for(let f=0;f<N;f++){if(inn(sp[s+'s'],f))ang[f]=close(FK(frameAt(c,f)),s,boxAt(f,s));}
  const RAMP=4;for(let f=0;f<N;f++){let best=null,bd=99;for(let d=-RAMP;d<=RAMP;d++){let g=f+d;if(c.loop)g=(g+N)%N;if(ang[g]&&Math.abs(d)<bd){bd=Math.abs(d);best=ang[g];}}const u=best?1-bd/(RAMP+1):0,t=u*u*(3-2*u);K.forEach((k,i)=>{if(k.endsWith(s)&&best)q[f][i]=best[k]*t;});}}
 for(let r=0;r<2;r++){const o=q.map(v=>v.slice());for(let f=0;f<N;f++){const a=c.loop?(f-1+N)%N:Math.max(0,f-1),b=c.loop?(f+1)%N:Math.min(N-1,f+1);K.forEach((_,i)=>{q[f][i]=(o[a][i]+2*o[f][i]+o[b][i])/4;});}}
 // fingers that would reach into the prop open until they do not; the opening starts a little before and fades after
 for(const s of hands)for(let d=1;d<6;d++){const I=[...'abc'].map(p=>K.indexOf('d'+d+p+s)),lo=[...'abc'].map(p=>d===1?TH[p][0]:p==='a'?-29:F1[p][0]),need=[],G=[];
  const deep=(f,t)=>{const o=boxAt(f,s);let m=G[f][ix['hand'+s]],h=1e9;I.forEach((i,k)=>{const n=K[i];m=mul(m,rot(body.g[ix[n]],(q[f][i]+(lo[k]-q[f][i])*t)*D));for(const v of V[n]){const e=away(o,M.pt(m,v))[0];if(e<h)h=e;}});return h;};
  for(let f=0;f<N;f++){G[f]=FK(frameAt(c,f));let a=0;if(deep(f,0)<-4){let u=0;a=1;for(let k=0;k<6;k++){const y=(u+a)/2;if(deep(f,y)<-4)u=y;else a=y;}}need.push(sp.r===37&&f>=sp.rel&&f<sp.rel+3?Math.max(a,.6):a);}// the small ball leaves over the fingertips between two frames
  const at=f=>c.loop?(f+N)%N:Math.max(0,Math.min(N-1,f)),big=need.map((_,f)=>Math.max(need[at(f-1)],need[f],need[at(f+1)])),t=big.map((_,f)=>Math.max(need[f],(big[at(f-1)]+2*big[f]+big[at(f+1)])/4));
  for(let f=0;f<N;f++)I.forEach((i,k)=>{q[f][i]+=(lo[k]-q[f][i])*t[f];});}
 c.sormet={k:K,q:q.flat().map(v=>Math.round(v))};
 if(sp.box)c.laatikko={s:sp.box,q:R.b.flat().map(v=>Math.round(v))};
 else{const pom=[...(sp.pom||[]),...(R.pom||[])];/* the ball turns only in the air */let a=0;const kierto=[];for(let f=0;f<N;f++){const held=hands.some(s=>inn(sp[s+'s'],f));if(!held)a+=sp.rel&&f>sp.rel?12:-6;kierto.push(a);}
  if(c.loop){const e=kierto.at(-1);/* the seams look the same after a quarter turn, so the loop closes */for(let f=0;f<N;f++)kierto[f]=Math.round(kierto[f]*Math.abs(90/e));}
  c.pallo={r:c.pallo.r,laji:c.pallo.laji,q:R.b.flat().map(v=>Math.round(v)),pomppu:pom,kierto};}
 c.huom=HUOM[sp.box?'laatikko':'pallo'];console.log(id,'ok',JSON.stringify(c.sormet).length);}
{const c=clip('potku'),p=[-505,-1026,110],v=[154,-538,60],f=35,q=[],pom=[f];let a=p.slice(),w=v.slice(),roll=0;for(let i=0;i<c.f;i++){if(i>f){a=[a[0]+w[0],a[1]+w[1],roll?110:a[2]+w[2]-5.45];if(!roll)w[2]-=10.9;if(a[2]<110){a[2]=110;pom.push(i);w=[w[0]*.8,w[1]*.8,w[2]<-30?-w[2]*.6:0];if(!w[2]){roll=1;}}}q.push(...a.map(Math.round));}c.pallo={r:110,laji:'jalka',q,pomppu:pom,kierto:Array.from({length:c.f},(_,i)=>i>f?(i-f)*14:0)};}
fs.writeFileSync(path.join(A.SITE,'data','liikkeet.json'),JSON.stringify(C));

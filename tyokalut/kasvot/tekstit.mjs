// [file, old text, new text, how many times it is there]
export const TEKSTIT = [
 [
  "ydin.js",
  "export const NOR = `",
  "/* The eye by measures: its own frame (outwards, up, forwards, mm from the middle of the globe), edges of the lids for t from the inner corner 0 to the outer 1, front of the globe and cornea. The same curves shaped the lids of the skin. */\nconst EYEG = `vec3 eyeL(vec3 q){return q.x>0.?vec3(q.x-27.85,q.y-1527.6,q.z-157.8):vec3(-29.5-q.x,q.y-1527.4,q.z-157.5);}\nfloat eyeT(float s){return clamp((s+13.6)/26.8,0.,1.);}\nfloat lidU(float t){return -2.2+2.5*t+4.80*pow(max(sin(3.14159*pow(t,.92)),0.),.80);}\nfloat lidD(float t){return -2.2+2.5*t-4.50*pow(max(sin(3.14159*pow(t,1.12)),0.),.86);}\nfloat eyeZ(vec2 e){float r=length(e);return r<5.9?5.105+sqrt(67.160-r*r):sqrt(151.29-min(r,10.6)*min(r,10.6))-max(r-10.6,0.)*.85;}\n`, BLINK = `if(uLev.z>0.&&t6.x>9.5&&q.z>157.&&q.y>1522.&&q.y<1541.&&abs(abs(q.x)-28.7)<15.){ // blink: the upper lid slides over the globe down to the lower one, the skin above it stretches\n    vec3 e=eyeL(q);float t=eyeT(e.x),a=lidU(t),b=lidD(t),u=smoothstep(-.30,-.05,e.z-eyeZ(e.xy))*smoothstep(-.25,.25,e.y-.5*(a+b))*(1.-smoothstep(a+1.6,max(a+6.,12.9),e.y)),h=clamp(e.z-eyeZ(e.xy),0.,2.1),d=(a-b)*u*uLev.z,g=eyeZ(vec2(e.x,e.y-d))+h-e.z;d+=.55*h*u*uLev.z*smoothstep(-13.,-9.,e.x)*smoothstep(13.,9.,e.x);p.y-=d;p.z+=mix(max(g,0.),g,smoothstep(.75,1.,u)*smoothstep(-8.,-5.,e.x))*smoothstep(0.,.3,u*uLev.z);\n  }`;\nexport const NOR = `",
  1
 ],
 [
  "ydin.js",
  "  if(uLev.z>0.&&t6.x>9.5&&q.z>158.&&q.y>1524.&&q.y<1543.){ // blink: the upper lid slides down to the lower one, the skin above it stretches\n    float x=(abs(q.x)-(q.x>0.?28.8:31.))/10.;float gap=x*x<1.?6.5*pow(1.-x*x,.6):0.;p.y-=uLev.z*gap*smoothstep(1527.6,1529.,q.y)*(1.-smoothstep(1532.,1542.5,q.y))*smoothstep(158.,166.,q.z);\n  }",
  "  ${BLINK}",
  2
 ],
 [
  "ydin.js",
  "uniform float uCut;uniform vec4 uSat; // bike",
  "uniform float uCut;${EYEG}uniform vec4 uSat; // bike",
  1
 ],
 [
  "ydin.js",
  "uniform float uHou;uniform vec2 uGl;${HOU}centroid varying",
  "uniform float uHou;uniform vec2 uGl;${HOU}${EYEG}centroid varying",
  1
 ],
 [
  "ydin.js",
  "float ed=distance(a,vec3(28.6,1527.6,157.));float up=smoothstep(1525.,1530.,a.y);cA=mix(cA,vec3(.09,.055,.045),(1.-smoothstep(13.1,14.6,ed+(n1-.5)*.8))*(uKal.w>0.?.22+.10*up:.30+.6*up));}",
  "if(abs(a.x-28.7)<17.&&abs(a.y-1527.5)<9.&&a.z>157.){vec3 e=eyeL(vRest);float t=eyeT(e.x),du=e.y-lidU(t),o=max(du,lidD(t)-e.y)+max(abs(e.x+.2)-13.4,0.)*.8,up=step(-1.,du),ins=length(e)-12.3,w=1.-smoothstep(.35,1.05,o+(n1-.5)*.12),q=e.x<-6.5?w:1.-smoothstep(.25,1.5,ins); // o: mm outside the opening, ins: how far from the globe\n              float ro=smoothstep(1.2,1.9,ins)*(1.-smoothstep(1.0,2.2,o))*smoothstep(.10,.22,t)*smoothstep(1.02,.9,t);cA=mix(cA,cA*vec3(.42,.33,.30),ro*(uKal.w>0.?.12:.20+.42*up)); // roots of the lashes\n              cA=mix(cA,cA*vec3(1.04,.74,.70),(1.-smoothstep(.6,2.6,o))*.55);cA=mix(cA,vec3(.60,.27,.215),w*.62);cA=mix(cA,vec3(.62,.215,.175),q*w*.75);rgh-=.20*w+.22*q*w;gh*=1.-.85*w;\n              rgh-=.25*(1.-smoothstep(.0,.35,ins))*(1.-up);cA=mix(cA,vec3(.80,.62,.56),(1.-smoothstep(.05,.40,ins))*(1.-up)*w*.45);}} // the line of tears lies on the lower lid\n          ",
  1
 ],
 [
  "ydin.js",
  "vec4 t3=PF(3),t4=PF(4);vec2 d=vRest.xy-t4.xy;float r=length(d)/t3.w;vec2 u=d/max(length(d),1e-3);float f1=vn(vec3(u*11.,r*1.6)),f2=vn(vec3(u*26.,r*2.5+4.)),f=f1*.6+f2*.4;\n            cA=mix(vec3(.055,.10,.13),vec3(.30,.42,.46),smoothstep(.25,.8,f));cA=mix(cA,vec3(.36,.22,.09)*(.5+f),(1.-smoothstep(.42,.68,r+(f1-.5)*.25))*.75);cA*=1.-.8*smoothstep(.82,1.,r);cA*=smoothstep(.34,.39,r);gh=vec3(0.);} // iris: radial fibres, amber collarette, limbal ring, pupil",
  "vec3 e=eyeL(vRest);float r=length(e.xy);vec2 u=e.xy/max(r,1e-3);float w=(vn(vec3(e.xy*1.1,3.))-.5),f1=vn(vec3(u*9.+w*.9,r*.55)),f2=vn(vec3(u*24.+w*1.6,r*.9+4.)),f3=vn(vec3(u*52.,r*1.6+8.)),nr=fade(vRest*4.),f=mix(.5,f1*.42+f2*.36+f3*.22,.35+.65*nr),co=3.05+(vn(vec3(u*4.5,2.))-.5)*.95,in1=1.-smoothstep(-.18,.30,r-co); // co: the collarette, a wavy ring round the pupil\n            cA=mix(vec3(.060,.088,.098),vec3(.215,.262,.262),smoothstep(.28,.74,f));cA=mix(cA,vec3(.185,.125,.062)*(.55+.9*f),in1*.80);cA=mix(cA,vec3(.20,.165,.115)*(.6+.8*f),(1.-in1)*.45*(1.-smoothstep(3.1,5.0,r+w*1.6)));\n            cA=mix(cA,vec3(.34,.32,.27),exp(-pow((r-co-.10)/.20,2.))*(.22+.38*f1));float cr=smoothstep(.66,.80,vn(vec3(u*7.5,r*1.15+20.)))*smoothstep(3.2,3.6,r)*(1.-smoothstep(4.6,5.1,r));cA*=1.-.42*cr*nr;cA*=1.-.14*nr*smoothstep(.6,1.,cos(r*7.5+w*5.))*smoothstep(3.9,4.4,r)*(1.-smoothstep(5.1,5.4,r));\n            cA=mix(cA,vec3(.030,.036,.040),smoothstep(4.75,5.85,r+w*.5)*.86);cA=mix(cA,vec3(.022,.013,.009),1.-smoothstep(1.86,2.12,r+(f3-.5)*.16));\n            float t=eyeT(e.x);cA*=mix(mix(.30,1.,smoothstep(-.3,3.0,lidU(t)-(lidU(t)-lidD(t))*uLid-e.y)),1.,1.-uGrp);gh=vec3(0.);} // iris: fine radial fibres, crypts, contraction rings, a soft dark ring at the limbus, the shade of the upper lid",
  1
 ],
 [
  "ydin.js",
  "vec4 t4=PF(4);float r=length(vRest.xy-t4.xy);float v=line(vn(vRest*.9+vn(vRest*1.7)*.8),.03);cA=mix(cA,vec3(.62,.16,.12),v*smoothstep(7.,11.,r)*.42);cA*=mix(vec3(.62,.60,.62),vec3(1.),smoothstep(5.6,7.2,r));gh*=0.;} // white of the eye",
  "vec3 e=eyeL(vRest);float r=length(e.xy),b=atan(e.y,abs(e.x)),w=vn(vRest*.75)-.5,w2=vn(vRest*2.1+7.)-.5,sd=sign(e.x)*sign(vRest.x)*5.,px=length(fwidth(vRest)),fr=step(0.,e.z);\n            float v1=smoothstep(.055+px*.25,.0,abs(vn(vec3(b*5.2+w*1.7+w2*.35,r*.13,sd))-.5))*smoothstep(.40,.62,vn(vec3(b*3.,r*.3,sd+9.))),v2=smoothstep(.05+px*.3,.0,abs(vn(vec3(b*11.+w*2.6+w2*.8,r*.22,sd+20.))-.5))*smoothstep(.45,.65,vn(vRest*.5+30.));\n            float far=smoothstep(6.6,11.5,r);cA=mix(cA,vec3(.80,.70,.60),.30);cA=mix(cA,vec3(.72,.40,.32),far*far*.30*fr);cA=mix(cA,vec3(.52,.10,.075),(v1*.62*smoothstep(6.8,10.5,r)+v2*.40*smoothstep(7.5,11.,r))*(1.-smoothstep(.12,.5,px))*fr); // white of the eye: warm, small vessels run from the corners towards the cornea\n            cA*=mix(vec3(.30,.33,.36),vec3(1.),mix(1.,smoothstep(5.75,6.75,r+w*.35),fr));float t=eyeT(e.x),hu=lidU(t)-(lidU(t)-lidD(t))*uLid,o=min(hu-e.y,(e.y-lidD(t))*1.8);cA*=mix(1.,mix(.42,1.,smoothstep(-.4,2.6,o)),uGrp*fr);gh*=0.;}",
  1
 ],
 [
  "ydin.js",
  "uniform vec4 uKal,uPl,uTau,uFx,uFlow;\n#ifdef RAUHA\n#define t5 PF(5)",
  "uniform vec4 uKal,uPl,uTau,uFx,uFlow;uniform vec4 uLev;\n#define uLid uLev.z\n#ifdef RAUHA\n#define t5 PF(5)",
  1
 ],
 [
  "ydin.js",
  "a=pow(f,4.)*.5+.02;vec3 H=normalize(L+V);",
  "a=pow(f,4.)*.20+.012;vec3 H=normalize(L+V);",
  1
 ],
 [
  "ydin.js",
  "float w=(1.-smoothstep(.07,.11,gx))*(1.-smoothstep(.09,.14,gy));c=mix(c,vec3(1.6),w);a=max(a*.6,w*.85);} // window reflected in the wet cornea",
  "float w=(1.-smoothstep(.045,.105,gx))*(1.-smoothstep(.055,.135,gy)),t=eyeT(eyeL(vRest).x);w=max(w,exp(-gy*gy*22.)*.10);w*=smoothstep(-.1,.7,lidU(t)-eyeL(vRest).y);float sd=smoothstep(.45,.95,1.-abs(dot(V,normalize(mat3(viewMatrix)*vec3(0.,0.,1.)))));c=mix(vec3(.30,.37,.38),vec3(.78,.86,.88),smoothstep(.75,1.,f));a=max(a*.6,sd*(.34+.40*smoothstep(.80,1.,f)));c=mix(c,vec3(1.6),w);a=max(a,w*.80);} // window reflected in the wet cornea; from the side the dome bends the colour of the iris into itself",
  1
 ],
 [
  "ydin.js",
  "if(PF(8).y>13.5&&PF(6).y<30.)discard;",
  "if(PF(8).y>13.5&&PF(6).y<30.&&abs(PF(8).y-15.)>.5)discard;",
  1
 ],
 [
  "atlas.js",
  "[/^Kovakalvo \\(silmä/,'#e8e2d8','#d9cfc2'],",
  "[/^Kovakalvo \\(silmä/,'#e8e2d8','#d9cfc2'],[/^lacrimal caruncle/,'#d08a7c','#b96a5e'],[/^semilunar fold/,'#dba497','#c98378'],",
  1
 ],
 [
  "atlas.js",
  "/^(Sarveis|Kovakalvo \\(s)/.test(p.n) ? .22",
  "/^(Sarveis|Kovakalvo \\(s|Puolikuupoimu)/.test(p.n) ? .22",
  1
 ],
 [
  "atlas.js",
  "/^(Värikalvo|Kovakalvo \\(s|Sarveiskalvo|Mykiö|Huulet)/",
  "/^(Värikalvo|Kovakalvo \\(s|Sarveiskalvo|Mykiö|Kyynelnysty|Puolikuupoimu|Huulet)/",
  1
 ],
 [
  "toiminnot.js",
  "/^(Kovakalvo|Sarveiskalvo|Värikalvo|Mykiö)/",
  "/^(Kovakalvo|Sarveiskalvo|Värikalvo|Mykiö|Kyynelnysty|Puolikuupoimu)/",
  1
 ],
 [
  "karvat.js",
  "const yieldNow = ()",
  "/* where the lashes grow: front edge of the upper and the lower lid from the inner corner outwards, mm in the frame of the eye (EYEG in ydin.js) */\nconst LASH = [[[-12.6,.1,10.8],[-11.7,.8,10.7],[-10.7,1.5,10.2],[-9.6,2.2,10.5],[-8.3,2.8,11.5],[-6.9,3.3,12.4],[-5.4,3.8,13.2],[-4,4.1,13.9],[-2.5,4.4,14.3],[-1,4.6,14.5],[.5,4.6,14.5],[2,4.6,14.3],[3.5,4.5,13.9],[5,4.3,13.2],[6.4,4,12.4],[7.8,3.6,11.5],[9.1,3.2,10.6],[10.3,2.8,9.4],[11.4,2.3,8.1],[12.4,1.9,6.9],[13.2,1.4,6.1],[13.9,.9,5.4]],\n  [[-12.6,-3.7,10.8],[-11.7,-4.1,10.7],[-10.7,-4.7,10],[-9.6,-5.1,9.7],[-8.3,-5.5,10.6],[-6.9,-5.9,11.4],[-5.4,-6.2,12.1],[-4,-6.4,12.7],[-2.5,-6.6,13.1],[-1,-6.6,13.4],[.5,-6.5,13.4],[2,-6.4,13.3],[3.5,-6.1,13],[5,-5.7,12.5],[6.4,-5.2,11.9],[7.8,-4.6,11.2],[9,-3.9,10.4],[10.3,-3.2,9.3],[11.4,-2.5,8],[12.3,-1.8,7],[13.2,-1.1,6.2],[13.9,-0.4,5.4]]], EYE = s => s > 0 ? [27.85, 1527.6, 157.8] : [-29.5, 1527.4, 157.5];\nconst yieldNow = ()",
  1
 ],
 [
  "karvat.js",
  "if (y > 1515 && y < 1540 && X[i*3+2] > 163) hvEye.push(i);",
  "if (y > 1515 && y < 1540 && X[i*3+2] > 158 && abs(X[i*3]) < 46) hvEye.push(i);",
  1
 ],
 [
  "karvat.js",
  "const edge = []; for (let b = 17; b < 42.5; b += 1.7) {let m = -1, far = 0; for (const i of hvEye) {const x = X[i*3]*side, y = X[i*3+1], z = X[i*3+2], v = N[i*3+1]; if (x < b || x >= b + 1.7 || z < 164 || (low ? v < .6 || y > 1527 || y < 1520 : v > -.5 || y > 1532 || y < 1525)) continue; const d = hypot(x - 28.6, y - 1527.6, z - 157); if (d > far && d < 19) {far = d; m = i;}} if (m >= 0) edge.push(m);} // front edge of the lid, from the nose outwards",
  "const edge = [], c = EYE(side); for (const q of LASH[low]) {let m = -1, near = .5; for (const i of hvEye) {const d = hypot((X[i*3] - c[0])*side - q[0], X[i*3+1] - c[1] - q[1], X[i*3+2] - c[2] - q[2]); if (d < near) {near = d; m = i;}} if (m >= 0 && m !== edge[edge.length-1]) edge.push(m);} // front edge of the lid, from the nose outwards",
  1
 ],
 [
  "karvat.js",
  "for (let k = 0, m = low ? 60 : 125; k < m; k++) { // one hair after another\n      const g = x0 + (x1 - x0)*(k + .5 + (R() - .5)*.8)/m;",
  "let tip = 0, left = 0; for (let k = 0, m = low ? 62 : 128; k < m; k++) { // one hair after another, two to five lean together\n      const g = x0 + (x1 - x0)*(k + .5 + (R() - .5)*.9)/m; if (left-- <= 0) {left = 1 + (R()*4 | 0); tip = x0 + (x1 - x0)*(k + left*.5 + .5)/m;}",
  1
 ],
 [
  "karvat.js",
  "const L = (low ? 4.2 : 8)*(.82 + .26*R())*max(.35, 1 - .38*o*o + .14*o), f = (R() - .5)*.13 + .05*sin(k*1.9), b = .9 + .2*R();\n      put(1, [E[u], E[v], E[v]], [t, 1-t, 0], 1, L, .075*(.8 + .35*R()), 9, [1/3, 2/3, 1].map(w => [side*(o*.5 + f)*L*w, L*b*(low ? -.42*w + .10*w*w : -.12*w + .62*w*w), L*(.88*w - .25*w*w)]), R(), 0, 0);}",
  "const L = (low ? 3.9 : 8.4)*(.70 + .42*R())*max(.38, 1 - .30*o*o + .20*o), f = (R() - .5)*.16, b = .82 + .32*R(), lean = (tip - g)*.75;\n      put(1, [E[u], E[v], E[v]], [t, 1-t, 0], 1, L, (low ? .055 : .075)*(.75 + .45*R()), 9, [1/3, 2/3, 1].map(w => [side*((o*.52 + f)*L*w + lean*w), L*b*(low ? -.52*w + .16*w*w : -.30*w + .78*w*w), L*(.90*w - .26*w*w)]), R(), 0, 0);}",
  1
 ],
 [
  "karvat.js",
  "const an = (R() - .5)*.7 + (soft(P[0]/30, P[1]/30, P[2]/30) - .5)*1.2,",
  "const an = kind === 1 ? (R() - .5)*.42 + (soft(P[0]/12, P[1]/12, P[2]/12) - .5)*.5 : (R() - .5)*.7 + (soft(P[0]/30, P[1]/30, P[2]/30) - .5)*1.2,",
  1
 ],
 [
  "karvat.js",
  "[s, g, 0], .42, .0, 0);",
  "[s, g, 0], .34, .16, 0);",
  1
 ],
 [
  "karvat.js",
  "c=M*c;if(kind<.5)",
  "if(uLev.z>0.&&kind>.5&&kind<1.5&&q.y<1537.&&q.z>157.){vec3 e=eyeL(q);float t2=eyeT(e.x);if(e.y>.5*(lidU(t2)+lidD(t2))&&e.y<lidU(t2)+2.5)c.y*=1.-1.25*uLev.z;}c=M*c;if(kind<.5)",
  1
 ],
 [
  "testit/taso/rakenne.json",
  "\"FMA18256 Lisäkives R\":{\"keski\":1,\"ulkona\":75}",
  "\"FMA18256 Lisäkives R\":{\"keski\":1,\"ulkona\":81.67}",
  1
 ],
 [
  "testit/taso/rakenne.json",
  "\"Z0b363 Sarveiskalvo L\":{\"keski\":1,\"ulkona\":48.33}",
  "\"Z0b363 Sarveiskalvo L\":{\"keski\":1,\"ulkona\":100}",
  1
 ],
 [
  "testit/taso/rakenne.json",
  "\"Zf8e00 Sarveiskalvo R\":{\"keski\":1,\"ulkona\":46.67}",
  "\"Zf8e00 Sarveiskalvo R\":{\"keski\":1,\"ulkona\":100},\n\"kyynelnysty_L Kyynelnysty (mallinnettu) L\":{\"keski\":1,\"ulkona\":38.33},\n\"kyynelnysty_R Kyynelnysty (mallinnettu) R\":{\"keski\":1,\"ulkona\":38.33},\n\"puolikuupoimu_L Puolikuupoimu (mallinnettu) L\":{\"keski\":1,\"ulkona\":73.33},\n\"puolikuupoimu_R Puolikuupoimu (mallinnettu) R\":{\"keski\":1,\"ulkona\":73.33}",
  1
 ],
 [
  "testit/taso/rakenne.json",
  "\"Z667b6 Värikalvo L\":{\"keski\":1,\"ulkona\":55}",
  "\"Z667b6 Värikalvo L\":{\"keski\":1,\"ulkona\":75}",
  1
 ],
 [
  "testit/taso/lapi.json",
  "\"Z0b363 Sarveiskalvo L\":{\"ulos\":7.44,\"ulososa\":20.57}",
  "\"Z0b363 Sarveiskalvo L\":{\"ulos\":7.44,\"ulososa\":46.67}",
  1
 ],
 [
  "testit/taso/lapi.json",
  "\"Zf8e00 Sarveiskalvo R\":{\"ulos\":8.25,\"ulososa\":19.15}",
  "\"Zf8e00 Sarveiskalvo R\":{\"ulos\":8.25,\"ulososa\":43.33}",
  1
 ],
 [
  "testit/taso/lapi.json",
  "\"Z667b6 Värikalvo L\":{\"ulos\":7.27,\"ulososa\":28}",
  "\"Z667b6 Värikalvo L\":{\"ulos\":7.27,\"ulososa\":32}",
  1
 ],
 [
  "testit/taso/lapi.json",
  "\"Z95ad5 Värikalvo R\":{\"ulos\":8.13,\"ulososa\":19.8}",
  "\"Z95ad5 Värikalvo R\":{\"ulos\":8.13,\"ulososa\":52.67}",
  1
 ],
 [
  "testit/viat.json",
  "\"kohde\": \"(Värikalvo|Sarveiskalvo|Mykiö|Kovakalvo|Verkkokalvo|Näköhermo|liikelihakset|liikehermo|Silmähermo).*\\\\|(ulkona|keski)$\",\n   \"syy\": \"Ihossa on silmän kohdalla aukko, ja iho kiertää silmäkuopan pohjaan.\"",
  "\"kohde\": \"(Värikalvo|Sarveiskalvo|Mykiö|Kovakalvo|Verkkokalvo|Näköhermo|liikelihakset|liikehermo|Silmähermo|Kyynelnysty|Puolikuupoimu).*\\\\|(ulkona|keski)$\",\n   \"syy\": \"Silmä on auki: sarveiskalvo, värikalvo, kyynelnysty ja puolikuupoimu näkyvät luomien välistä. Iho sulkeutuu silmämunan etuosassa.\"",
  1
 ]
];

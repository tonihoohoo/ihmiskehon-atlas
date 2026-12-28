#!/usr/bin/env python3
"""huulet.py <julkaisu>: the lips are painted on the skin itself, which has their shape; the separate part "Huulet" is not drawn on top of a whole skin. All or nothing; a second run changes nothing."""
import sys, os
D = sys.argv[1]; Y, A = (os.path.join(D, f) for f in ('ydin.js', 'atlas.js')); src = {f: open(f, encoding='utf8').read() for f in (Y, A)}; new = dict(src)
if 'float lipv(' in src[Y]: print('on jo asennettu'); sys.exit(0)
def rep(f, a, b):
    n = new[f].count(a)
    if n != 1: sys.exit(f'RISTIRIITA {os.path.basename(f)}: {n} kohtaa, piti olla 1: {a[:90]!r}. Mitään ei muutettu.')
    new[f] = new[f].replace(a, b)

rep(Y, "// Creases of the hand (shape and place", r"""void lips(vec3 a,vec3 p,vec3 nr,float v,float dy,float dc,float n1,float n2,float blo,inout vec3 cA,inout vec3 gh,inout float rgh,inout float matt){ // the red of the lips with its grooves, the mouth line, and the skin round them
 float px=length(fwidth(p)),old=uAge.x,sx=sign(p.x),near=smoothstep(.40,.13,px),x=a.x/24.;
 float ri=exp(-pow((dc+.75)/.62,2.))*(1.-smoothstep(.75,1.,x))*(1.-.6*old);cA=mix(cA,cA*vec3(1.13,1.10,1.07),ri*.75); // pale ridge just outside the red
 {float d=a.x-(3.6+.10*(1488.-a.y)),w=smoothstep(1475.5,1478.,a.y)*smoothstep(1488.,1484.,a.y),e=exp(-d*d/2.6)*w;gh.x-=sx*d*e*.16;cA*=1.+.04*e-.05*exp(-a.x*a.x/5.)*w;} // edges of the philtrum
 {float d=(a.x-(18.5+(1493.-a.y)*.60+.006*(1493.-a.y)*(1493.-a.y)))*.82,w=smoothstep(1464.,1474.,a.y)*smoothstep(1500.,1490.,a.y),e=exp(-d*d/7.)*w*(.35+.65*old);gh.x+=sx*d*e*.10;cA*=mix(vec3(1.),vec3(.90,.83,.80),e*.6);} // fold from the nose to the corner of the mouth
 {float d=a.y-(1454.6+a.x*a.x*.012);cA*=mix(vec3(1.),vec3(.88,.80,.76),exp(-d*d/5.)*smoothstep(20.,8.,a.x)*.55);} // hollow under the lower lip
 if(old>.3&&v<.99){float c=p.x/(1.+.035*abs(dy)),s=sin(c*1.75+2.*vn(vec3(c*.3,dy*.05,3.))),e=exp(-s*s*9.)*smoothstep(9.,2.,-dc)*step(dc,0.)*smoothstep(24.,17.,a.x)*(dy>0.?1.:.6)*smoothstep(.3,.9,old)*near;gh.x+=e*s*1.1;cA*=1.-.16*e;} // lines that run into the red in old age
 if(v>0.){float up=smoothstep(-.4,.4,dy),wet=exp(-dy*dy/7.),c=p.x*(1.-.018*abs(dy)),h=.11; // grooves fan out from the mouth line
  c+=(vn(vec3(p.x*.30,dy*.30,up*5.+1.))-.5)*.9;vec3 q=vec3(c*1.05,dy*.20,up*7.+3.);float g0=vn(q),g1=vn(q+vec3(h,0.,0.)),f0=vn(q*vec3(2.1,2.,1.)+5.),f1=vn((q+vec3(h,0.,0.))*vec3(2.1,2.,1.)+5.),gr=smoothstep(.62,.12,g0)*.8+smoothstep(.60,.12,f0)*.45,g2=smoothstep(.62,.12,g1)*.8+smoothstep(.60,.12,f1)*.45;
  float am=near*v*(.55+.45*smoothstep(1.,.5,x))*(1.+.5*old);
  vec3 red=mix(vec3(.500,.205,.165),vec3(.405,.158,.130),up);red=mix(red,vec3(.47,.265,.215),old*.6);red*=.93+.14*blo+.06*(n2-.5);red=mix(red,red*vec3(.93,.76,.74),wet*.6);
  cA=mix(cA,red,v*.88);cA*=1.-.13*gr*am;gh*=1.-.85*v;gh.x-=(g2-gr)/(h/1.05)*.13*am;
  {float d=p.x/3.4,e=exp(-d*d-pow((a.y-1470.3)/1.7,2.))*up*v;cA*=1.+.05*e;} // tubercle
  rgh+=v*mix(.02,-.13,wet)+v*.10*gr;matt=mix(matt,mix(.80,.35,wet),v);}
 float dl=dy<0.?dy*.7:max(dy-.6,0.),ln=exp(-pow(dl/max(.42,px*.8),2.))*(1.-smoothstep(.90,1.04,x))*min(1.,.5/max(px,.01)),wd=exp(-abs(dl)/1.05)*(1.-smoothstep(.92,1.10,x));ln=max(ln,smoothstep(.55,.85,abs(nr.y))*exp(-dy*dy/2.6)*(1.-smoothstep(.95,1.05,x)));ln=max(ln,smoothstep(.4,1.4,190.-.0445*a.x*a.x-.2*x*x*x*x-a.z)*exp(-dy*dy/2.)*(1.-smoothstep(.80,.92,x))); /* the ledge and the walls inside the slit */ vec3 co=a-vec3(24.2,1467.1,176.);float cn=exp(-dot(co.xy,co.xy)/7.);
 cA*=mix(vec3(1.),vec3(.40,.25,.23),min(1.,ln*.95+.30*wd));cA*=mix(vec3(1.),vec3(.74,.60,.56),cn*.55);gh*=1.-.8*ln;matt=max(matt,max(ln,.8*cn));rgh+=.30*ln;} // line where the lips meet, shade in the corners
// Creases of the hand (shape and place""")
rep(Y, "const DETAIL = `const vec3 NC", r"""// The red of the lips on the skin (right and left alike, shape measured from the lips of the model): how much of it lies here; dy: mm above the line where the lips meet, dc: mm inside the border
const LIPS = `float lipv(vec3 p,float n,out float dy,out float dc){float x=abs(p.x),u=1.-min(x*x/600.,1.);dy=p.y-(1467.65+.62*exp(-x*x/22.)-.5*smoothstep(20.,25.,x));
 float o=1.-.20*uAge.x,t=(9.1*u-2.7*exp(-x*x/10.5))*o,b=9.9*pow(u,.8)*o;dc=(dy>0.?t-dy:b+dy)+(n-.5)*.7;return smoothstep(-.35,.45,dc)*smoothstep(25.2,22.8,x)*step(165.,p.z);}`;
const DETAIL = `const vec3 NC""")
rep(Y, "(kind === 3 && !LOOKS.NAIS && !LOOKS.PLAIN ? DETAIL + '\\n' : '')", "(kind === 3 && !LOOKS.NAIS ? LIPS + '\\n' + (LOOKS.PLAIN ? '' : DETAIL + '\\n') : '')")
rep(Y, "else if(hd>0.&&vEx>-.35)face(a,vRest,nr,hd,n1,blo,cA,gh,rgh,matt);", "else if(hd>0.&&vEx>-.35){float dy=0.,dc=-9.,v=0.;bool li=a.x<38.&&a.y>1440.&&a.y<1500.&&a.z>165.;if(li)v=lipv(vRest,n1,dy,dc);face(a,vRest,nr,hd*(1.-v),n1,blo,cA,gh,rgh,matt);if(li){lips(a,vRest,nr,v,dy,dc,n1,g2.x,blo,cA,gh,rgh,matt);occ=max(occ,.75*smoothstep(-2.6,-1.4,dy)*smoothstep(1.4,.7,dy)*smoothstep(20.,14.,a.x));}}")
rep(Y, "float big=vn(vRest*.045);\n", """float big=vn(vRest*.045);
        #if KIND==9 && defined(IHO) && !defined(NAIS)
          if(abs(vRest.x)<26.&&vRest.y>1450.&&vRest.y<1480.&&vRest.z>165.){float dy,dc,v=lipv(vRest,.5,dy,dc);vec3 red=dy>0.?vec3(.405,.158,.130):vec3(.500,.205,.165),ln=mix(vec3(1.),vec3(.40,.25,.23),exp(-dy*dy/.3)*(1.-smoothstep(21.,25.,abs(vRest.x))));cA=mix(cA,red,v*.88)*ln;uB=mix(uB,red*.92,v*.88)*ln;}
        #endif
""")
rep(Y, "uHou:{value:0}", "uHou:{value:0}, uHuu:{value:-9}")
rep(Y, "uniform float uHou;uniform vec2 uGl;", "uniform float uHou,uHuu;uniform vec2 uGl;")
rep(Y, "        vec4 t0=PF(0),t1=PF(1),t2=PF(2),t8=PF(8);\n        #ifndef RAUHA", """        #if defined(CUTS) && !defined(IHO)
        if(abs(vPid-uHuu)<.5){ // the lips in a cut under a whole skin: only their cut face and the side towards the mouth, for their front goes through the skin
          vec3 e=cameraPosition-vW,wn=cross(dFdx(vW),dFdy(vW)),rn=cross(dFdx(vRest),dFdy(vRest));if(gl_FrontFacing?rn.z*dot(wn,e)>0.:dot(cameraPosition,uPl.xyz)<uPl.w)discard;}
        #endif
        vec4 t0=PF(0),t1=PF(1),t2=PF(2),t8=PF(8);
        #ifndef RAUHA""")
# ---- the separate part of the lips goes through the skin by 1–3 mm: on a whole skin only the skin's own lips are drawn
rep(Y, "const Z = this.Z ||= new Float64Array(this.P.length); for (let pi", "const Sk = this.P.find(p => p.en === 'skin'), skinned = !!Sk?.m && st(Sk) === 2, pl = U.uPl.value, kept = skinned && !!cut && U.uCut.value < 1.5 && pl.x*cam.position.x + pl.y*cam.position.y + pl.z*cam.position.z < pl.w + .02 /* the camera is on the side that is left: the cut face is not seen */, whole = skinned && (!cut || kept); U.uHuu.value = -9;\n    const Z = this.Z ||= new Float64Array(this.P.length); for (let pi")
rep(Y, "if (!p.m || skip?.has(p.k)) continue; if ((p.en ===", "if (!p.m || skip?.has(p.k)) continue; if (kept && p.id.startsWith('hammas_') && p.hot < .45 && p.off.distanceToSquared(Sk.off) < 1e-4) continue; /* teeth would show in the slit of the mouth */ if (skinned && p.en === 'labial part of mouth' && p.hot < .45 && p.off.distanceToSquared(Sk.off) < 1e-4) {if (whole) continue; if (U.uCut.value < 1.5) U.uHuu.value = p.k;} /* the skin has the shape of the lips and is painted as them; the part itself shows when it is chosen, taken apart, cut or without skin */ if ((p.en ===")
rep(A, "[/labial/,'#bb7a6d','#a5645a']", "[/labial/,'#b8786a','#a5645a']")

for f in new: open(f + '.uusi', 'w', encoding='utf8').write(new[f])
for f in new: os.replace(f + '.uusi', f)
print('asennettu')

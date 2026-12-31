# leima.py <julkaisu>: marks every script, style sheet and data file with its content in index.html, so that a browser never puts an old file together with a new one. Can be run again.
import hashlib,json,os,re,sys
import tietoluvut
J=sys.argv[1].rstrip('/')+'/';H=lambda f:hashlib.sha1(open(J+f,'rb').read()).hexdigest()[:8]
tietoluvut.kirjoita(J)  # the numbers on the page Tietoa mallista, before its file is marked
# the worker does not see the import map: the mark goes into its own file
w=open(J+'laskuri.js',encoding='utf8').read();n=re.sub(r"from '\./liike\.js(?:\?v=\w+)?'",f"from './liike.js?v={H('liike.js')}'",w);assert './liike.js?v=' in n
if n!=w:open(J+'laskuri.js','w',encoding='utf8').write(n)
L={f:H('data/'+f) for f in sorted(os.listdir(J+'data')) if f.endswith('.json')};M={f:H(f) for f in sorted(os.listdir(J)) if f.endswith('.js')}
L['laskuri.js']=M['laskuri.js']
s=o=open(J+'index.html',encoding='utf8').read()
def yksi(a,b,s,n=1):
    s,k=re.subn(a,lambda m:b(m) if callable(b) else b,s);assert k>=n,a;return s
s=yksi(r'var LEIMAT = \{.*?\};','var LEIMAT = '+json.dumps(L)+';',s)
s=yksi(r'<script type="importmap">.*?</script>',lambda m:'<script type="importmap">'+json.dumps({'imports':{**{k:v for k,v in json.loads(m[0][25:-9])['imports'].items() if not k.startswith('./')},**{'./'+f:f'./{f}?v={v}' for f,v in M.items() if f!='atlas.js'}}},separators=(',',':'))+'</script>',s)
s=yksi(r'(<link rel="modulepreload" href=")([\w-]+\.js)(?:\?v=\w+)?"',lambda m:f'{m[1]}{m[2]}?v={M[m[2]]}"',s)
s=yksi(r'(<script type="module" id="main" src=")atlas\.js(?:\?v=\w+)?"',lambda m:f'{m[1]}atlas.js?v={M["atlas.js"]}"',s)
s=yksi(r'(<link rel="stylesheet" href=")([\w-]+\.css)(?:\?v=\w+)?"',lambda m:f'{m[1]}{m[2]}?v={H(m[2])}"',s)
s=yksi(r'(<link rel="preload" href="data/)([\w.-]+\.json)(?:\?v=\w+)?"',lambda m:f'{m[1]}{m[2]}?v={L[m[2]]}"',s)
if s!=o:open(J+'index.html','w',encoding='utf8').write(s)
print('leimat',len(L),'tiedostoa,',len(M),'moduulia')

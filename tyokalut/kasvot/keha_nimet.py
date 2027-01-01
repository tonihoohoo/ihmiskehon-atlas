# The two parts of the orbicularis oculi had each other's names (issue 326): the outer ring on the rim of the orbit is the pars orbitalis, the thin inner ring in the lids the pars palpebralis.
# python3 tyokalut/kasvot/keha_nimet.py ulos/   writes the names into the parts in ulos/ (made by asenna.mjs's tools) and moves the attachment areas and the nerve table along. Run once.
import json, sys, os, gzip, base64, struct
PAIRS = (('FMA46782', 'FMA46785'), ('FMA46783', 'FMA46786'))
def swap(s):
    for a, b in PAIRS: s = s.replace(a, '@'*8).replace(b, a).replace('@'*8, b)
    return s
P = {p['id']: p for p in json.load(open('site/data/osat.json'))['parts']}
if 'orbitalis' not in P['FMA46782']['l']: sys.exit('nimet on jo vaihdettu')
for i, j in [q for a, b in PAIRS for q in ((a, b), (b, a))]:
    f = os.path.join(sys.argv[1], i + '.json'); d = json.load(open(f)); d['t'] = {k: P[j][k] for k in ('n', 'l', 'd', 'en')}; json.dump(d, open(f, 'w'))
f = 'site/data/kiinnitykset.muoto.json'; o = json.load(open(f)); b = gzip.decompress(base64.b64decode(o['data'])); n = struct.unpack('<I', b[:4])[0]; b = b[:4] + swap(b[4:4+n].decode()).encode() + b[4+n:]
o['data'] = base64.b64encode(gzip.compress(b, 9, mtime=0)).decode(); json.dump(o, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
f = 'site/data/hermotus.json'; s = swap(open(f).read()); open(f, 'w').write(s)

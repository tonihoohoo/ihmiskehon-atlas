"""Moves the shading of aged skin (vanha.muoto.json, change of the normal for each point of the skin) from one version of the skin to another. Run whenever the number of points of FMA7163 has changed: the page leaves the shading out if the counts differ.
python3 siirra.py <raw of the skin the file was made for> <raw of the present skin> <old vanha.muoto.json> <new vanha.muoto.json>     raw: made by ../sukuelimet/pura.mjs --kaikki
The original is that of commit 1cfdb72 (74618 points); always start from it, so that nothing blurs step by step."""
import sys, json, gzip, base64, numpy as np
from scipy.spatial import cKDTree
def skin(d):
    J = json.load(open(d + '/osat.json')); p = next(p for p in J['osat'] if p['id'] == 'FMA7163'); r = np.fromfile(d + '/v.bin', np.uint8).reshape(-1, 16)[p['a'][0]:p['a'][0] + p['v']]; n = r[:, 8:11].view(np.int8)/127.
    return r[:, :6].copy().view('<u2')*J['sc']/65535 + J['lo'], n/np.maximum(np.linalg.norm(n, axis=1), .01)[:, None]
(X, N), (Y, M) = skin(sys.argv[1]), skin(sys.argv[2]); o = json.load(open(sys.argv[3])); a = np.frombuffer(gzip.decompress(base64.b64decode(o['data'])), np.int8).reshape(-1, 4)
if len(a) != len(X): sys.exit(f'tiedostossa on {len(a)} pistettä, lähtöihossa {len(X)}')
d, j = cKDTree(X).query(Y, k=12); w = np.where((N[j]*M[:, None]).sum(2) > .5, 1/(d + .02)**3, 0); s = w.sum(1); near = np.where(w > 0, d, 99).min(1); fade = 1 - np.clip((near - 3)/4, 0, 1) # what is new, such as the inside of the nostrils and the navel, does not wrinkle
b = (a[j]*w[:, :, None]).sum(1)/np.maximum(s, 1e-12)[:, None]*fade[:, None]; same = (d[:, 0] < .02) & (w[:, 0] > 0); b[same] = a[j[same, 0]]
q = np.round(b).clip(-127, 127).astype(np.int8).tobytes(); g = bytearray(gzip.compress(q, 9, mtime=0)); json.dump({**o, 'tavut':len(q), 'data':base64.b64encode(bytes(g)).decode()}, open(sys.argv[4], 'w'), separators=(',', ':'))
print(f'pisteitä {len(X)} -> {len(Y)}, samoja {same.mean():.1%}, lähimmistä {((~same) & (fade > 0)).mean():.1%}, ilman varjostusta {(fade == 0).mean():.2%}')

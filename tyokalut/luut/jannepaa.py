# A tendon that ends torn gets a new end (issue 230): it goes on along the surface of the bone, a little wider and thinner all the time, and ends round.
# RAW=raw/ python3 tyokalut/luut/jannepaa.py paat.json ulos/; then node tyokalut/sukuelimet/asenna.mjs site ulos/   (needs manifold3d, as siteet.py does)
# paat.json: {id: {"luu": bone, "ylos": z where the old tendon goes on as it was, "alku": z where the new end takes over, "loppu": z of the end, "leveys": [[x, x] at "alku", [x, x] at "loppu"], "paksuus": [mm at "alku", mm at "loppu"], "luun_ylos": z up to which the back of the bone is upright, "taka": y that the back of the bone does not pass}, ...}   For tendons that come from above to the back of a bone.
# The shape follows common anatomical knowledge, nothing is measured from people.
import sys, os, json, numpy as np, igl, manifold3d as mf
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from siteet import K, weld, solid, mend, normals, inside
H = .4
def arrays(B): M = B.to_mesh(); return np.array(M.vert_properties, float)[:, :3], np.array(M.tri_verts, np.int64)
def part(i, o):
    X, F = weld(i); X, F = X.astype(float), F.astype(np.int64); B = solid(X, F) or mend(X, F, []); V, G = weld(o['luu']); V, G = V.astype(float), G.astype(np.int64); up, a, z1 = o['ylos'], o['alku'], o['loppu']; L = np.array(o['leveys'], float); T = o['paksuus']
    p = X[X[:, 2] < up + 4]; lo = np.r_[min(p[:, 0].min(), L.min()) - 3, p[:, 1].min() - 3, z1 - 3]; hi = np.r_[max(p[:, 0].max(), L.max()) + 3, p[:, 1].max() + 5, up + 3]; n = ((hi - lo)/H).astype(int) + 2; g = np.stack(np.meshgrid(*[lo[c] + H*np.arange(n[c]) for c in (2, 1, 0)], indexing='ij'), -1)[..., ::-1].reshape(-1, 3); sh = (n[2], n[1], n[0])
    d = inside(g, X, F)[0]; b = inside(g, V, G)[0]; z = g[:, 2]; D3, B3 = d.reshape(sh), b.reshape(sh); x, y, Z = lo[0] + H*np.arange(n[0]), lo[1] + H*np.arange(n[1]), lo[2] + H*np.arange(n[2])
    s = np.clip((a - Z)/(a - z1), 0, 1); ends = L[0] + (L[1] - L[0])*s[:, None]; m = ends.mean(1); h = (ends[:, 1] - ends[:, 0])/2; e = np.clip((Z - z1)/7, 0, 1); h = h*(1 - .5*(1 - e)**2.2) # how wide at each height
    U = np.linspace(-.92, .92, 24); rows = np.flatnonzero((Z > a) & (Z < up)); back, front = [], [] # the old tendon above: its back and front at each share of the width, and how they go down
    for k in rows:
        on = D3[k] > 0; c = np.flatnonzero(on.any(0)); q = np.interp(U, [-1, 1], [x[c[0]], x[c[-1]]]); back.append(np.interp(q, x[c], [y[np.flatnonzero(on[:, t])[-1]] for t in c])); front.append(np.interp(q, x[c], [y[np.flatnonzero(on[:, t])[0]] for t in c]))
    back, front = np.array(back), np.array(front); zz = Z[rows] - a; sl = [np.polyfit(zz, q.mean(1), 1)[0] for q in (back, front)]; at = [(q - k*zz[:, None]).mean(0) for q, k in zip((back, front), sl)]
    u = (x[None] - m[:, None])/np.maximum(h, 1)[:, None]; yb, yf = [np.interp(u, U, q) + k*(Z - a)[:, None] for q, k in zip(at, sl)]
    bone = np.where((B3 > 0).any(1), y[len(y) - 1 - np.argmax((B3 > 0)[:, ::-1], 1)], np.nan) # the back of the bone, height by width
    for k in range(len(Z) - 2, -1, -1): ok = np.isfinite(bone[k]) & (bone[k] > o['taka']) & (Z[k] < o['luun_ylos']); bone[k] = np.interp(x, x[ok], bone[k][ok]) if ok.sum() > 5 else np.nan
    top = np.flatnonzero(np.isfinite(bone[:, 0])).max(); bone[top + 1:] = bone[top]; bone = gaussian_filter(np.where(np.isfinite(bone), bone, bone[top]), 1.5/H, mode='nearest')
    q = np.clip((a + 4 - Z)/(a + 4 - o['luun_ylos'] + 12), 0, 1)[:, None]; q = q*q*(3 - 2*q); t = (T[0] + (T[1] - T[0])*s[:, None])*(1 - .6*np.clip(abs(u), 0, 1)**3)*(.3 + .7*np.sqrt(e))[:, None]; yb = yb*(1 - q) + (bone + t)*q; yf = np.where(Z[:, None] < a, np.minimum(yf, bone - 1.5), yf)
    new = np.minimum.reduce([.9*(yb[:, None] - y[None, :, None]), .9*(y[None, :, None] - yf[:, None]), np.broadcast_to((h[:, None] - abs(x[None] - m[:, None]))[:, None], sh), np.broadcast_to((Z - z1)[:, None, None], sh), 1.2 - B3])
    new = gaussian_filter(np.clip(new, -3, 3), .9/H); w = np.clip((up - 1 - z)/(up - a - 1), 0, 1).reshape(sh); f = np.minimum(new*w + d.reshape(sh)*(1 - w), (up - z).reshape(sh)); f[0] = f[-1] = f[:, 0] = f[:, -1] = f[:, :, 0] = f[:, :, -1] = -1
    Y, E = igl.marching_cubes(f.ravel(), g, int(n[0]), int(n[1]), int(n[2]), 0.)[:2]; N = solid(Y, E)
    if N.volume() < 0: N = solid(Y, E[:, ::-1])
    v0 = B.volume(); B = B.trim_by_plane((0, 0, 1), up - .7) + N.simplify(.1); D = sorted(B.decompose(), key=lambda q: -q.volume()); B = D[0].simplify(.04); Y, G = arrays(B); j = cKDTree(K.v(i)).query(Y)[1]; raw = K.r(i)[j].copy(); raw[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); raw[:, 8:11] = np.round(normals(Y, G)*127).astype(np.int8).view(np.uint8); W = raw[:, :6].copy().view('<u2')*K.sc/65535 + K.lo
    return dict(id=i, V=W.round(4).ravel().tolist(), raw=raw.ravel().tolist(), W=K.w(i)[j].ravel().tolist(), F=G.ravel().tolist(), virhe=[0, .5], t={}), 'tilavuus %+.1f %%, irtopaloja pois %d (%.1f mm3), kolmioita %d -> %d' % (100*(B.volume()/v0 - 1), len(D) - 1, sum(q.volume() for q in D[1:]), len(F), len(G))
if __name__ == '__main__':
    os.makedirs(sys.argv[2], exist_ok=True)
    for i, o in json.load(open(sys.argv[1])).items(): r, log = part(i, o); json.dump(r, open(os.path.join(sys.argv[2], i + '.json'), 'w')); print(i, K.P[i]['n'], K.P[i]['e'], '|', log, flush=True)

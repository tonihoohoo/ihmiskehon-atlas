"""3: field -> mesh with an open rim, and the sewing of the rim to the skin of the body."""
import subprocess, json, trimesh, networkx as nx
from kynsi import *
from skimage.measure import marching_cubes
def verkko(f, akselit, kaista=5., karkea=7):
    """f: field, akselit: three rising arrays (uneven steps allowed). Exact values are worked out only near the surface. The mesh is open where it meets the edge of the box."""
    n = [len(a) for a in akselit]; I = np.stack(np.meshgrid(*[np.r_[np.arange(0, m - 1, karkea), m - 1] for m in n], indexing='ij'), -1); c = f(np.stack([akselit[k][I[..., k]] for k in range(3)], -1).reshape(-1, 3)).reshape(I.shape[:3])
    from scipy.interpolate import RegularGridInterpolator as R; g = R([I[:, 0, 0, 0], I[0, :, 0, 1], I[0, 0, :, 2]], c); D = np.empty(n, np.float32); yz = np.stack(np.meshgrid(np.arange(n[1]), np.arange(n[2]), indexing='ij'), -1).reshape(-1, 2)
    for i in range(0, n[0], 16):
        q = np.arange(i, min(n[0], i + 16)); P = np.c_[np.repeat(q, len(yz)), np.tile(yz, (len(q), 1))]; e = g(P); k = np.abs(e) < kaista; e[k] = f(np.stack([akselit[a][P[k, a]] for a in range(3)], 1)); D[q] = e.reshape(len(q), n[1], n[2])
    v, t, _, _ = marching_cubes(D, 0.); v = np.stack([np.interp(v[:, k], np.arange(n[k]), akselit[k]) for k in range(3)], 1); m = trimesh.Trimesh(v, t, process=False); m.merge_vertices(digits_vertex=2); t = m.faces; m.update_faces((t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])); m.update_faces(m.unique_faces()); m = max(m.split(only_watertight=False), key=lambda q: len(q.faces))
    v, t = np.array(m.vertices), np.array(m.faces); a = v[t]; 
    if np.einsum('ij,ij->i', np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), normaali(f, a.mean(1))).mean() < 0: t = t[:, ::-1]
    return v, t
def normaali(f, v, e=.25):
    g = np.stack([f(v + d) - f(v - d) for d in np.eye(3)*e], 1); return g/(np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
def harvenna(v, t, n, virhe, kevyt, nimi=''): # fine and light list on the same points
    p = TYO + 'h' + nimi; v.astype('<f4').tofile(p + '.v'); t.astype('<u4').tofile(p + '.t'); n.astype('<f4').tofile(p + '.n'); subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'harvenna.mjs'), p, str(virhe), str(kevyt)], check=True)
    a, b = [np.fromfile(p + x, '<u4').reshape(-1, 3).astype(int) for x in ('.f', '.l')]; u = np.unique(a); assert np.isin(b, u).all(); k = np.full(len(v), -1); k[u] = np.arange(len(u)); return v[u], k[a], k[b], n[u]
def rengas(t): # the open rim as rings of points, in the direction of its triangles
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); S = set(map(tuple, e.tolist())); G = nx.DiGraph([(a, b) for a, b in S if (b, a) not in S]); assert all(d == 1 for _, d in G.out_degree()), 'reuna haarautuu'; return [[a for a, _ in nx.find_cycle(G.subgraph(c))] for c in nx.weakly_connected_components(G)]
def silta(V, a, b): # triangles between ring a (of the new piece) and ring b (of the body); both run along their own triangles, so opposite ways
    b = b[::-1]; n, m = len(a), len(b); q = np.argmin(np.linalg.norm(V[b][:, None] - V[a][None], axis=2), 1); a = a[q[0]:] + a[:q[0]]; q = (q - q[0]) % n; d = (np.diff(q) + n//2) % n - n//2; q = np.r_[np.clip(np.maximum.accumulate(np.r_[0, np.cumsum(d)]), 0, n), n]; F_ = []
    for k in range(m): # each point of b takes the stretch of a that is nearest to it
        h = (q[k] + q[k + 1])//2; F_ += [[a[(i + 1) % n], a[i % n], b[k]] for i in range(q[k], h)] + [[a[h % n], b[k], b[(k + 1) % m]]] + [[a[(i + 1) % n], a[i % n], b[(k + 1) % m]] for i in range(h, q[k + 1])]
    return np.array(F_)

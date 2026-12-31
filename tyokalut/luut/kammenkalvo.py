# The palmar aponeurosis is drawn again as a fan (issue 230): RAW=raw/ python3 tyokalut/luut/kammenkalvo.py ulos/ [L] [R]
# One sheet from the end of the long palmar muscle: narrow at the wrist, and four bands to the bases of the fingers. It lies on what is under it in the model (tendons, vessels, nerves, muscles of the hand) and stays under the skin.
# The outline follows general anatomy, the thickness 0.8 mm is that of the former part. It moves with the skin over it. The right one may be made in the same way, or mirrored from the left with peilaa.py, so that both are alike.
import sys, os, json, re, numpy as np, igl, trimesh
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from trimesh.ray.ray_pyembree import RayMeshIntersector
from vaista import K, mesh
H, THICK = .3, .8; name = lambda i: K.P[i]['n'] + ' ' + K.P[i]['e']
UNDER = r'^(Koukistajien pidäkeside|Sormien (syvä|pinnallinen) koukistaja|Peukalon pitkä koukistaja|Käden käämilihakset|Käden valtimot|Käden laskimot|Keskihermo|Kyynärhermo|Käden hermot|(Etu|Keski|Pikku)sormen jännetupen|Nimettömän jännetupen|Kämmenen pinnallinen poikittainen|Peukalon (lyhyt|vasta|lähentäjä)|Pikkusormen (loitontaja|lyhyt|vasta)|Pitkä kämmenlihas|.*kämmenluu|Hakaluu|Iso luu|(Etu|Keski|Pikku)sormen tyvi|Nimettömän tyvi).*'
def hand(e):
    m = lambda i: mesh(i)[:2]; by = {name(i): i for i in K.P}; tip = [K.v(f'holkki{k}_A1_{e}').mean(0) for k in (2, 3, 4, 5)]; ret = K.v(by[f'Koukistajien pidäkeside {e}']); lp = K.v(by[f'Pitkä kämmenlihas {e}']); end = lp[lp[:, 2] < lp[:, 2].min() + 6].mean(0)
    O = ret.mean(0); v = (tip[1] + tip[2])/2 - O; v /= np.linalg.norm(v); n = np.cross(tip[0] - tip[3], v); n /= np.linalg.norm(n); n = n if n[1] < 0 else -n; u = np.cross(v, n); u *= np.sign(u@(tip[0] - tip[3])); A = np.stack([u, v, n]); flat = lambda X: (X - O)@A.T
    return m, by, flat, A, O, [flat(t) for t in tip], flat(end)
if __name__ == '__main__':
    for e in sys.argv[2:] or 'LR':
        m, by, flat, A, O, tip, end = hand(e); ID = 'kasi_jannekalvo_' + e; print(e, 'kärjet', *[t.round(1) for t in tip], 'jänne', end.round(1))
        U, V = np.arange(-50, 50, H), np.arange(-25, 85, H); uu, vv = np.meshgrid(U, V, indexing='ij'); org = np.c_[uu.ravel(), vv.ravel(), np.full(uu.size, 60.)]; down = np.tile([0, 0, -1.], (len(org), 1))
        def top(ids):
            X, F, k = [], [], 0
            for i in ids: x, f = m(i); X.append(flat(x)); F.append(f + k); k += len(x)
            l, r, _ = RayMeshIntersector(trimesh.Trimesh(np.concatenate(X), np.concatenate(F), process=False)).intersects_location(org, down, multiple_hits=False); z = np.full(uu.size, -30.); z[r] = l[:, 2]; return z.reshape(uu.shape)
        near = lambda i: np.linalg.norm(K.v(i) - O - A[1]*40, axis=1).min() < 60; low = top([i for i in K.P if re.match(UNDER, name(i)) and (K.P[i]['e'] in (e, '')) and len(K.v(i)) and near(i)]); skin = top([by['Iho ']]); skin = np.where(skin < low + 1, 99, skin)
        # outline: the distance from a tapering trunk and four bands, joined softly; the little finger is narrow, and its skin falls away at the side
        def cone(p, q, a, b, k=0): p, q = np.array(p)[:2], np.array(q)[:2]; w = q - p; t = np.clip(((uu - p[0])*w[0] + (vv - p[1])*w[1])/(w@w), 0, 1); return np.hypot(uu - p[0] - t*w[0], vv - p[1] - t*w[1]) - (a + (b - a)*t)
        base = np.array([end[0]*.5, min(end[1] + 2, 0)]); f = None
        for q, t in enumerate(tip): mid = base + (t[:2] - base)*.62; stop = t[:2] + ([2, 4] if q == 3 else [0, 7]); w = 5.2 if q == 3 else 6.6; g = np.minimum(cone(base, mid, 5.5, w), cone(mid, stop, w, 2.8 if q == 3 else 4)); f = g if f is None else -np.log(np.exp(-f/1.4) + np.exp(-g/1.4))*1.4
        cloth = lambda z, k=.45, R=60: nd.grey_dilation(z, structure=-k*H*np.hypot(*np.mgrid[-R:R+1, -R:R+1]), footprint=np.hypot(*np.mgrid[-R:R+1, -R:R+1]) <= R) # no steeper than a taut sheet
        z = cloth(np.where(f < 6, low, -30)); z = nd.gaussian_filter(z, 2) + .75; z = -cloth(-np.minimum(z, skin - 1.8)); z = nd.gaussian_filter(z, 2); lean = 1/np.sqrt(1 + sum(g**2 for g in np.gradient(z, H)))
        inside = f < 0; print('  iho kalvon päällä mm, 1 %% ja puoliväli: %s; kalvo alla olevan sisällä: %.2f' % (np.percentile((skin - z - THICK)[inside], [1, 50]).round(2), np.percentile((low - z)[inside], 99)))
        zz = np.arange(z[inside].min() - 2, z[inside].max() + 3, .2); G = np.empty((len(U), len(V), len(zz)))
        for k, h in enumerate(zz): d = np.abs(h - z - THICK/2)*lean - THICK/2; G[:, :, k] = np.maximum(d, f) + np.where((d > -.4) & (f > -.4), .5*np.minimum(np.maximum(d, -.4) + .4, np.maximum(f, -.4) + .4), 0)
        G = -G; P = np.stack(np.meshgrid(U, V, zz, indexing='ij'), -1); Y, F = igl.marching_cubes(G.transpose(2, 1, 0).ravel(), P.transpose(2, 1, 0, 3).reshape(-1, 3), len(U), len(V), len(zz), 0.)[:2]; Y, F = np.ascontiguousarray(Y, float), np.ascontiguousarray(F, np.int64); Y = Y@A + O
        if np.einsum('ij,ij->', np.cross(Y[F[:, 0]], Y[F[:, 1]]), Y[F[:, 2]]) < 0: F = F[:, ::-1]
        c = igl.connected_components(igl.adjacency_matrix(F))[1]; print('  palasia', c.max() + 1); a, F = np.unique(F[c[F[:, 0]] == np.bincount(c).argmax()], return_inverse=True); Y, F = Y[a], np.ascontiguousarray(F.reshape(-1, 3), np.int64)
        q = trimesh.Trimesh(Y, F, process=False); trimesh.smoothing.filter_taubin(q, iterations=30); Y = np.ascontiguousarray(q.vertices, float); R = [t for t in igl.qslim(Y, F, 7000) if getattr(t, 'ndim', 0) == 2]; Y, F = np.ascontiguousarray(R[0], float), np.ascontiguousarray(R[1], np.int64)
        j = cKDTree(K.v(ID)).query(Y)[1]; r = K.r(ID)[j].copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6); r[:, 8:11] = np.round(np.nan_to_num(np.array(igl.per_vertex_normals(Y, F)))*127).astype(np.int8).view(np.uint8); os.makedirs(sys.argv[1], exist_ok=True)
        t = dict(mi='Kalvo on muotoiltu yleisen anatomisen tiedon mukaan ja sovitettu tämän käden jänteisiin, lihaksiin ja luihin. Sormiin jatkuva osuus on jätetty pois. Paksuus 0,8 mm on ultraäänitutkimuksissa ilmoitetun vaihteluvälin 0,6–1,0 mm keskikohta.')
        json.dump(dict(id=ID, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(by['Iho '])[cKDTree(K.v(by['Iho '])).query(Y)[1]].ravel().tolist(), F=F.ravel().tolist(), virhe=[.03, .4], t=t), open(os.path.join(sys.argv[1], ID + '.json'), 'w')); print(' ', ID, len(Y), 'kulmaa')

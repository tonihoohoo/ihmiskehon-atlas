# Vessels that ran through the disc of the pubic symphysis are led in front of and below it (issue 189): RAW=raw/ python3 tyokalut/luut/liitoksen_alta.py ulos/
# Every place of the vessels near the midline is pushed the same way, down and forward from the lower face of the disc, as far as the deepest vessel at that place needs. The push fades out along the vessels, so tubes that lie side by side stay so and keep their shape.
# The course follows general anatomy (the deep dorsal vein passes below the symphysis), it is not measured.
import sys, os, json, re, numpy as np, igl
from scipy import ndimage as nd
from vaista import K, mesh
DISC, GROUPS, GAP, FADE = 'Za4dca', ['Z91a0e Zf862b'.split(), 'Ze5d92 a_dorsalis_penis_L'.split()], .5, 9 # the veins together, the arteries together
if __name__ == '__main__':
    X, F, _ = mesh(DISC); X, F = X.astype(float), F.astype(np.int64); c = X.mean(0); w, v = np.linalg.eigh(np.cov((X - c)[:, 1:].T)); along = np.r_[0, v[:, 1]]; along *= -np.sign(along[2]); out = np.cross([1, 0, 0], along); out *= -np.sign(out[2]) # along the disc downward and back, and out of its lower face
    print('levyn suunta', along.round(2), 'työntö', out.round(2)); S = np.arange(-60, 60, .5); inside = lambda P: np.abs(igl.fast_winding_number(X, F, np.ascontiguousarray(P))) > .5; near = lambda P: igl.point_mesh_squared_distance(np.ascontiguousarray(P), X, F)[0]**.5 < GAP
    for PARTS in GROUPS:
        need = np.zeros(len(S))
        for i in PARTS:
            P = K.v(i).astype(float); hit = inside(P) | near(P) & (np.abs(P[:, 0]) < 9)
            for p in P[hit]:
                t = np.arange(0, 30, .1); q = p + t[:, None]*out; bad = inside(q) | near(q); k = int(((p - c)@along + 60)/.5); need[k] = max(need[k], t[len(t) - 1 - np.argmax(bad[::-1])] + .1)
        top = nd.maximum_filter1d(need, 9); r = np.abs(S[:, None] - S[None]); f = (top[None]*np.where(r < 14, .5 + .5*np.cos(np.pi*r/14), 0)).max(1); f = np.maximum(nd.gaussian_filter1d(f, 3), 0); print('työntö enintään %.1f mm, matkalla %.0f…%.0f mm' % (f.max(), S[f > .2].min(), S[f > .2].max())); os.makedirs(sys.argv[1], exist_ok=True)
        for i in PARTS:
            P = K.v(i).astype(float); x = np.clip((np.abs(P[:, 0]) - 8)/FADE, 0, 1); h = (P - c)@out; deep = np.clip((h + 22)/8, 0, 1)*np.clip((30 - h)/12, 0, 1); d = np.interp((P - c)@along, S, f)*(.5 + .5*np.cos(np.pi*x))*deep; Y = P + d[:, None]*out; r = K.r(i).copy(); r[:, :6] = np.round((Y - K.lo)/K.sc*65535).astype('<u2').view(np.uint8).reshape(-1, 6)
            T = np.asarray(K.f(i)).reshape(-1, 3); u, g = np.unique(P.round(3), axis=0, return_inverse=True); g = g.reshape(-1); Z = np.zeros_like(u); Z[g] = Y; N = np.nan_to_num(np.array(igl.per_vertex_normals(Z, np.ascontiguousarray(g[T], np.int64))))[g]; m = d > .05; r[m, 8:11] = np.round(N[m]*127).astype(np.int8).view(np.uint8)
            json.dump(dict(id=i, V=Y.round(4).ravel().tolist(), raw=r.ravel().tolist(), W=K.w(i).ravel().tolist(), F=T.ravel().tolist(), F1=K.j(i).ravel().tolist(), jarj=1, virhe=[0, 0], t={}), open(os.path.join(sys.argv[1], i + '.json'), 'w')); print(i, 'siirtyi enintään %.1f mm, %d kulmaa, levyn sisällä %d -> %d' % (d.max(), m.sum(), inside(P).sum(), inside(Y).sum()))

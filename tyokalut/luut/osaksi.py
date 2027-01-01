# Keeps the old surface outside the stretch that had to be drawn again (issue 189): RAW=raw/ python3 tyokalut/luut/osaksi.py ulos/ id "x,y,z:r;…" | "z0>z1" [vaihtuma 15]
# ulos/id.json is the whole vessel from suoni.py. Inside the balls, or between the heights z0 and z1, it stays; outside, over "vaihtuma" mm, it goes back onto the old surface, so that ends, joints and neighbours are as before.
# VANHA="470>" (or "150>470" = old below 150 and above 470) also takes the old triangles themselves there, when the old vessel is long and has few corners.
import sys, os, json, numpy as np, igl, manifold3d as m3
from vaista import mesh
import pyorista as PY
if __name__ == '__main__':
    out, i, where = sys.argv[1:4]; soft = float(sys.argv[4]) if len(sys.argv) > 4 else 15
    d = json.load(open(os.path.join(out, i + '.json'))); Y, G = np.array(d['V'], float).reshape(-1, 3), np.array(d['F'], np.int64).reshape(-1, 3); X, F, _ = mesh(i); X, F = X.astype(float), F.astype(np.int64)
    if '>' in where: a, b = map(float, where.split('>')); far = np.maximum(a - Y[:, 2], Y[:, 2] - b)
    else: far = np.min([np.linalg.norm(Y - np.array(c.split(':')[0].split(','), float), axis=1) - float(c.split(':')[1]) for c in where.split(';')], 0)
    w = np.clip(far/soft, 0, 1); w = w*w*(3 - 2*w); C = igl.point_mesh_squared_distance(Y, X, F)[2]; Y = Y + w[:, None]*(C - Y); print(i, 'vanhalla pinnalla %.0f %% kulmista' % (100*(w == 1).mean()))
    if os.environ.get('VANHA'):
        solid = lambda V, T: m3.Manifold(m3.Mesh(V.astype(np.float32), T.astype(np.uint32))); O, N = solid(X, F), solid(Y, G); print('  ehjä', O.status(), N.status()); a, b = os.environ['VANHA'].split('>'); a, b = float(a or -1e4), float(b or 1e4); z = (0, 0, 1)
        m = m3.Manifold.batch_boolean([N.trim_by_plane(z, a).trim_by_plane((0, 0, -1), -b), O.trim_by_plane(z, b - .05), O.trim_by_plane((0, 0, -1), -a - .05)], m3.OpType.Add).to_mesh(); Y, G = np.array(m.vert_properties)[:, :3].astype(float), np.array(m.tri_verts).astype(np.int64)
    PY.save(out, i, Y, G)

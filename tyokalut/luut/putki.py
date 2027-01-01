# A crumpled stretch of a thick vessel drawn again along its own middle line (issue 189): RAW=raw/ python3 tyokalut/luut/putki.py ulos/ id r0,r1 "x,y,z;x,y,z;…"
# The line goes smoothly through the points, which are read from the old surface (suoni.read) so that the vessel keeps its bends; r0 and r1 are its half widths at the ends, or "r,r,…" one for each point.
import sys, os, numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from vaista import K
import pyorista as PY
if __name__ == '__main__':
    out, i, r, p = sys.argv[1:5]; os.makedirs(out, exist_ok=True); p = np.array([[float(v) for v in q.split(',')] for q in p.split(';')]); r = np.array([float(v) for v in r.split(',')]); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; PY.SIDES = 24
    s = np.linspace(0, t[-1], int(t[-1]/1.5) + 1); P = CubicSpline(t, p)(s); R = PchipInterpolator(t if len(r) == len(t) else t[[0, -1]], r)(s); m = PY.tube(P, R).to_mesh(); V, F = np.array(m.vert_properties)[:, :3].astype(float), np.array(m.tri_verts).astype(np.int64); print(i, K.P[i]['n'], 'pituus %.0f' % t[-1]); PY.save(out, i, V, F)

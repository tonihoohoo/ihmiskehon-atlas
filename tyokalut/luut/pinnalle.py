# A thin nerve or vessel that runs along inside the wall of a big vessel (or another part) is lifted to its surface: RAW=raw/ OHI="id,id" python3 tyokalut/luut/pinnalle.py ulos/ id …
# For the places where kaarelle.py finds no arc ("ei mahdu"): each stretch that is inside goes the short way out, all of it to the same side, and the lift fades out softly over HAIVE (4) mm.
# The old surface is kept and only shifted, as in kaarelle.py (the same settings SALLI and VARO). KAARI (5) is the longest lift in mm. A lift that presses more into the parts in VARO, or comes nearer to the skin than .6 mm, is made smaller.
# The new course follows general anatomy; nothing is measured from people.
import os, numpy as np
import hermo as H
STEP, unit = H.STEP, H.unit
FAR, FADE = float(os.environ.get('KAARI', 5)), float(os.environ.get('HAIVE', 4))
def lift(p, q, wall, skin, care=None):
    first, note, n = p.copy(), [], int(3*FADE/STEP); g = np.exp(-.5*(np.arange(-n, n + 1)*STEP/FADE)**2); g /= g.sum(); E = np.eye(3)*.15
    blur = lambda m: np.column_stack([np.convolve(np.pad(m[:, k], n, mode='edge'), g, 'valid') for k in range(3)])
    bad0 = wall.room(p) - q < 0
    for _ in range(25):
        d = wall.room(p) - q; bad = np.flatnonzero(d < -.02)
        if not len(bad): break
        G = np.column_stack([wall.room(p[bad] + e) - wall.room(p[bad] - e) for e in E]); m = np.zeros(p.shape); run = np.split(np.arange(len(bad)), np.flatnonzero(np.diff(bad) > 10) + 1)
        for r in run: # one side for the whole stretch, square to the course
            a, b = bad[r[0]], bad[r[-1]]; t = unit(p[min(b + 5, len(p) - 1)] - p[max(a - 5, 0)]); u = G[r].sum(0); u = unit(u - t*(u @ t)); m[a:b + 1] = u*np.maximum(-d[a:b + 1], 0)[:, None]
        m = blur(m); top = np.linalg.norm(m[bad], axis=1).max(); m *= min(3, max(1, -d.min()*.6/(top + 1e-6))); N = p + m; far = N - first; l = np.linalg.norm(far, axis=1); N = first + far*np.minimum(1, FAR/np.maximum(l, 1e-6))[:, None]
        ok = lambda x: (skin is None or skin(x).min() > min(.6, skin(first).min())) and (care is None or np.minimum(care.room(x) - q, 0).sum() > np.minimum(care.room(first) - q, 0).sum() - 15)
        while not ok(N) and np.abs(N - p).max() > .05: N = p + (N - p)*.5
        if not ok(N): break
        p = N
    d, far = wall.room(p) - q, np.linalg.norm(p - first, axis=1); b = np.flatnonzero(bad0)
    for r in np.split(b, np.flatnonzero(np.diff(b) > 10) + 1) if len(b) else []: note.append(('ohi' if d[r].min() > -.3 else 'ei mahdu', first[r[len(r)//2]].round().astype(int).tolist(), round(len(r)*STEP, 1), round(float(far[r].max()), 1)))
    return p, note
if __name__ == '__main__':
    import runpy, sys
    H.around = lift; runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kaarelle.py'), run_name='__main__')

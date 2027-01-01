# The crossing of the optic nerves takes the shape of an X from the nerves and tracts that meet in it (issue 326): RAW=raw/ python3 tyokalut/luut/nakoristi.py ulos/
# The nerves and tracts of the model are melted together round their meeting place, .35 mm over their surface in the middle and sinking into them towards the four legs. The course comes from the model, the size of the melted middle from general anatomical knowledge; nothing is measured.
import sys, numpy as np
from vaista import K, mesh
from muovaa import depth, grid, redo, surface, write
from scipy import ndimage as nd
CROSS, LEGS, H, MID = 'FMA62045', ('FMA50875', 'FMA50878', 'FMA62382', 'FMA67936'), .15, np.array([-.6, -114.2, 1546.9])
if __name__ == '__main__':
    lo = MID - [17, 15, 12]; n = tuple((np.array([34, 30, 24])/H).astype(int)); P = grid(lo, n, H); d = np.array([depth(P, *mesh(i)[:2]) for i in LEGS]); k = 1.2
    s = -k*np.log(np.exp(-d/k).sum(0)) + k*np.log(1.6); r = np.linalg.norm((P - MID)*[.8, 1, 1], axis=1); s = nd.gaussian_filter((s - .35 + .55*np.maximum(r - 5.6, 0)).reshape(n), .5/H)
    write(sys.argv[1], CROSS, *surface(s, lo, H, 2400))

# The ligament over the tips of the spinous processes runs straight from tip to tip (issue 230): RAW=raw/ python3 tyokalut/luut/karkiside.py ulos/
# It used to dive into every gap between the tips. Its middle line is laid over the tips and evened out along the back; the cross section stays. The course follows general anatomy, it is not measured.
import sys, os, json, numpy as np, igl
from scipy import ndimage as nd
from vaista import K
from uurteet import save
if __name__ == '__main__':
    i = 'selka_karki'; P = K.v(i).astype(float); z = np.arange(P[:, 2].min(), P[:, 2].max() + 1); c = np.array([[np.average(P[:, k], weights=np.exp(-((P[:, 2] - a)/1.8)**2) + 1e-12) for k in (0, 1)] for a in z]); x = nd.gaussian_filter1d(c[:, 0], 8, mode='nearest'); y = nd.gaussian_filter1d(nd.percentile_filter(c[:, 1], 80, 31, mode='nearest'), 7, mode='nearest')
    fade = np.clip(np.minimum(z - z[0], z[-1] - z)/12, 0, 1); d = np.c_[x - c[:, 0], y - c[:, 1]]*fade[:, None]; Y = P.copy(); Y[:, 0] += np.interp(P[:, 2], z, d[:, 0]); Y[:, 1] += np.interp(P[:, 2], z, d[:, 1]); save(sys.argv[1], i, P, Y)

"""The cartilage of the auricle (issue 237), left and right: a sheet inside the measured auricle, under its skin on both sides.
ATLAS_TYO=<folder with raw/ from sukuelimet/pura.mjs --kaikki> python3 rusto.py, then sukuelimet/asenna.mjs site <folder>/ulos. About 35 s."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sukuelimet'))
from kirjasto import *; from scipy.ndimage import maximum_filter, minimum_filter; import trimesh, igl
K = Keho(); far = lambda X, v, f: np.sqrt(igl.point_mesh_squared_distance(np.asarray(X, float), v, f.astype(np.int64))[0]); unit = lambda w: np.array(w, float)/np.linalg.norm(w)
def rusto(e): # both sides are made on the left: the right one in a mirror
    mir = np.array([1 if e == 'L' else -1, 1, 1]); turn = lambda f: f if e == 'L' else f[:, ::-1]
    V, T, SV, SF = K.v('korvalehti_' + e)*mir, turn(K.f('korvalehti_' + e)), K.v('FMA7163')*mir, turn(K.f('FMA7163')); M = trimesh.Trimesh(V, T, process=False); c, n = M.triangles_center, M.face_normals

    # The front of the auricle: triangles that see out sideways, or forwards from under the antihelix and the helix. The rest is the modelled back and the base inside the head.
    def sees(w):
        w = unit(w); ok = n@w > .05; h = np.ones(len(c), bool); h[ok] = M.ray.intersects_any(c[ok] + n[ok]*.02, np.repeat(w[None], ok.sum(), 0)); return ~h
    side = sum(sees((1, a, b)).astype(int) for a in (-.9, -.45, 0, .35) for b in (-.6, 0, .6)) >= 3
    under = np.any([sees(w) for w in [(.3, -1, 0), (.3, -1, .5), (.3, -1, -.5), (.6, -.3, -1), (.6, -.6, -1), (.6, -.6, 1), (1, -.2, -1), (.3, -.6, -1)]], 0) & (c[:, 2] < 1546)
    front = (side | under) & (far(c, SV, SF) < .35) & ~((c[:, 0] < 80) & (c[:, 2] > 1537) & (n[:, 2] > .2))

    r = Ruutu([50, -111, 1482], [97, -66, 1552], .35); x, y, z = np.moveaxis(r.X.reshape(*r.n, 3), -1, 0)
    D = np.maximum(r.etaisyys(V, T), r.etaisyys(SV, SF)); E = far(r.X, V, T[front]).reshape(r.n) # inside both the auricle and the skin of the body; depth from the front
    skin = np.clip(.42*gaussian_filter(maximum_filter(-D, size=7), 2), .25, .75) # mm of skin on both sides, less where the ear is thin
    lobule = 1503.5 + .02*(y + 90)**2*(y < -90) + 2.6*np.exp(-((y + 81)/2.6)**2) - 2.*np.clip((y + 82)/5, 0, 1) + .12*np.clip(y + 76, 0, 9)**2 - z # none in the lobule; a notch between the antitragus and the tail of the helix, which reaches a little lower
    cheek = -101.5 - 1.5*np.exp(-((z - 1514)/7)**2) + 3.5*np.clip((z - 1534)/8, 0, 1) - y - 3*np.clip(64 - x, 0, 9) # nor where the ear turns into the cheek, in front of the tragus and the root of the helix
    F = smax(smax(D + skin, E - 2, .3), smax(lobule, cheek, 5.), 1.)
    C = np.maximum(maximum_filter(minimum_filter(F, 9), 9), D + .05); F = np.where(z > 1537, np.minimum(F, C), F) # the fold between the helix and the head is thin: no slit or hole there
    v, f = r.pinta(F, sigma=.55, pienin=30); m = trimesh.Trimesh(v, f); trimesh.smoothing.filter_taubin(m, iterations=8); v, f = np.array(m.vertices), np.array(m.faces)
    assert m.euler_number == 0, 'rustossa saa olla vain korvakäytävän aukko'
    skinned = lambda: igl.signed_distance(v, SV, SF.astype(np.int64), sign_type=igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)
    for _ in range(6): # what the smoothing brought close to the skin goes back to .15 mm under it
        q = skinned(); s, near = q[0], q[2]; k = s > -.15; w = np.where(s[:, None] < 0, v - near, near - v)[k]; v[k] += w/np.maximum(np.linalg.norm(w, axis=1), 1e-6)[:, None]*np.minimum(s[k] + .15, .3)[:, None]*.7
    s = skinned()[0]; print(e, 'ihon alla vähintään', round(-s.max(), 2), 'mm, mediaani', round(-np.median(s), 2)); assert s.max() < 0, 'rusto tulee ihon läpi'
    return v*mir, turn(f)

LAH = ['Huang ym. 2023, AudioEar3D, CC BY 4.0 https://doi.org/10.5281/zenodo.7592895']
for e in 'LR':
    v, f = rusto(e)
    vie(K, 'korvarusto_' + e, v, f, dict(n='Korvalehden rusto (mallinnettu)', l='Cartilago auriculae', en=('left' if e == 'L' else 'right') + ' auricular cartilage', s='cart', e=e, r='paa', g=6, mo='mitoista', lah=LAH,
        d='Kimmoisa rustolevy, joka antaa korvalehdelle muodon. Se jatkuu korvakäytävän ulko-osaan. Korvannipukassa ei ole rustoa.',
        mi='Muoto on johdettu korvalehden mitatusta etupinnasta siirtämällä sitä ihon alle. Ruston paksuus, noin millimetri, ja ruston rajat perustuvat yleiseen anatomiseen tietoon. Niitä ei ole mitattu.'), ['korvalehti_' + e], virhe=(.04, .3))

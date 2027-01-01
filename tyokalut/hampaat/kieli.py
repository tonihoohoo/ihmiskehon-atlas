"""The tongue as one whole smooth body with the groove down its middle: python3 kieli.py <folder from lue.mjs> <out>
Place, size and outline are those of the model; the groove and the soft round edge are general knowledge of anatomy."""
import sys
import numpy as np, igl, trimesh
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from hymy import read, write
from ien import weld
o = read('Z279c5'); w, G = weld(o); print('ennen', trimesh.Trimesh(w, G).is_watertight, len(w)); c = .6; lo = w.min(0) - 3; n = np.ceil((w.max(0) + 3 - lo)/c).astype(int) + 1; ax = [lo[k] + np.arange(n[k])*c for k in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
D = np.sqrt(igl.point_mesh_squared_distance(P, w, G)[0]); W = igl.fast_winding_number(w, G.astype(np.int64), P); W = -W if W.min() < -.5 else W; D = np.where(W > .5, -D, D); k = np.clip((P[:, 2] - 1449)/8, 0, 1); S = gaussian_filter(D.reshape(n), 1.3).ravel()*k + gaussian_filter(D.reshape(n), .5).ravel()*(1 - k) # the root below stays as it was against the muscles
x = P[:, 0] + .6; top = w[:, 2].max(); up = np.clip((P[:, 2] - 1463)/6, 0, 1); S = S + .95*np.exp(-(x/1.9)**2)*up*np.clip((P[:, 1] + 173)/8, 0, 1)*np.clip((-112 - P[:, 1])/12, 0, 1)
q = np.stack(np.meshgrid(*ax, indexing='ij'), -1).transpose(2, 1, 0, 3).reshape(-1, 3); V, F = igl.marching_cubes(S.reshape(n).transpose(2, 1, 0).ravel(), q, int(n[0]), int(n[1]), int(n[2]), .0)[:2]; V, F = np.array(V, float), np.array(F, np.int64); lab = trimesh.graph.connected_component_labels(trimesh.Trimesh(V, F, process=False).face_adjacency, node_count=len(F)); F = F[lab == np.bincount(lab).argmax()]; u, inv = np.unique(F, return_inverse=True); V, F = V[u], inv.reshape(-1, 3); m = trimesh.Trimesh(V, F, process=False); F = F if m.volume > 0 else F[:, ::-1]
import os; os.environ['VIRHE'] = '.03'; write(o, np.array(o['x']).reshape(-1, 3), V, F, 'kieli'); d = cKDTree(V).query(w)[0]; print('pisteitä', len(V), 'tilavuus %.1f -> %.1f' % (abs(trimesh.Trimesh(w, G).volume)/1000, abs(m.volume)/1000), 'vanha uudesta enintään %.1f, keskimäärin %.2f mm' % (d.max(), d.mean()))

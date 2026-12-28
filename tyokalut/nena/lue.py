"""Reads what ../sukuelimet/pura.mjs has opened (ATLAS_TYO/raw). Millimetres, z up, +x the left side of the body, front -y."""
import os, sys, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sukuelimet'))
from kirjasto import Keho, TYO
K = Keho(); x_ = {}
def lue(i):
    if i not in x_: x_[i] = (K.v(i), K.f(i))
    return x_[i]
M = [dict(p, k=i, lo=lue(i)[0].min(0), hi=lue(i)[0].max(0)) for i, p in K.P.items() if p['v']]
def R(i, e): return (K.r if e == 'u' else K.w)(i)

"""Petits objets du jeu qui ne sont ni des décors ni des armes."""

import numpy as np
from sculpte import *


def os_():
    """L'os que lance le chien géant."""
    m = Modele('os', sol=False)
    b = [boule(0.13).t(s * 0.30, k * 0.095, 0) for s in (1, -1) for k in (1, -1)]
    m.piece(fond(0.07, gelule((-0.3, 0, 0), (0.3, 0, 0), 0.085, 0.085), *b), '#8e88b2', None, pas=0.026, tris=420, gloss=0.3)
    return m


def liste():
    return {'os': os_}

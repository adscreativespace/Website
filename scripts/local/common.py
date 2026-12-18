"""Shared helpers for the trade and town (service area) pages.
Each page is written in English from the data in pages.py; every visible English string is
registered with its Bengali version, and scripts/bn/build.py makes the Bengali page from that."""
import json, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../..')
SITE = 'https://adscreativespace.com/'
PAIRS = {}          # escaped English -> escaped Bengali (None = already translated elsewhere)

def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;').replace('"', '&quot;')

def T(en, bn=None):
    """Register an English string with its Bengali version and return it escaped for HTML."""
    k = esc(en)
    if bn is not None or k not in PAIRS:
        PAIRS[k] = esc(bn) if bn is not None else PAIRS.get(k)
    return k

class S(str):
    """A string that carries its Bengali version (used inside page data)."""
    def __new__(cls, en, bn=None):
        o = str.__new__(cls, en); o.bn = bn; return o

def t(x):
    return T(str(x), getattr(x, 'bn', None))

def img_for(path):
    """Use the lighter -web copy of an image when one exists; return (src, w, h)."""
    from PIL import Image
    base = path[:-4]
    for cand in (base + '-web.jpg', path) if not base.endswith('-web') else (path,):
        p = ROOT + '/' + cand.lstrip('/')
        if os.path.exists(p):
            w, h = Image.open(p).size
            return cand.lstrip('/'), w, h
    raise FileNotFoundError(path)

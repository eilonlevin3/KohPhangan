"""Builds data/contours.json: altitude lines every 20 m for Koh Phangan (owner 2026-12-31, copied from the Ischgl app).
DEM: AWS Terrain Tiles (terrarium) z14, smoothed a little; contours with matplotlib; simplified (Douglas-Peucker).
Output: {"step":20, "lines":[[elev, [lat*1e5, lon*1e5, dlat, dlon, ...]], ...]} (first point absolute, then deltas).
Run from the repo root; needs numpy, scipy, matplotlib, Pillow."""
import json, math, io, os, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
Z = 14; W, S, E, N = 99.94, 9.64, 100.10, 9.83; STEP = 20
def tx(lon): return (lon + 180) / 360 * 2 ** Z
def ty(lat): r = math.radians(lat); return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** Z
x0, x1, y0, y1 = int(tx(W)), int(tx(E)), int(ty(N)), int(ty(S))
cache = os.path.join(os.environ.get('TEMP', '.'), 'terrarium14kp'); os.makedirs(cache, exist_ok=True)
M = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        f = os.path.join(cache, f'{x}_{y}.png')
        if not os.path.exists(f):
            u = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'
            open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'island-map-pwa/1.0'})).read())
        im = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
        M[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
M = gaussian_filter(M, 1.6)
print('dem', M.shape, M.min(), M.max())
cols = (np.arange(M.shape[1]) + 0.5) / 256 + x0; rows = (np.arange(M.shape[0]) + 0.5) / 256 + y0
levels = np.arange(STEP, M.max(), STEP)  # no 0 m line: the coast is on the map already
cs = plt.contour(cols, rows, M, levels=levels)
def lonlat(px, py):
    lon = px / 2 ** Z * 360 - 180; lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * py / 2 ** Z)))); return lat, lon
def dp(pts, eps):
    if len(pts) < 3: return pts
    a, b = np.array(pts[0]), np.array(pts[-1]); P = np.array(pts); d = b - a; n = np.hypot(*d)
    dist = np.abs(d[0] * (P[:, 1] - a[1]) - d[1] * (P[:, 0] - a[0])) / n if n else np.hypot(*(P - a).T)
    i = int(np.argmax(dist))
    if dist[i] > eps: return dp(pts[:i + 1], eps)[:-1] + dp(pts[i:], eps)
    return [pts[0], pts[-1]]
out = []; npts = 0
for lev, segs in zip(cs.levels, cs.allsegs):
    for s in segs:
        if len(s) < 4: continue
        q = dp([tuple(p) for p in s], 1.2 / 256)  # ~1.2 px at z14 (~8 m), in tile units
        if len(q) < 3: continue
        flat = []; plat = plon = None
        for px, py in q:
            la, lo = lonlat(px, py); la, lo = round(la * 1e5), round(lo * 1e5)
            if plat is None: flat += [la, lo]
            else: flat += [la - plat, lo - plon]
            plat, plon = la, lo
        out.append([int(lev), flat]); npts += len(q)
json.dump({'step': STEP, 'source': 'AWS Terrain Tiles (terrarium z14), smoothed', 'lines': out}, open('data/contours.json', 'w'), separators=(',', ':'))
print('lines', len(out), 'points', npts, 'bytes', os.path.getsize('data/contours.json'))

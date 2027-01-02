#!/usr/bin/env python3
"""Height pictures for src/core/relief.js, worked out from the normal maps: the slopes are added up with a Fourier transform.
   python3 tools/relief.py   ->  public/relief/ground.jpg and walls.jpg, one surface in each colour channel"""
import glob
import numpy as np
from PIL import Image
N = 512
SETS = {'ground': ['polyhaven_red_dirt_mud_01', 'polyhaven_leafy_grass', 'polyhaven_brown_mud_leaves_01'],
        'walls': ['polyhaven_red_laterite_soil_stones', 'polyhaven_worn_mossy_plasterwall', 'polyhaven_bark_brown_02']}
def height(name):
    f = [p for p in glob.glob(f'public/textures/{name}/*') if 'nor' in p.lower()][0]
    n = np.asarray(Image.open(f).convert('RGB').resize((N, N), Image.LANCZOS), float) / 127.5 - 1
    z = np.maximum(n[..., 2], .2); gx, gy = -n[..., 0] / z, n[..., 1] / z  # the green channel points up the picture
    u, v = np.meshgrid(np.fft.fftfreq(N), np.fft.fftfreq(N)); d = u * u + v * v; d[0, 0] = 1
    F = (-1j * u * np.fft.fft2(gx) - 1j * v * np.fft.fft2(gy)) / (2 * np.pi * d); F *= d > (2.5 / N) ** 2  # drop the long swells, they are only error
    h = np.real(np.fft.ifft2(F)); a, b = np.percentile(h, [1, 99]); return np.clip((h - a) / (b - a), 0, 1)
for k, L in SETS.items():
    import os, sys
    out = sys.argv[1] if len(sys.argv) > 1 else 'public/relief'; os.makedirs(out, exist_ok=True)
    Image.fromarray((np.dstack([height(n) for n in L]) * 255).astype('uint8')).save(f'{out}/{k}.jpg', quality=88)

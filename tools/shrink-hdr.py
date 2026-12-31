# python tools/shrink-hdr.py   Halves the sky images for weak devices. Averages real light values, so the sun keeps its energy.
import numpy as np
def load(p):
    f = open(p, 'rb')
    while f.readline().strip(): pass
    r = f.readline().split(); h, w = int(r[1]), int(r[3]); d = f.read(); i = 0; out = np.zeros((h, w, 3), np.float32)
    for y in range(h):
        assert d[i] == 2 and d[i+1] == 2; i += 4; ch = []
        for c in range(4):
            b = bytearray()
            while len(b) < w:
                k = d[i]; i += 1
                if k > 128: b += bytes([d[i]]) * (k - 128); i += 1
                else: b += d[i:i+k]; i += k
            ch.append(np.frombuffer(bytes(b), np.uint8).astype(np.float32))
        e = np.where(ch[3] > 0, np.exp2(ch[3] - 136), 0)
        for c in range(3): out[y, :, c] = ch[c] * e
    return out
def rle(row):
    o = bytearray(); n = len(row); i = 0
    while i < n:
        j = i
        while j < n and j - i < 127 and row[j] == row[i]: j += 1
        if j - i >= 4: o += bytes([128 + j - i, row[i]]); i = j; continue
        s = i
        while i < n and i - s < 128:
            if i + 3 < n and row[i] == row[i+1] == row[i+2] == row[i+3]: break
            i += 1
        o += bytes([i - s]) + bytes(row[s:i])
    return o
def save(p, a):
    h, w, _ = a.shape; m = a.max(2); fr, e = np.frexp(m); s = np.where(m > 1e-32, fr * 256 / np.maximum(m, 1e-32), 0)
    q = np.concatenate([np.clip(a * s[..., None], 0, 255).astype(np.uint8), np.where(m > 1e-32, e + 128, 0).astype(np.uint8)[..., None]], 2)
    with open(p, 'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % (h, w))
        for y in range(h):
            f.write(bytes([2, 2, w >> 8, w & 255]))
            for c in range(4): f.write(rle(q[y, :, c].tobytes()))
for n in ['qwantani_sunset_puresky', 'wasteland_clouds_puresky']:
    a = load(f'public/hdri/{n}_2k.hdr'); b = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4; o = f'public/lite/hdri/{n}_1k.hdr'; save(o, b); c = load(o); print(n, 'mean', a.mean((0, 1)).round(3), '->', c.mean((0, 1)).round(3), 'brightest', a.max(), '->', c.max())

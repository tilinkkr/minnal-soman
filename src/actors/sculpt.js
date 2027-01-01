import * as THREE from 'three'; import { taped } from './tape.js';
// Signed-distance sculpting: soft-blended volumes are polygonised with surface nets into one smooth skin.
// Math.hypot guards against overflow these shapes can never reach, and is many times slower than a plain root.
export const V = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
export const sph = (x, y, z, r) => (a, b, c) => V(a - x, b - y, c - z) - r;
export const ell = (x, y, z, rx, ry, rz) => { const m = Math.min(rx, ry, rz); return (a, b, c) => { const p = (a - x) / rx, q = (b - y) / ry, s = (c - z) / rz, k = V(p, q, s), g = V(p / rx, q / ry, s / rz); return g < 1e-6 ? -m : k * (k - 1) / g; }; };
export const cone = (x0, y0, z0, x1, y1, z1, r0, r1) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = dx * dx + dy * dy + dz * dz; return (a, b, c) => { let t = ((a - x0) * dx + (b - y0) * dy + (c - z0) * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; return V(a - x0 - dx * t, b - y0 - dy * t, c - z0 - dz * t) - r0 - (r1 - r0) * t; }; };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
// ops: [fn, blend, sign]; evaluated in order.
// Most of a body is too far from any one spot to matter there. polygonise looks at one small block at a time (focus); the first call in a block is at its
// centre, and there each blend notes which parts can reach the block. Until the focus moves, only those parts are worked out.
let focus = 0, reach = 0, centre = false, seen = 0; const look = r => { focus = ++seen; reach = r; centre = true; };
export const blend = ops => {
  const n = ops.length, F = ops.map(o => o[0]), K = ops.map(o => o[1]), S = ops.map(o => o[2]), near = new Uint16Array(n), on = new Uint8Array(n); let m = 0, at = -1;
  return (a, b, c) => {
    let d = 1e3;
    if (focus && !centre && at === focus) { for (let q = 0; q < m; q++) { const i = near[q], v = F[i](a, b, c); d = S[i] === -1 ? smax(d, -v, K[i]) : S[i] === 0 ? smax(d, v, K[i]) : smin(d, v, K[i]); } return d; }
    const note = focus && centre; if (note && at !== focus) { at = focus; on.fill(0); }
    for (let i = 0; i < n; i++) { const v = F[i](a, b, c), cut = S[i] === -1 || S[i] === 0, w = S[i] === -1 ? -v : v; if (note && (cut ? d - w : w - d) < K[i] + 2 * reach) on[i] = 1; d = cut ? smax(d, w, K[i]) : smin(d, w, K[i]); }
    if (note) { m = 0; for (let i = 0; i < n; i++) if (on[i]) near[m++] = i; } return d;
  };
};
export const sym = f => (a, b, c) => f(Math.abs(a), b, c);

// O(surface): a coarse grid finds the narrow band, only cells inside it are sampled finely.
export const polygonise = (f, a, b, h) => taped(null, 'net' + a + b + h, () => net(f, a, b, h));
function net(f, [x0, y0, z0], [x1, y1, z1], h) {
  const K = 4, nx = Math.ceil((x1 - x0) / h / K) * K, ny = Math.ceil((y1 - y0) / h / K) * K, nz = Math.ceil((z1 - z0) / h / K) * K, X = nx + 1, Y = ny + 1, Z = nz + 1, D = new Float32Array(X * Y * Z).fill(NaN), lim = h * K * 1.35, R = h * 5.6, XY = X * Y;
  const bx = nx / K, by = ny / K, live = new Uint8Array(bx * by * nz / K), go = (i, j, k) => { look(R); const c = f(x0 + (i + K / 2) * h, y0 + (j + K / 2) * h, z0 + (k + K / 2) * h); centre = false; return c; };
  try {
    for (let k = 0; k < nz; k += K) for (let j = 0; j < ny; j += K) for (let i = 0; i < nx; i += K) { if (Math.abs(go(i, j, k)) > lim) continue;
      live[i / K + bx * (j / K + by * (k / K))] = 1; for (let c = k; c <= k + K; c++) for (let b = j; b <= j + K; b++) for (let a = i, n = i + X * b + XY * c; a <= i + K; a++, n++) if (D[n] !== D[n]) D[n] = f(x0 + a * h, y0 + b * h, z0 + c * h); }
    const idx = new Int32Array(X * Y * Z).fill(-1), P = [], I = [], B = [], ed = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7], v = new Float32Array(8), off = [0, 1, X, X + 1, XY, XY + 1, XY + X, XY + X + 1];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const row = bx * ((j >> 2) + by * (k >> 2)); for (let i = 0; i < nx; i++) { if (!live[row + (i >> 2)]) { i |= 3; continue; } const o = i + X * j + XY * k; let mask = 0; for (let q = 0; q < 8; q++) if ((v[q] = D[o + off[q]]) < 0) mask |= 1 << q; if (!mask || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0; for (let e = 0; e < 24; e += 2) { const a = ed[e], b = ed[e + 1]; if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; } } idx[o] = P.length / 3; P.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h); B.push((i >> 2) + bx * ((j >> 2) + by * (k >> 2))); } }
    const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
    for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1, o = 1 + X * j + XY * k; i < nx; i++, o++) { const d = D[o]; if (d !== d) continue; const s = d < 0; let e = D[o + 1]; if (e === e && s !== e < 0) quad(idx[o - X - XY], idx[o - XY], idx[o], idx[o - X], s); e = D[o + X]; if (e === e && s !== e < 0) quad(idx[o - 1 - XY], idx[o - 1], idx[o], idx[o - XY], s); e = D[o + XY]; if (e === e && s !== e < 0) quad(idx[o - 1 - X], idx[o - X], idx[o], idx[o - 1], s); }
    // Normals come from the shape itself, block by block, so the parts out of reach are skipped here too.
    const nv = B.length, N = new Float32Array(nv * 3), e = h * .7, order = new Uint32Array(nv).map((_, i) => i).sort((a, b) => B[a] - B[b] || a - b); let was = -1;
    for (const q of order) { const i = q * 3, x = P[i], y = P[i + 1], z = P[i + 2]; if (B[q] !== was) { was = B[q]; go(was % bx * K, (was / bx | 0) % by * K, (was / bx / by | 0) * K); } const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d, l = V(gx, gy, gz) || 1; N[i] = gx / l; N[i + 1] = gy / l; N[i + 2] = gz / l; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
  } finally { focus = 0; centre = false; }
}

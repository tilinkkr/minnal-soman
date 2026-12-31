import * as THREE from 'three';
// Signed-distance sculpting: soft-blended volumes are polygonised with surface nets into one smooth skin.
export const V = Math.hypot;
export const sph = (x, y, z, r) => (a, b, c) => V(a - x, b - y, c - z) - r;
export const ell = (x, y, z, rx, ry, rz) => { const m = Math.min(rx, ry, rz); return (a, b, c) => { const p = (a - x) / rx, q = (b - y) / ry, s = (c - z) / rz, k = V(p, q, s), g = V(p / rx, q / ry, s / rz); return g < 1e-6 ? -m : k * (k - 1) / g; }; };
export const cone = (x0, y0, z0, x1, y1, z1, r0, r1) => { const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = dx * dx + dy * dy + dz * dz; return (a, b, c) => { let t = ((a - x0) * dx + (b - y0) * dy + (c - z0) * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; return V(a - x0 - dx * t, b - y0 - dy * t, c - z0 - dz * t) - r0 - (r1 - r0) * t; }; };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
// ops: [fn, blend, sign]; evaluated in order.
export const blend = ops => (a, b, c) => { let d = 1e3; for (let i = 0; i < ops.length; i++) { const o = ops[i], v = o[0](a, b, c); d = o[2] === -1 ? smax(d, -v, o[1]) : o[2] === 0 ? smax(d, v, o[1]) : smin(d, v, o[1]); } return d; };
export const sym = f => (a, b, c) => f(Math.abs(a), b, c);

// O(surface): a coarse grid finds the narrow band, only cells inside it are sampled finely.
export function polygonise(f, [x0, y0, z0], [x1, y1, z1], h) {
  const K = 4, nx = Math.ceil((x1 - x0) / h / K) * K, ny = Math.ceil((y1 - y0) / h / K) * K, nz = Math.ceil((z1 - z0) / h / K) * K, X = nx + 1, Y = ny + 1, Z = nz + 1, D = new Float32Array(X * Y * Z).fill(NaN), id = (i, j, k) => i + X * (j + Y * k), lim = h * K * 1.35;
  for (let k = 0; k < nz; k += K) for (let j = 0; j < ny; j += K) for (let i = 0; i < nx; i += K) { const c = f(x0 + (i + K / 2) * h, y0 + (j + K / 2) * h, z0 + (k + K / 2) * h); if (Math.abs(c) > lim) continue; for (let c2 = k; c2 <= k + K; c2++) for (let b = j; b <= j + K; b++) for (let a = i; a <= i + K; a++) { const n = id(a, b, c2); if (D[n] !== D[n]) D[n] = f(x0 + a * h, y0 + b * h, z0 + c2 * h); } }
  const idx = new Int32Array(X * Y * Z).fill(-1), P = [], I = [], ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let mask = 0, bad = false; for (let q = 0; q < 8; q++) { const d = D[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (d !== d) { bad = true; break; } v[q] = d; if (d < 0) mask |= 1 << q; } if (bad || !mask || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0; for (const [a, b] of ed) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; } idx[id(i, j, k)] = P.length / 3; P.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h); }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const d = D[id(i, j, k)]; if (d !== d) continue; const s = d < 0; let e = D[id(i + 1, j, k)]; if (e === e && s !== e < 0) quad(idx[id(i, j - 1, k - 1)], idx[id(i, j, k - 1)], idx[id(i, j, k)], idx[id(i, j - 1, k)], s); e = D[id(i, j + 1, k)]; if (e === e && s !== e < 0) quad(idx[id(i - 1, j, k - 1)], idx[id(i - 1, j, k)], idx[id(i, j, k)], idx[id(i, j, k - 1)], s); e = D[id(i, j, k + 1)]; if (e === e && s !== e < 0) quad(idx[id(i - 1, j - 1, k)], idx[id(i, j - 1, k)], idx[id(i, j, k)], idx[id(i - 1, j, k)], s); }
  const N = new Float32Array(P.length), e = h * .7; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e), gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d, l = V(gx, gy, gz) || 1; N[i] = gx / l; N[i + 1] = gy / l; N[i + 2] = gz / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
}

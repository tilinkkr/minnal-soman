// The hills one can climb. Plain numbers only: the ground (terrain.js), the walls (naadu.js), the trees (land.js), the map, the scenes and the
// Blender script that carves the rock (tools/peaks) all read the same shape, so feet, drawing and walls never disagree.
import { clamp, fbm, lerp, smooth } from '../core/util.js';
// rx, rz: how far the foot reaches. base: height of the ground round it. h: height of the top. turn: +1 winds clockwise on the map.
// fall: the direction the waterfall comes down, if there is one.
// from: the direction the path starts in, in degrees: 0 is east, 90 is south. grade: metres up for each metre walked.
const DEF = [
  { id: 'karimpara', name: 'കരിമ്പാറ', en: 'Karimpara, the black rock', x: -135, z: 14, rx: 42, rz: 51, base: 5, h: 36, seed: 3, from: 152, turn: 1, grade: .37, flat: 4.2 },
  { id: 'pulimala', name: 'പുലിമല', en: 'Pulimala, the leopard hill', x: 148, z: 6, rx: 43, rz: 50, base: 3.4, h: 41, seed: 11, from: 125, turn: 1, grade: .38, flat: 4.2, fall: 62 },
];
export const TREAD = 1.55; // half the width of the path
// 0 in the middle, 1 at the foot. The outline is not an oval: ribs and hollows run down it.
const rim = (p, a) => 1 + .30 * (fbm(Math.cos(a) * 1.5 + 7, Math.sin(a) * 1.5 + 7, p.seed, 3) - .5);
export const rho = (p, x, z) => { const u = (x - p.x) / p.rx, v = (z - p.z) / p.rz, r = Math.hypot(u, v); if (r > 1.6) return r; return r / rim(p, Math.atan2(v, u)); };
// How much of the full height there is at this distance: a level top, a steep face, a long foot.
const rise = (p, r) => { const k = clamp((1 - r) / (1 - p.flat / p.rx)); return k * k * (3 - 2 * k) * .62 + Math.pow(k, 1.55) * .38; };
const bulk = (p, r) => p.base + (p.h - p.base) * rise(p, r);
function trail(p) { // walks up at an even grade and stays on the face: at each height it stands where the hill has that height
  const out = []; let a = p.from * Math.PI / 180, y = p.base + .25, px, pz; const ds = .5;
  const inv = h => { let lo = 0, hi = 1; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; bulk(p, m) > h ? lo = m : hi = m; } return (lo + hi) / 2; };
  for (let i = 0; i < 900; i++) { const q = inv(Math.min(y, p.h - .02)) * rim(p, a), x = p.x + Math.cos(a) * q * p.rx, z = p.z + Math.sin(a) * q * p.rz; if (i) { const d = Math.hypot(x - px, z - pz); y += d * p.grade; } out.push([x, z, Math.min(y, p.h)]); px = x; pz = z; const r = Math.hypot(x - p.x, z - p.z); if (y >= p.h - .05 || r < p.flat) break; a += p.turn * ds / Math.max(4, r); }
  return out; }
for (const p of DEF) { const T = trail(p), e = T.at(-1), r = Math.hypot(e[0] - p.x, e[1] - p.z), n = Math.max(1, Math.round(r / .5)); for (let i = 1; i <= n; i++) T.push([lerp(e[0], p.x, i / n), lerp(e[1], p.z, i / n), lerp(e[2], p.h, Math.min(1, i / n * 2))]); let L = 0; T.forEach((q, i) => { if (i) L += Math.hypot(q[0] - T[i - 1][0], q[1] - T[i - 1][1]); q.push(L); }); p.trail = T; p.len = L;
  p.sq = new Map(); for (let i = 1; i < T.length; i++) for (let X = Math.floor((T[i][0] - 6) / 6); X <= Math.floor((T[i][0] + 6) / 6); X++) for (let Z = Math.floor((T[i][1] - 6) / 6); Z <= Math.floor((T[i][1] + 6) / 6); Z++) { const k = X * 1000 + Z; p.sq.has(k) ? p.sq.get(k).push(i) : p.sq.set(k, [i]); } }
export const PEAKS = DEF;
const hit = { d: 99, h: 0, s: 0 };
// How far the path is (up to 6 m), its height there and how far along it that is.
export function track(p, x, z) { hit.d = 99; const l = p.sq.get(Math.floor(x / 6) * 1000 + Math.floor(z / 6)); if (l) for (const i of l) { const a = p.trail[i - 1], b = p.trail[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d < hit.d) { hit.d = d; hit.h = lerp(a[2], b[2], t); hit.s = lerp(a[3], b[3], t); } } return hit; }
export const peakAt = (x, z, m = 1) => { for (const p of DEF) if (Math.abs(x - p.x) < p.rx * 1.45 && Math.abs(z - p.z) < p.rz * 1.45 && rho(p, x, z) < m) return p; return null; };
// Takes the height of the open country and gives back the height with the hills on it.
export function raise(x, z, y) { for (const p of DEF) { if (Math.abs(x - p.x) > p.rx * 1.4 || Math.abs(z - p.z) > p.rz * 1.4) continue; const r = rho(p, x, z); if (r > 1.22) continue; y = lerp(y, p.base, smooth(1.22, .98, r)); if (r < 1) { const k = rise(p, r), face = smooth(.0, .22, k) * smooth(1, .86, k); y += (p.h - y) * k; y += face * (5.5 * (fbm(x * .085 + 40, z * .085 + 40, p.seed + 1, 3) - .5) + 2.2 * (fbm(x * .3 + 40, z * .3 + 40, p.seed + 2, 2) - .5)); const top = Math.hypot(x - p.x, z - p.z); y = lerp(y, p.h, smooth(p.flat + 2.5, p.flat, top)); } const t = track(p, x, z); if (t.d < 5) y = lerp(y, t.h, smooth(4.6, TREAD + .25, t.d)); } return y; }
// Where one may stand on a hill: on the path, on the top, and wherever the ground is no steeper than a person can walk.
const STEEP = .78, g = (f, x, z) => Math.hypot(f(x + .7, z) - f(x - .7, z), f(x, z + .7) - f(x, z - .7)) / 1.4;
export function stands(p, x, z, f) { if (Math.hypot(x - p.x, z - p.z) < p.flat || track(p, x, z).d < TREAD) return true; return g(f, x, z) < STEEP; }
// The place for the scene at the top of the black rock.
{ const p = DEF[0]; p.path = p.trail.filter((_, i) => i % 6 === 0 || i === p.trail.length - 1).map(q => [q[0], q[1]]); }
export const SUMMIT = { x: DEF[0].x, z: DEF[0].z, h: DEF[0].h, path: DEF[0].path };

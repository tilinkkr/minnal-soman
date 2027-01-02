// Everything a body can bump into, in one place. Shapes are circles [x, z, r, top?] or boxes {x0, x1, z0, z1, h?}; top and h are the
// height of the upper face, and a missing one means "taller than any jump". Static shapes sit in a uniform grid, so a query only
// touches the shapes in its own cell; moving things (crates, the black car) are asked where they are, each time.
const TALL = 60;
export class Solids {
  constructor(list = [], C = 4) { this.C = C; this.grid = new Map(); this.list = []; this.dyn = []; this.add(list); }
  static top(o) { return (Array.isArray(o) ? o[3] : o.h) ?? TALL; }
  add(list) { const C = this.C, M = 1.6; for (const o of list) { this.list.push(o); const c = Array.isArray(o), x0 = c ? o[0] - o[2] : o.x0, x1 = c ? o[0] + o[2] : o.x1, z0 = c ? o[1] - o[2] : o.z0, z1 = c ? o[1] + o[2] : o.z1; for (let i = Math.floor((x0 - M) / C); i <= Math.floor((x1 + M) / C); i++) for (let j = Math.floor((z0 - M) / C); j <= Math.floor((z1 + M) / C); j++) { const k = i * 4096 + j; const l = this.grid.get(k); l ? l.push(o) : this.grid.set(k, [o]); } } }
  // A moving shape: f returns null while it is not there, or {x, z, yaw, hw, hl, h}.
  live(f) { this.dyn.push(f); return f; }
  cell(x, z) { return this.grid.get(Math.floor(x / this.C) * 4096 + Math.floor(z / this.C)) || none; }
  // Push a disc out of whatever it overlaps. y = height of the feet: only something flying well above a shape may pass over it.
  // Several passes, because leaving one wall can mean entering the next: a corner needs two, a niche three.
  push(p, r = .3, y = 0) { let hit = false; for (let it = 0; it < 4; it++) { let moved = false;
      for (const o of this.cell(p.x, p.z)) { if (y > 1.2 && y > Solids.top(o)) continue; if (Array.isArray(o)) { const dx = p.x - o[0], dz = p.z - o[1], m = o[2] + r, q = dx * dx + dz * dz; if (q < m * m - 1e-9) { const d = Math.sqrt(q); if (d < 1e-5) p.x = o[0] + m; else { p.x = o[0] + dx / d * m; p.z = o[1] + dz / d * m; } moved = true; } } else if (box(p, o.x0, o.x1, o.z0, o.z1, r)) moved = true; }
      for (const f of this.dyn) { const o = f(); if (!o || (y > 1.2 && y > (o.h ?? TALL))) continue; const dx = p.x - o.x, dz = p.z - o.z, R = o.hw + o.hl + r; if (dx * dx + dz * dz > R * R) continue; const s = Math.sin(o.yaw || 0), c = Math.cos(o.yaw || 0); L.x = dx * c - dz * s; L.z = dx * s + dz * c; if (box(L, -o.hw, o.hw, -o.hl, o.hl, r)) { p.x = o.x + L.x * c + L.z * s; p.z = o.z - L.x * s + L.z * c; moved = true; } }
      if (!moved) break; hit = true; } return hit; }
  // Squeezed between a wall and something low, such as a bench with a hand of room behind it: the wall has the last word, or the body ends up in it.
  walls(p, r, y = 0) { for (let it = 0; it < 3; it++) { let moved = false; for (const o of this.cell(p.x, p.z)) if (!Array.isArray(o) && Solids.top(o) > y + 1.5 && box(p, o.x0, o.x1, o.z0, o.z1, r)) moved = true; if (!moved) return; } }
  // Walk from a to p in steps shorter than the body, so nothing is ever skipped, however fast it goes. p becomes where the body really ends.
  sweep(a, p, r = .3, y = 0, step = r * .8) { const dx = p.x - a.x, dz = p.z - a.z, n = Math.min(64, Math.ceil(Math.hypot(dx, dz) / step)); if (n < 2) return this.push(p, r, y); let hit = false; T.x = a.x; T.z = a.z; for (let i = 0; i < n; i++) { T.x += dx / n; T.z += dz / n; if (this.push(T, r, y)) hit = true; } p.x = T.x; p.z = T.z; return hit; }
  // Is this point inside something, at this height? (cameras, tests)
  inside(x, z, r = 0, y = 0) { for (const o of this.cell(x, z)) { if (Solids.top(o) < y) continue; if (Array.isArray(o)) { const dx = x - o[0], dz = z - o[1], m = o[2] + r; if (dx * dx + dz * dz < m * m) return o; } else if (x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r) return o; } return null; }
  // First hit of a flying ball along a straight line, as a fraction of the way; 1 means the path is clear. Marches by the free distance.
  cast(a, b, r = .3) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz); if (l < 1e-6) return 1; const n = Math.ceil(l / (r * .9)); for (let i = 1; i <= n; i++) { const t = i / n; if (this.inside(a.x + dx * t, a.z + dz * t, r, a.y + dy * t - r)) return (i - 1) / n; } return 1; }
}
const none = [], L = { x: 0, z: 0 }, T = { x: 0, z: 0 };
// Rounded-corner box against a disc: outside, slide round the corner; inside, leave through the nearest face.
function box(p, x0, x1, z0, z1, r) { const cx = p.x < x0 ? x0 : p.x > x1 ? x1 : p.x, cz = p.z < z0 ? z0 : p.z > z1 ? z1 : p.z, dx = p.x - cx, dz = p.z - cz, q = dx * dx + dz * dz; if (q > 0) { if (q >= r * r - 1e-9) return false; const d = Math.sqrt(q); p.x = cx + dx / d * r; p.z = cz + dz / d * r; return true; }
  const a = p.x - x0, b = x1 - p.x, c = p.z - z0, d = z1 - p.z, m = Math.min(a, b, c, d); if (m === a) p.x = x0 - r; else if (m === b) p.x = x1 + r; else if (m === c) p.z = z0 - r; else p.z = z1 + r; return true; }

// How deep two turned boxes {x, z, yaw, hw, hl} are in each other, seen from above; 0 when they are apart. Separating axes: the sides of both. With n, also the shortest way out for a.
export function overlap(a, b, n) { let m = 1e9; const dx = b.x - a.x, dz = b.z - a.z, as = Math.sin(a.yaw), ac = Math.cos(a.yaw), bs = Math.sin(b.yaw), bc = Math.cos(b.yaw); for (let i = 0; i < 4; i++) { const s = i < 2 ? as : bs, c = i < 2 ? ac : bc, nx = i % 2 ? c : s, nz = i % 2 ? -s : c, t = dx * nx + dz * nz, r = a.hl * Math.abs(as * nx + ac * nz) + a.hw * Math.abs(ac * nx - as * nz) + b.hl * Math.abs(bs * nx + bc * nz) + b.hw * Math.abs(bc * nx - bs * nz), d = r - Math.abs(t); if (d <= 0) return 0; if (d < m) { m = d; if (n) { n.x = t > 0 ? -nx : nx; n.z = t > 0 ? -nz : nz; } } } return m; }

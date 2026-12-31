// Springs shared by every motion step.
import * as THREE from 'three';
// Critically damped spring, exact solution: stable at any frame rate, never overshoots.
export class Crit {
  constructor(omega = 8, x = 0) { this.w = omega; this.x = x; this.v = 0; }
  to(target, dt, omega = this.w) { const y = this.x - target, e = Math.exp(-omega * dt), t = (this.v + omega * y) * dt; this.v = (this.v - omega * t) * e; this.x = target + (y + t) * e; return this.x; }
  set(x) { this.x = x; this.v = 0; return this; }
}
export class Crit3 { constructor(w) { this.a = [new Crit(w), new Crit(w), new Crit(w)]; } to(t, dt, w, out) { out.x = this.a[0].to(t.x, dt, w); out.y = this.a[1].to(t.y, dt, w); out.z = this.a[2].to(t.z, dt, w); return out; } set(p) { this.a[0].set(p.x); this.a[1].set(p.y); this.a[2].set(p.z); } }
// Damped harmonic oscillator with overshoot (STEP 04). f = frequency in Hz, z = damping ratio (<1 overshoots).
export class Osc {
  constructor(f = 3, z = .5, x = 0) { this.f = f; this.z = z; this.x = x; this.v = 0; }
  to(target, dt, force = 0) { const k = (2 * Math.PI * this.f) ** 2, c = 4 * Math.PI * this.f * this.z, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { this.v += (k * (target - this.x) - c * this.v + force) * h; this.x += this.v * h; } return this.x; }
  kick(v) { this.v += v; } set(x) { this.x = x; this.v = 0; return this; }
}
// Verlet cloth pinned along its first row, with sphere colliders. Cost is O(points).
export class Cloth {
  constructor(w, h, W, H, pins) { this.w = w; this.h = h; this.pins = pins; const n = this.n = (w + 1) * (h + 1); this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.live = false; const dx = W / w, dy = H / h, c = this.c = [], id = (i, j) => j * (w + 1) + i;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { if (i < w && j) c.push([id(i, j), id(i + 1, j), dx]); if (j < h) c.push([id(i, j), id(i, j + 1), dy]); if (i < w && j < h) c.push([id(i, j), id(i + 1, j + 1), Math.hypot(dx, dy)]); if (j < h - 1) c.push([id(i, j), id(i, j + 2), dy * 2, .3]); }
    const g = this.geo = new THREE.PlaneGeometry(1, 1, w, h); g.attributes.position.array.set(this.p); this.rest = [dx, dy]; this.lam = new Float32Array(c.length); }
  reset(pin) { const { w, h, p, q } = this; for (let i = 0; i <= w; i++) { const a = pin[i]; for (let j = 0; j <= h; j++) { const k = (j * (w + 1) + i) * 3; p[k] = q[k] = a.x; p[k + 1] = q[k + 1] = a.y - j * this.rest[1]; p[k + 2] = q[k + 2] = a.z; } } this.live = true; }
  step(dt, pin, balls, wind, t) { if (!this.live || Math.hypot(this.p[0] - pin[0].x, this.p[2] - pin[0].z) > 1.2) this.reset(pin); const { w, h, p, q, n } = this, d = Math.min(dt, 1 / 30) / 2, soft = 1.2e-7 / (d * d), bend = 4e-6 / (d * d), lam = this.lam; // XPBD: stiffness is a compliance in metres per newton, so it does not change with the frame rate
    for (let s = 0; s < 2; s++) { for (let k = w + 1; k < n; k++) { const a = k * 3, g = Math.sin(t * 6 + k * .7) * .5 + .7, W = [wind.x * g, -9.8, wind.z * g]; for (let m = 0; m < 3; m++) { const v = (p[a + m] - q[a + m]) * .982; q[a + m] = p[a + m]; p[a + m] += v + W[m] * d * d; } }
      lam.fill(0); for (let it = 0; it < 5; it++) { for (let i = 0; i <= w; i++) { p[i * 3] = pin[i].x; p[i * 3 + 1] = pin[i].y; p[i * 3 + 2] = pin[i].z; }
        for (let e = 0; e < this.c.length; e++) { const [a, b, L, st = 1] = this.c[e], A = a * 3, B = b * 3, x = p[B] - p[A], y = p[B + 1] - p[A + 1], z = p[B + 2] - p[A + 2], l = Math.hypot(x, y, z) || 1e-6, wa = a <= w ? 0 : 1, wb = b <= w ? 0 : 1, sm = wa + wb; if (!sm || (st < 1 && l > L)) continue; const al = st < 1 ? bend : soft, dl = (l - L - al * lam[e]) / (sm + al), f = dl / l; lam[e] += dl; p[A] += x * f * wa; p[A + 1] += y * f * wa; p[A + 2] += z * f * wa; p[B] -= x * f * wb; p[B + 1] -= y * f * wb; p[B + 2] -= z * f * wb; }
        for (const [bx, by, bz, r] of balls) for (let k = w + 1; k < n; k++) { const a = k * 3, x = p[a] - bx, y = p[a + 1] - by, z = p[a + 2] - bz, l = Math.hypot(x, y, z); if (l < r) { const f = r / (l || 1e-5); p[a] = bx + x * f; p[a + 1] = by + y * f; p[a + 2] = bz + z * f; } } } }
    this.geo.attributes.position.array.set(p); this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals(); }
}

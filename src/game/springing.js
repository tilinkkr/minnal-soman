// Springs under every vehicle. The wheels follow the road; the body floats above them on three damped springs: up and down, nose, and side to side.
import { Osc } from '../motion/springs.js'; import { clamp } from '../core/util.js';
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
// The road as a tyre feels it, in metres: patched asphalt with a pothole here and there.
export function rough(x, z) { let h = .006 * Math.sin(x * 1.9 + z * 2.3) + .004 * Math.sin(z * 5.1 - x * 3.7); const i = Math.floor(x / 2.6), j = Math.floor(z / 2.6), k = hash(i, j); if (k > .7) { const d = Math.hypot(x - (i + .3 + .4 * hash(j, i)) * 2.6, z - (j + .3 + .4 * hash(i + 9, j)) * 2.6); if (d < .5) h -= .045 * (1 - (d / .5) ** 2); } return h; }
// [springs per second, damping, dive per m/s², lean per m/s²]
const FEEL = { bus: [1.15, .22, .0035, .008], lorry: [1.3, .24, .003, .007], goods: [1.5, .24, .004, .008], car: [1.25, .2, .005, .010], hatch: [1.6, .25, .0045, .008], jeep: [1.9, .2, .004, .009], auto: [2, .2, .005, .010], cycle: [3.4, .4, 0, 0], scooter: [2.1, .24, 0, 0], bullet: [1.9, .24, 0, 0] };
export class Springs {
  constructor(g) { this.g = g; const [f, z, dive, lean] = FEEL[g.kind] || FEEL.car; this.y = new Osc(f, z); this.p = new Osc(f * 1.1, z); this.r = new Osc(f * 1.15, z); this.dive = dive; this.lean = lean; this.w = g.wheels.map(w => ({ w, x: w.position.x, y: w.position.y, z: w.position.z, h: 0 })); this.track = Math.max(.4, ...this.w.map(q => Math.abs(q.x) * 2)); this.by = g.body.position.y; }
  reset() { this.y.set(0); this.p.set(0); this.r.set(0); const b = this.g.body; b.position.y = this.by; b.rotation.set(0, 0, 0); for (const q of this.w) { q.h = 0; q.w.position.y = q.y; } }
  step(dt, yaw, v, acc, lat) {
    const g = this.g, s = Math.sin(yaw), c = Math.cos(yaw), k = Math.min(1, v / 2), P = g.position; let y = 0, p = 0, r = 0;
    for (const q of this.w) { q.h = k * rough(P.x + c * q.x + s * q.z, P.z - s * q.x + c * q.z); y += q.h; p -= q.h * Math.sign(q.z); r += q.h * Math.sign(q.x); } const n = this.w.length, h = Math.min(dt, .05);
    const Y = clamp(this.y.to(y / n, h), -.07, .07), N = clamp(this.p.to(p / n * 2 / g.base - acc * this.dive, h), -.06, .06), b = g.body; b.position.y = this.by + Y;
    if (g.two) { b.rotation.x += N; for (const q of this.w) q.w.position.y = q.y + clamp(q.h - Y + N * q.z, -.035, .035); return; }
    b.rotation.x = N; b.rotation.z = clamp(this.r.to(r / n * 2 / this.track + lat * this.lean, h), -.08, .08); for (const q of this.w) q.w.position.y = q.y + q.h; }
}

// STEP 13 inertialization: switch poses instantly, then decay the leftover offset with a quintic.
import * as THREE from 'three';
// x(0)=x0, x'(0)=v0, x''(0)=a0 and x=x'=x''=0 at T. T shrinks when v0 is already heading home, so it cannot overshoot.
export function quintic(x0, v0, T) { if (x0 < 0) { const q = quintic(-x0, -v0, T); return t => -q(t); } if (v0 > 0) v0 = 0; if (v0 < 0 && x0 > 0) T = Math.min(T, -5 * x0 / v0); T = Math.max(T, 1e-4); let a0 = (-8 * v0 * T - 20 * x0) / (T * T); if (a0 < 0) a0 = 0; const A = -(a0 * T * T + 6 * v0 * T + 12 * x0) / (2 * T ** 5), B = (3 * a0 * T * T + 16 * v0 * T + 30 * x0) / (2 * T ** 4), C = -(3 * a0 * T * T + 12 * v0 * T + 20 * x0) / (2 * T ** 3); return t => t >= T ? 0 : ((((A * t + B) * t + C) * t + a0 / 2) * t + v0) * t + x0; }
const q = new THREE.Quaternion(), p = new THREE.Quaternion(); const log = (Q, axis) => { if (Q.w < 0) Q.set(-Q.x, -Q.y, -Q.z, -Q.w); const s = Math.hypot(Q.x, Q.y, Q.z); if (s < 1e-6) { axis.set(1, 0, 0); return 0; } axis.set(Q.x / s, Q.y / s, Q.z / s); return 2 * Math.atan2(s, Q.w); };
export class Inertial {
  constructor(bones) { this.b = bones.map(b => ({ b, a: b.quaternion.clone(), z: b.quaternion.clone(), axis: new THREE.Vector3(1, 0, 0), f: null })); this.t = 0; this.T = 0; this.dt = 1 / 60; this.want = 0; this.ready = 0; }
  // Ask for a transition; it is captured on the next apply, once the new target pose exists.
  begin(T) { this.want = Math.max(this.want, T); }
  apply(dt, skip) { // a = last output, z = the one before
    if (this.want && this.ready > 1) { for (const o of this.b) { q.copy(o.b.quaternion).invert().premultiply(o.a); const x0 = log(q, o.axis); p.copy(o.z).invert().premultiply(o.a); const ax = new THREE.Vector3(), w = log(p, ax) / this.dt; o.f = x0 > 1e-4 ? quintic(x0, w * ax.dot(o.axis), this.want) : null; } this.T = this.want; this.t = 0; } this.want = 0;
    this.t += dt; for (const o of this.b) { if (o.f && this.t < this.T && !skip?.has(o.b.name)) o.b.quaternion.premultiply(q.setFromAxisAngle(o.axis, o.f(this.t))); } }
  store(dt) { for (const o of this.b) { o.z.copy(o.a); o.a.copy(o.b.quaternion); } this.dt = Math.max(dt, 1e-3); this.ready++; }
}

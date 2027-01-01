// STEP 02 foot locking + STEP 11 surface normal, and the analytic two-bone leg solve.
import * as THREE from 'three';
import { clamp, lerp, smooth, angDamp } from '../core/util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), BALL = .10, HEEL = -.05, ANK = .085;
const ease = s => s * s * s * (s * (6 * s - 15) + 10), t1 = V(), t2 = V(), t3 = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), X = V(1, 0, 0);
export const MAX_SLOPE = 35 * Math.PI / 180;
// Four probes per foot. A step edge is not a slope, so big height jumps are ignored and the angle is clamped.
export function footNormal(floor, x, z, yaw, out = V()) {
  const s = Math.sin(yaw), c = Math.cos(yaw), h = floor(x, z), at = (f, r) => { const y = floor(x + s * f + c * r, z + c * f - s * r); return Math.abs(y - h) > .11 ? h : y; };
  const df = (at(.12, 0) - at(-.07, 0)) / .19, dr = (at(0, .05) - at(0, -.05)) / .10; out.set(-(s * df + c * dr), 1, -(c * df - s * dr)).normalize(); const a = Math.acos(clamp(out.y, -1, 1)); if (a > MAX_SLOPE) { const k = Math.tan(MAX_SLOPE) / Math.hypot(out.x, out.z); out.set(out.x * k, 1, out.z * k).normalize(); } return out;
}
export class Legs {
  constructor(floor) { this.floor = floor; this.f = [0, 1].map(i => ({ i, side: i ? -1 : 1, pos: V(), from: V(), land: V(), u0: 0, yaw: 0, fromYaw: 0, planted: true, s: 1, rate: 0, pitch: 0, n: V(0, 1, 0), lockAt: V() })); this.slip = 0; this.maxSlip = 0; this.onPlant = null; this.breaks = 0; }
  home(f, pos, yaw, stance, out) { const w = f.side * (stance.half ?? .095 + stance.wide), d = (f.i ? -1 : 1) * stance.stagger; return out.set(pos.x + Math.cos(yaw) * w + Math.sin(yaw) * d, 0, pos.z - Math.sin(yaw) * w + Math.cos(yaw) * d); }
  reset(pos, yaw, stance = { wide: 0, stagger: 0 }) { for (const f of this.f) { this.home(f, pos, yaw, stance, f.pos); f.pos.y = this.floor(f.pos.x, f.pos.z); f.yaw = f.fromYaw = yaw; f.planted = true; f.pitch = 0; f.from.copy(f.pos); f.lockAt.copy(f.pos); f.n.set(0, 1, 0); } }
  plant(f, sp) { f.planted = true; f.pos.y = this.floor(f.pos.x, f.pos.z); f.lockAt.copy(f.pos); this.onPlant?.(f, sp); }
  update(dt, { pos, yaw, vel, speed, gait, g, stance, moving }) {
    // The heel lands first with the toes up, the foot lies flat, then the heel peels off: slowly at first, fast at the push.
    const heel = -lerp(.34, .16, smooth(1.8, 2.9, speed)) * smooth(.3, 1.3, speed), toe = lerp(.40, lerp(.92, 1.12, smooth(1.6, 4, speed)), smooth(.3, 1.3, speed)), rise = u => { const a = clamp((u - .48) / .52); return .35 * a * a + .65 * a * a * a * a; };
    for (const f of this.f) {
      const ph = gait.foot(f.i), H = this.home(f, pos, yaw, stance, t1); let swinging = false, prog = 0, left = 0, ahead = 0;
      if (moving) { if (ph.stance) { if (!f.planted) this.plant(f, speed); const u = ph.u; f.pitch = u < .12 ? lerp(heel, 0, smooth(0, .14, u)) : rise(u) * toe; }
        else { if (f.planted) { f.planted = false; f.from.copy(f.pos); f.fromYaw = f.yaw; f.u0 = ph.u > .2 ? ph.u : 0; } swinging = true; prog = clamp((ph.u - f.u0) / (1 - f.u0)); /* when the pace changes in mid-step the share of the swing can fall back behind where the foot started */ left = (1 - ph.u) * (1 - g.duty) / g.cadence; ahead = g.duty / g.cadence * lerp(.44, .38, smooth(1.8, 2.9, speed)); } }
      else if (f.planted) { // standing: hold the plant until the body has clearly left it, then take one corrective step
        f.pitch = lerp(f.pitch, 0, 1 - Math.exp(-14 * dt)); const other = this.f[1 - f.i], off = Math.hypot(H.x - f.pos.x, H.z - f.pos.z), tw = Math.abs(Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw))); if (other.planted && (off > .11 || tw > .50) && off + tw * .3 >= this.err(other, pos, yaw, stance) - 1e-4) { f.planted = false; f.from.copy(f.pos); f.fromYaw = f.yaw; f.s = 0; f.rate = 1 / .27; } }
      if (!moving && !f.planted) { f.s = Math.min(1, f.s + dt * (f.rate || 4)); swinging = true; prog = f.s; }
      if (swinging) { // predicted landing keeps updating, so a turn mid-step still lands under the body
        f.land.set(H.x + vel.x * (left + ahead), 0, H.z + vel.z * (left + ahead)); f.land.y = this.floor(f.land.x, f.land.z); const e = ease(prog), lift = moving ? g.lift : .05; f.pos.lerpVectors(f.from, f.land, e); f.pos.y = lerp(f.from.y, f.land.y, ease(clamp(prog * 1.25))) + Math.sin(Math.PI * Math.pow(prog, .85)) * lift; f.yaw = angDamp(f.fromYaw, yaw, 1e3 * e, 1); if (e < 1) { let d = yaw - f.fromYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); f.yaw = f.fromYaw + d * e; }
        f.pitch = moving ? lerp(toe, heel, smooth(0, .88, prog)) : .3 * Math.sin(Math.PI * prog); f.s = prog; f.rate = moving ? 5 : f.rate; if (!moving && f.s >= 1) this.plant(f, 0); }
      const tn = footNormal(this.floor, f.pos.x, f.pos.z, f.yaw, t2); f.n.lerp(f.planted ? tn : UP, 1 - Math.exp(-14 * dt)).normalize();
      if (f.planted) { this.slip = Math.hypot(f.pos.x - f.lockAt.x, f.pos.z - f.lockAt.z); this.maxSlip = Math.max(this.maxSlip, this.slip); }
    }
  }
  err(f, pos, yaw, stance) { const h = this.home(f, pos, yaw, stance, t3); return Math.hypot(h.x - f.pos.x, h.z - f.pos.z) + Math.abs(Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw))) * .3; }
  // World ankle position and foot rotation: the foot rolls about the heel at strike and about the ball at push-off.
  ankle(f, outP, outQ) { q1.setFromUnitVectors(UP, f.n); q2.setFromAxisAngle(UP, f.yaw + f.side * (this.toe || 0)); outQ.multiplyQuaternions(q1, q2); const pv = f.pitch > 0 ? BALL : HEEL; t2.set(0, ANK, -pv).applyAxisAngle(X, f.pitch); t2.z += pv; outP.copy(t2.applyQuaternion(outQ)).add(f.pos); outQ.multiply(q2.setFromAxisAngle(X, f.pitch)); }
}
const m = new THREE.Matrix4(), bx = V(), by = V(), bz = V();
export function frame(dir, pole, q) { by.copy(dir).normalize().negate(); bx.crossVectors(by, pole).normalize(); bz.crossVectors(bx, by); return q.setFromRotationMatrix(m.makeBasis(bx, by, bz)); }
const D = V(), P = V(), K = V();
// Hip -> ankle: law of cosines, knee toward `pole`. Reach is capped at 99.7 % so the knee never locks straight.
export function twoBone(hip, ankle, pole, a, b, knee = K) { D.subVectors(ankle, hip); let d = D.length(); const mx = (a + b) * .997; if (d > mx) { D.multiplyScalar(mx / d); d = mx; } d = Math.max(d, Math.abs(a - b) + .05); D.normalize(); P.copy(pole).addScaledVector(D, -pole.dot(D)).normalize(); const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), s = Math.sqrt(1 - c * c); knee.copy(hip).addScaledVector(D, a * c).addScaledVector(P, a * s); return { knee, end: t3.copy(hip).addScaledVector(D, d), d }; }

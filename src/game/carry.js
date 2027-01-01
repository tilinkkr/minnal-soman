// Careful hands: the object rides on its own springs in front of the chest and the hands are solved onto its handles.
import * as THREE from 'three';
import { clamp, damp, smooth } from '../core/util.js'; import { Crit3, Osc } from '../motion/springs.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Carry {
  constructor(G) { this.G = G; this.obj = null; this.s = new Crit3(15); this.tx = new Osc(1.7, .24); this.tz = new Osc(1.7, .24); this.v = V(); this.a = V(); this.p = V(); this.level = 100; this.tilt = 0; this.yaw = 0; this.k = 0; this.dip = this.far = 0; this.lifted = true;
    // He bends from the knees and the hips to what stands low, and comes up with it.
    this.stoop = () => ({ sx: (this.dip * 1.8 + this.far) * this.k, nx: this.dip * .3 * this.k }); }
  // While this is true the hands have not closed on it yet, and the feet wait.
  get reaching() { return !!this.obj && !this.lifted; }
  lean(x, y, z) { const h = this.h = this.G.hero; this.dip = clamp(1.04 - (y - h.pos.y), 0, .75); this.far = clamp((Math.hypot(x - h.pos.x, z - h.pos.z) - .36) * 1.5, 0, .5); if (this.dip > .04 && !h.over) { h.over = this.stoop; this.k = 0; } }
  bend(dt, to) { const h = this.h; if (!h || h.over !== this.stoop) return; if (h !== this.G.hero) { h.over = null; h.crouch = 0; return; } this.k = damp(this.k, to, to ? 11 : 6, dt); h.crouch = this.dip * .5 * this.k; if (!to && this.k < .02) { h.over = null; h.crouch = 0; } }
  // Hands find the handles first (IK weight 0 > 1), then the object leaves the surface.
  take(obj, o = {}) { const h = this.G.hero; this.obj = this.last = obj; this.o = { up: 1.0, out: .37, pour: true, limit: .16, ...o }; this.t = 0; this.level = 100; this.fall = 0; this.s.set(obj.position); this.tx.set(0); this.tz.set(0); this.v.copy(h.vel); this.a.set(0, 0, 0); this.yaw = obj.rotation.y; const under = obj.userData.hold === 'under'; for (const i of [0, 1]) { const g = i ? -1 : 1; h.holdAt(i, out => this.grip(i, out), under ? h.localDir([-g * .62, .10, .78], [-g * .30, 1, .05]) : h.localDir([-g * .22, -.12, 1], [-g, .10, .12])); } h.careful = 1; h.hold = 1; h.curl[0] = h.curl[1] = .12; this.shut = under ? .22 : .78; this.put = null; this.lifted = false; obj.updateMatrixWorld(true); this.lean(obj.position.x, obj.position.y + obj.userData.grip[0][1], obj.position.z); }
  // While the hands withdraw they still aim at the last thing held.
  grip(i, out) { const ob = this.obj || this.last, g = ob.userData.grip[i]; return out.set(...g).applyMatrix4(ob.matrixWorld); }
  place(x, y, z, yaw, done) { this.put = { t: 0, p: V(x, y, z), yaw, done, from: this.obj.position.clone(), y0: this.obj.rotation.y }; this.lifted = true; this.lean(x, y + this.obj.userData.grip[0][1], z); }
  free() { const h = this.G.hero; h.setHand(0, null); h.setHand(1, null); h.careful = 0; h.hold = 0; h.curl[0] = h.curl[1] = .25; this.obj = null; }
  update(dt) {
    const o = this.obj; this.bend(dt, o && (this.put || !this.lifted) ? 1 : 0); if (!o) return; const h = this.G.hero, y = h.root.rotation.y, s = Math.sin(y), c = Math.cos(y); this.t += dt;
    if (this.put) { const q = this.put; q.t += dt / .55; const u = smooth(0, 1, q.t); o.position.lerpVectors(q.from, q.p, u); o.position.y += Math.sin(u * Math.PI) * .07; o.rotation.set(this.tx.to(0, dt) * (1 - u), q.y0 + Math.atan2(Math.sin(q.yaw - q.y0), Math.cos(q.yaw - q.y0)) * u, this.tz.to(0, dt) * (1 - u)); o.updateMatrixWorld(true); if (q.t >= 1) { const d = q.done; this.free(); d?.(); } return; }
    if (!this.lifted) { // nothing moves until both palms are on it
      o.updateMatrixWorld(true); const far = Math.max(...h.hand.map(q => (q.w < .9 ? 1 : 0) + (q.err || 0))); if (this.t < .30 || far > .045 && this.t < .95) return; this.lifted = true; h.curl[0] = h.curl[1] = this.shut; this.s.set(o.position); }
    const bob = h.bones.hips.position.y - .90; this.p.set(h.pos.x + s * this.o.out, h.pos.y + this.o.up + bob * .35, h.pos.z + c * this.o.out); this.s.to(this.p, dt, 15, o.position); this.yaw += Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)) * (1 - Math.exp(-9 * dt));
    this.p.copy(h.vel).sub(this.v).divideScalar(dt); this.v.copy(h.vel); this.a.lerp(this.p, 1 - Math.exp(-14 * dt)); const af = clamp(this.a.x * s + this.a.z * c, -14, 14), as = clamp(this.a.x * c - this.a.z * s, -14, 14), jog = smooth(1.35, 2.6, h.speed), n = Math.sin(this.G.R.time * 11) * jog * 9 + Math.sin(this.G.R.time * 5.3) * .4;
    const tx = this.tx.to(0, dt, -af * 1.15 + n), tz = this.tz.to(0, dt, as * 1.15 + n * .6); o.rotation.set(clamp(tx, -.5, .5), this.yaw, clamp(tz, -.5, .5)); this.tilt = Math.hypot(tx, tz); o.updateMatrixWorld(true);
    if (this.o.pour) { const sp = Math.max(0, this.tilt - this.o.limit); if (sp > 0) { this.level = Math.max(0, this.level - sp * dt * 160); if (Math.random() < dt * 40) this.G.fx.d.put(o.position.x + s * .16, o.position.y + .12, o.position.z + c * .16, s * .5, .3, c * .5, .8, .8, .8, .35, .03, .5, 6, .5); } }
    else { (o.userData.p || []).forEach((m, i) => { const k = i * i * .0011 + i * .0022; m.position.x = -tz * k * 9; m.position.z = tx * k * 9; }); this.level = clamp(100 - this.tilt / this.o.limit * 100, 0, 100); if (this.tilt > this.o.limit) { this.fall += dt; if (this.fall > .05) return this.o.drop?.(); } else this.fall = 0; }
  }
}

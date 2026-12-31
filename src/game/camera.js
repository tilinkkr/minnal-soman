// The camera flies itself. A keyboard player never has to touch the mouse; the mouse always wins the moment it moves.
import * as THREE from 'three';
import { clamp, lerp, damp, smooth } from '../core/util.js'; import { Crit, Crit3 } from '../motion/springs.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const CAM = { tauWalk: .45, tauRun: .28, maxWalk: 1.15, maxRun: 1.45, mouseHold: 1.3, aheadWalk: .6, aheadRun: 1.9, pullIn: .05, pushOut: .60 };
// How fast the view should turn to end up behind the hero. Facing the lens (walking back) barely turns it, so S never spins the world.
export function followRate(diff, speed) { const run = smooth(2, 4, speed), a = Math.abs(diff), k = smooth(3.0, 2.1, a) * smooth(.2, 1.0, speed); return clamp(diff / lerp(CAM.tauWalk, CAM.tauRun, run), -1, 1) * Math.min(1, a * 1.4) * lerp(CAM.maxWalk, CAM.maxRun, run) * k; }
export class Eye {
  constructor(G) { this.G = G; this.rate = new Crit(6); this.y = new Crit(6); this.ahead = new Crit3(3.2); this.dist = 3; this.fov = 50; this.idle = 9; this.pos = V(); this.look = V(); this.a = V(); this.b = V(); this.t = V(); this.fresh = true; this.blend = null; this.dip = new Crit(16); this.roll = 0; this.trauma = 0; this.kick = 0; this.fight = V(); this.fw = 0; }
  tall() { return this.G.R.camera.aspect < .8; } // a phone held upright
  reset() { this.fresh = true; }
  // Leaving a cutscene: glide from the last shot instead of cutting.
  handoff() { const c = this.G.R.camera; this.fresh = true; this.blend = { t: 0, p: c.position.clone(), q: c.quaternion.clone(), f: c.fov }; }
  hit(k) { this.trauma = Math.min(1, this.trauma + k); }
  clear(t, f, D) { const G = this.G; let d = D; for (let s = .5; s <= D; s += .25) { const x = t.x - f.x * s, z = t.z - f.z * s, y = t.y - f.y * s; if (y < 3.1 && (G.solid(x, z, .14, y) || G.traffic?.over(x, z, .42))) { d = Math.max(.75, s - .35); break; } } return d; }
  follow(dt, o = {}) {
    const G = this.G, h = G.hero, I = G.in, sp = h.speed, run = smooth(2, 4, sp), foe = o.foe; this.idle = I.moved ? 0 : this.idle + dt; I.moved = false;
    if (this.fresh) { this.y.set(h.pos.y); this.ahead.set(V()); this.rate.set(0); }
    this.fw = damp(this.fw, foe ? 1 : 0, 3.5, dt); if (foe) { this.t.copy(foe.pos); this.fight.x = damp(this.fight.x || this.t.x, this.t.x, 5, dt); this.fight.z = damp(this.fight.z || this.t.z, this.t.z, 5, dt); } else if (this.fw < .01) this.fight.set(0, 0, 0);
    let want = 0; if (this.idle > CAM.mouseHold) { if (foe) { const to = Math.atan2(this.fight.x - h.pos.x, this.fight.z - h.pos.z), side = wrap(I.yaw - to) >= 0 ? 1 : -1, df = wrap(to + side * (this.tall() ? .52 : 1.0) - I.yaw); want = clamp(df * 2.2, -1.9, 1.9); } else want = followRate(wrap((o.yaw ?? h.yaw) - I.yaw), sp); I.pitch = damp(I.pitch, foe ? .10 : .13 + h.slope * -.24 - (h.air.up ? -.10 : 0), 1.6, dt); } I.yaw += this.rate.to(want, dt) * dt;
    const y = I.yaw, p = clamp(I.pitch, -.25, .7), f = this.a.set(Math.sin(y) * Math.cos(p), -Math.sin(p), Math.cos(y) * Math.cos(p)), L = lerp(CAM.aheadWalk, CAM.aheadRun, run) * smooth(.3, 1.4, sp) * (1 - this.fw); this.b.copy(h.vel).setLength(sp > .05 ? L : 0); this.ahead.to(this.b, dt, 3.2, this.b);
    const up = h.air.up ? h.pos.y : G.floor(h.pos.x, h.pos.z), t = this.t.set(h.pos.x - Math.cos(y) * .42 * (1 - this.fw) + this.b.x, this.y.to(up, dt, h.air.up ? 9 : 6) + 1.48, h.pos.z + Math.sin(y) * .42 * (1 - this.fw) + this.b.z); if (this.fw > .01) { t.x = lerp(t.x, (h.pos.x + this.fight.x) / 2, this.fw); t.z = lerp(t.z, (h.pos.z + this.fight.z) / 2, this.fw); t.y -= .22 * this.fw; }
    const gap = foe ? Math.hypot(h.pos.x - this.fight.x, h.pos.z - this.fight.z) : 0, D = (o.dist ?? 2.9) + clamp(sp - 2, 0, 3) * .25 + this.fw * (.35 + clamp(gap - 1, 0, 4) * .55) * (this.tall() ? 1.5 : 1) + (this.tall() ? .35 + this.fw * .5 : 0), d = this.clear(t, f, D); this.dist = this.fresh ? d : damp(this.dist, d, d < this.dist ? 3 / CAM.pullIn : 2.2 / CAM.pushOut, dt); this.dip.to(0, dt);
    const P = this.pos.set(t.x - f.x * this.dist, 0, t.z - f.z * this.dist); P.y = Math.max(t.y - f.y * this.dist, G.ground(P.x, P.z) + .3) + this.dip.x; this.look.copy(t).addScaledVector(f, 4); this.look.y += this.dip.x * .5; this.kick = damp(this.kick, 0, 7, dt); this.out(dt, 50 + clamp(sp - 2, 0, 3) * 3 + this.kick - this.fw * 3, 0);
  }
  out(dt, fov, roll) { const c = this.G.R.camera, T = this.G.R.time, k = this.trauma * this.trauma; this.trauma = Math.max(0, this.trauma - dt * 2.2); this.fov = this.fresh ? fov : damp(this.fov, fov, 6, dt); this.fresh = false; c.position.copy(this.pos); c.up.set(0, 1, 0); c.lookAt(this.look); c.rotateZ(roll + k * .035 * Math.sin(T * 61)); c.rotateX(k * .03 * Math.sin(T * 53 + 1)); let F = this.fov; const B = this.blend; if (B && B.p.distanceTo(this.pos) > 12) this.blend = null; else if (B) { B.dur ??= clamp(B.p.distanceTo(this.pos) * .16, .4, 1.3); B.t += dt; const u = smooth(0, 1, B.t / B.dur); c.position.lerpVectors(B.p, this.pos, u); c.quaternion.slerpQuaternions(B.q, c.quaternion.clone(), u); F = lerp(B.f, F, u); if (B.t >= B.dur) this.blend = null; } if (c.aspect < 1) F *= B ? 1 : 1.25 + .1 * this.fw; if (Math.abs(c.fov - F) > .01) { c.fov = F; c.updateProjectionMatrix(); } }
}

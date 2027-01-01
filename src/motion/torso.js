// STEP 03 counter rotation + STEP 05 additive lean.
import { clamp, smooth, angDamp } from '../core/util.js';
import { Crit } from './springs.js';
export class Torso {
  constructor() { this.roll = new Crit(9); this.pitch = new Crit(8); this.lead = new Crit(11); this.head = new Crit(18); this.sp = 0; this.yr = new Crit(14); }
  // want = where the keys point, yaw = where the hips point. Head leads (fast spring), chest follows, hips arrive last.
  update(dt, { P, phase, speed, yawRate, turn, g, slope = 0, k = 1 }) {
    const yr = this.yr.to(yawRate, dt), aF = clamp((speed - this.sp) / Math.max(dt, 1e-3), -14, 14); this.sp = speed;
    const roll = this.roll.to(clamp(-yr * speed * .024, -.16, .16), dt), pitch = this.pitch.to(clamp(aF * .035, -.20, .24), dt), c = Math.cos(phase * 6.28319), w = smooth(.3, 1.6, speed), r = smooth(2, 4, speed);
    // Pelvis follows the forward leg, ribcage answers the other way, so angular momentum cancels.
    const hy = -.115 * c * w * (1 + r * .5) * k, chest = (.17 + .10 * r) * c * w * k, lead = this.lead.to(clamp(turn, -1, 1), dt), head = this.head.to(clamp(turn, -1.1, 1.1), dt);
    P.hy += hy; P.sy += chest - hy + lead * .42; P.ny += -chest * .8 + (head - lead * .42) * .55; P.hz += Math.sin(phase * 6.28319) * .045 * w * k; P.sz -= Math.sin(phase * 6.28319) * .06 * w * k;
    P.sx += pitch + slope * .55; P.nz -= roll * .55; P.nx -= pitch * .5; P.roll = (P.roll || 0) + roll; return { roll, pitch, lead };
  }
}

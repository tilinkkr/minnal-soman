// STEP 10 motion warping: bend a move so it ends exactly on a target, even a moving one.
import { clamp } from '../core/util.js';
const ease = t => t * t * (3 - 2 * t), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Warp {
  // target() -> {x,z,yaw,y?}, read every tick. arc = height of the vault above the straight line.
  start(root, target, dur, { arc = 0, maxStretch = 1e9, done } = {}) { const t = target(); if (Math.hypot(t.x - root.x, t.z - root.z) > maxStretch) return false; Object.assign(this, { on: true, t: 0, dur, target, arc, done, y0: root.y, last: 0 }); return true; }
  // Each tick takes the same share of the remaining error as the ease curve has left. The correction therefore
  // vanishes where the curve is still (no skating) and the final frame lands on the target exactly.
  update(dt, root, yaw) { if (!this.on) return yaw; const a = ease(clamp(this.t / this.dur)); this.t += dt; const u = clamp(this.t / this.dur), b = ease(u), k = u >= 1 ? 1 : clamp((b - a) / Math.max(1 - a, 1e-6)), g = this.target(); root.x += (g.x - root.x) * k; root.z += (g.z - root.z) * k; if (g.y !== undefined) { const base = this.last === 0 ? root.y : root.y - this.last; const ny = base + (g.y - base) * k; this.last = u >= 1 ? 0 : Math.sin(u * Math.PI) * this.arc; root.y = ny + this.last; } if (g.yaw !== undefined) yaw += clamp(wrap(g.yaw - yaw), -1e3, 1e3) * k; if (u >= 1) { this.on = false; this.done?.(); } return yaw; }
}

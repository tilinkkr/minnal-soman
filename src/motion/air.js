// STEP 07 anticipation (jump), STEP 08 hang time, STEP 09 landing recovery.
import { clamp, smooth } from '../core/util.js';
import { Osc } from './springs.js';
export const G0 = 9.81, APEX = 1.8, WIND = .09;
export const gravityScale = vy => Math.abs(vy) < APEX ? .62 : vy > 0 ? 1 : 1.38;
export const landTier = (v, fwd) => v < 4.5 ? 'soft' : v < 8.5 ? 'medium' : fwd ? 'roll' : 'heavy';
export class Air {
  constructor() { this.state = 'ground'; this.vy = 0; this.t = 0; this.knee = new Osc(3.2, .62); this.tier = null; this.on = {}; }
  jump(v = 3.4) { if (this.state !== 'ground') return false; this.state = 'wind'; this.t = 0; this.v0 = v; return true; }
  launch(v) { this.state = 'air'; this.t = 0; this.vy = v; }
  get busy() { return this.state === 'roll' || this.state === 'brace'; } get up() { return this.state === 'air'; }
  // pos.y is only written while airborne. Returns true on the frame of touchdown.
  update(dt, pos, floorY, fwd, speed) { this.t += dt; let hit = false; if (this.hold) { this.state = 'air'; this.vy = this.hold.v; return false; } // a vault: the warp moves the body, the pose still reads as flight
    if (this.state === 'ground' && pos.y - floorY > .55) this.launch(0);
    if (this.state === 'wind' && this.t >= WIND) { this.launch(this.v0); this.on.takeoff?.(); }
    if (this.state === 'air') { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { const g = G0 * gravityScale(this.vy); pos.y += this.vy * h - .5 * g * h * h; this.vy -= g * h; } if (this.vy < 0 && pos.y <= floorY) { pos.y = floorY; hit = true; const v = this.impact = -this.vy; this.tier = landTier(v, fwd); this.knee.kick(-clamp(v * .42, .5, 4.2)); this.vy = 0; this.t = 0; this.state = this.tier === 'soft' ? 'ground' : this.tier === 'roll' ? 'roll' : 'brace'; this.on.land?.(this.tier, v, speed); } }
    else if (this.state === 'brace' && this.t > (this.tier === 'heavy' ? .62 : .32)) this.state = 'ground'; else if (this.state === 'roll' && this.t > .62) this.state = 'ground';
    this.knee.to(0, dt); return hit; }
  // How far the pelvis dips: crouch before take-off, then the spring absorbs the impact.
  get dip() { const w = this.state === 'wind' ? .13 * smooth(0, 1, this.t / WIND) : 0, b = this.state === 'brace' ? (this.tier === 'heavy' ? .42 : .28) * smooth(0, .07, this.t) * (1 - smooth(this.tier === 'heavy' ? .3 : .12, this.tier === 'heavy' ? .62 : .32, this.t)) : 0; return clamp(w + b - this.knee.x, -.03, .50); }
  pose(P) { const v = this.vy;
    if (this.state === 'wind') { const k = smooth(0, 1, this.t / WIND); P.sx += .32 * k; P.aLx += .55 * k; P.aRx += .55 * k; P.nx -= .2 * k; }
    if (this.state === 'air') { const up = smooth(0, 3.2, v), dn = smooth(-.6, -4.5, v), ap = 1 - Math.max(up, dn); P.tL = -.95 * up - .75 * ap - .42 * dn; P.kL = 1.35 * up + 1.15 * ap + .42 * dn; P.tR = .25 * up + .20 * ap - .22 * dn; P.kR = .55 * up + .95 * ap + .35 * dn; P.fL = P.fR = -.25 * dn; P.sx = .10 * up - .03 * ap + .22 * dn; P.aLx = -.5 * up + .1 * ap - .5 * dn; P.aRx = -2.2 * up - 1.2 * ap - .4 * dn; P.aLz = .35 * up + 1.15 * ap + .75 * dn; P.aRz = .25 * up + 1.0 * ap + .75 * dn; P.eL = P.eR = .5; }
    if (this.state === 'brace') { const k = 1 - smooth(this.tier === 'heavy' ? .34 : .14, this.tier === 'heavy' ? .62 : .32, this.t); P.sx += (this.tier === 'heavy' ? .75 : .55) * k; P.aLx -= 1.0 * k; P.aRx -= .3 * k; P.aLz += .35 * k; P.nx -= .35 * k; }
    if (this.state === 'roll') { P.tL = P.tR = -1.9; P.kL = 2.1; P.kR = 1.8; P.sx = .9; P.nx = .5; P.aLx = P.aRx = -1.1; P.eL = P.eR = 1.7; } }
  get spin() { return this.state === 'roll' ? smooth(0, .52, this.t) * Math.PI * 2 : 0; }
}

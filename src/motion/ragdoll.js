// STEP 15 active ragdoll. Two tiers, both PD: `Flinch` keeps the feet planted and lets the hit body part go soft;
// `Ragdoll` hands the whole body to a particle rig whose joints still pull toward a protective pose.
import * as THREE from 'three';
import { clamp, smooth } from '../core/util.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Flinch { // torque = Kp * angle error - Kd * angular velocity, per axis
  constructor() { this.j = { spine: [0, 0, 0, 0, 0, 0], neck: [0, 0, 0, 0, 0, 0], arm: [0, 0, 0, 0, 0, 0] }; this.soft = 0; }
  hit(local, power, where) { this.soft = .22; const s = power * .55, a = where === 'chest' ? 1.2 : .7; this.j.spine[3] += local.z * s * a; this.j.spine[5] -= local.x * s * a; this.j.spine[4] += local.x * s * .8; this.j.neck[3] += local.z * s * (where === 'head' ? 1.5 : .5); this.j.neck[4] += local.x * s * 1.6; this.j.arm[3] += s * .9; }
  update(dt) { this.soft = Math.max(0, this.soft - dt); const w = this.soft > 0 ? .25 : 1, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n; for (const k in this.j) { const j = this.j[k], Kp = (k === 'neck' ? 260 : 190) * w, Kd = 17 * Math.sqrt(w) + 2; for (let s = 0; s < n; s++) for (let i = 0; i < 3; i++) { j[i + 3] += (-Kp * j[i] - Kd * j[i + 3]) * h; j[i] = clamp(j[i] + j[i + 3] * h, -.95, .95); } } }
  add(P) { const { spine: s, neck: n, arm: a } = this.j; P.sx += s[0]; P.sy += s[1]; P.sz += s[2]; P.nx += n[0]; P.ny += n[1]; P.nz += n[2]; P.aLx -= a[0] * .5; P.aRx -= a[0] * .4; P.aLz += a[0] * .4; P.aRz += a[0] * .4; }
}
export const PT = ['hips', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hiL', 'knL', 'ftL', 'hiR', 'knR', 'ftR'], I = Object.fromEntries(PT.map((n, i) => [n, i]));
const LINK = [['hips', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['chest', 'shL'], ['chest', 'shR'], ['neck', 'shL'], ['neck', 'shR'], ['shL', 'shR'], ['hips', 'shL'], ['hips', 'shR'], ['hips', 'hiL'], ['hips', 'hiR'], ['hiL', 'hiR'], ['chest', 'hiL'], ['chest', 'hiR'], ['shL', 'elL'], ['elL', 'haL'], ['shR', 'elR'], ['elR', 'haR'], ['hiL', 'knL'], ['knL', 'ftL'], ['hiR', 'knR'], ['knR', 'ftR'], ['head', 'chest']].map(([a, b]) => [I[a], I[b]]);
const RAD = PT.map(n => n === 'hips' || n === 'chest' ? .11 : n === 'head' ? .10 : n[0] === 's' || n.startsWith('hi') ? .08 : .05), MASS = PT.map(n => n === 'hips' || n === 'chest' ? .35 : n === 'head' ? .8 : 1);
export class Ragdoll {
  constructor(floor) { this.floor = floor; this.on = false; this.p = PT.map(() => V()); this.q = PT.map(() => V()); this.L = null; this.t = 0; this.still = 0; }
  // points: current joint positions; vel: body velocity; imp: impulse velocity; at: particle that was struck
  start(points, vel, imp, at = 'head') { this.on = true; this.t = this.still = 0; const dt = 1 / 120, hit = this.p[I[at]]; points.forEach((v, i) => this.p[i].copy(v)); this.p.forEach((p, i) => { const f = Math.exp(-p.distanceTo(hit) * 1.7); this.q[i].copy(p).addScaledVector(vel, -dt).addScaledVector(imp, -dt * (.45 + .75 * f)); }); this.L = LINK.map(([a, b]) => points[a].distanceTo(points[b])); }
  // pose: target joint positions relative to the hips, already turned to the ragdoll's own frame
  update(dt, pose, block) { this.t += dt; const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, w = .15 + .25 * smooth(.3, 1.2, this.t), Kp = 90 * w, { p, q } = this; let sp = 0;
    for (let s = 0; s < n; s++) { for (let i = 0; i < p.length; i++) { const v = V().subVectors(p[i], q[i]).multiplyScalar(.996); q[i].copy(p[i]); if (v.length() > 14 * h) v.setLength(14 * h); p[i].add(v); p[i].y -= 9.81 * 1.15 * h * h; if (pose && i > 3) { const e = V().copy(pose[i]).add(p[0]).sub(p[i]); p[i].addScaledVector(e, Kp * h * h * MASS[i]); } }
      for (let it = 0; it < 7; it++) { LINK.forEach(([a, b], k) => { const d = V().subVectors(p[b], p[a]), l = d.length() || 1e-5, wa = MASS[a], wb = MASS[b], f = (l - this.L[k]) / l / (wa + wb); p[a].addScaledVector(d, f * wa); p[b].addScaledVector(d, -f * wb); });
        for (let i = 0; i < p.length; i++) { const y = this.floor(p[i].x, p[i].z) + RAD[i]; if (p[i].y < y) { p[i].y = y; q[i].x += (p[i].x - q[i].x) * .32; q[i].z += (p[i].z - q[i].z) * .32; q[i].y = Math.max(q[i].y, y - .0012); } } } if (block && s === n - 1) for (let i = 0; i < p.length; i++) { const x = p[i].x, z = p[i].z; block(p[i], RAD[i]); const dx = p[i].x - x, dz = p[i].z - z; if (dx || dz) { const l = Math.hypot(dx, dz), vx = x - q[i].x, vz = z - q[i].z, into = Math.min(0, (vx * dx + vz * dz) / l); q[i].x = p[i].x - (vx - 1.25 * into * dx / l) * .8; q[i].z = p[i].z - (vz - 1.25 * into * dz / l) * .8; } } }
    for (let i = 0; i < p.length; i++) sp += p[i].distanceTo(q[i]) / h; sp /= p.length; this.speed = sp; this.still = sp < .45 ? this.still + dt : 0; return this.still > .30 || this.t > 3.2; }
}

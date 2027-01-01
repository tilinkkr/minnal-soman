// Runs the 15 steps in a fixed order every frame:
// velocity > gait > anticipation/air > counter rotation + lean > strike > flinch > inertialization > pelvis > surface normal + foot lock > hand IK
import * as THREE from 'three';
import { clamp, lerp, damp, smooth, angDamp } from '../core/util.js';
import { A, sA, cA, L1, L2, J, buildBones } from '../actors/skeleton.js';
import { Gait, stanceKnee, load } from './gait.js'; import { PLAIN } from './style.js'; import { Legs, twoBone, frame } from './legs.js'; import { Torso } from './torso.js'; import { Air } from './air.js'; import { solveArm } from './arm.js'; import { Inertial, quintic } from './inertial.js'; import { Crit, Osc } from './springs.js'; import { MOVES, chain, fistPath, lengthOf, impactAt } from './strike.js'; import { Flinch, Ragdoll, PT } from './ragdoll.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), sub = (a, b) => V(J[b][0] - J[a][0], J[b][1] - J[a][1], J[b][2] - J[a][2]), DN = V(0, -1, 0), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Exact rest vectors, so solved ankles and wrists land on target to the millimetre.
const LEG = ['L', 'R'].map(s => { const a = sub('thigh' + s, 'shin' + s), b = sub('shin' + s, 'foot' + s); return { a: a.length(), b: b.length(), qa: Q().setFromUnitVectors(a.clone().normalize(), DN), qb: Q().setFromUnitVectors(b.clone().normalize(), DN), off: sub('hips', 'thigh' + s) }; });
export const ARM = [1, -1].map(g => ({ upper: V(g * sA * L1, -cA * L1, 0), lower: V(g * sA * L2, -cA * L2, 0), hinge: V(-cA, -sA * g, 0) }));
const UPPER = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR'], LOWER = ['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'], LS = ['L', 'R'];
const BONE_OF = { hips: 'hips', chest: 'chest', neck: 'neck', head: 'head', shL: 'armL', elL: 'foreL', haL: 'handL', shR: 'armR', elR: 'foreR', haR: 'handR', hiL: 'thighL', knL: 'shinL', ftL: 'footL', hiR: 'thighR', knR: 'shinR', ftR: 'footR' };
// Rest frame of each hand: which way the fingers and the palm point before anything moves.
export const PALM = [1, -1].map(g => ({ along: V(g * sA, -cA, 0), palm: V(-g * cA, -sA, 0) })), FIST = .09;
const pF = V(), pP = V(), pA = V(), pB = V(), q4 = Q(), q5 = Q(), perp = (v, n) => v.addScaledVector(n, -v.dot(n)), signed = (a, b, n) => Math.atan2(pA.crossVectors(a, b).dot(n), a.dot(b));
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = Q(), q2 = Q(), q3 = Q(), qh = Q(), m4 = new THREE.Matrix4();
export class Rig {
  constructor(floor = () => 0) {
    const s = buildBones(); this.bones = s.bones; this.root = s.root; this.body = s.body; this.boneList = s.list; this.floor = floor;
    this.t = Math.random() * 10; this.yaw = 0; this.mode = 'stand'; this.seat = .62; this.over = null; this.talk = 0; this.tk = 0; this.look = null; this.lx = this.ly = 0;
    this.careful = 0; this.combat = 0; this.cw = 0; this.crouch = 0; this.hold = 0; this.legT = null; this.vel = V(); this.speed = 0; this.prev = V(); this.fresh = true;
    this.style = PLAIN; this.ride = 0; this.hx = new Crit(9); this.gait = new Gait(); this.legs = new Legs((x, z) => this.floor(x, z)); this.torso = new Torso(); this.air = new Air(); this.flinch = new Flinch(); this.rag = new Ragdoll((x, z) => this.floor(x, z));
    this.inU = new Inertial(UPPER.map(n => this.bones[n])); this.inL = new Inertial(LOWER.map(n => this.bones[n])); this.hy = new Crit(20, .93); this.hipOff = null; this.hand = [0, 1].map(() => ({ f: null, w: 0, want: 0, p: V(), err: 0, dir: null, F: V(), P: V() })); this.atk = null; this.getUp = 1; this.stance = { wide: .008, stagger: .02 }; this.lean = { roll: 0, pitch: 0 }; this.slope = 0; this.asleep = false; this.wantY = 0; this.lastOver = null; this.lastMode = 'stand'; this.gw = 0; this.bq = Q();
    // Flight: v is the real velocity; fist, curl, limp and hold are what the body is being asked to do (0 or 1), k* how far it has got.
    this.fly = { v: V(), pv: V(), a: V(), fist: 0, curl: 0, limp: 0, hold: 0, spinT: 0, spinS: 1, spin: 0, ta: new Osc(.62, .52), pitch: new Crit(9), roll: new Crit(8), kf: 0, kc: 0, kl: 0, kh: 0, fast: 0, brake: 0 };
    this.air.on.takeoff = () => this.inL.begin(.10); this.air.on.land = (tier, v, sp) => { this.legs.reset(this.root.position, this.root.rotation.y, { wide: .03, stagger: .11 }); this.inL.begin(tier === 'roll' ? .18 : .12); this.onLand?.(tier, v, sp); };
  }
  get pos() { return this.root.position; }
  place(x, y, z, yaw) { this.root.position.set(x, y, z); this.root.quaternion.identity(); this.root.rotation.set(0, yaw, 0); this.yaw = yaw; this.fresh = true; this.asleep = false; this.rag.on = false; this.air.state = 'ground'; this.air.knee.set(0); this.atk = null; return this; }
  headPos(v = V()) { return this.bones.head.getWorldPosition(v).add(v4.set(0, .07, 0)); }
  setHand(i, f, snap, dir) { const h = this.hand[i]; if (f) { h.f = f; h.dir = dir || null; } h.want = f ? 1 : 0; if (snap) h.w = h.want; }
  // Put the PALM (not the wrist) on a point. dir(F, P) sets where the fingers and the palm face, in world space.
  holdAt(i, point, dir, snap) { const h = this.hand[i]; this.setHand(i, o => { point(o); dir(h.F, h.P); h.F.normalize(); h.P.normalize(); return o.addScaledVector(h.F, -.072).addScaledVector(h.P, -.026); }, snap, dir); }
  // Same, but directions are given in the body's own frame: [right-to-left, up, forward].
  localDir(F, P) { return (f, p) => { f.set(...F).applyQuaternion(this.root.quaternion); p.set(...P).applyQuaternion(this.root.quaternion); }; }
  jump(v) { return this.mode === 'stand' && !this.rag.on && this.air.jump(v); }
  strike(name, target) { const m = MOVES[name]; this.atk = { name, m, t: 0, target, hit: false }; return this.atk; }
  basePose(dt) {
    const t = this.t, b = Math.sin(t * 1.5), P = { hx: 0, hy: 0, hz: 0, sx: .02 + b * .008, sy: 0, sz: 0, cx: b * .014, nx: 0, ny: 0, nz: 0, aLx: .04, aLy: 0, aLz: .13, eL: .22, aRx: .04, aRy: 0, aRz: .13, eR: .22, wL: 0, wR: 0, tL: -.1, tR: -.1, kL: .2, kR: .2, zL: .035, zR: .035, fL: 0, fR: 0, roll: 0 }, m = this.mode;
    if (m === 'stand') { const g = this.g, w = smooth(.15, 1.0, this.speed), i = 1 - w, s = Math.sin(t * .42), a = (this.gait.phase - .035) * 6.28319, c = Math.cos(a), cb = this.cw;
      const ct = (this.o?.contra || 0) * i * (1 - cb); P.hz = s * .022 * i + ct; P.hy += ct * 1.6; P.sz = -s * .03 * i - ct * 1.7; P.nz += ct * .9; P.sy = Math.sin(t * .31) * .04 * i; P.sx += g.lean * w; const el = lerp(.22, g.elbow, w); P.aLx += c * g.arm * w; P.aRx -= c * g.arm * w; P.eL = el - c * .22 * w * g.arm; P.eR = el + c * .22 * w * g.arm; P.aLz = P.aRz = .12 + .05 * smooth(2, 4, this.speed); P.nx -= g.lean * .4 * w;
      if (cb) { P.sx = lerp(P.sx, .20, cb); P.hy += -.30 * cb; P.sy += .16 * cb; P.ny += .14 * cb; P.aLx = lerp(P.aLx, -.95, cb); P.aRx = lerp(P.aRx, -.80, cb); P.eL = lerp(P.eL, 1.7, cb); P.eR = lerp(P.eR, 1.9, cb); P.aLz = lerp(P.aLz, .10, cb); P.aRz = lerp(P.aRz, .14, cb); } }
    if (m === 'sit' || m === 'ride') { P.tL = P.tR = -1.48; P.kL = P.kR = 1.42; P.zL = P.zR = .10; P.sx = .06 + b * .01; P.aLx = P.aRx = -.42; P.eL = P.eR = .85; P.aLz = P.aRz = .10; }
    if (m === 'ride') { P.sx = .16; P.tL = P.tR = -1.25; P.kL = P.kR = 1.3; P.aLx = P.aRx = -.95; P.eL = P.eR = .7; }
    if (m === 'fly') this.flyPose(P, t);
    this.tk = damp(this.tk, this.talk, 6, dt); const w = this.tk * (this.hold ? .15 : m === 'stand' ? 1 : .8); if (w > .01) { const q = t; P.aRx += w * (-.42 + .18 * Math.sin(q * 2.3)); P.eR += w * (.95 + .32 * Math.sin(q * 3.1 + 1)); P.aRy += w * .28 * Math.sin(q * 1.7); P.wR += w * .3 * Math.sin(q * 3.7); P.aLx += w * (-.14 + .12 * Math.sin(q * 1.4 + 2)); P.eL += w * (.45 + .28 * Math.sin(q * 1.9 + 4)); P.nx += w * .055 * Math.sin(q * 2.9); P.nz += w * .06 * Math.sin(q * 1.3); P.sy += w * .05 * Math.sin(q * .9); }
    if (this.over) Object.assign(P, typeof this.over === 'function' ? this.over(t, P) : this.over); return P;
  }
  // What the limbs do in the air. Nothing holds the legs up, so they always answer late: they trail in speed, swing forward when he brakes, drift against a turn.
  flyPose(P, t) { const F = this.fly, S = Math.sin, f = F.fast, h = 1 - f, b = F.brake * h, mix = (o, k) => { for (const n in o) P[n] = lerp(P[n], o[n], k); }, lag = clamp(-F.ls * .035, -.35, .35);
    mix({ sx: .10 + S(t * 1.7) * .02, tL: -.62 + S(t * 1.7) * .06, kL: 1.12 + S(t * 1.7 + .6) * .08, tR: .06 + S(t * 1.7 + 1.9) * .05, kR: .42 + S(t * 1.7 + 2.4) * .06, fL: 1.35, fR: .95, aLx: -.22, aRx: -.12, aLz: .52 + S(t * 1.7 + 1) * .05, aRz: .52 + S(t * 1.7 + 1.4) * .05, eL: .55, eR: .55 }, 1);
    mix({ sx: -.16, tL: .16 + S(t * 9) * .02, kL: .16, tR: .02 + S(t * 9 + 2) * .02, kR: .46, fL: .85, fR: 1.0, aLx: .42, aRx: .42, aLz: .22, aRz: .22, eL: .18, eR: .18 }, f); P.nx -= .35 * f;
    P.tL -= .55 * b; P.tR -= .75 * b; P.sx -= .18 * b; P.aLz += .5 * b; P.aRz += .5 * b; P.hz += lag * .4; P.zL += lag; P.zR -= lag;
    mix({ aRx: -2.86, aRz: .06, eR: .06, aLx: .30, aLz: .16, eL: 1.75, sy: .22, tL: .20, kL: .10, tR: .10, kR: .22 }, F.kf);
    mix({ sx: .62, nx: .30, tL: -1.62, kL: 2.05, tR: -1.35, kR: 1.95, fL: .8, fR: .8, aLx: -1.05, aRx: -1.05, aLz: -.06, aRz: -.06, eL: 2.05, eR: 2.05 }, F.kc);
    mix({ sx: .46 + S(t * 2.6) * .05, nx: .55, tL: -.30, kL: .55, tR: -.12, kR: .40, aLx: .02, aRx: .06, aLz: .26, aRz: .26, eL: .30, eR: .30, sz: S(t * 1.3) * .06 }, F.kl);
    const A0 = this.atk; if (A0?.m.kick) { const k = chain(A0.m, A0.t); P.sx -= .55 * k.drive; P.tL -= .25 * k.drive; P.kL += .7 * k.drive; P.tR = lerp(P.tR, -1.5, k.coil); P.kR = lerp(P.kR, 2.2, k.coil); } }
  // Turn the whole body about the pelvis: nose down with speed, bank into a turn, roll about its own length, tumble when thrown.
  flyBody(dt, yaw) { const F = this.fly, s = Math.sin(yaw), c = Math.cos(yaw), v = F.v; F.a.lerp(v1.subVectors(v, F.pv).divideScalar(dt).clampLength(0, 90), 1 - Math.exp(-10 * dt)); F.pv.copy(v); const vf = v.x * s + v.z * c, vs = v.x * c - v.z * s, sp = v.length(), af = F.a.x * s + F.a.z * c; F.ls = damp(F.ls || 0, F.a.x * c - F.a.z * s, 6, dt);
    const go = smooth(9, 20, sp) * smooth(-.1, .5, sp > .1 ? (vf + Math.abs(v.y) * .6) / sp : 0) * (1 - F.hold); F.fast = damp(F.fast, go * (1 - F.limp), 7, dt); F.brake = damp(F.brake, sp > 3 ? smooth(8, 34, -(F.a.dot(v)) / sp) : 0, 9, dt); for (const [k, n] of [['kf', 'fist'], ['kc', 'curl'], ['kl', 'limp'], ['kh', 'hold']]) F[k] = damp(F[k], F[n], k === 'kf' ? 14 : 9, dt);
    const along = Math.atan2(Math.max(vf, .1), v.y), pitch = F.pitch.to(lerp(clamp(vf * .035 + af * .006, -.45, .55), clamp(along, .15, 2.5), F.fast) * (1 - .8 * F.kh), dt, 11), roll = F.roll.to(clamp(-vs * .034 - F.ls * .008, -.75, .75) * (1 - .7 * F.kh), dt, 9); if (F.spinT > 0) { F.spinT -= dt; F.spin += dt / .46 * 6.28319 * F.spinS; if (F.spinT <= 0) F.spin = 0; }
    const sp1 = F.spinT > 0 ? 6.28319 * F.spinS * smooth(0, 1, Math.abs(F.spin) / 6.28319) : 0, tum = F.ta.to(0, dt); F.tilt = pitch + tum; this.body.rotation.set(F.tilt, 0, roll); this.body.quaternion.multiply(q1.setFromAxisAngle(v2.set(0, 1, 0), sp1)); v3.set(0, this.seat, 0).applyQuaternion(this.body.quaternion); this.body.position.set(-v3.x, this.seat - v3.y, -v3.z); }
  updateRig(dt) {
    this.t += dt; this.dt = dt; this.legs.toe = this.style.toe * (1 - this.cw); const root = this.root, p = root.position, B = this.bones; if (this.asleep) return;
    if (this.rag.on) return this.ragdoll(dt);
    // Velocity comes from what the body really did, so paths, player input and motion warps all animate alike.
    v1.subVectors(p, this.prev).divideScalar(dt); const fly = this.mode === 'fly'; if (this.fresh || !fly && Math.hypot(p.x - this.prev.x, p.z - this.prev.z) > .9) { this.fresh = true; v1.set(0, 0, 0); this.vel.set(0, 0, 0); this.speed = 0; this.gait.phase = 0; } this.prev.copy(p); v1.y = 0; this.vel.lerp(v1, 1 - Math.exp(-28 * dt)); this.speed = this.vel.length(); const speed = this.speed;
    let yr = 0, turn = 0; if (this.mode !== 'ride') { const y0 = root.rotation.y, y = angDamp(y0, this.yaw, this.combat ? 14 : 9, dt); root.rotation.set(0, y, 0); yr = this.fresh ? 0 : wrap(y - y0) / dt; turn = wrap(this.yaw - y); }
    const yaw = root.rotation.y, stand = this.mode === 'stand', fl = this.floor(p.x, p.z); this.cw = damp(this.cw, this.combat, 9, dt); if (fly) this.flyBody(dt, yaw); { const F = this.fly; this.gw = fly ? this.cw * (1 - F.fast) * (1 - F.kf) * (1 - F.kc) * (1 - F.kl) * (F.spinT > 0 ? .2 : 1) : this.cw; }
    if (this.fresh) { this.legs.reset(p, yaw, this.stance); this.hy.set(.93); this.torso.sp = 0; this.air.state = 'ground'; }
    // 01 gait, 06 stride warp
    const was = this.moving; this.moving = stand && speed > .14 && !this.air.up && this.air.state !== 'roll'; if (this.moving && !was) { const [l, r] = this.legs.f, s = Math.sin(yaw), c = Math.cos(yaw), d = (l.pos.x - r.pos.x) * s + (l.pos.z - r.pos.z) * c; this.gait.phase = ((d > 0 ? 0 : .5) + .45 * this.gait.g.duty) % 1; /* the foot he stands on is already half-way through its step, so the other swings at once */ }
    const g = this.g = this.moving ? this.gait.update(dt, speed, { careful: this.careful, combat: this.cw, style: this.style, size: this.size || 1 }) : this.gait.g;
    // 07, 08, 09: wind-up, air, landing
    if (stand) this.air.update(dt, p, fl, speed > 2.2, speed); const air = this.air, legsFK = !stand || air.up || air.state === 'roll';
    const P = this.basePose(dt); air.pose(P);
    // 11 slope feeds the spine; 03 counter rotation; 05 lean
    const s = Math.sin(yaw), c = Math.cos(yaw), sl = stand && speed > .3 ? Math.atan2(this.floor(p.x + s * .35, p.z + c * .35) - this.floor(p.x - s * .35, p.z - c * .35), .7) : 0; this.slope = damp(this.slope, clamp(sl, -.6, .6), 6, dt);
    if (stand) this.lean = this.torso.update(dt, { P, phase: this.gait.phase, speed: this.moving ? speed : 0, yawRate: yr, turn, g, slope: this.slope, k: this.careful > .5 ? .45 : 1 - this.cw * .7 });
    if (this.careful) { P.sx *= 1 - .4 * this.careful; }
    // 14 kinetic chain
    let A0 = this.atk; if (A0) { A0.t += dt; if (A0.t >= lengthOf(A0.m)) this.atk = A0 = null; } if (A0) { const k = chain(A0.m, A0.t); P.hy += k.hips; P.sy += k.chest - k.hips * .4; P.ny -= (k.hips + k.chest * .6) * .8; P.sx += .16 * k.drive - .06 * k.coil + (A0.m.low ? .3 * k.coil : 0); this.coil = k.coil; } else this.coil = 0;
    // 15 flinch
    this.flinch.update(dt); this.flinch.add(P);
    if (this.getUp < 1) { this.getUp = Math.min(1, this.getUp + dt / .8); const k = 1 - smooth(.25, 1, this.getUp); P.sx += .95 * k; P.nx -= .4 * k; P.aLx -= .7 * k; P.aRx -= .5 * k; }
    // head look
    let lx = 0, ly = 0; if (this.look) { const v = v1.copy(this.look.isVector3 ? this.look : this.look.headPos()); v.sub(this.headPos(v2)); ly = wrap(Math.atan2(v.x, v.z) - (this.mode === 'ride' ? this.yaw : yaw)); lx = -Math.atan2(v.y, Math.hypot(v.x, v.z)); if (fly) { lx = clamp(lx - this.fly.tilt, -1.25, .7) * (1 - this.fly.kl); ly *= 1 - .7 * this.fly.fast; } if (Math.abs(ly) > 2) ly = lx = 0; } this.ly = damp(this.ly, clamp(ly, -1.15, 1.15), 5, dt); this.lx = damp(this.lx, clamp(lx, fly ? -1.25 : -.6, .7), 5, dt);
    // write the pose
    B.hips.rotation.set(P.hx, P.hy, P.hz); B.spine.rotation.set(P.sx * .5, P.sy * .45, P.sz * .5); B.chest.rotation.set(P.sx * .5 + P.cx, P.sy * .55, P.sz * .5);
    LS.forEach((n, i) => { const k = i ? -1 : 1; B['arm' + n].rotation.set(P['a' + n + 'x'], k * P['a' + n + 'y'], k * (P['a' + n + 'z'] - A)); B['fore' + n].quaternion.setFromAxisAngle(ARM[i].hinge, clamp(P['e' + n], 0, 2.55)); B['hand' + n].rotation.set(P['w' + n], 0, 0); });
    const ny = clamp(P.ny, -1.1, 1.1); B.neck.rotation.set(P.nx * .4 + this.lx * .35 - P.sx * .35, this.ly * .35 + ny * .4, P.nz * .4); B.head.rotation.set(P.nx * .6 + this.lx * .45 - P.sx * .45, this.ly * .45 + ny * .6, P.nz * .6);
    // 13 inertialization
    const mc = this.mode !== this.lastMode; if (mc || this.over !== this.lastOver) this.inU.begin(mc ? .42 : .34); if (mc) this.inL.begin(.42); this.lastMode = this.mode; this.lastOver = this.over;
    if (this.fresh) { this.inU.ready = this.inL.ready = 0; this.inU.T = this.inL.T = 0; this.hipOff = null; } this.inU.apply(dt); this.inU.store(dt);
    // pelvis: gait bob, landing dip, crouch
    const w = this.moving ? smooth(.15, 1.1, speed) : 0, rn = smooth(1.8, 2.9, speed), bob = -Math.cos((this.gait.phase - .145) * 12.56637) * .034 * rn * w * (1 - .7 * this.careful);
    let hy; if (stand) { hy = this.hy.to(lerp(.944 - this.style.bend * .1 - .08 * this.cw, lerp(.944, (g?.base ?? .9) + (g?.drop ?? 0), Math.max(rn, this.cw)), w), dt, 14) + bob - air.dip - this.crouch - (this.getUp < 1 ? .42 * (1 - smooth(.2, 1, this.getUp)) : 0) - (this.atk?.m.low ? .10 * this.coil : 0); if (air.state === 'roll') hy -= .28 * Math.sin(Math.min(1, air.t / .5) * Math.PI); }
    else hy = this.hy.to(this.seat, dt, 9); // The pelvis travels over whichever foot carries the weight. Standing, it settles on one leg for a while, then on the other.
    const sway = stand && !air.up ? (this.moving ? Math.cos((this.gait.phase - .31) * 6.28319) * lerp(.021, .008, rn) * this.style.sway * w : (this.o?.contra ? this.o.contra * .45 + Math.sin(this.t * .42) * .006 : Math.sin(this.t * .42) * .022)) * (1 - this.cw) : 0; B.hips.position.set(this.hx.to(sway, dt, this.moving ? 22 : 5), hy, 0); this.vault = this.moving ? w * (1 - rn) * (1 - this.cw) : 0;
    const spin = air.spin; if (!fly) this.body.rotation.set(spin, 0, stand && !spin ? P.roll : 0); if (spin) { this.body.position.set(0, .5 - .5 * Math.cos(spin), -.5 * Math.sin(spin)); } else if (!fly) this.body.position.set(0, 0, 0);
    if (this.hipOff) { this.hipOff.t += dt; if (this.hipOff.t >= .5) this.hipOff = null; else B.hips.position.add(v1.set(...this.hipOff.f.map(f => f(this.hipOff.t)))); }
    // 11 + 02: probe the ground, hold the planted feet, then solve the legs
    if (legsFK && !this.legT) LS.forEach((n, i) => { const k = i ? -1 : 1; B['thigh' + n].rotation.set(P['t' + n] - P.hx, 0, k * P['z' + n] - P.hz); B['shin' + n].rotation.set(P['k' + n], 0, 0); B['foot' + n].rotation.set(fly ? P['f' + n] * .62 : -(P['t' + n] + P['k' + n]) * .85 + P['f' + n], 0, 0); });
    else { if (stand) this.legs.update(dt, { pos: p, yaw, vel: this.vel, speed, gait: this.gait, g, stance: this.cw > .5 ? { wide: .045, stagger: .15 } : this.moving ? { half: lerp(lerp(.085, .052, w), .035, rn) * this.style.width, stagger: 0 } : this.stance, moving: this.moving }); root.updateMatrixWorld(true); this.solveLegs(stand, yaw); }
    this.inL.apply(dt); this.inL.store(dt); if (fly && this.atk?.m.kick) this.kick(this.atk);
    // 12 hand IK (and the fist path of a strike, which runs through the same solver)
    this.arms(dt); this.fresh = false;
  }
  // The heel lands on the target: the same two-bone solve as walking, blended in by the kinetic chain.
  kick(a) { const w = smooth(.05, 1, chain(a.m, a.t).fist); if (w <= 0) return; const B = this.bones, L = LEG[1]; this.root.updateMatrixWorld(true); const hip = pA.copy(L.off).applyMatrix4(B.hips.matrixWorld).clone(), to = a.target(V()), d = v1.subVectors(to, hip).normalize().clone(); to.addScaledVector(d, -.09); B.hips.getWorldQuaternion(qh); const pole = v3.set(-.5, .35, .6).applyQuaternion(this.body.getWorldQuaternion(q3)).clone(), r = twoBone(hip, to, pole, L.a, L.b, v4), end = r.end.clone(), knee = v4.clone(); a.err = end.distanceTo(to); frame(v1.subVectors(knee, hip), pole, q1).multiply(L.qa); const ql = q1.clone(); B.thighR.quaternion.slerp(q2.copy(qh).invert().multiply(ql), w); frame(v1.subVectors(end, knee), pole, q3).multiply(L.qb); B.shinR.quaternion.slerp(q2.copy(ql).invert().multiply(q3), w); B.footR.quaternion.slerp(q2.setFromAxisAngle(v2.set(1, 0, 0), -.25), w); }
  solveLegs(stand, yaw) {
    const B = this.bones, k = this.size || 1, an = this._an ??= [V(), V()], fq = this._fq ??= [Q(), Q()], hw = this._hw ??= [V(), V()];
    for (let i = 0; i < 2; i++) { if (this.legT) { this.legT[i](an[i], fq[i]); } else { this.legs.ankle(this.legs.f[i], an[i], fq[i]); if (k !== 1) an[i].y = this.pos.y + (an[i].y - this.pos.y) * k; } hw[i].copy(LEG[i].off).applyMatrix4(B.hips.matrixWorld); }
    // Walking is vaulting: the standing leg is nearly straight and carries the pelvis over in an arc, lowest when both feet are down. So its height is read off that leg.
    if (stand && !this.legT) { let s = 0, d = 0; if (this.vault > .01) for (let i = 0; i < 2; i++) { const q = this.gait.foot(i); if (!q.stance) continue; const m = load(q.u), kn = stanceKnee(q.u) + this.style.bend + .10 * this.careful, { a, b } = LEG[i], r = k * Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(kn)), h = Math.hypot(hw[i].x - an[i].x, hw[i].z - an[i].z); s += m; d += m * (an[i].y + Math.sqrt(Math.max(.05, r * r - h * h)) - hw[i].y); }
      if (s > 0) this.ride = this.fresh ? d / s : damp(this.ride, clamp(d / s, -.16 * k, .03 * k), 45, this.dt); const y = this.ride * this.vault; if (y) { B.hips.position.y += y / k; for (const h of hw) h.y += y; B.hips.updateWorldMatrix(false, true); } }
    if (stand) { // the pelvis sinks until both legs reach: this is also what makes the walk bob like a real one
      let drop = 0; for (let i = 0; i < 2; i++) { const sw = this.moving && !this.legs.f[i].planted ? this.gait.foot(i).u : 0, due = sw ? smooth(.6, 1, sw) : 1; /* a leg in the air only counts as it is about to land, so the pelvis eases into the step */ const mx = (LEG[i].a + LEG[i].b) * .997 * k, h = Math.hypot(hw[i].x - an[i].x, hw[i].z - an[i].z), top = an[i].y + Math.sqrt(Math.max(.05, mx * mx - h * h)); drop = Math.max(drop, (hw[i].y - top) * due); } drop = Math.min(drop, (this.moving ? lerp(.14, .22, clamp(Math.abs(this.slope) * 4)) : this.fresh ? .22 : Math.min(.22, (this.drop || 0) / k + .7 * this.dt)) * k); if (!this.fresh) drop = Math.max(drop, damp(this.drop || 0, 0, 13, this.dt)); /* and it rises again smoothly once the foot has left */ if (drop > 0) { B.hips.position.y -= drop / k; for (const h of hw) h.y -= drop; B.hips.updateWorldMatrix(false, true); } this.drop = drop; }
    B.hips.getWorldQuaternion(qh); for (let i = 0; i < 2; i++) { const L = LEG[i], n = LS[i], fy = this.legT ? this.yaw : yaw + wrap(this.legs.f[i].yaw - yaw) * .5 + (i ? -.10 : .10); v3.set(Math.sin(fy), .12, Math.cos(fy)); const r = twoBone(hw[i], an[i], v3, L.a * k, L.b * k, v4), end = v2.copy(r.end), knee = v4;
      frame(v1.subVectors(knee, hw[i]), v3, q1).multiply(L.qa); B['thigh' + n].quaternion.copy(q2.copy(qh).invert()).multiply(q1); frame(v1.subVectors(end, knee), v3, q3).multiply(L.qb); B['shin' + n].quaternion.copy(q2.copy(q1).invert()).multiply(q3); B['foot' + n].quaternion.copy(q2.copy(q3).invert()).multiply(fq[i]); }
  }
  guard(i, out) { const cr = this.crouch + .07 * this.cw; return i ? out.set(-.10, 1.40 - cr, .27) : out.set(.11, 1.43 - cr, .36); }
  arms(dt) {
    const B = this.bones, a = this.atk, si = a && !a.m.kick ? (a.m.side === 'R' ? 1 : 0) : -1, O = this.mode === 'fly' ? this.body : this.root, need = [0, 1].some(i => this.hand[i].want || this.hand[i].w > .004) || this.gw > .02 || a; if (!need) return; this.root.updateMatrixWorld(true); O.getWorldQuaternion(this.bq);
    for (let i = 0; i < 2; i++) { const h = this.hand[i], n = LS[i]; let w = 0; h.w = damp(h.w, h.want, 13, dt); if (h.w < .004 && !h.want) { h.f = null; h.w = 0; }
      if (h.f) { h.f(h.p); w = h.w; } else if (i === si) { this.guard(i, v1); const tw = a.target(v3); O.worldToLocal(tw); this.punch = fistPath(a.m, a.t, v1, tw, h.p, a); h.p.applyMatrix4(O.matrixWorld); w = Math.max(this.gw, smooth(0, a.m.wind, a.t) * (1 - smooth(lengthOf(a.m) - .12, lengthOf(a.m), a.t))); } else if (this.gw > .02 && !this.over) { this.guard(i, h.p); h.p.y += Math.sin(this.t * 5.2 + i) * .008; h.p.applyMatrix4(O.matrixWorld); w = this.gw; } if (w <= .004) continue;
      const arm = B['arm' + n]; arm.getWorldPosition(v1); arm.getWorldQuaternion(q1); q2.copy(q1); const bend0 = 2 * Math.atan2(v2.set(B['fore' + n].quaternion.x, B['fore' + n].quaternion.y, B['fore' + n].quaternion.z).dot(ARM[i].hinge), B['fore' + n].quaternion.w), r = solveArm(v1, q1, clamp(bend0, .04, 2.5), h.p, ARM[i], 10); h.err = r.err; this.elbow(i, v1, q1, r.bend, i === si ? a : null);
      // A blow lands with the knuckles, one fist past the wrist: measure where the forearm really points and pull the wrist back by that much.
      if (i === si && this.punch > .02) for (let n = 0; n < 4; n++) { pF.copy(PALM[i].along).applyQuaternion(q4.setFromAxisAngle(ARM[i].hinge, r.bend).premultiply(q1)); const s2 = solveArm(v1, q1, r.bend, pB.copy(h.p).addScaledVector(pF, -FIST * clamp(this.punch)), ARM[i], 6); r.bend = s2.bend; this.elbow(i, v1, q1, r.bend, a); }
      const bend = lerp(bend0, r.bend, w); q2.slerp(q1, w); B.chest.getWorldQuaternion(q3).invert(); arm.quaternion.copy(q3).multiply(q2); const fq = B['fore' + n].quaternion.setFromAxisAngle(ARM[i].hinge, bend); this.palm(i, q2, fq, w, h, i === si ? a : null); }
  }
  // An arm can swivel about the shoulder-wrist line without moving the hand. People keep the elbow low and slightly out; a hook lifts it level.
  elbow(i, sh, qa, bend, a) {
    const g = i ? -1 : 1, up = a?.m.wideArc ? clamp(this.punch || 0) : a?.m.over ? .9 : 0; q4.setFromAxisAngle(ARM[i].hinge, bend).premultiply(qa); pF.copy(ARM[i].upper).applyQuaternion(qa); pP.copy(ARM[i].lower).applyQuaternion(q4).add(pF); const l = pP.length(); if (l < .05) return; pP.divideScalar(l); perp(pF, pP);
    if (pF.lengthSq() < 1e-4) return; pB.set(g * lerp(.42, 1.1, up), lerp(-1, .05, up), lerp(-.35, -.1, up)).applyQuaternion(this.bq); perp(pB, pP); if (pB.lengthSq() < 1e-3) return; qa.premultiply(q5.setFromAxisAngle(pP, signed(pF, pB, pP)));
  }
  // Turn the palm where it should face: half in the forearm, half at the wrist, never past what a real wrist allows.
  palm(i, qa, fq, w, h, a) {
    const L = PALM[i], g = i ? -1 : 1; q4.copy(qa).multiply(fq); const fwd = v3.copy(L.along).applyQuaternion(q4); pP.copy(L.palm).applyQuaternion(q4); let F = null;
    if (h.f && h.dir) { h.dir(h.F, h.P); F = h.F.normalize(); pB.copy(h.P); } else if (!h.f && this.gw > .02) { const k = a ? clamp(this.punch || 0) : 0; pB.set(-g * lerp(.9, .15, k), lerp(-.1, -1, k), lerp(-.45, 0, k)).applyQuaternion(this.bq); } else return;
    perp(pP, fwd); perp(pB, fwd); let tw = pB.lengthSq() > 1e-4 && pP.lengthSq() > 1e-4 ? clamp(signed(pP, pB, fwd), -1.75, 1.75) * w : 0; q5.setFromAxisAngle(L.along, tw * .5); fq.multiply(q5); const hq = this.bones['hand' + LS[i]].quaternion.copy(q5);
    if (F) { q4.copy(qa).multiply(fq); const an = Math.acos(clamp(fwd.dot(F), -1, 1)); if (an > .01) { pA.crossVectors(fwd, F).normalize().applyQuaternion(q4.invert()); hq.premultiply(q5.setFromAxisAngle(pA, Math.min(an, 1.1) * w)); } }
  }
  wrist(i, out = V()) { return this.bones['hand' + LS[i]].getWorldPosition(out); }
  // The knuckles are 9 cm past the wrist along the forearm.
  fist(i, out = V()) { this.bones['hand' + LS[i]].getWorldPosition(out); this.bones['fore' + LS[i]].getWorldPosition(v2); return out.addScaledVector(v2.subVectors(out, v2).normalize(), .09); }
  // 15 full ragdoll
  points() { this.root.updateMatrixWorld(true); return PT.map(n => { const v = this.bones[BONE_OF[n]].getWorldPosition(V()); if (n === 'head') v.y += .05; return v; }); }
  knock(imp, at = 'head', stay = false) { this.atk = null; this.hand.forEach(h => { h.want = 0; }); const pts = this.points(), h = pts[0]; q1.setFromAxisAngle(v1.set(0, 1, 0), this.root.rotation.y); this.ragPose = pts.map(p => p.clone().sub(h)); this.rag.start(pts, this.vel, imp, at); this.stay = stay; }
  writeRag() { const B = this.bones, p = this.rag.p, I = {}; PT.forEach((n, i) => I[n] = p[i]); this.root.updateMatrixWorld(true); this.body.getWorldQuaternion(q1).invert(); const basis = (x0, x1, y0, y1, q) => { const x = v1.subVectors(x0, x1).normalize(), y = v2.subVectors(y1, y0); y.addScaledVector(x, -y.dot(x)).normalize(); const z = v3.crossVectors(x, y); return q.setFromRotationMatrix(m4.makeBasis(x, y, z)); };
    const H = basis(I.hiL, I.hiR, I.hips, I.chest, Q()), C = basis(I.shL, I.shR, I.chest, I.neck, Q()), S = H.clone().slerp(C, .5), D = basis(I.shL, I.shR, I.neck, I.head, Q()); B.hips.position.copy(this.body.worldToLocal(v4.copy(I.hips))); B.hips.quaternion.copy(q1).multiply(H); B.spine.quaternion.copy(H).invert().multiply(S); B.chest.quaternion.copy(S).invert().multiply(C); B.neck.quaternion.copy(C).invert().multiply(S.copy(C).slerp(D, .5)); B.head.quaternion.copy(S).invert().multiply(D);
    const limb = (par, a, b, cc, rest1, rest2, n1, n2, n3) => { const aim = (base, r, from, to) => { const d = v1.subVectors(to, from).normalize(), r0 = v2.copy(r).normalize().applyQuaternion(base); return Q().setFromUnitVectors(r0, d).multiply(base); }; const u = aim(par, rest1, a, b), l = aim(u, rest2, b, cc); B[n1].quaternion.copy(par).invert().multiply(u); B[n2].quaternion.copy(u).invert().multiply(l); B[n3].quaternion.identity(); };
    limb(C, I.shL, I.elL, I.haL, ARM[0].upper, ARM[0].lower, 'armL', 'foreL', 'handL'); limb(C, I.shR, I.elR, I.haR, ARM[1].upper, ARM[1].lower, 'armR', 'foreR', 'handR'); limb(H, I.hiL, I.knL, I.ftL, sub('thighL', 'shinL'), sub('shinL', 'footL'), 'thighL', 'shinL', 'footL'); limb(H, I.hiR, I.knR, I.ftR, sub('thighR', 'shinR'), sub('shinR', 'footR'), 'thighR', 'shinR', 'footR'); }
  ragdoll(dt) { this.body.position.set(0, 0, 0); this.body.rotation.set(0, 0, 0); const done = this.rag.update(dt, this.ragPose, this.block); this.writeRag(); this.inU.store(dt); this.inL.store(dt); if (!done) return; if (this.stay) { this.asleep = true; return; }
    // Get up: move the root under the hips, keep the lying pose, then inertialize into a crouch.
    const p = this.rag.p, hp = p[0], ch = p[1], up = v1.subVectors(ch, hp), face = v2.set(0, 0, 1).applyQuaternion(this.bones.hips.getWorldQuaternion(q2)).y > 0 ? -1 : 1; const yaw = Math.atan2(up.x * face, up.z * face); this.root.position.set(hp.x, this.floor(hp.x, hp.z), hp.z); this.root.rotation.set(0, yaw, 0); this.yaw = yaw; this.writeRag(); for (let i = 0; i < 2; i++) { this.inU.store(dt); this.inL.store(dt); } const hy0 = this.bones.hips.position.clone(); this.rag.on = false; this.getUp = 0; this.hy.set(.93); this.hipOff = { t: 0, f: [quintic(hy0.x, 0, .5), quintic(hy0.y - .51, 0, .5), quintic(hy0.z, 0, .5)] }; this.inU.begin(.5); this.inL.begin(.5); this.legs.reset(this.root.position, yaw, { wide: .05, stagger: .16 }); this.prev.copy(this.root.position); this.vel.set(0, 0, 0); this.onUp?.(); }
}

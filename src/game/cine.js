// The cut scene camera: one motion-controlled arm that films every shot. A scene only says where it would like the lens to be, written for a
// 16:9 laptop: S.shot({ from, to, look, fov }). This file decides how the lens gets there, and what it takes to show the same people on the
// screen in front of the player. docs/movement/17_scene_camera.md explains each rule.
//   cut: 1       start with a hard cut (a jump in time or place)          move: s      seconds the arm takes to reach this shot
//   follow: 0..1 how much it travels with the person it looks at          keep: [a]    people or points that must stay in the picture
//   eyes: 1      through somebody's own eyes: nothing here touches it
import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../core/util.js'; import { Crit } from '../motion/springs.js'; import { OFF } from '../world/churam.js'; import { BUS } from '../world/ksrtc.js';
const UP = new THREE.Vector3(0, 1, 0), V = () => new THREE.Vector3(), PI = Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot, D2R = PI / 180;
export const ARM = { reach: 9, slow: .7, fast: 2.5, top: 9, spin: 2.7, body: .40, hand: .35, leash: [.72, 1.22] };
// One row for each kind of screen. lens: how much closer a face is taken; lift: how far up the picture the face sits, over the subtitles;
// wide: the widest lens allowed; hold: how much of the width people may fill; room: how far the arm may back off to get everybody in.
export const SCREENS = {
  laptop: { lens: 1, lift: 0, wide: 58, hold: .90, room: 1.25, hand: 1 },
  phone: { lens: .90, lift: .055, wide: 60, hold: .84, room: 1.2, hand: .6 },
  tall: { lens: 1.12, lift: .13, wide: 66, hold: .92, room: 2.1, hand: .6 },
};
export const screenOf = (w, h, touch) => w / h < .95 ? 'tall' : touch && h < 560 ? 'phone' : 'laptop';
const ease = u => u * u * u * (10 - 15 * u + 6 * u * u); // starts and stops without a jerk, like a geared head

export class Cine {
  constructor(G) { this.G = G; this.m4 = new THREE.Matrix4(); this.q0 = new THREE.Quaternion(); this.q1 = new THREE.Quaternion(); this.p = V(); this.l = V(); this.f = 45; this.T = { p: V(), l: V(), f: 45 }; this.a = V(); this.b = V(); this.c = V(); this.out = V(); this.bob = V(); this.base = V(); this.from = V(); this.put = V(); this.wish = V(); this.push = [new Crit(7), new Crit(7)]; this.fit = new Crit(4, 1); this.back = new Crit(4, 1); this.side = new Crit(4, 0); this.pan = new Crit(3, 0); this.rise = new Crit(4, 0); this.live = false; this.jumped = false; this.touch = globalThis.matchMedia?.('(pointer:coarse)'); this.coarse = this.touch?.matches; this.touch?.addEventListener?.('change', () => { this.coarse = this.touch.matches; }); }
  get screen() { return SCREENS[screenOf(this.G.R.seenW || innerWidth, this.G.R.seenH || innerHeight, this.coarse)]; }
  // Where the lens is now becomes the start of the next move: out of play into a scene.
  take() { const c = this.G.R.camera; this.p.copy(c.position); const d = this.G.hero ? clamp(c.position.distanceTo(this.G.hero.pos), 1.5, 6) : 3; c.getWorldDirection(this.l).multiplyScalar(d).add(c.position); this.f = c.fov; this.live = true; this.soft = true; }
  drop() { this.live = false; this.s = null; this.move = null; }

  // ---- is there room for the lens here?
  hull(p) { const b = this.G.churam.bus; if (!b) return false; const q = b.worldToLocal(this.h ? this.h.copy(p) : this.h = p.clone()); return Math.abs(q.x) < BUS.hw + .25 && Math.abs(q.z) < BUS.L / 2 + .25 && q.y > 0 && q.y < BUS.top + .5; } // the hill bus, however it hangs
  free(p, skip) { const G = this.G; if (G.churam.on && G.traffic.aboard) { /* inside the bus: only the aisle, under the racks */ const x = p.x - OFF.x, y = p.y - OFF.y; if (Math.abs(x) > .44 || y > 2.62 || y < 1.5) return false; } else if (G.churam.on && this.hull(p)) return false; else if (p.y < G.ground(p.x, p.z) + .12 || G.solids.inside(p.x, p.z, .16, p.y)) return false; if (G.open && p.y < 3.4 + G.ground(p.x, p.z) && (G.traffic.over(p.x, p.z, .25) || over(G.wheels, p, .2))) return false; for (const c of G.cast) { if (!c.on || c === skip || c.mode === 'fly') continue; const h = (c.mode === 'sit' ? 1.35 : 1.85) * (c.size || 1); if (p.y > c.pos.y + h || p.y < c.pos.y - .2) continue; if (hyp(p.x - c.pos.x, p.z - c.pos.z) < ARM.body - .04) return false; } return true; }
  // A wish that already stands in a wall is the scene's own doing; only what this file adds has to keep clear.
  allow(from, add, skip) { const q = this.c; if (!this.free(q.copy(from), skip)) return 1; for (let k = 1; k > .05; k -= .2) { let ok = true; for (const t of [.25, .5, .75, 1]) if (!this.free(q.copy(from).addScaledVector(add, k * t), skip)) { ok = false; break; } if (ok) return k; } return 0; }

  // ---- a new shot
  open(s, P, L, F) {
    const G = this.G, who = s.look?.headPos ? s.look : null, eyes = !!s.eyes, was = this.s; this.s = s; this.jumped = false; this.who = who; this.age = 0; this.held = null;
    if (who) { this.base.copy(who.pos); this.bob.copy(L).sub(who.pos); this.d0 = Math.max(.6, hyp(P.x - who.pos.x, P.z - who.pos.z)); this.gone = V(); this.put.set(0, 0, 0); this.kf = 1; }
    // Over somebody's shoulder, or round a path: the scene has already said everything about where the lens goes.
    let k = s.follow ?? (who && !s.path && !s.near && !s.track ? 1 : 0); if (who && s.follow === undefined) for (const c of G.cast) if (c.on && c !== who && hyp(c.pos.x - P.x, c.pos.z - P.z) < 1.25 && this.d0 > hyp(c.pos.x - P.x, c.pos.z - P.z)) k = 0; if (who && who.mode !== 'stand') k = s.follow ?? 0; this.k = k;
    this.cast = eyes || s.track || s.near ? [] : this.company(s, P, L, F, who);
    if (!eyes) this.frame(0, P, L, F, true);
    // Cut, or travel? A short way with a clear path is travelled.
    const T = this.T; let go = this.live && !s.cut && !eyes && !was?.eyes && !s.track && G.R.fade > .05; this.move = null;
    if (go) { const d = this.p.distanceTo(T.p), turn = this.angle(T), cap = s.dur < 1.2 ? Math.max(.25, s.dur * .6) : ARM.fast, t = s.move ?? clamp(.45 + d * .17 + turn * .48, ARM.slow, ARM.fast), dur = Math.min(t, s.move ?? cap); go = d < (this.soft ? 12 : ARM.reach) && d / dur < ARM.top && this.plan(dur, was); }
    if (!go) { this.jumped = true; this.p.copy(T.p); this.l.copy(T.l); this.f = T.f; for (const c of this.push) c.set(0); } this.live = true; this.soft = false; }
  angle(T) { const a = this.a.copy(this.l).sub(this.p).normalize(), b = this.b.copy(T.l).sub(T.p).normalize(); return Math.acos(clamp(a.dot(b), -1, 1)); }
  // The arm swings round whoever it looks at: direction, radius and height each go their own smooth way, so it never cuts through the middle.
  at(u, M, T, o) { const l = this.a.lerpVectors(M.l, T.l, u), x = T.p.x - T.l.x, z = T.p.z - T.l.z, r1 = hyp(x, z), a1 = Math.atan2(x, z), da = M.da += wrap(a1 - M.a - M.da), a = M.a + da * u, r = lerp(M.r, r1, u) + M.bulge * 4 * u * (1 - u); return o.set(l.x + Math.sin(a) * r, lerp(M.p.y, T.p.y, u) + M.up * 4 * u * (1 - u), l.z + Math.cos(a) * r); }
  plan(dur, was) { const M = { t: 0, dur, p: this.p.clone(), l: this.l.clone(), f: this.f }, T = this.T, x = M.p.x - M.l.x, z = M.p.z - M.l.z; M.r = hyp(x, z); M.a = Math.atan2(x, z); const da = wrap(Math.atan2(T.p.x - T.l.x, T.p.z - T.l.z) - M.a), near = Math.sign(da) || 1;
    const near0 = M.p.distanceTo(T.p) < .7 && this.angle(T) < .6; let best = null;
    for (const [way, bulge, up] of [[near, 0, 0], [near, .5, 0], [near, 1.1, .1], ...(Math.abs(da) > 2.2 ? [[-near, 0, 0], [-near, .6, 0]] : []), [near, .4, .7], [near, 0, 1.1]]) { M.da = way === near ? da : da + way * 2 * PI; M.bulge = bulge; M.up = up; let ok = true, peak = 0; for (let i = 0; i <= 14 && ok; i++) { const u = ease(i / 14), p = this.at(u, M, T, this.out); ok = near0 || u < .04 || u > .96 || this.free(p); this.m4.lookAt(p, this.b.lerpVectors(M.l, T.l, u), UP); this.q1.setFromRotationMatrix(this.m4); if (i) peak = Math.max(peak, this.q1.angleTo(this.q0) * 14 / dur); this.q0.copy(this.q1); } if (ok && (!best || peak < best.peak - .3)) best = { da: M.da, bulge, up, peak }; if (best && best.peak < ARM.spin) break; }
    if (!best) return false; if (best.peak > ARM.spin) { if (this.s.dur < 1.2 && best.peak > ARM.spin * 1.6) return false; M.dur = Math.min(3.2, dur * best.peak / ARM.spin); } M.da = best.da; M.bulge = best.bulge; M.up = best.up; this.move = M; return true; } // too quick a turn takes longer instead
  // Who is in the picture as the scene drew it, on a 16:9 screen? They must be in it on every other screen too.
  company(s, P, L, F, who) { const get = k => k.headPos ? k : { headPos: o => o.copy(k.position || k), pos: k.position || k, on: true }; if (s.keep) return s.keep.map(get); if (who) return [who]; const f = this.a.copy(L).sub(P), d = f.length() || 1; f.divideScalar(d); const l = hyp(f.x, f.z) || 1, rx = -f.z / l, rz = f.x / l, t = Math.tan(F * D2R / 2), list = []; for (const c of this.G.cast) { if (!c.on || c.rag.on) continue; const q = c.headPos(this.b).sub(P), z = q.dot(f), x = q.x * rx + q.z * rz; if (z < .9 || z > Math.max(7, d * 1.7) || Math.abs(x) > z * t * 1.78 * 1.04 || Math.abs(q.y - f.y * z) > z * t) continue; list.push(c); } return list.slice(0, 5); }

  // On a phone nobody is left half in and half out at the side: the lens turns a little away from a stray shoulder, as long as the people the shot is about stay whole.
  edge(p, l, W) { const f = this.a.copy(l).sub(p), d = f.length() || 1; f.divideScalar(d); const q = hyp(f.x, f.z) || 1, rx = this.rx = -f.z / q, rz = this.rz = f.x / q; let lo = 0, hi = 0, out = 0; for (const c of this.G.cast) { if (!c.on || c.rag.on) continue; const h = c.headPos(this.b).sub(p), z = h.dot(f), x = h.x * rx + h.z * rz; if (z < .45) continue; const a = (x - .24) / z, b = (x + .24) / z; if (this.cast.includes(c)) { lo = Math.min(lo, a); hi = Math.max(hi, b); } else if (a < W && b > W) out = Math.abs(a - W) > Math.abs(out) ? a - W : out; else if (b > -W && a < -W) out = b + W > Math.abs(out) ? b + W : out; }
    if (!out || Math.abs(out) > W * .34) return 0; return out < 0 ? hi - out < W * .92 ? out : 0 : lo - out > -W * .92 ? out : 0; }

  // ---- every frame: the wish of the scene becomes the place of the lens
  frame(dt, P, L, F, first) {
    const G = this.G, s = this.s, who = this.who, T = this.T, S = this.screen, p = T.p.copy(P), l = T.l.copy(L);
    if (this.held) { p.copy(this.held.p); l.copy(this.held.l); return; }
    if (who) { // a walking head nods; the picture should not
      if (!first && who.pos.distanceTo(this.old) > Math.max(.5, 14 * dt)) { /* the scene has put him somewhere else for the next shot: look where he was until it comes */ this.held = { p: this.hp.clone(), l: this.hl.clone() }; p.copy(this.hp); l.copy(this.hl); return; } const off = this.b.copy(L).sub(who.pos); if (first || off.distanceTo(this.bob) > .6) this.bob.copy(off); else this.bob.lerp(off, 1 - Math.exp(-5 * dt)); l.copy(who.pos).add(this.bob);
      (this.old ??= V()).copy(who.pos);
      if (this.k > 0) { const go = this.b.copy(who.pos).sub(this.base), gl = hyp(go.x, go.z); if (gl > .02) { // he walks: sideways the lens goes along, towards or away it keeps its distance within a leash
        const dx = p.x - this.base.x, dz = p.z - this.base.z, d = hyp(dx, dz) || 1, nx = dx / d, nz = dz / d, along = go.x * nx + go.z * nz, lim = ARM.leash, rel = d - along, w = clamp(rel, d * lim[0], d * lim[1]) - rel, add = this.c.set((go.x - nx * along) * .9 + nx * w, go.y * .8, (go.z - nz * along) * .9 + nz * w).multiplyScalar(this.k), ad = this.put.copy(add); this.kf = damp(this.kf, this.allow(P, ad, who), 5, dt); p.addScaledVector(ad, this.kf); } } } else this.old = null;
    // The lens: narrower for a face on a small wide screen; wide enough, or far enough back, for everybody on a tall one.
    const asp = G.R.camera.aspect, close = who || this.cast.length === 1; let f = F * (close ? S.lens : S.lens > 1 ? S.lens : 1); let need = Math.tan(f * D2R / 2), have = need, mid = 0, n = 0;
    { const g = this.a.copy(l).sub(p), d = g.length() || 1; g.divideScalar(d); const q = hyp(g.x, g.z) || 1, rx = -g.z / q, rz = g.x / q; let lo = 9, hi = -9, top = -9; for (const c of this.cast) { if (!c.on) continue; const h = c.headPos(this.b).sub(p), z = h.dot(g), x = h.x * rx + h.z * rz; if (z < .5) continue; lo = Math.min(lo, (x - .17) / z); hi = Math.max(hi, (x + .17) / z); if (z > d * .5) top = Math.max(top, (h.y - g.y * z + .16) / z); n++; } if (n) { mid = (lo + hi) / 2; const half = (hi - lo) / 2, edge = Math.max(Math.abs(lo), Math.abs(hi)), c = asp < 1.5 ? 1 : 0; need = Math.max(need, lerp(edge, half, c) / (asp * S.hold)); if (!c) mid = 0; } else if (asp < 1.6 && !s.near) need *= Math.min(1.5, lerp(1, 1.78 / asp, .35)); this.top = top; this.rx = rx; this.rz = rz; this.dl = d; }
    const wide = Math.max(have, Math.tan(Math.min(S.wide, Math.max(f, S.wide)) * D2R / 2)), t = Math.min(need, wide), back = Math.min(S.room, need / t), kf = first ? this.fit.set(t / have).x : this.fit.to(t / have, dt), sd = first ? this.side.set(n > 1 ? mid : 0).x : this.side.to(n > 1 ? mid : 0, dt);
    if (sd) { l.x += this.rx * sd * this.dl; l.z += this.rz * sd * this.dl; } { let k = back; if (k > 1.01) { const add = this.b.copy(p).sub(l).multiplyScalar(k - 1); k = 1 + (k - 1) * this.allow(p, add.clone(), who); } k = first ? this.back.set(k).x : this.back.to(k, dt); if (k > 1.002) p.sub(l).multiplyScalar(k).add(l); }
    T.f = 2 * Math.atan(have * kf) / D2R; if (S !== SCREENS.laptop && !s.near && !s.track && this.cast.length) { const e = this.edge(p, l, Math.tan(T.f * D2R / 2) * asp), q = first ? this.pan.set(e).x : this.pan.to(e, dt); if (q) { const d = p.distanceTo(l); l.x += this.rx * q * d; l.z += this.rz * q * d; } } const lift = (s.lift0 ?? S.lift) * (this.cast.length || who ? 1 : .5); if (!s.near) { /* never so far up that a head leaves the picture, and a tall crop comes down to a head it would have cut off */ const h = Math.tan(T.f * D2R / 2), room = .80 * h - this.top, up = this.top < -8 ? 0 : Math.min(lift * 2 * h, room), q = first ? this.rise.set(up).x : this.rise.to(up, dt); if (lift || q < 0 && this.cast.length && !who) l.y -= q * p.distanceTo(l); }
    const g = G.ground(p.x, p.z) + .12; if (p.y < g && P.y >= g - .02) p.y = g; (this.hp ??= V()).copy(p); (this.hl ??= V()).copy(l); }

  // Moves the real camera. P, L, F: what the shot asks for in this frame. Returns the lens angle.
  film(s, P, L, F, dt) {
    const c = this.G.R.camera; this.jumped = false; if (s.eyes) { if (this.s !== s) { this.s = s; this.jumped = true; this.move = null; } this.p.copy(P); this.l.copy(L); this.f = c.aspect < 1 ? F * 1.3 : F; this.live = true; c.position.copy(P); return this.f; }
    // A scene that carries its own camera along may put it somewhere else in one frame: that is a cut, whatever it was called.
    const leap = this.s === s && !s.look?.headPos && this.wish.distanceTo(P) > Math.max(3, 60 * dt); if (leap) this.live = false; this.wish.copy(P);
    if (this.s !== s || leap) this.open(s, P, L, F); else this.frame(dt, P, L, F); this.age += dt; const T = this.T, M = this.move;
    if (M) { M.t += dt; const u = ease(Math.min(1, M.t / M.dur)); this.at(u, M, T, this.p); this.l.lerpVectors(M.l, T.l, u); this.f = lerp(M.f, T.f, u); if (M.t >= M.dur) this.move = null; } else { this.p.copy(T.p); this.l.copy(T.l); this.f = T.f; }
    // Nobody walks through the lens: it gives way, gently.
    let x = 0, z = 0; for (const k of this.G.cast) { if (!k.on || !k.root.visible || s.near === k) continue; const h = (k.mode === 'sit' ? 1.4 : 1.9) * (k.size || 1), y = this.p.y - k.pos.y; if (y < -.1 || y > h) continue; const dx = this.p.x - k.pos.x, dz = this.p.z - k.pos.z, d = hyp(dx, dz); if (d < ARM.body && d > 1e-3) { x += dx / d * (ARM.body - d); z += dz / d * (ARM.body - d); } }
    if (this.jumped) { this.push[0].set(x); this.push[1].set(z); } else { x = this.push[0].to(x, dt, x * x + z * z > 1e-6 ? 16 : 5); z = this.push[1].to(z, dt, x * x + z * z > 1e-6 ? 16 : 5); } c.position.set(this.p.x + x, this.p.y, this.p.z + z); return this.f; }
}
export function over(W, p, r) { if (!W?.shown) return false; for (const o of W.list) { if (!o.g.visible) continue; const q = o.g.position, dx = p.x - q.x, dz = p.z - q.z; if (dx * dx + dz * dz > (o.g.len / 2 + r + .5) ** 2) continue; const s = Math.sin(o.yaw), c = Math.cos(o.yaw); if (Math.abs(dx * c - dz * s) < o.g.wid / 2 + r && Math.abs(dx * s + dz * c) < o.g.len / 2 + r) return true; } return false; }

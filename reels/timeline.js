// What each reel shows. A beat lasts as long as its voice. Setup for a shot: go = scene, line = wait for that line to start, t = seconds in.
// cont = carry on from the previous shot. cam(k, G, t) -> { p, l, f, r } replaces the game's own camera (f = vertical field of view).
import * as THREE from 'three'; import { bots } from '/tools/film.js'; import { roadX } from '../src/world/terrain.js'; import { YARD } from '../src/world/props.js'; import { HOUSE } from '../src/world/village.js'; import { COURT, CAR, HOOD } from '../src/world/court.js'; import { fight as duelBot } from '/tools/bots2.js'; import { bot as airBot } from '/tools/airbot.js';
const v = (x, y, z) => new THREE.Vector3(x, y, z), L = (a, b, k) => a + (b - a) * k, T = YARD.table, ez = k => k * k * (3 - 2 * k), PO = [6.55, -18.7];
const head = (h, y = 0) => { const p = h.headPos(); p.y += y; return p; };
// Portrait close-up in front of a face: distance, side, height above the eyes, lens; pushes in slowly.
const close = (who, d0, d1, s = .25, y = 0, f = 34, ly = -.06) => (k, G) => { const h = G[who], a = h.root.rotation.y + (h.ly || 0) * .5, d = L(d0, d1, ez(k)), p = head(h); return { p: [p.x + Math.sin(a) * d + Math.cos(a) * s, p.y + y, p.z + Math.cos(a) * d - Math.sin(a) * s], l: [p.x, p.y + ly, p.z], f }; };
const scoot = (fn, f = 50, r = 0, hd = 0) => (k, G, t) => { const g = G.ride.g, a = G.ride.yaw, [fw, sd, up, lup = 1.15, lf = 0] = fn(k, t), S = Math.sin(a), C = Math.cos(a), p = g.position.clone(); if (hd) { const q = G.suit.headPos(); p.x += (q.x - p.x) * .75; p.z += (q.z - p.z) * .75; } return { p: [p.x + S * fw + C * sd, p.y + up, p.z + C * fw - S * sd], l: [p.x + S * lf, p.y + lup, p.z + C * lf], f, r }; };
const rideAt = (z, vel, o = {}) => G => { G.ride.start(z, vel); Object.assign(G.said, o); G.eye.reset(); };
const RB = 'ride', FB = 'fight';
// Two fighters side by side, filmed from the open (road) side.
const duo = (d0, d1, o = {}) => (k, G) => { const a = G.suit.pos, b = G.vasu.pos; let dx = b.x - a.x, dz = b.z - a.z; const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m; let nx = -dz, nz = dx; if (nx < 0) { nx = -nx; nz = -nz; } const c = o.c ?? .5, X = L(a.x, b.x, c), Z = L(a.z, b.z, c), d = L(d0, d1, ez(k)); return { p: [X + nx * d - dx * .5, a.y + L(1.35, 1.2, k), Z + nz * d - dz * .5], l: [X, a.y + (o.y ?? 1.25), Z], f: o.f || 50, r: o.r || 0, fill: .9 }; };
const airborne = scoot(k => [L(3.0, 2.5, k), L(1.5, 1.1, k), L(-.35, -.2, k), 1.0], 48, .06), side = scoot(k => [L(.6, .1, k), L(4.4, 3.7, k), L(.2, .5, k), .85], 46, -.05);

// Second batch: drone paths and new angles, so no picture repeats the first five reels.
const fly = (p0, p1, l0, l1, f = 60, r = 0) => k => { const e = ez(k); return { p: p0.map((a, i) => L(a, p1[i], e)), l: l0.map((a, i) => L(a, l1[i], e)), f, r: r * Math.sin(k * Math.PI) }; };
const race = (z0, z1, y0, y1, ahead = 9, f = 74, dx = 0) => k => { const z = L(z0, z1, k), a = z + Math.sign(z1 - z0) * ahead; return { p: [roadX(z) + dx, L(y0, y1, ez(k)), z], l: [roadX(a), L(y0, y1, ez(k)) * .8 + .3, a], f, r: (roadX(a) - roadX(z)) * -.03 }; };
const orbit = (who, d0, d1, a0, a1, y0, y1, ly = -.3, f = 44) => (k, G) => { const h = G[who], q = head(h), a = h.root.rotation.y + L(a0, a1, ez(k)), d = L(d0, d1, ez(k)); return { p: [q.x + Math.sin(a) * d, q.y + L(y0, y1, ez(k)), q.z + Math.cos(a) * d], l: [q.x, q.y + ly, q.z], f }; };
const versus = (d0, d1, o = {}) => (k, G) => { const a = G.suit.pos, b = (G.fight.focus || G.vasu).pos, c = o.c ?? .42, X = L(a.x, b.x, c), Z = L(a.z, b.z, c), h = L(o.a0 ?? .4, o.a1 ?? 1.0, k), d = L(d0, d1, ez(k)); return { p: [X + Math.sin(h) * d, a.y + (o.h ?? .8), Z + Math.cos(h) * d], l: [X, a.y + 1.1, Z], f: o.f || 56, r: o.r || 0, fill: .9 }; };
const clumsy = (G, t) => { bots.home(G, t); const I = G.in; if (G.step !== 'carryPlates' || !G.carry.obj || G.carry.t < .9) return; I.keys.add('ShiftLeft'); I.hit.delete('KeyE'); const f = (G.carry.t * 2.6 | 0) % 2; I.keys.delete(f ? 'KeyW' : 'KeyS'); I.keys.add(f ? 'KeyS' : 'KeyW'); if (G.carry.t > 2) G.carry.o.limit = .1; };
const STO = [YARD.stove[0] - .24, .84, YARD.stove[1] - .4], PLT = [T[0] + .26, .95, T[1] - .1], B1 = ['ലെവൽ 1', '#9fe07a'], B2 = ['ലെവൽ 2', '#ffd21f'], B3 = ['ലെവൽ 3', '#ff8674'];

// ---- Third batch: the characters talk to the viewer, and scenes change on the beat of the song ----
const C = (x, y, z) => [COURT.x + x, COURT.y + y, COURT.z + z], CVV = (x, y, z) => v(...C(x, y, z)), eyeL = v(0, 0, 0);
// Hands that move with the voice: a = [right arm forward, right elbow, left arm forward, left elbow, how far they swing].
const hands = (c, [r, er, l, el, sw = .16], o = {}) => t => { const e = c.lipE = (c.lipE || 0) + ((c.lipAmp || 0) - (c.lipE || 0)) * .12; return { aRx: -r - Math.sin(t * 2.3) * sw * .6 - e * sw, eR: er + Math.sin(t * 2.9 + 1) * sw + e * .2, aLx: -l - Math.sin(t * 1.9 + 2) * sw * .6 - e * sw * .8, eL: el + Math.sin(t * 2.6 + 3) * sw, aRz: .16, aLz: .16, nx: (o.nx || 0) + e * .10 - .03, sx: (o.sx || 0) + Math.sin(t * 1.4) * .02, hz: (o.hz || 0) + Math.sin(t * 1.1) * .05, sy: Math.sin(t * .9) * .05 }; };
// Someone standing at (x, z), looking into the lens. set = extra touches for the place.
const TALK = {
  street: G => { const c = G.suit; G.after = null; G.dir.stop(); c.place(-1.1, G.floor(-1.1, -112), -112, Math.PI); return c; },
  forge: G => { const c = G.rag; G.dir.stop(); G.zap = null; G.R.fade = 1; G.fadeTo = null; G.suit.show(false); G.suit.on = false; c.over = null; G.boss.show(true); G.boss.warm = .8; G.court.dim = .8; c.place(...[COURT.x - 3.1, COURT.y, COURT.z - 5.0], .35); for (const e of G.boss.kit.ends) e.lift = 0; return c; },
  home: G => { const c = G.amma; G.dir.stop(); G.zap = null; G.R.fade = 1; G.fadeTo = null; G.suit.show(false); G.suit.on = false; G.R.setMood('golden'); { const q = globalThis.AMMA || [7.2, 16.5, -2.2]; c.place(q[0], G.floor(q[0], q[1]), q[1], q[2]); } c.setHand(0, null); c.setHand(1, null); return c; },
  balcony: G => { const c = G.con; G.dir.stop(); G.zap = null; G.R.fade = 1; G.fadeTo = null; G.boss.warm = 1; G.court.dim = .9; c.on = true; c.show(true); c.over = null; c.floor = () => COURT.y; for (const q of [G.suit, G.rag]) { q.show(false); q.on = false; } G.boss.show(false); c.place(COURT.x - 2.2, COURT.y, COURT.z - 1.6, .45); return c; } };
const GO = { street: 'town', forge: 'duel', home: 'after', balcony: 'outro' };
const talk = (where, d0, d1, o = {}) => { let c; const s = { go: GO[where], talk: 1, t: 1.5, fx: o.fx, w: o.w, init: G => { c = TALK[where](G); c.over = o.hands ? hands(c, o.hands, o) : null; c.look = eyeL; c.mood.smile = o.smile ?? .2; c.lipAmp = c.lipE = 0; { const p = head(c), a = c.root.rotation.y + (o.a0 ?? .2); eyeL.set(p.x + Math.sin(a) * d0, p.y, p.z + Math.cos(a) * d0); } o.set?.(G, c); },
  cam: (k, G) => { const p = head(c), a = c.root.rotation.y + L(o.a0 ?? .2, o.a1 ?? .1, ez(k)), d = L(d0, d1, ez(k)), q = [p.x + Math.sin(a) * d, p.y + (o.y ?? .02), p.z + Math.cos(a) * d]; eyeL.set(...q); return { p: q, l: [p.x, p.y + (o.ly ?? (s.hk ? .05 : .05 - .12 * d)), p.z], f: o.f || 36, r: o.r || 0, fill: o.fill }; } }; return s; };
const spark = (who, hand, rate, blue) => G => { const c = G[who]; const f = dt => { const p = c.fist(hand); if (Math.random() < dt * rate) { G.fx.spark(p, 3, .4, blue); } }; if (G.fsm.name === 'town') { const u = c.update.bind(c); c.update = (d, ...a) => { u(d, ...a); if (G.fsm.name === 'town' && c.zapOn) f(d); else if (G.fsm.name !== 'town') delete c.update; }; c.zapOn = 1; } else G.zap = f; };
const palm = (who, fwd = .36, up = 1.30, side = .01) => (G, c) => { c.setHand(1, o => c.root.localToWorld(o.set(side, up, fwd))); c.curl[1] = .08; };
const BB = G => { G.fight.hp = 6; const f = G.fight.foes[0]; if (f) f.hp = Math.max(f.hp, f.top * .62); duelBot(); }, VB = G => { if (document.querySelector('#warn').classList.contains('on')) G.in.hit.add('Space'); if (document.querySelector('#prompt').classList.contains('on') && Math.random() < .12) G.in.hit.add('KeyE'); };
const wheel = (i, x, z, yaw, vel, quiet) => G => { G.after = null; G.dir.stop(); for (const q of G.wheels.list) { q.used = 0; G.wheels.park(q, ...q.home); } if (quiet) for (const q of G.traffic.list) if (Math.abs(q.g.position.x) < 6 && q.g.position.z > z - 34) q.s += 60; const o = G.wheels.list[i]; G.wheels.park(o, x, z, yaw); G.wheels.enter(o); o.v = vel; }, W1 = G => { G.in.keys.add('KeyW'); }, car = (fn, f = 52, r = 0) => (k, G, t) => { const o = G.wheels.cur, p = o.g.position, S = Math.sin(o.yaw), Cc = Math.cos(o.yaw), [fw, sd, up, lup = .9, lf = 0] = fn(k, t); return { p: [p.x + S * fw + Cc * sd, p.y + up, p.z + Cc * fw - S * sd], l: [p.x + S * lf, p.y + lup, p.z + Cc * lf], f, r }; };
// The duel, always seen from the side of the two fighters: turn = how far round, s = which side.
const ring = (d0, d1, t0, t1, s = 1, o = {}) => { let A = null; return (k, G) => { const a = G.suit.pos, b = (o.foe ? G.fight.focus || G.vasu : G.rag).pos; let w = Math.atan2(b.x - a.x, b.z - a.z) + s * Math.PI / 2; if (o.foe && Math.cos(w) > 0) w += Math.PI; /* keep the low sun behind the camera */ if (!k || A === null) A = w; A += Math.atan2(Math.sin(w - A), Math.cos(w - A)) * .06; const h = A + L(t0, t1, k), d = L(d0, d1, ez(k)), X = (a.x + b.x) / 2, Z = (a.z + b.z) / 2; return { p: [X + Math.sin(h) * d, a.y + (o.h ?? .95), Z + Math.cos(h) * d], l: [X, a.y + (o.y ?? 1.12), Z], f: o.f || 54, r: o.r || 0, fill: .9 }; }; };
// Lightning against iron, over one man's shoulder, so both stay inside a tall frame.
const push = (who, d0 = 1.75, d1 = 1.5) => (k, G) => { const a = G[who], b = who === 'suit' ? G.rag : G.suit, p = a.pos, q = b.pos, m = Math.hypot(q.x - p.x, q.z - p.z), dx = (q.x - p.x) / m, dz = (q.z - p.z) / m, d = L(d0, d1, k), s = who === 'suit' ? 1 : -1; return { p: [p.x - dx * d - dz * .95 * s, p.y + 1.85, p.z - dz * d + dx * .95 * s], l: [p.x + dx * 2.3, p.y + 1.22, p.z + dz * 2.3], f: 54, r: .03 * s, fill: .7 }; };
const vault = (k, G) => { const p = G.suit.pos; return { p: C(CAR.x + 2.1, L(.75, 1.1, k), HOOD.z + L(3.5, 3.0, k)), l: [L(p.x, COURT.x + CAR.x, .25), p.y + .85, p.z], f: 56, r: L(-.05, .04, k) }; };
const suit = (who, i) => ({ go: 'wardrobe', t: .5, init: G => { const S = G.screens; S.who = who; S.i = i; S.ward(); }, cam: (k, G) => { const c = G.screens.c, p = c.pos, a = -Math.PI / 2, d = L(3.3, 2.9, k); return { p: [p.x + Math.sin(a) * d, p.y + .85, p.z + .25], l: [p.x, p.y + 1.0, p.z], f: 42 }; } });
// The camera stands on the pavement and turns with the nearest moving bus.
const busCam = (k, G) => { const b = G.traffic.list?.filter(o => o.g.visible).sort((a, b) => b.g.len - a.g.len)[0]; if (!b) return { p: [-5.4, 1.5, -100], l: [0, 1.3, -112], f: 56 }; const p = b.g.position, y = b.g.rotation.y, S = Math.sin(y), c = Math.cos(y); return { p: [p.x + S * L(7.4, 6.2, k) - c * 2.6, 1.35, p.z + c * L(7.4, 6.2, k) + S * 2.6], l: [p.x, 1.6, p.z], f: 56 }; };
const BOLT = { go: 'strike', bot: null, until: G => G.slow < .2, back: .12 };

// ---- Fourth batch: the fight in the sky. SB plays it well and keeps both men alive; sky(when, back) starts a shot just before a chosen blow ----
const SB = G => { const S = G.sky; if (!S.on) return; S.h.hp = Math.max(S.h.hp, .55); S.f.hp = Math.max(S.f.hp, .42); airBot(1); };
const SKY = (until, back, cam, o = {}) => ({ go: 'sky', bot: SB, init: G => { G.sky.ds = 1; G._act = 0; G._go = 0; G.sky.shell = null; G.sky.idle = 9; if (o.quiet !== 0) G.talk = null; o.init?.(G); }, until, ...(back > 0 ? { back } : { t: -back }), cam, ...o.s });
// One planned exchange: he uses `move` after a second of circling, and the answer is timed. meet = dash into his charge, dodge = roll past it, hit = send a fireball back.
const ACT = (move, answer) => G => { const S = G.sky, { h, f } = S; if (!S.on) return; const I = G.in; h.hp = f.hp = .8; h.en = Math.max(h.en, 60); f.en = Math.max(f.en, 60); for (const c of ['KeyW', 'KeyA', 'KeyD', 'ShiftLeft']) I.keys.delete(c); const d = h.p.distanceTo(f.p), t = (G._act = (G._act || 0) + 1) / 30; if (!G._go) { f.wait = 9; if (d > 11) I.keys.add('KeyW'); else I.keys.add('KeyA'); if (t > 1.1 && f.st === 'orbit' && d < 15) { G._go = 1; f.st = move === 'charge' ? 'tell' : move; f.t = 0; f.n = 0; f.done = false; } return; } if (answer === 'meet' && f.st === 'charge' && h.st === 'free') I.hit.add('KeyE'); if (answer === 'dodge' && f.st === 'charge' && d < 3.6 && h.dodge <= 0) { I.keys.add('KeyD'); I.hit.add('KeyF'); } if (answer === 'dodge' && f.open > 0 && f.st !== 'charge' && h.st === 'free') I.hit.add('KeyE'); if (h.st === 'combo') I.hit.add('KeyE'); if (answer === 'hit' && S.near(3.2)) I.hit.add('KeyE'); };
const LATE = G => G.sky.h.st === 'combo' && G.sky.h.n >= 2, ROLL = G => G.sky.h.dodge > 0 && G.sky.f.st === 'charge', COMBO = G => G.sky.h.st === 'combo', TELL = G => G.sky.f.st === 'tell', MEET = { bot: ACT('charge', 'meet') }, DODGE = { bot: ACT('charge', 'dodge') }, BACK = { bot: ACT('volley', 'hit') }, WAVE = { bot: ACT('wave') };
const nth = (key, n) => G => (G.sky.stat?.[key] || 0) >= n, axe = n => G => { const a = G.suit.atk; if (a?.n === 'axe' && a !== G._ax) { G._ax = a; G._axn = (G._axn || 0) + 1; } return (G._axn || 0) >= n; }, zero = G => { G._ax = null; G._axn = 0; };
// Side view of two flying men: steps back exactly as far as a tall frame needs to hold both.
const air = (d0, t0, t1, s = 1, o = {}) => { let A = null, D = 0; return (k, G) => { const a = G.suit.pos, b = G.rag.pos, dx = b.x - a.x, dz = b.z - a.z, m = Math.hypot(dx, dz), w = Math.atan2(dx, dz) + s * Math.PI / 2, need = Math.min(o.max ?? 24, Math.max(d0, Math.max(m, Math.abs(b.y - a.y) * .5) * 1.75 + 1.5)); if (!k || A === null) { A = w; D = need; } A += Math.atan2(Math.sin(w - A), Math.cos(w - A)) * .08; D += (need - D) * (need > D ? .3 : .10); const h = A + L(t0, t1, k), X = (a.x + b.x) / 2, Y = (a.y + b.y) / 2 + 1.05, Z = (a.z + b.z) / 2; return { p: [X + Math.sin(h) * D, Y + (o.h ?? -.25) * D * .4, Z + Math.cos(h) * D], l: [X, Y + (o.y ?? 0), Z], f: o.f || 54, r: o.r || 0, fill: .55 }; }; };
// Over one man's shoulder at the other, in the air.
const airPush = (who, d0 = 2.1, d1 = 1.8, o = {}) => (k, G) => { const a = G[who], b = who === 'suit' ? G.rag : G.suit, p = a.pos, q = b.pos, x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, m = Math.hypot(x, y, z) || 1, f = Math.hypot(x, z) || 1, d = L(d0, d1, k), s = o.s ?? 1; return { p: [p.x - x / m * d - z / f * (o.sd ?? .75) * s, p.y + 1.55 - y / m * d * .8, p.z - z / m * d + x / f * (o.sd ?? .75) * s], l: [p.x + x * .55, p.y + 1.15 + y * .55, p.z + z * .55], f: o.f || 56, r: .04 * s, fill: .7 }; };
// Falling shots count only after he has been up there, or the very first moment would already look like the end.
const high = f => G => { if (G.suit.pos.y > COURT.y + 20) G._hi = 1; return G._hi && f(G); }, low0 = G => { G._hi = 0; };
const launch = (k, G) => { const a = G.suit.pos, b = G.rag.pos, y = (a.y + b.y) / 2 - COURT.y; return { p: C(5.6, .7 + Math.min(y * .12, 2), 8.6), l: [(a.x + b.x) / 2, COURT.y + 1.2 + y, (a.z + b.z) / 2], f: 72, r: .03, fill: .8 }; };
// Close-ups in the air: the light trail behind a man would stand like a pillar in front of his face.
const noTrail = G => { for (const t of G.sky.fx.trails) t.m.layers.disableAll(); };
const lift = { go: 'rise', until: G => G.sky.up && G.suit.pos.y > COURT.y + .3, back: .55, cam: launch }, drop = { go: 'fall', init: low0, until: high(G => G.suit.pos.y < COURT.y + 22), back: .5, speed: .5 }, slam = { go: 'fall', init: low0, until: high(G => G.suit.pos.y < COURT.y + .2), back: .3 };

export const REELS = {
  r1: { name: '1_no_brakes', mood: 'chase', beats: [
    { say: 'r1_hook', hook: 1, shots: [{ go: 'leap', t: .28, speed: .55, cam: airborne }, { go: 'leap', t: .2, speed: .6, cam: side, fx: 'flash' }] },
    { say: 'r1_q', hook: 1, shots: [{ cont: 1, freeze: 1, cam: side, fx: 'scratch' }] },
    { say: 'r1_back', shots: [{ go: 'cousins', t: .02, speed: .8, fx: 'rewind', cam: (k) => ({ p: [7.75, .52, 27.95], l: [8.84, .55, 26.9], f: 46 }) }] },
    { line: 'shaji_inch', shots: [{ go: 'cousins', cam: close('shaji', 1.5, 1.2, .22, .02, 38) }] },
    { line: 'unni_slow', shots: [{ go: 'cousins', cam: close('unni', 1.25, .95, -.2, .02, 36) }] },
    { say: 'r1_job', shots: [{ go: 'ride', bot: RB, init: rideAt(136, 11), t: 1.3 }, { go: 'ride', bot: RB, init: rideAt(100, 12), t: .3, cam: scoot(k => [L(3.6, 2.7, k), L(1.0, .5, k), 1.0, 1.15], 46) }] },
    { say: 'r1_twist', shots: [{ go: 'ride', bot: RB, init: rideAt(27, 11.5, { br: 1, w: 1, hold: 1, amma: 1 }), t: .1, cam: scoot(k => [-3.2, .3, L(2.2, 2.0, k), .9, 6], 50) }] },
    { line: 'unni_bridge', shots: [{ go: 'ride', bot: RB, init: rideAt(20, 11.5, { hold: 1, amma: 1 }), speed: .42, cam: scoot(k => [L(2.5, 1.9, k), -.9, 1.45, 1.35], 44, 0, 1) }] },
    { line: 'soman_hold', shots: [{ go: 'ride', bot: RB, init: rideAt(9, 11.5, { br: 1, w: 1, amma: 1 }), speed: .3, cam: scoot(k => [L(2.2, 1.7, k), .5, 1.35, 1.32], 38, 0, 1) }] },
    { hold: 2.3, shots: [{ go: 'leap', t: .02, cam: scoot(k => [L(-2.6, 1.2, ez(k)), L(1.6, 3.4, ez(k)), L(1.5, .1, ez(k)), 1.0], 52) }], fx: 'boom' },
    { say: 'r1_game', chips: ['W', 'A', 'S', 'D'], shots: [{ go: 'ride', bot: RB, init: rideAt(74, 12), t: 1.3 }, { go: 'ride', bot: RB, init: rideAt(112, 12), t: 1.3 }] },
    { say: 'r1_cta', cta: 1, tail: .9, shots: [{ go: 'leap', t: 1.0, freeze: 1, cam: side }] } ] },

  r2: { name: '2_her_smile', mood: 'betray', beats: [
    { say: 'r2_hook', hook: 1, shots: [{ go: 'junction', line: 'meera_hi', back: 1, speed: .8, cam: close('meera', 1.35, 1.05, .16, .02, 34) }] },
    { say: 'r2_q', hook: 1, shots: [{ go: 'cliff', t: 4.9, cam: close('meera', 1.2, .95, .1, .02, 34), fx: 'flash' }] },
    { line: 'soman_meera', shots: [{ go: 'junction', cam: close('suit', 1.35, 1.0, .2, .0, 38, .02) }] },
    { say: 'r2_listen', shots: [{ go: 'junction', after: 'soman_meera', cam: close('meera', 1.2, .95, .18, .02, 34) }] },
    { line: 'meera_deed', shots: [{ go: 'junction', cam: close('meera', 1.2, .92, .14, .02, 34) }] },
    { say: 'r2_deed', shots: [{ go: 'junction', after: 'meera_deed', cam: close('suit', 1.2, .9, -.18, .0, 36, .02), fx: 'zoom' }] },
    { say: 'r2_car', shots: [{ go: 'cliff', t: .6, cam: (k, G) => { const p = G.suit.pos; return { p: [roadX(-13) + .3, 1.5, -13.2], l: [p.x, 1.2, p.z], f: 40 }; } }, { go: 'cliff', t: 8.6, cam: k => ({ p: [L(5.6, 5.2, k), .75, L(-14.6, -15.2, k)], l: [3.6, .75, -21.5], f: 40 }), fx: 'boom' }] },
    { line: 'meera_car', shots: [{ go: 'cliff', cam: close('meera', 1.05, .82, .32, .02, 36) }] },
    { line: 'contractor', shots: [{ go: 'cliff', cam: close('con', 1.15, .9, .3, .02, 36, 0) }] },
    { say: 'r2_smile', shots: [{ go: 'cliff', after: 'contractor', t: .25, cam: close('suit', 1.7, 1.05, .25, -.12, 36, .04), fx: 'flash' }] },
    { say: 'r2_cta', cta: 1, tail: .8, shots: [{ go: 'cliff', after: 'meera_car', back: 1, freeze: 1, cam: close('meera', 1.05, 1.05, .2, .02, 34) }] } ] },

  r3: { name: '3_one_against_three', mood: 'fight', beats: [
    { say: 'r3_hook', hook: 1, shots: [{ go: 'lucky', after: 'goon_end', t: .55, speed: .9, cam: (k, G) => { const h = head(G.suit), o = head(G.vasu); return { p: [L(h.x - 1.05, h.x - .75, k), h.y - .25, h.z + L(1.0, .75, k)], l: [L(h.x, o.x, .62), o.y + .12, o.z], f: 50, r: -.08 }; } }] },
    { say: 'r3_q', hook: 1, shots: [{ cont: 1, freeze: 1, fx: 'scratch' }] },
    { say: 'r3_who', shots: [{ go: 'junction', after: 'raghavan_plead', t: .15, cam: (k, G) => { const p = G.suit.pos; return { p: [-2.0, .5, -32.0], l: [p.x, 1.25, p.z], f: 46 }; } }, { go: 'title', t: 1, cam: close('suit', 1.9, 1.3, .3, -.1, 40, -.12) }] },
    { line: 'goon_laugh', shots: [{ go: 'junction', cam: close('vasu', 1.4, 1.1, .2, -.05, 38) }] },
    { line: 'soman_name', shots: [{ go: 'junction', cam: close('suit', 1.45, .85, -.15, -.12, 38, .05) }] },
    { say: 'r3_three', shots: [{ go: 'brawl', bot: FB, t: .5 }], fx: 'boom' },
    { hold: 4.4, beat: 1, shots: [{ go: 'brawl', bot: FB, t: 2.4 }, { go: 'brawl', bot: FB, t: 5.2, fx: 'flash' }, { go: 'brawl', bot: FB, t: 8.0, fx: 'flash' }, { go: 'brawl', bot: FB, t: 10.6, fx: 'flash' }] },
    { hold: 2.5, shots: [{ go: 'lucky', bot: 'lucky', hit: 'static', back: .75, speed: .85, cam: duo(3.5, 3.0, { c: .35, y: 1.6, f: 54 }) }] },
    { say: 'r3_luck', shots: [{ go: 'lucky', bot: 'lucky', hit: 'punch', back: .55, speed: 1, cam: duo(3.1, 2.7) }] },
    { hold: .8, shots: [{ cont: 1, bot: 'lucky' }] },
    { say: 'r3_spark', shots: [{ go: 'lucky', bot: 'lucky', near: 1, speed: .4, cam: (k, G) => { const h = G.suit, q = h.fist(1, v(0, 0, 0)), e = head(h), a = h.root.rotation.y; return { p: [q.x + Math.sin(a) * L(1.15, .8, k) + Math.cos(a) * -.25, q.y + .22, q.z + Math.cos(a) * L(1.15, .8, k) + Math.sin(a) * .25], l: [L(q.x, e.x, .4), L(q.y, e.y, .42), L(q.z, e.z, .4)], f: 44 }; } }] },
    { say: 'r3_cta', cta: 1, tail: .8, shots: [{ go: 'junction', line: 'soman_name', t: 2.8, freeze: 1, cam: close('suit', 1.1, 1.1, -.15, -.12, 38, .05) }] } ] },

  r4: { name: '4_the_spark', mood: 'mystery', beats: [
    { say: 'r4_hook', hook: 1, shots: [{ go: 'cliff', after: 'contractor', t: 3.35, speed: .8, cam: (k, G) => { const p = head(G.suit); return { p: [p.x + .25, p.y - .42, p.z + L(1.55, 1.1, ez(k))], l: [p.x, p.y - .16, p.z], f: 44 }; } }] },
    { say: 'r4_q', hook: 1, shots: [{ cont: 1, freeze: 1, w: 1, fx: 'scratch' }, { go: 'eat', line: 'soman_eat', t: .3, w: 1.2, fx: 'rewind', cam: close('home', 1.25, 1.05, .35, .05, 40, -.12) }] },
    { line: 'amma_call', shots: [{ go: 'wake', t: 6.4, w: 1, lineAt: 1 }, { go: 'wake', line: 'amma_call', t: 1.45, w: 2.2, cam: close('amma', 1.5, 1.25, .2, -.05, 42) }] },
    { line: 'soman_wake', shots: [{ go: 'wake', cam: close('home', 1.45, 1.15, .3, .1, 40, -.1) }] },
    { say: 'r4_world', shots: [{ go: 'eat', t: .3, cam: k => ({ p: [T[0] - L(.95, .75, k), 1.62, T[1] - .75], l: [T[0] + .06, 1.18, T[1] + .5], f: 48 }) }] },
    { say: 'r4_suit', shots: [{ go: 'eat', line: 'amma_suit', t: .4, cam: (k, G) => { const p = G.freeHat.position, a = G.amma.root.rotation.y; return { p: [p.x + Math.sin(a) * L(1.15, .95, k) + .15, p.y + .42, p.z + Math.cos(a) * L(1.15, .95, k)], l: [p.x - Math.sin(a) * .2, p.y + .16, p.z - Math.cos(a) * .2], f: 46 }; } }] },
    { say: 'r4_sky', shots: [{ go: 'walk', bot: 'walk', t: 5.0 }, { go: 'cliff', after: 'contractor', t: .5, cam: (k, G) => { const p = head(G.suit); return { p: [p.x + .4, .7, p.z + 2.3], l: [p.x, L(1.8, 2.15, k), p.z], f: 48 }; } }] },
    { hold: 1.3, shots: [{ go: 'cliff', after: 'contractor', t: 1.35, cam: close('suit', 1.25, .95, .1, -.25, 38, .1), fx: 'boom' }] },
    { say: 'r4_come', shots: [{ go: 'cliff', after: 'contractor', t: 3.2, cam: (k, G) => { const p = head(G.suit); return { p: [p.x + .1, p.y - .35, p.z + L(1.3, .85, k)], l: [p.x, p.y - .17, p.z], f: 44, r: L(0, .07, k) }; } }] },
    { hold: .7, black: 1, shots: [{ cont: 1, freeze: 1 }] },
    { say: 'r4_cta', cta: 1, tail: .8, shots: [{ go: 'cliff', after: 'contractor', t: 4.6, freeze: 1, cam: (k, G) => { const p = head(G.suit); return { p: [p.x + .1, p.y - .35, p.z + 1.2], l: [p.x, p.y - .16, p.z], f: 44 }; } }] } ] },

  r5: { name: '5_not_a_movie', mood: 'proud', beats: [
    { say: 'r5_hook', hook: 1, shots: [{ go: 'leap', t: .3, speed: .5, cam: side }, { go: 'lucky', bot: 'lucky', hit: 'punch', back: .22, speed: 1, fx: 'flash', cam: duo(3.0, 2.7) }] },
    { say: 'r5_q', hook: 1, chips: ['W', 'A', 'S', 'D'], shots: [{ go: 'ride', bot: RB, init: rideAt(102, 12), t: 1.3, fx: 'scratch' }] },
    { say: 'r5_land', shots: [{ go: 'wake', t: 6.0, w: .95 }, { go: 'title', t: .1, cam: k => ({ p: [L(.1, .8, k), 1.6, -33.6], l: [6.6, 2.1, -33.8], f: 70 }), shop: 1, w: .8 }, { go: 'title', t: .1, cam: k => ({ p: [L(-22, -18, k), 3.2, L(-8, -5, k)], l: [L(-8, -5, k), 1.4, 6], f: 50 }), w: 2.15 }] },
    { say: 'r5_tea', chips: ['E'], shots: [{ go: 'home', bot: 'home', until: G => G.step === 'carryKettle', t: .9 }] },
    { say: 'r5_ride', chips: ['A', 'D'], shots: [{ go: 'ride', bot: RB, init: rideAt(62, 12), t: 1.3 }] },
    { say: 'r5_fight', chips: ['E', 'F'], shots: [{ go: 'brawl', bot: FB, t: 3.2 }] },
    { hold: 1.3, shots: [{ go: 'lucky', bot: 'lucky', hit: 'punch', back: .4, cam: duo(3.2, 2.6, { r: .05 }) }] },
    { say: 'r5_letter', shots: [{ go: 'eat', after: 'amma_suit', t: .3, speed: .3, cam: (k, G) => { const p = G.letter.position; return { p: [p.x + .02, p.y + L(.75, .6, k), p.z + L(.55, .42, k)], l: [p.x + .02, p.y, p.z - .02], f: 46 }; }, fx: 'boom' }] },
    { line: 'amma_letter', shots: [{ go: 'eat', cam: close('amma', 1.3, 1.0, -.2, -.08, 38) }] },
    { say: 'r5_who', shots: [{ go: 'cliff', line: 'contractor', t: 2.4, cam: close('con', 1.2, .95, .3, .02, 36, 0), fx: 'flash' }] },
    { say: 'r5_cta', cta: 1, tail: .8, shots: [{ go: 'title', t: 1, freeze: 1, cam: close('suit', 1.6, 1.6, .2, -.1, 42, -.1) }] } ] },

  r6: { name: '6_not_on_the_map', mood: 'wonder', beats: [
    { say: 'r6_hook', hook: 1, shots: [{ go: 'title', t: .1, cam: race(0, 22, 1.5, 3.6) }, { go: 'title', t: .1, fx: 'flash', cam: fly([.4, 5.6, 9], [4.2, 3.6, 13], [13, 2.2, 20], [14, 2.4, 20], 58, .05) }] },
    { say: 'r6_q', hook: 1, shots: [{ go: 'title', t: .1, cam: fly([-3, 1.0, -24], [-1.5, 6.5, -20], [1, 2.4, -34], [1, 2.0, -36], 62) }] },
    { say: 'r6_life', shots: [{ go: 'home', t: .4, cam: fly([STO[0] - .75, 1.12, STO[2] - .55], [STO[0] - .55, 1.05, STO[2] - .3], STO, STO, 40) }, { go: 'home', t: .6, cam: (k, G) => { const p = G.hens[0].g.position; return { p: [p.x - .5, .95, p.z + L(.85, .65, k)], l: [p.x, .38, p.z], f: 46 }; } }, { go: 'title', t: .1, cam: fly([-20, 1.7, 12], [-14, 1.9, 4], [-9, 1.2, -6], [-7, 1.4, -12], 54) }] },
    { say: 'r6_fest', shots: [{ go: 'title', t: .1, fx: 'flash', cam: fly([roadX(-21), 1.0, -21], [roadX(-29), 3.2, -28.2], [roadX(-27), 4.0, -27], [roadX(-38), 3.6, -38], 66) }] },
    { say: 'r6_but', shots: [{ go: 'cliff', t: 8.9, fx: 'boom', cam: fly([4.9, .5, -14.2], [4.5, .6, -15.6], [3.7, .8, -21], [3.7, .8, -21], 40) }] },
    { line: 'contractor', shots: [{ go: 'cliff', cam: close('con', .95, .8, -.12, -.12, 42, .02) }] },
    { say: 'r6_cta', cta: 1, tail: .8, shots: [{ go: 'cliff', t: 10, freeze: 1, cam: fly([1.5, 5, 10], [1.5, 5, 10], [13, 2.2, 20], [13, 2.2, 20], 58) }] } ] },

  r7: { name: '7_who_betrays', mood: 'mystery', beats: [
    { say: 'r7_hook', hook: 1, shots: [{ go: 'cousins', line: 'unni_job', t: .4, cam: close('unni', 1.1, 1.0, .1, .02, 36) }, { go: 'cousins', line: 'shaji_inch', t: 1, fx: 'flash', cam: orbit('shaji', 1.2, 1.08, .75, .65, .02, .02, -.04, 38) }, { go: 'junction', line: 'raghavan_plead', t: 1, fx: 'flash', cam: orbit('rag', 1.15, 1.02, .8, .7, .02, .02, -.04, 38) }, { go: 'junction', line: 'meera_hi', t: 1.2, fx: 'flash', cam: close('meera', 1.1, 1.0, .1, .02, 36) }] },
    { say: 'r7_q', hook: 1, shots: [{ go: 'cliff', t: 9.4, freeze: 1, fx: 'scratch', cam: fly([4.7, .55, -15], [4.7, .55, -15], [3.7, .8, -21], [3.7, .8, -21], 38) }] },
    { say: 'r7_a', badge: ['1 · ഉണ്ണി', '#9fe07a'], shots: [{ go: 'ride', bot: RB, init: rideAt(88, 12, { br: 1, w: 1, hold: 1, amma: 1 }), t: .5, cam: scoot(k => [L(.9, .1, k), L(-2.6, -2.1, k), 1.55, 1.3, -.3], 44) }] },
    { say: 'r7_b', badge: ['2 · ഷാജി', '#48d6c5'], shots: [{ go: 'cousins', line: 'shaji_inch', t: .1, cam: orbit('shaji', 1.35, 1.12, .70, .50, .05, .02, -.12, 42) }] },
    { say: 'r7_c', badge: ['3 · രാഘവൻ', '#8ec7ff'], shots: [{ go: 'junction', line: 'goon_threat', t: .7, cam: orbit('rag', 1.7, 1.35, .75, .45, .05, 0, -.12, 42) }] },
    { say: 'r7_d', badge: ['4 · മീര', '#ff9cc6'], shots: [{ go: 'junction', line: 'meera_hi', back: 1.6, cam: orbit('meera', 1.8, 1.2, -.5, -.15, -.1, .02, -.1, 40) }] },
    { say: 'r7_car', shots: [{ go: 'cliff', t: 7.4, fx: 'boom', cam: fly([2.4, 5.0, -13], [2.9, 3.2, -14.6], [3.2, .6, -25], [3.7, .6, -21], 50) }, { go: 'cliff', t: 9.8, cam: fly([5.6, .4, -15.0], [5.1, .4, -15.6], [3.7, .75, -20], [3.7, .75, -20], 46) }] },
    { say: 'r7_who', shots: [{ go: 'cliff', after: 'contractor', t: .1, speed: .5, cam: orbit('suit', 1.9, 1.15, -.7, -.3, -.15, -.1, -.06, 40) }] },
    { say: 'r7_cta', cta: 1, tail: .8, shots: [{ go: 'cliff', t: 9.8, freeze: 1, cam: fly([5.0, .5, -15.5], [5.0, .5, -15.5], [3.6, .75, -20], [3.6, .75, -20], 48) }] } ] },

  r8: { name: '8_amma_secret', mood: 'tender', beats: [
    { say: 'r8_hook', hook: 1, shots: [{ go: 'eat', line: 'amma_letter', t: .2, speed: .6, cam: close('amma', 1.35, .95, .12, 0, 36, -.02) }] },
    { say: 'r8_q', hook: 1, shots: [{ go: 'eat', line: 'soman_eat', t: .5, fx: 'scratch', cam: fly([T[0] + .1, 1.42, T[1] - 1.0], [T[0] + .2, 1.22, T[1] - .72], PLT, PLT, 40) }] },
    { line: 'soman_eat', shots: [{ go: 'eat', cam: orbit('home', 1.35, 1.1, -.55, -.3, .1, .05, -.14, 42) }] },
    { say: 'r8_hat', shots: [{ go: 'eat', line: 'amma_suit', t: .3, cam: orbit('amma', 1.75, 1.35, .45, .15, 0, .02, -.26, 44) }] },
    { say: 'r8_find', shots: [{ go: 'eat', after: 'amma_suit', t: .7, speed: .55, fx: 'boom', cam: (k, G) => { const p = G.letter.position; return { p: [p.x - L(.75, .6, k), p.y + .55, p.z - .35], l: [p.x + .05, p.y + .04, p.z], f: 48 }; } }] },
    { line: 'soman_letter', shots: [{ go: 'eat', cam: orbit('home', 1.0, .92, -.75, -.45, .1, .05, -.12, 46) }] },
    { line: 'amma_letter', shots: [{ go: 'eat', cam: orbit('amma', 1.3, .92, -.45, -.15, .02, .02, -.04, 38) }] },
    { say: 'r8_truth', shots: [{ go: 'eat', line: 'amma_letter', t: 2, speed: .12, cam: orbit('amma', 1.0, .82, .35, .15, .02, 0, -.03, 36) }] },
    { say: 'r8_key', shots: [{ go: 'cliff', t: 10, fx: 'boom', cam: fly([1.5, 1.2, 12], [3.4, 2.0, 14.5], [13, 2.2, 20], [13, 2.4, 20], 58) }, { go: 'cliff', t: 8.2, fx: 'flash', cam: fly([1.6, .5, -14.5], [2.4, .5, -15.4], [3.4, .8, -23], [4.1, .8, -19.4], 46) }] },
    { say: 'r8_cta', cta: 1, tail: .8, shots: [{ go: 'eat', line: 'soman_eat', t: 1.5, freeze: 1, cam: orbit('amma', 1.4, 1.4, .2, .2, 0, 0, -.05, 40) }] } ] },

  r9: { name: '9_three_levels', mood: 'chase', beats: [
    { say: 'r9_hook', hook: 1, shots: [{ go: 'leap', t: .25, speed: .6, cam: scoot(k => [L(1.2, 1.9, k), L(-2.5, -2.2, k), L(-.1, .3, k), .95], 64, -.08) }, { go: 'brawl', bot: FB, t: 2.0, fx: 'flash', cam: versus(3.1, 2.7, { a0: .85, a1: 1.1 }) }, { go: 'lucky', hit: 'punch', back: .8, speed: .8, fx: 'flash', cam: duo(3.2, 2.5, { r: -.06 }) }] },
    { say: 'r9_q', hook: 1, shots: [{ cont: 1, freeze: 1, fx: 'scratch' }] },
    { say: 'r9_a', badge: B1, chips: ['W', 'A', 'S', 'D'], shots: [{ go: 'home', bot: 'home', until: G => G.step === 'carryPlates', t: .8, cam: orbit('home', 2.3, 1.75, .5, .15, -.1, -.12, -.36, 48) }] },
    { hold: 1.5, shots: [{ go: 'home', bot: clumsy, hit: 'smash', back: 1.05, cam: orbit('home', 2.6, 2.3, .35, .2, -.4, -.7, -.7, 52) }] },
    { line: 'amma_break', shots: [{ go: 'home', bot: clumsy, cam: orbit('amma', 1.6, 1.15, .1, .1, 0, 0, -.06, 40) }] },
    { say: 'r9_b', badge: B2, chips: ['A', 'D'], shots: [{ go: 'ride', bot: RB, init: rideAt(122, 12.5), t: 1.6 }, { go: 'ride', bot: RB, init: rideAt(24, 12, { br: 1, w: 1, hold: 1, amma: 1 }), t: .1, cam: scoot(k => [L(-3.6, -2.8, k), L(.5, .3, k), L(2.5, 2.1, k), .9, 5], 58) }] },
    { hold: 1.9, badge: B2, shots: [{ go: 'leap', t: .02, fx: 'boom', cam: scoot(k => [L(3.6, 2.2, ez(k)), L(-1.4, -3.0, ez(k)), L(.1, -.5, ez(k)), 1.0], 54, .05) }] },
    { say: 'r9_c', badge: B3, chips: ['F'], shots: [{ go: 'lucky', t: .3, cam: (k, G) => { const a = head(G.suit), b = head(G.vasu); return { p: [a.x - L(.95, .7, k), a.y + .12, a.z + .5], l: [b.x, b.y - .05, b.z], f: 48 }; } }] },
    { hold: 1.7, badge: B3, shots: [{ go: 'lucky', hit: 'punch', back: .75, cam: duo(3.0, 2.6, { c: .4 }) }] },
    { say: 'r9_d', shots: [{ go: 'walk', bot: 'walk', t: 4.2, fx: 'flash' }, { go: 'cliff', after: 'contractor', t: 3.5, fx: 'boom', cam: orbit('suit', 1.9, 1.25, -.45, -.15, -.45, -.3, -.12, 46) }] },
    { hold: .6, black: 1, shots: [{ cont: 1, freeze: 1 }] },
    { say: 'r9_cta', cta: 1, tail: .8, shots: [{ go: 'leap', t: .6, freeze: 1, cam: scoot(k => [2.2, -2.8, -.1, 1.0], 54) }] } ] },

  r10: { name: '10_dont_watch', mood: 'fight', beats: [
    { say: 'r10_hook', hook: 1, shots: [{ go: 'cliff', after: 'contractor', t: 3.3, speed: .45, cam: orbit('suit', 1.75, 1.05, -.5, -.1, -.4, -.2, -.1, 44) }] },
    { say: 'r10_q', hook: 1, shots: [{ cont: 1, freeze: 1, fx: 'scratch' }] },
    { say: 'r10_a', shots: [{ go: 'junction', line: 'soman_stop', back: 1.6, fx: 'rewind', cam: orbit('suit', 2.6, 1.7, .7, .2, -1.1, -.5, -.45, 46) }] },
    { line: 'soman_stop', shots: [{ go: 'junction', cam: orbit('suit', 1.35, 1.0, .35, .1, -.12, -.06, -.06, 38) }] },
    { say: 'r10_b', shots: [{ go: 'junction', line: 'goon_laugh', t: .4, cam: orbit('vasu', 2.2, 1.7, .4, .15, -.3, -.2, -.15, 46) }] },
    { hold: 3.9, beat: 1, shots: [{ go: 'brawl', bot: FB, t: 1.6, cam: versus(3.4, 2.8, { a0: .7, a1: 1.1 }) }, { go: 'brawl', bot: FB, t: 2.9, fx: 'flash', cam: versus(3.1, 2.6, { a0: 1.5, a1: 1.1, r: .05 }) }, { go: 'brawl', bot: FB, t: 7.0, fx: 'flash', cam: versus(3.3, 2.6, { a0: .5, a1: .9, h: .5, r: -.05 }) }] },
    { hold: 1.6, shots: [{ go: 'lucky', bot: 'lucky', hit: 'punch', back: .6, fx: 'flash', cam: duo(2.9, 2.4, { c: .45, r: -.07, f: 52 }) }] },
    { say: 'r10_c', shots: [{ cont: 1, bot: 'lucky' }] },
    { line: 'soman_win', shots: [{ go: 'lucky', bot: 'lucky', cam: orbit('suit', 1.3, 1.0, .35, .2, 0, 0, -.06, 38) }] },
    { say: 'r10_d', shots: [{ go: 'walk', bot: 'walk', t: 6.2, fx: 'boom' }, { go: 'cliff', after: 'contractor', t: 1.0, cam: orbit('suit', 2.4, 2.0, .5, .3, -.9, -1.1, .35, 56) }] },
    { hold: 1.9, shots: [{ go: 'cliff', after: 'contractor', t: 3.0, fx: 'boom', cam: orbit('suit', 1.5, .95, -.25, 0, -.35, -.25, -.12, 42) }] },
    { hold: .7, black: 1, shots: [{ cont: 1, freeze: 1 }] },
    { say: 'r10_cta', cta: 1, tail: .8, shots: [{ go: 'cliff', after: 'contractor', t: 4.4, freeze: 1, cam: orbit('suit', 1.5, 1.5, .3, .3, -.35, -.35, -.12, 44) }] } ] },

  r11: { name: '11_i_am_a_game', mood: 'fight', song: { at: 13.87 }, beats: [
    { say: 'r11_hook', by: 'suit', hook: 1, shots: [talk('street', 1.5, 1.05, { hands: [1.25, 1.35, .1, .5, .22], y: .0, a0: .12, a1: .05, w: 1 }), talk('street', 1.0, .88, { hands: [.5, 1.5, .4, 1.4], a0: -.35, a1: -.25, fx: 'flash', w: 1.7 })] },
    { say: 'r11_q', by: 'suit', hook: 1, shots: [talk('street', 1.45, 1.15, { hands: [.7, 1.5, .7, 1.5, .25], a0: .4, a1: .25, smile: .5, fx: 'zoom' })] },
    { bars: 8, drop: 1, beat: 1, shots: [{ go: 'bout1', bot: BB, t: 3.0, fx: 'boom', cam: ring(3.3, 2.7, 0.35, -0.1, 1), w: 2 }, { go: 'town', bot: W1, init: wheel(3, 1.8, -84, Math.PI, 9, 1), t: .5, fx: 'flash', cam: car(k => [L(3.6, 4.4, k), L(1.9, 1.2, k), L(.7, 1.1, k), .95], 56, .04), w: 2 }, { go: 'clash', bot: VB, until: G => G.slow < .25, cam: vault, fx: 'flash', w: 2 }, { go: 'clash', bot: VB, until: G => G.court.hot === 1, t: .5, cam: push('rag'), fx: 'flash', w: 2 }] },
    { say: 'r11_b', by: 'suit', shots: [{ go: 'town', bot: W1, init: wheel(0, 1.9, -86, Math.PI, 8, 1), t: .5, cam: car(k => [L(2.6, 2.2, k), L(-1.2, -.6, k), 1.35, 1.2], 48), w: 1 }, { go: 'brawl', bot: FB, t: 2.9, fx: 'flash', cam: ring(3.3, 2.8, -.2, .1, -1, { foe: 1 }), w: 1 }, talk('street', 1.35, 1.1, { set: (G, c) => { palm('suit')(G, c); spark('suit', 1, 26, 1)(G); }, hands: [0, 0, .1, .4], ly: -.10, a0: .15, a1: .1, smile: .5, fx: 'flash', w: 1.5 })] },
    { say: 'r11_c', by: 'suit', shots: [talk('street', 1.15, .85, { hands: [.2, .7, .2, .7, .1], a0: -.3, a1: -.15, smile: 0, w: 1.8 }), { go: 'strike', until: G => G.slow < .2, back: .1, fx: 'boom', w: 1 }] },
    { line: 'duel_4', shots: [{ go: 'duel', cam: close('rag', 1.05, .9, .15, -.05, 40, -.09), fx: 'boom' }] },
    { bars: 2, shots: [{ go: 'clash', bot: VB, until: G => G.court.hot === 1, t: 1.6, cam: push('suit'), fx: 'flash' }] },
    { say: 'r11_cta', by: 'suit', cta: 1, tail: .6, shots: [talk('street', 1.5, 1.3, { hands: [.75, 1.5, .1, .5, .22], a0: .1, a1: 0, ly: -.03, smile: .5 })] } ] },

  r12: { name: '12_the_villain', mood: 'mystery', song: { at: 29.78 }, beats: [
    { say: 'r12_hook', by: 'rag', hook: 1, shots: [talk('forge', 1.35, .95, { hands: [.3, 1.0, .3, 1.0, .12], a0: .5, a1: .3, smile: .1 })] },
    { say: 'r12_q', by: 'rag', hook: 1, shots: [talk('forge', 1.05, .92, { hands: [.1, .5, .1, .5, .1], a0: -.4, a1: -.3, smile: 0, fx: 'zoom' })] },
    { say: 'r12_b', by: 'rag', shots: [{ go: 'follow', t: 1.0, init: G => { G.after = null; G.dir.stop(); }, cam: fly([4.4, 1.3, -137], [4.0, 1.5, -141], [-1.2, 3.6, -166], [-1.0, 3.4, -166], 60), w: 1 }, talk('forge', 1.2, .85, { hands: [.4, 1.3, .1, .5], a0: .2, a1: .1, smile: 0, w: 1.3 })] },
    { bars: 6, drop: 1, beat: 1, shots: [{ ...BOLT, fx: 'boom', w: 3 }, { go: 'duel', after: 'duel_1', t: .5, fx: 'flash', w: 2 }, { go: 'bout1', bot: BB, t: 5.0, fx: 'flash', cam: ring(3.3, 2.7, 0.3, 0, -1), w: 1 }] },
    { say: 'r12_c', by: 'rag', shots: [{ go: 'ember', t: .8, w: 1.1 }, talk('forge', 1.15, .95, { hands: [.2, .6, .2, .6, .08], a0: -.25, a1: -.15, smile: 0, w: 1.2 }), { go: 'ember', t: 1.2, fx: 'boom', cam: (k, G) => { const p = G.freeHat.position; return { p: [p.x + .25, p.y + L(.55, .42, k), p.z + L(.8, .62, k)], l: [p.x, p.y + .05, p.z], f: 44, fill: 1.4 }; }, w: 1 }] },
    { line: 'ember_4', shots: [{ go: 'ember', cam: close('rag', 1.15, .95, .12, -.30, 40, -.12), fx: 'flash' }] },
    { bars: 4, shots: [{ go: 'bout1', bot: BB, t: 6.2, fx: 'flash', cam: ring(3.3, 2.7, -0.3, 0.15, 1) }, { go: 'clash', bot: VB, until: G => G.court.hot === 1, t: 1.0, cam: push('rag'), fx: 'flash' }] },
    { say: 'r12_cta', by: 'rag', cta: 1, tail: .6, shots: [talk('forge', 1.5, 1.25, { hands: [.6, 1.4, .1, .5, .2], a0: .15, a1: .05, ly: -.03, smile: .1 })] } ] },

  r13: { name: '13_amma_and_the_game', mood: 'wonder', song: { at: 13.87 }, beats: [
    { say: 'r13_hook', by: 'amma', hook: 1, shots: [talk('home', 1.35, .95, { hands: [.9, 1.5, .1, 1.2, .3], a0: .25, a1: .1, smile: -.1 })] },
    { say: 'r13_q', by: 'amma', hook: 1, shots: [talk('home', .95, .8, { hands: [.5, 1.9, .1, .6, .1], a0: -.25, a1: -.15, smile: .1, fx: 'zoom' })] },
    { bars: 8, drop: 1, beat: 1, shots: [{ go: 'town', t: 1.4, init: G => { G.after = null; }, fx: 'boom', cam: race(-78, -88, 1.4, 5.4, 12, 66, -1.2), w: 2 }, { go: 'town', bot: W1, init: wheel(2, 1.8, -88, Math.PI, 8, 1), t: .5, fx: 'flash', cam: car(k => [L(4.2, 3.4, k), L(-1.6, -2.0, k), L(.9, 1.2, k), .9], 52), w: 2 }, { go: 'home', t: .4, fx: 'flash', cam: fly([STO[0] - .75, 1.12, STO[2] - .55], [STO[0] - .55, 1.05, STO[2] - .3], STO, STO, 44), w: 2 }, { go: 'clash', bot: VB, until: G => G.slow < .25, cam: vault, fx: 'flash', w: 2 }] },
    { say: 'r13_b', by: 'amma', shots: [talk('home', 1.3, 1.1, { hands: [.8, 1.4, .8, 1.4, .3], a0: .3, a1: .2, smile: .6, w: 1.5 }), { go: 'town', t: 3.2, init: G => { G.after = null; }, bus: 1, cam: (k, G) => busCam(k, G), w: 1.1 }, { go: 'eat', t: .3, cam: k => ({ p: [T[0] - L(.95, .75, k), 1.62, T[1] - .75], l: [T[0] + .06, 1.18, T[1] + .5], f: 48 }), w: 1.3 }] },
    { say: 'r13_c', by: 'amma', shots: [{ go: 'bout1', bot: BB, t: 5.6, fx: 'flash', cam: ring(3.3, 2.7, -0.35, 0.1, -1), w: 1.1 }, talk('home', 1.0, .85, { hands: [1.0, 1.9, 1.0, 1.9, .12], a0: .1, a1: .1, smile: -.2, w: 1 })] },
    { bars: 2, shots: [{ go: 'clash', bot: VB, until: G => G.court.hot === 1, t: .8, cam: push('suit'), fx: 'boom' }] },
    { say: 'r13_d', by: 'amma', shots: [talk('home', 1.05, .72, { hands: [.75, 2.0, .1, .6, .05], a0: -.2, a1: -.08, smile: 0, })] },
    { say: 'r13_cta', by: 'amma', cta: 1, tail: .6, shots: [talk('home', 1.45, 1.25, { hands: [.8, 1.5, .1, .6, .25], a0: .15, a1: .05, ly: -.03, smile: .6 })] } ] },

  r14: { name: '14_i_already_won', mood: 'mystery', song: { at: 29.78 }, beats: [
    { say: 'r14_hook', by: 'con', hook: 1, shots: [talk('balcony', 1.35, .95, { hands: [.2, .8, .2, .8, .1], a0: .35, a1: .2, smile: .6 })] },
    { say: 'r14_q', by: 'con', hook: 1, shots: [talk('balcony', 1.0, .85, { hands: [.6, 1.5, .1, .5, .14], a0: -.35, a1: -.2, smile: .4, fx: 'zoom' })] },
    { bars: 10, drop: 1, beat: 1, shots: [{ go: 'bout1', bot: BB, t: 3.6, fx: 'boom', cam: ring(3.3, 2.7, 0.4, 0.05, 1), w: 2 }, { go: 'clash', bot: VB, until: G => G.slow < .25, cam: vault, fx: 'flash', w: 2 }, { go: 'bout1', bot: BB, t: 6.4, fx: 'flash', cam: ring(3.3, 2.7, -0.3, 0.1, -1), w: 2 }, { go: 'clash', bot: VB, until: G => G.court.hot === 1, t: .5, cam: push('rag'), fx: 'flash', w: 2 }, { go: 'bout2', bot: BB, t: 4.4, fx: 'flash', cam: ring(3.3, 2.7, 0.3, -0.1, 1), w: 2 }] },
    { line: 'clash_1', shots: [{ go: 'clash', bot: VB, cam: (k, G) => { G.suit.root.visible = false; return close('rag', 1.15, .95, .2, .0, 38, -.09)(k, G); }, fx: 'flash' }] },
    { say: 'r14_b', by: 'con', shots: [talk('balcony', 1.3, 1.0, { hands: [.3, .9, .3, .9, .1], a0: .25, a1: .15, smile: .3, w: 1 }), talk('balcony', 1.3, 1.05, { set: (G, c) => { palm('con')(G, c); spark('con', 1, 30, 1)(G); }, hands: [0, 0, .1, .4], ly: -.10, a0: .1, a1: .05, smile: .7, fx: 'boom', w: 1.1 })] },
    { line: 'outro_4', shots: [{ go: 'outro', cam: close('suit', 1.2, .95, .15, -.05, 40, -.04), fx: 'flash' }] },
    { say: 'r14_cta', by: 'con', cta: 1, tail: .6, shots: [talk('balcony', 1.45, 1.25, { hands: [.7, 1.5, .1, .5, .18], a0: .12, a1: .04, ly: -.03, smile: .5 })] } ] },

  r15: { name: '15_fight_in_the_sky', mood: 'fight', song: { at: 13.87 }, beats: [
    { say: 'r15_hook', hook: 1, shots: [SKY(axe(1), .45, air(3.1, .25, -.05, 1), { init: zero, s: { speed: .6, w: 1 } }), { ...lift, fx: 'flash', w: 1.5 }] },
    { say: 'r15_q', hook: 1, shots: [{ ...drop, speed: .55, fx: 'zoom' }] },
    { bars: 8, drop: 1, beat: 1, duel: 1, shots: [SKY(COMBO, .3, air(3.0, .3, 0, 1), { s: { fx: 'boom', w: 2 } }), SKY(G => G.sky.f.st === 'charge', .1, airPush('suit'), { s: { ...MEET, fx: 'flash', w: 2 } }), SKY(nth('deflects', 1), .3, airPush('suit', 2.3, 2.0, { s: -1 }), { s: { ...BACK, fx: 'flash', w: 2 } }), SKY(axe(2), .5, air(3.1, -.35, .05, -1), { init: zero, s: { speed: .6, fx: 'flash', w: 2 } })] },
    { line: 'rise_3', shots: [{ go: 'rise', init: noTrail, cam: close('rag', 1.35, 1.0, .2, .0, 40, -.12), fx: 'flash' }] },
    { line: 'rise_4', shots: [{ go: 'rise', init: noTrail, cam: close('suit', 1.35, 1.0, -.2, .0, 40, -.12), fx: 'flash' }] },
    { say: 'r15_b', duel: 1, shots: [SKY(G => G.sky.f.st === 'wave', -.25, airPush('suit', 2.3, 2.1), { s: { ...WAVE, fx: 'boom', speed: .5 } })] },
    { bars: 3, shots: [{ ...slam, fx: 'boom' }] },
    { say: 'r15_cta', by: 'suit', cta: 1, tail: .6, shots: [talk('street', 1.5, 1.3, { hands: [.75, 1.5, .1, .5, .22], a0: .1, a1: 0, ly: -.03, smile: .4 })] } ] },

  r16: { name: '16_like_a_brother', mood: 'fight', song: { at: 29.78 }, beats: [
    { say: 'r16_hook', by: 'rag', hook: 1, shots: [talk('forge', 1.25, .92, { hands: [.5, 1.4, .3, 1.0, .2], a0: .35, a1: .15, smile: -.2, w: 1.5 }), { go: 'bout1', bot: BB, hit: 'punch', back: .35, fx: 'flash', cam: ring(4.2, 3.7, .3, .1, 1), w: 1 }] },
    { say: 'r16_q', by: 'rag', hook: 1, shots: [talk('forge', 1.0, .82, { hands: [.6, 1.9, .6, 1.9, .06], a0: -.3, a1: -.2, smile: -.3, fx: 'zoom' })] },
    { bars: 6, drop: 1, beat: 1, duel: 1, shots: [{ go: 'bout1', bot: BB, t: 3.6, fx: 'boom', cam: ring(3.2, 2.7, .35, 0, 1), w: 2 }, SKY(LATE, -.02, air(3.1, .3, 0, 1), { init: zero, s: { speed: .6, fx: 'flash', w: 2 } }), SKY(nth('clash', 1), .22, air(3.6, .2, 0, -1), { s: { speed: .45, ...MEET, fx: 'flash', w: 2 } })] },
    { line: 'rise_1', shots: [{ go: 'rise', init: noTrail, cam: close('rag', 1.3, .95, .2, -.05, 40, -.12), fx: 'flash' }] },
    { line: 'rise_2', shots: [{ go: 'rise', init: noTrail, cam: close('suit', 1.3, .95, -.2, -.05, 40, -.12), fx: 'flash' }] },
    { bars: 5, shots: [{ ...lift, fx: 'boom', w: 2 }, SKY(LATE, -.02, air(3.1, -.3, 0, -1), { init: zero, s: { speed: .6, fx: 'flash', w: 1.5 } }), { ...drop, fx: 'flash', w: 1.5 }] },
    { say: 'r16_b', by: 'rag', shots: [talk('forge', 1.15, .85, { hands: [.1, .5, .1, .5, .06], a0: .3, a1: .15, smile: -.3 })] },
    { say: 'r16_cta', by: 'rag', cta: 1, tail: .6, shots: [talk('forge', 1.5, 1.25, { hands: [.6, 1.4, .1, .5, .2], a0: .15, a1: .05, ly: -.03, smile: 0 })] } ] },

  r17: { name: '17_one_second', mood: 'fight', song: { at: 13.87 }, beats: [
    { say: 'r17_hook', hook: 1, shots: [SKY(G => G.sky.f.st === 'tell', -.3, airPush('suit', 3.0, 2.4, { f: 36, sd: .62 }), { s: { ...DODGE, speed: .26 } })] },
    { say: 'r17_q', hook: 1, chips: ['F'], shots: [SKY(ROLL, .3, airPush('rag', 2.7, 2.2, { f: 46 }), { s: { ...DODGE, speed: .3, fx: 'zoom' } })] },
    { bars: 4, drop: 1, beat: 1, duel: 1, shots: [SKY(G => G.sky.f.st === 'charge', .1, airPush('suit'), { s: { ...MEET, fx: 'boom', w: 1 } }), SKY(COMBO, -.02, air(3.0, .3, .05, -1), { s: { fx: 'flash', w: 1 } })] },
    { say: 'r17_b', chips: ['E'], shots: [SKY(COMBO, -.02, air(3.0, .2, -.1, 1), { s: { speed: .42, fx: 'flash', w: 1 } })] },
    { say: 'r17_c', chips: ['E'], shots: [SKY(nth('deflects', 1), 1.0, airPush('suit', 2.3, 2.0, { s: -1 }), { s: { ...BACK, fx: 'flash', speed: .75 } })] },
    { bars: 6, duel: 1, shots: [SKY(nth('clash', 1), .22, air(3.6, .2, 0, 1), { s: { speed: .45, ...MEET, fx: 'boom', w: 2 } }), SKY(COMBO, -.02, air(3.1, .3, 0, -1), { init: zero, s: { speed: .6, fx: 'flash', w: 2 } }), SKY(LATE, -.02, air(3.1, -.2, .1, 1), { init: zero, s: { speed: .6, fx: 'flash', w: 2 } })] },
    { say: 'r17_d', shots: [{ go: 'fall', line: 'fall_1', t: .4, fx: 'flash', w: 1.4 }, { ...drop, w: 1 }] },
    { bars: 2, shots: [{ ...slam, fx: 'boom' }] },
    { say: 'r17_cta', cta: 1, tail: .6, shots: [talk('street', 1.45, 1.25, { set: (G, c) => { palm('suit')(G, c); spark('suit', 1, 26, 1)(G); }, hands: [0, 0, .1, .4], ly: -.06, a0: .1, a1: 0, smile: .4 })] } ] },

  r18: { name: '18_amma_and_the_sky', mood: 'wonder', song: { at: 29.78 }, beats: [
    { say: 'r18_hook', by: 'amma', hook: 1, shots: [talk('home', 1.3, 1.0, { hands: [.9, 1.5, .1, 1.0, .3], a0: .25, a1: .1, smile: .2, w: 1.7 }), SKY(axe(1), .4, air(3.1, .25, 0, 1), { init: zero, s: { speed: .6, fx: 'flash', w: 1 } })] },
    { say: 'r18_q', by: 'amma', hook: 1, shots: [talk('home', 1.05, .88, { hands: [.4, 1.8, .4, 1.8, .15], a0: -.25, a1: -.15, smile: -.1, fx: 'zoom' })] },
    { bars: 8, drop: 1, beat: 1, duel: 1, shots: [SKY(COMBO, -.02, air(3.0, .3, 0, 1), { s: { fx: 'boom', w: 2 } }), SKY(nth('deflects', 1), .3, airPush('suit', 2.3, 2.0, { s: -1 }), { s: { ...BACK, fx: 'flash', w: 2 } }), SKY(nth('clash', 1), .22, air(3.6, .2, 0, -1), { s: { speed: .45, ...MEET, fx: 'flash', w: 2 } }), SKY(LATE, -.02, air(3.1, -.35, 0, 1), { init: zero, s: { speed: .6, fx: 'flash', w: 2 } })] },
    { say: 'r18_b', by: 'amma', shots: [talk('home', 1.1, .92, { hands: [1.0, 1.9, 1.0, 1.9, .2], a0: .15, a1: .1, smile: -.2, w: 1.6 }), { ...drop, fx: 'flash', w: 1 }] },
    { bars: 3, shots: [{ ...slam, fx: 'boom' }] },
    { say: 'r18_c', by: 'amma', shots: [talk('home', 1.05, .75, { hands: [.75, 2.0, .1, .6, .05], a0: -.2, a1: -.08, smile: 0 })] },
    { say: 'r18_cta', by: 'amma', cta: 1, tail: .6, shots: [talk('home', 1.45, 1.25, { hands: [.8, 1.5, .1, .6, .25], a0: .15, a1: .05, ly: -.03, smile: .6 })] } ] },
};
// ---- Fifth batch: live play. hud: 1 lays the game's own touch controls over the shot. prep = put the running game where the shot begins ----
const K_ = () => G.churam, off = (a, b, l, f = 48, r = 0) => (k, G) => { const e = ez(k), at = q => { const p = K_().at(...q); return [p.x, p.y, p.z]; }; return { p: at(a.map((v, i) => L(v, b[i], e))), l: at(l), f, r, fill: .5 }; };
const TAP = (G, t) => { G._tp = (G._tp || 0) + 1; if (G._tp % 5 === 0) G.in.hit.add('KeyE'); }, DRAG = G => { const w = document.querySelector('#warn').classList.contains('on'); w ? G.in.keys.delete('KeyE') : G.in.keys.add('KeyE'); };
const CLEAR = G => { G.R.setMood('ghat', 0); G.R.aim(G.churam.sun0); }; // filmed on a clear evening: the mist of the real scene hides the bus in a small picture
// Play grounds: a camera in the ground's own metres, the game's own camera when left out.
const FACES = G => { G.R.aim([.45, .5, .8]); }; // the sun behind the camera, for a look back at his face
const NIGHT = b => G => { b?.(G); Object.assign(G.R.mood, { exp: 2.0, env: .26, skyI: .05, sunI: 1.3 }); G.R.applyMood(); }; // night as a phone camera would show it
const face = (who, ...a) => { const f = close(who, ...a); return (k, G) => { const c = G[who]; c.root.visible = true; c.show(true); return f(k, G); }; };
const HALL = G => { FACES(G); Object.assign(G.R.mood, { exp: G.R.mood.exp * .82, sunI: G.R.mood.sunI * .35, shaft: 0 }); G.R.applyMood(); };
const STORM = G => { G.R.setMood('monsoon', 0); };
const spot = (id, p0, p1, l0, l1 = l0, f = 50, r = 0) => (k, G) => { const o = G.play.at(G.play.spot(id)), e = ez(k), q = (a, b) => [o.x + L(a[0], b[0], e), o.y + L(a[1], b[1], e), o.z + L(a[2], b[2], e)]; return { p: q(p0, p1), l: q(l0, l1), f, r, fill: .6 }; };
const enter = async (G, H, id) => { await H.go(id); await H.until(() => G.play.cur && G.ctl === true); G.R.fade = 1; G.fadeTo = null; return G.play.cur; };
// Last ball of the match, six to win.
let CR = { hitAt: .15 }; const LASTBALL = async (G, H) => { CR = (await import('../src/play/cricket-sim.js')).C || CR; const g = await enter(G, H, 'cricket'); g.start('bowl'); G.play.hud.end(null); const s = g.sim; Object.assign(s.inn[0], { runs: 17, wickets: 1, balls: 12 }); s.next(); Object.assign(s.now, { runs: 12, wickets: 1, balls: 11, log: ['1', '4', '0', '1', '0', '2', '1', '0', '2', '0', '1'] }); s.ready(.4, true); s.take(); s.P.forEach((p, i) => g.C[i].place(g.at.x + p.x, g.at.y, g.at.z + p.z, p.yaw)); g.cut = true; await H.run(.35); };
const BAT = G => { const s = G.play.cur?.sim, I = G.in; if (s?.phase === 'runup' && s.plan) Object.assign(s.plan, { x: -.05, z: -3.2, turn: 0 }); if (!s || s.phase !== 'ball' || s.swing) return; I.keys.add('KeyW'); if (s.t >= s.deliver.tc - CR.hitAt - .012) I.hit.add('KeyF'); };
// Ten seconds left, two all, the ball at his feet.
export const _ = () => ({ LASTKICK, KICK, LASTBALL, BAT });
const LASTKICK = async (G, H) => { const g = await enter(G, H, 'football'); g.start(); const s = g.sim; s.left = 9.9; s.score = [2, 2]; s.phase = 'play'; s.t = 0; const P = s.P, set = (i, x, z, yaw) => Object.assign(P[i], { x, z, vx: 0, vz: 0, yaw }); set(0, 1.2, -4.6, 0); set(1, -5, 8, 0); set(2, 6, 6, 0); set(4, 4.2, 2, Math.PI); set(5, -4.5, 6, Math.PI); set(6, 4.5, 13, Math.PI); s.give(P[0]); G._kick = 0; Object.assign(s.ball, { x: 1.2, z: -4.1 }); s.take(); g.fresh = true; G.play.hud.msg(null); await H.run(.2); G.play.hud.msg(null); };
const SOLO = async (G, H) => { await LASTKICK(G, H); const s = G.play.cur.sim; [4, 5, 6].forEach((i, n) => Object.assign(s.P[i], { x: -6 + n * 6, z: 17 })); G.play.cur.fresh = true; };
const KICK = G => { const s = G.play.cur?.sim, I = G.in; if (!s) return; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) I.keys.delete(k); const p = s.P[0]; if (s.owner !== 0) { I.keys.delete('KeyE'); return; } G._ow = s.owner; I.keys.add('KeyW'); if (s.charge < 0) for (const q of s.P) if (q.team && !q.keeper && Math.hypot(q.x - p.x, q.z - p.z) < 2.2) q.stun = Math.max(q.stun, .25); if (p.z > 10 && s.charge < 0 && !G._kick) { G._kick = 1; I.hit.add('KeyE'); I.keys.add('KeyE'); } else if (s.charge > .58) I.keys.delete('KeyE'); };
// Goats and tigers: a real game between two players who think, replayed to the move before a goat is taken.
let tg = null; const TIGER = back => async (G, H) => { const g = await enter(G, H, 'hall'), t = g.T.find(q => q.id === 'tigers'); if (!tg) { const T = await import('../src/play/tigers.js'); for (let k = 0; k < 30 && !tg; k++) { const q = new T.Tigers(), M = []; let n = 0; while (!q.state() && n++ < 60) { const m = T.think(q, q.turn === 1 ? 0 : 1); q.play(m); M.push(m); if (m.x >= 0 && M.length > 12) { tg = M; break; } if (m.x >= 0) break; } } if (!tg) throw new Error('no tiger jump'); } g.take(t); G.play.hud.end(null); t.me = 1; t.lay(); t.level = 1; let i = 0; t.think = () => { t.busy = true; t.after(.45, () => i < tg.length && t.move(tg[i++])); }; t.start(1); while (i < tg.length - back) { if (!t.busy) t.move(tg[i++]); t.fly.forEach(f => f.t = 1); t.timers.forEach(q => q.t = 0); t.update(.5); } G._tg = { t, next: () => { if (!t.busy && t.c.turn === 1 && i < tg.length) t.move(tg[i++]); } }; await H.until(() => !t.busy || t.c.turn === 2, null, 200); G.play.hud.msg(null); G.play.hud.help(null); };
const GOAT = G => { G._gt = (G._gt || 0) + 1; if (G._gt > 12) G._tg.next(); };
const board = (d0, d1, a0, a1, h0, h1, f = 42) => (k, G) => { const t = G._tg.t, o = G.play.cur.root.position, e = ez(k), a = L(a0, a1, e), d = L(d0, d1, e), c = [o.x + t.x, o.y + t.top, o.z + t.z]; return { p: [c[0] + Math.sin(a) * d, c[1] + L(h0, h1, e), c[2] + Math.cos(a) * d], l: [c[0], c[1] + .03, c[2]], f, fill: .7 }; };
// The open country, seen from the air or from the saddle.
const LAND = (x, z, mood = 'golden') => async (G, H) => { await H.go('nadu'); G.after = null; G.ui.card(null); G.R.setMood(mood, 0); G.land.ready(x, z); G.hero.place(x, G.floor(x, z), z, 0); await H.run(2.5); G.ui.card(null); G.ui.prompt(null); G.R.fade = 1; G.fadeTo = null; };
const RIDE = (kind, x, z, yaw, vel, o = {}) => async (G, H) => { if (!o.stay) await LAND(x, z, o.mood)(G, H); for (const q of G.traffic.list) if (Math.hypot(q.g.position.x - x, q.g.position.z - z) < 130) q.s += 260; if (G.life) G.life.quiet = 1e9; const w = G.wheels.list.find(q => q.kind === kind); G.wheels.list.forEach((q, i) => { if (q !== w && Math.hypot(q.g.position.x - x, q.g.position.z - z) < 140) G.wheels.park(q, 420 + i * 6, 420, 0); }); G.wheels.park(w, x, z, yaw); G.wheels.enter(w); w.v = vel; w.yaw = yaw; G.in.yaw = yaw; G.eye.reset(); G.save.d.seen ??= {}; await H.run(o.warm ?? .5, W1); w.v = Math.max(w.v, vel); };
// A mission played up to its n-th scene; skip = the player has skipped that scene.
const meet = (who, n) => { let seen = 0, last = 0; return (G, c) => { if (c < last) seen = last = 0; if (c !== last && G.mission.C[who]?.on) { last = c; seen++; } return seen === n; }; };
const MISSION = (id, n, skip, then) => async (G, H) => { const B = await import('/tools/missionbot.js'), STOP_ = new Error('here'); await H.go('nadu'); await H.run(.3); for (const k of ['con', 'vasu', 'ga', 'gb']) G[k].on = false; const sim = window.__sim; if (n.fight) window.__sim = (...a) => { if (G.fight.on && G.fight.foes.some(f => f.c === G[n.fight])) throw STOP_; return sim(...a); }; try { await B.mission(id, { max: 2000, wall: 1e9, shot: (i, c) => { if (n.fight) return; if (typeof n === 'number' ? c === n : n(G, c)) throw STOP_; } }); } catch (e) { if (e !== STOP_) throw e; } finally { window.__sim = sim; } G.R.fade = 1; G.fadeTo = null; if (skip) { for (let i = 0; i < 90 && G.mission.cutting; i++) { G.in.hit.add('Enter'); await H.run(1 / 30); } await H.run(.2); G.R.fade = 1; } await then?.(G, H); };
const FIGHT = G => { G.fight.hp = 6; for (const f of G.fight.foes) f.hp = Math.max(f.hp, f.top * .55); duelBot(); };
const melee = (d0, d1, t0, t1, s = 1, o = {}) => { let A = null; return (k, G) => { const a = G.hero.pos, b = (G.fight.focus || G.fight.foes[0]?.c || G.hero).pos || G.hero.pos; let w = Math.atan2(b.x - a.x, b.z - a.z) + s * Math.PI / 2; if (!k || A === null) A = w; A += Math.atan2(Math.sin(w - A), Math.cos(w - A)) * .06; const h = A + L(t0, t1, k), d = L(d0, d1, ez(k)), X = (a.x + b.x) / 2, Z = (a.z + b.z) / 2; return { p: [X + Math.sin(h) * d, a.y + (o.h ?? 1.1), Z + Math.cos(h) * d], l: [X, a.y + 1.1, Z], f: o.f || 54, r: o.r || 0, fill: o.fill ?? 1.2 }; }; };
const TOWER = { x: 0, y: 0, z: 0 }, redsky = at => { let n = 0; return G => { if (n++ % 24 === 0) { const t = at(G); G.bolts.strike(v(t.x + 10, t.y + 55, t.z), v(t.x, t.y, t.z), { life: .55, w: .7, red: true }); G.R.flash = .9; G.audio.thunder(1); } }; }, KARI = G => { const p = G.land.towns.find(q => q.p.id === 'karimbana').p; return { x: p.x + 26, y: p.h + 16.4, z: p.z + 24 }; };
const num = (n, t, c) => [`${n} · ${t}`, c];
const S_ = (file, at, bpm) => ({ file, at, beat: 60 / bpm });
Object.assign(REELS, {
  r19: { name: '19_ninth_bend', mood: 'fight', song: S_('318', 20.0, 95), beats: [
    { say: 'r19_hook', hook: 1, shots: [{ go: 'lift', init: CLEAR, t: .8, cam: off([13, 15, -2.5], [10.5, 12.5, -1], [0, 0, 1], 52) }] },
    { say: 'r19_q', hook: 1, shots: [{ go: 'kokka', after: 'kokka_3', t: .1, speed: .5, fx: 'zoom' }] },
    { line: 'kokka_3', shots: [{ go: 'kokka', line: 'kokka_3' }] },
    { bars: 2, drop: 1, beat: 1, shots: [{ go: 'kokka', until: G => G.churam.v === 0, back: .25, fx: 'boom' }] },
    { bars: 6, hud: 1, shots: [{ go: 'brake', bot: DRAG, t: 1.2, fx: 'flash', w: 2.5 }, { go: 'lift', init: CLEAR, bot: TAP, t: 1.0, fx: 'flash', w: 3.5 }] },
    { say: 'r19_b', hud: 1, shots: [{ cont: 1, bot: TAP }] },
    { say: 'r19_cta', cta: 'dm', tail: 1.6, shots: [{ go: 'lift', init: CLEAR, t: 1.2, cam: off([11, 13, -1.2], [9.5, 11.5, -.5], [0, 0, 1], 50) }] } ] },

  r20: { name: '20_six_to_win', mood: 'fight', song: S_('460', 16.26, 120), beats: [
    { say: 'r20_hook', hook: 1, shots: [{ prep: LASTBALL, init: FACES, cam: spot('cricket', [2.3, 1.15, -4.9], [1.7, 1.2, -5.7], [.1, 1.25, -8]), w: 1.2 }, { prep: LASTBALL, t: .2, down: .2, fx: 'flash', cam: spot('cricket', [-.2, .5, -11.4], [-.1, .6, -11.0], [.9, 1.25, -2], undefined, 46), w: 1 }] },
    { say: 'r20_q', hook: 1, shots: [{ prep: LASTBALL, init: FACES, down: .24, t: .1, fx: 'zoom', speed: .5, cam: spot('cricket', [1.1, 1.5, -6.6], [.9, 1.55, -6.9], [.2, 1.35, -8], undefined, 40) }] },
    { bars: 8, drop: 1, beat: 1, hud: 1, shots: [{ prep: LASTBALL, bot: BAT, t: .3, fx: 'boom' }] },
    { say: 'r20_b', hud: 1, shots: [{ cont: 1, bot: BAT, speed: .2 }] },
    { bars: 1, black: 1, shots: [{ cont: 1, freeze: 1 }] },
    { say: 'r20_cta', cta: 'dm', tail: 1.6, shots: [{ prep: LASTBALL, init: FACES, speed: .5, cam: spot('cricket', [2.2, 1.2, -5.4], [1.8, 1.25, -6.0], [.1, 1.3, -8]) }] } ] },

  r21: { name: '21_not_a_drone_shot', mood: 'wonder', song: S_('126', 48.1, 173.7), beats: [
    { say: 'r21_hook', hook: 1, shots: [{ prep: LAND(20, 10, 'day'), init: FACES, cam: fly([-34, 24, 52], [-16, 19, 26], [2, 3, -40], [4, 4, -60], 56) }] },
    { say: 'r21_q', hook: 1, shots: [{ prep: LAND(146, 96, 'day'), init: FACES, fx: 'flash', cam: fly([176, 26, 150], [160, 20, 128], [140, 4, 80], [140, 4, 70], 58) }] },
    { bars: 16, drop: 1, beat: 1, hud: 1, shots: [{ prep: RIDE('jeep', 1.8, -84, Math.PI, 11), bot: W1, fx: 'boom' }, { prep: RIDE('bullet', 1.8, -84, Math.PI, 12), bot: W1, fx: 'flash', cam: car(k => [L(3.6, 4.4, k), L(1.9, 1.4, k), L(.7, 1.1, k), .95], 56, .04) }, { prep: RIDE('auto', 1.8, -84, Math.PI, 9), bot: W1, fx: 'flash' }] },
    { say: 'r21_b', shots: [{ prep: LAND(-130, 20, 'night'), bot: redsky(KARI), fx: 'boom', cam: (k, G) => { const t = KARI(G); return { p: [t.x - L(46, 38, ez(k)), t.y + 2, t.z + L(44, 36, ez(k))], l: [t.x, t.y + 8, t.z], f: 58 }; } }] },
    { say: 'r21_cta', cta: 'dm', tail: 1.6, shots: [{ prep: LAND(20, 10, 'day'), init: FACES, cam: fly([-30, 34, 60], [-20, 30, 44], [0, 4, -40], [0, 4, -40], 58) }] } ] },

  r22: { name: '22_last_ten_seconds', mood: 'fight', song: S_('1222', 15.3, 125), beats: [
    { say: 'r22_hook', hook: 1, shots: [{ prep: SOLO, init: FACES, down: .25, speed: .5, cam: (k, G) => { const p = G.home.pos; return { p: [p.x + 1.5, p.y + .5, p.z + L(3.2, 2.4, k)], l: [p.x, p.y + 1.0, p.z], f: 48, fill: .9 }; }, w: 1 }, { prep: SOLO, init: FACES, fx: 'flash', cam: spot('football', [0, .7, 23.5], [0, .9, 22.6], [0, 1, 0], undefined, 48), w: 1 }] },
    { say: 'r22_q', hook: 1, shots: [{ prep: SOLO, init: FACES, fx: 'zoom', speed: .5, cam: (k, G) => { const p = G.home.pos; return { p: [p.x + .9, p.y + .22, p.z + L(1.7, 1.3, k)], l: [p.x, p.y + .3, p.z + .2], f: 44, fill: .9 }; } }] },
    { bars: 7, drop: 1, beat: 1, hud: 1, shots: [{ prep: LASTKICK, bot: KICK, t: .1, fx: 'boom' }] },
    { say: 'r22_b', hud: 1, shots: [{ cont: 1, bot: KICK, speed: .24 }] },
    { bars: 1, black: 1, shots: [{ cont: 1, freeze: 1 }] },
    { say: 'r22_cta', cta: 'dm', tail: 1.6, shots: [{ prep: SOLO, init: FACES, speed: .4, cam: (k, G) => { const p = G.home.pos, e = ez(k); return { p: [p.x + L(3.4, 2.4, e), p.y + L(2.3, 1.9, e), p.z - L(6, 4.6, e)], l: [p.x, p.y + 1, p.z + 6], f: 50, fill: .6 }; } }] } ] },

  r23: { name: '23_red_lightning', mood: 'mystery', song: S_('871', 49.3, 93), beats: [
    { say: 'r23_hook', hook: 1, shots: [{ prep: MISSION('second', meet('con', 1)), init: STORM, t: .05, w: .5 }, { prep: MISSION('second', meet('con', 1)), init: STORM, t: 1.9, fx: 'flash', w: 1.1, cam: face('con', 1.7, 1.2, .3, 0, 38) }] },
    { say: 'r23_q', hook: 1, shots: [{ prep: MISSION('blackout', 1), t: 1.5, fx: 'flash', cam: fly([13, 11, -137], [14, 10.5, -134], [21, 8, -115], [22, 7, -115], 62) }] },
    { bars: 8, drop: 1, beat: 1, hud: 1, shots: [{ prep: MISSION('second', { fight: 'con' }), bot: NIGHT(FIGHT), t: .3, fx: 'boom' }, { prep: MISSION('second', { fight: 'con' }), bot: NIGHT(FIGHT), t: 3.2, fx: 'flash', cam: melee(3.4, 2.8, .3, 0) }] },
    { say: 'r23_b', shots: [{ prep: LAND(-130, 20, 'night'), bot: redsky(KARI), fx: 'boom', cam: (k, G) => { const t = KARI(G); return { p: [t.x - L(40, 30, ez(k)), t.y - 6, t.z + L(38, 28, ez(k))], l: [t.x, t.y + 10, t.z], f: 60 }; } }] },
    { say: 'r23_cta', cta: 'dm', tail: 1.6, shots: [{ prep: MISSION('second', meet('con', 1)), init: STORM, t: 1.9, speed: .4, cam: face('con', 1.9, 1.5, -.3, .05, 40) }] } ] },

  r24: { name: '24_pick_one_vehicle', mood: 'chase', song: S_('706', 41.1, 140), beats: [
    { say: 'r24_hook', hook: 1, shots: [{ prep: RIDE('bullet', 1.8, -84, Math.PI, 11), bot: W1, cam: car(k => [L(4.2, 3.6, k), L(-1.4, -1.0, k), .75, 1.0], 52) }, { prep: RIDE('jeep', 1.8, -84, Math.PI, 10), bot: W1, fx: 'flash', cam: car(k => [L(6, 5.2, k), L(2.2, 1.6, k), .9, 1.1], 50) }] },
    { say: 'r24_q', hook: 1, shots: [{ cont: 1, freeze: 1, fx: 'zoom' }] },
    { bars: 4, drop: 1, beat: 1, hud: 1, badge: num(1, 'ബൈക്ക്', '#9fe07a'), shots: [{ prep: RIDE('bullet', 1.8, -84, Math.PI, 12), bot: W1, fx: 'boom' }] },
    { bars: 4, hud: 1, badge: num(2, 'ജീപ്പ്', '#48d6c5'), shots: [{ prep: RIDE('jeep', 1.8, -84, Math.PI, 11), bot: W1, fx: 'flash' }] },
    { bars: 4, hud: 1, badge: num(3, 'അംബാസഡർ', '#8ec7ff'), shots: [{ prep: RIDE('car', 1.8, -84, Math.PI, 11), bot: W1, fx: 'flash' }] },
    { bars: 4, hud: 1, badge: num(4, 'ഓട്ടോ', '#ffd21f'), shots: [{ prep: RIDE('auto', 1.8, -84, Math.PI, 9), bot: W1, fx: 'flash' }] },
    { say: 'r24_b', hud: 1, badge: num(5, 'ലോറി', '#ff8674'), shots: [{ prep: RIDE('lorry', 1.8, -84, Math.PI, 9), bot: W1, fx: 'flash' }] },
    { say: 'r24_cta', cta: 'dm', tail: 1.6, shots: [{ prep: RIDE('bullet', 1.8, -84, Math.PI, 11), bot: W1, speed: .5, cam: car(k => [L(4, 3.4, k), L(-1.6, -1.2, k), .8, 1.0], 52) }] } ] },

  r25: { name: '25_superhero_on_a_bicycle', mood: 'proud', song: S_('466', 43.2, 116), beats: [
    { say: 'r25_hook', hook: 1, shots: [{ prep: MISSION('chayarun', 1, 1, (G, H) => RIDE('cycle', 1.8, -84, Math.PI, 6, { stay: 1 })(G, H)), bot: W1, cam: car(k => [L(4.6, 3.0, k), L(1.5, .9, k), .8, 1.15], 46) }] },
    { say: 'r25_q', hook: 1, shots: [{ prep: MISSION('chayarun', 1), t: .1, speed: .5, fx: 'zoom' }] },
    { bars: 6, drop: 1, beat: 1, hud: 1, shots: [{ prep: MISSION('chayarun', 1, 1, (G, H) => RIDE('cycle', 1.8, -84, Math.PI, 7, { stay: 1 })(G, H)), bot: W1, fx: 'boom' }] },
    { say: 'r25_b', hud: 1, shots: [{ cont: 1, bot: G => { G.in.keys.add('KeyW'); const w = G.wheels.cur, x = w.g.position.x; G._wb = (G._wb || 0) + 1; for (const c of ['KeyA', 'KeyD']) G.in.keys.delete(c); G.in.keys.add((G._wb % 34 < 17) ? 'KeyD' : 'KeyA'); } }] },
    { bars: 3, shots: [{ prep: MISSION('chayarun', 1, 1, (G, H) => RIDE('cycle', 1.8, -84, Math.PI, 7, { stay: 1 })(G, H)), bot: W1, fx: 'flash', cam: car(k => [L(1, .4, k), L(3.6, 3.0, k), .9, 1.0], 50) }] },
    { say: 'r25_cta', cta: 'dm', tail: 1.6, shots: [{ prep: MISSION('chayarun', 1, 1, (G, H) => RIDE('cycle', 1.8, -84, Math.PI, 6, { stay: 1 })(G, H)), bot: W1, speed: .4, cam: car(k => [L(3.6, 2.8, k), L(-1.5, -1.0, k), .85, 1.2], 44) }] } ] },

  r26: { name: '26_goats_and_tigers', mood: 'mystery', song: S_('736', 16.0, 118), beats: [
    { say: 'r26_hook', hook: 1, shots: [{ prep: TIGER(6), init: HALL, down: .24, cam: board(1.95, 1.65, .5, .25, .95, .8, 44) }] },
    { say: 'r26_q', hook: 1, shots: [{ prep: TIGER(6), init: HALL, fx: 'zoom', cam: board(.55, .42, -.6, -.2, .22, .16, 40) }] },
    { bars: 7, drop: 1, beat: 1, hud: 1, shots: [{ prep: TIGER(6), bot: GOAT, fx: 'boom' }] },
    { say: 'r26_b', shots: [{ prep: TIGER(1), init: HALL, bot: GOAT, speed: .35, fx: 'flash', cam: board(.52, .42, .7, .4, .2, .17, 42) }] },
    { bars: 2, hud: 1, shots: [{ cont: 1, bot: GOAT, cam: board(.9, .9, 0, 0, .8, .8, 40) }] },
    { say: 'r26_cta', cta: 'dm', tail: 1.6, shots: [{ prep: TIGER(6), init: HALL, cam: board(.6, .5, .4, .2, .28, .24, 42) }] } ] },

  r27: { name: '27_festival_fight', mood: 'fight', song: S_('686', 81.1, 145), beats: [
    { say: 'r27_hook', hook: 1, shots: [{ prep: MISSION('festival', 1, 1), bot: NIGHT(FIGHT), t: 2.0, cam: melee(3.6, 3.0, .3, 0), w: 1 }, { prep: MISSION('festival', 1), bot: NIGHT(), t: .05, fx: 'flash', cam: (k, G) => { const A = G.hero.pos, e = ez(k); return { p: [A.x + L(-4, -2, e), A.y + 1.7, A.z + L(15, 11.5, e)], l: [A.x + 1, A.y + 3.1, A.z], f: 56 }; }, w: 1.2 }] },
    { say: 'r27_q', hook: 1, shots: [{ prep: MISSION('festival', 1), bot: NIGHT(), t: .05, cam: (k, G) => { const A = G.hero.pos, e = ez(k); return { p: [A.x + L(-4, -2, e), A.y + 1.7, A.z + L(15, 11.5, e)], l: [A.x + 1, A.y + 3.1, A.z], f: 56 }; }, fx: 'flash' }] },
    { bars: 8, drop: 1, beat: 1, hud: 1, shots: [{ prep: MISSION('festival', 1, 1), bot: NIGHT(FIGHT), t: .6, fx: 'boom' }] },
    { bars: 6, shots: [{ prep: MISSION('festival', 1, 1), bot: NIGHT(FIGHT), t: 3.4, fx: 'flash', cam: melee(3.4, 2.8, -.3, .1) }, { prep: MISSION('festival', 1, 1), bot: NIGHT(FIGHT), t: 5.0, fx: 'flash', cam: melee(3.6, 3.0, .3, 0, -1) }] },
    { say: 'r27_b', shots: [{ prep: MISSION('festival', { fight: 'vasu' }), bot: NIGHT(), t: .4, fx: 'flash', cam: face('vasu', 1.4, 1.05, .25, 0, 38) }] },
    { say: 'r27_cta', cta: 'dm', tail: 1.6, shots: [{ prep: MISSION('festival', 1), bot: NIGHT(), t: .05, cam: (k, G) => { const A = G.hero.pos, e = ez(k); return { p: [A.x + L(-4, -2, e), A.y + 1.7, A.z + L(15, 11.5, e)], l: [A.x + 1, A.y + 3.1, A.z], f: 56 }; }, speed: .5 }] } ] },

  r28: { name: '28_be_the_villain', mood: 'fight', song: S_('846', 31.1, 170), beats: [
    { say: 'r28_hook', hook: 1, shots: [talk('forge', 1.35, .95, { hands: [.3, 1.0, .3, 1.0, .12], a0: .5, a1: .3, smile: -.1 })] },
    { say: 'r28_q', hook: 1, shots: [{ go: 'clash', bot: VB, until: G => G.court.hot === 1, t: 1.0, cam: push('rag'), fx: 'zoom' }] },
    { bars: 18, drop: 1, beat: 1, duel: 1, shots: [SKY(COMBO, -1.5, air(3.0, .3, 0, 1), { s: { fx: 'boom' } }), SKY(nth('deflects', 1), .3, airPush('suit', 2.3, 2.0, { s: -1 }), { s: { ...BACK, fx: 'flash' } }), { go: 'bout1', bot: BB, t: 5.0, fx: 'flash', cam: ring(3.3, 2.7, .3, 0, -1) }] },
    { say: 'r28_b', shots: [{ ...lift, fx: 'flash', w: 1 }, { ...drop, speed: .6, w: 1.2 }] },
    { bars: 3, black: 1, shots: [{ cont: 1, freeze: 1 }] },
    { say: 'r28_cta', cta: 'dm', tail: 1.6, shots: [talk('forge', 1.5, 1.25, { hands: [.6, 1.4, .1, .5, .2], a0: .15, a1: .05, ly: -.03, smile: 0 })] } ] },
});
// Hook shots keep the face low, under the big text; every other talking shot keeps the mouth above the caption.
for (const r of Object.values(REELS)) for (const b of r.beats) if (b.hook) for (const s of b.shots) s.hk = 1;

// The sound of everything on wheels. Each running machine near the listener gets a voice: its own engine (engines.js) blended between speeds,
// a gearbox, tyres on a dry or wet road, and a place to the left or right that fades and drops in pitch as it passes.
import { ENGINES, HORNS, RATE, engineLoop, hornSound } from './engines.js'; import { wind } from '../world/kit.js'; import { clamp, damp, lerp, smooth } from '../core/util.js';
// top: speed in top gear, m/s. up: the share of full turns where the gear is changed. loud: at one metre. tyre: how much road is heard. spin: how fast the engine gathers, per second.
const BOX = { auto: { top: 10.8, up: .84, loud: .95, tyre: .35, spin: 9 }, scooter: { top: 12.4, up: .84, loud: .80, tyre: .25, spin: 9 }, bullet: { top: 15.4, up: .74, loud: 1.0, tyre: .3, spin: 6 }, car: { top: 14.4, up: .76, loud: .70, tyre: .7, spin: 5 }, hatch: { top: 14.9, up: .78, loud: .62, tyre: .65, spin: 7 }, jeep: { top: 14.9, up: .84, loud: .90, tyre: .9, spin: 5 }, goods: { top: 11.8, up: .86, loud: .95, tyre: .8, spin: 5 }, lorry: { top: 11.5, up: .88, loud: 1.1, tyre: 1.1, spin: 3.2 }, bus: { top: 10.5, up: .86, loud: 1.0, tyre: 1.0, spin: 3.4 }, cycle: { top: 7, loud: .5, tyre: .6 } };
const GEARS = [.24, .45, .71, 1], r = n => (Math.random() - .5) * 2 * n;
export class Motors {
  constructor(G) { this.G = G; this.A = G.audio; this.kit = {}; this.v = new Map(); this.was = null; this.px = 0; this.pz = 0; this.rideOn = 0; G.audio.motors = this; }
  get ctx() { return this.A.ctx; }
  // Sounds are worked out the first time a kind is near, in a worker. Until they arrive the machine is simply quiet.
  need(k) {
    const S = this.kit[k]; if (S) return S.ready ? S : null; const K = this.kit[k] = { ready: false }, c = this.ctx, buf = a => { const b = c.createBuffer(1, a.length, RATE); b.copyToChannel(a, 0); return b; };
    const take = ({ loops, horn }) => { K.loops = loops.map(buf); K.horn = buf(horn); K.ready = true; if (K.then && c.currentTime - K.at < 1) K.then(); K.then = null; }, here = () => take({ loops: (ENGINES[k]?.at || []).map(q => engineLoop(k, q)), horn: hornSound(k) });
    if (this.w === undefined) try { this.w = new Worker(new URL('./engine-worker.js', import.meta.url), { type: 'module' }); this.ask = {}; this.w.onmessage = e => { this.ask[e.data.k]?.[0](e.data); delete this.ask[e.data.k]; }; this.w.onerror = () => { this.w = null; for (const q of Object.values(this.ask)) q[1](); this.ask = {}; }; } catch { this.w = null; }
    if (this.w) { this.ask[k] = [take, here]; this.w.postMessage(k); } else here(); return null;
  }
  out() { if (this.bus) return this.bus; const g = this.bus = this.ctx.createGain(); g.gain.value = 1; g.connect(this.A.master); return g; }
  open(key, kind) {
    const S = this.need(kind); if (!S) return null; const c = this.ctx, B = BOX[kind], t = c.currentTime, V = { kind, B, E: ENGINES[kind], rpm: ENGINES[kind]?.idle || 0, gear: 0, cut: 0, src: [], out: c.createGain(), pan: c.createStereoPanner(), air: c.createBiquadFilter(), eng: c.createGain(), tone: c.createBiquadFilter() };
    V.out.gain.value = 0; V.air.type = V.tone.type = 'lowpass'; V.air.frequency.value = 9000; V.tone.frequency.value = 1500; V.tone.Q.value = .5; V.eng.connect(V.tone).connect(V.air); V.air.connect(V.out).connect(V.pan).connect(this.out());
    V.lay = S.loops.map((b, i) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(V.eng); s.start(t, Math.random() * b.duration); V.src.push(s); return { s, g: g.gain, at: V.E.at[i] }; });
    const noise = (type, f, q) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.A.noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(V.air); s.start(t, Math.random() * 3); V.src.push(s); return { g: g.gain, f: l.frequency }; };
    V.road = noise('bandpass', 420, .5); V.wet = noise('highpass', 2600, .3); this.v.set(key, V); return V;
  }
  close(key) { const V = this.v.get(key); if (!V) return; this.v.delete(key); const t = this.ctx.currentTime; V.out.gain.cancelScheduledValues(t); V.out.gain.setTargetAtTime(0, t, .09); for (const s of V.src) s.stop(t + .7); setTimeout(() => V.pan.disconnect(), 1200); }
  // The gearbox: turns follow the wheels through the gear that is in, slip at the start, and dip at every change.
  turns(V, dt, v, gas) {
    const { E, B } = V, sp = Math.abs(v), full = g => sp / (B.top * GEARS[g]) * .92; V.cut = Math.max(0, V.cut - dt); if (V.cut <= 0) { const k = full(V.gear), up = lerp(B.up * .72, B.up, gas); if (k > up && V.gear < 3) { V.gear++; V.cut = .24; } else if (V.gear > 0 && full(V.gear - 1) < up * .78) { V.gear--; V.cut = .16; } }
    let to = Math.max(E.idle, E.max * full(V.gear)); if (sp < 2.5 && gas > .05) to = Math.max(to, lerp(E.idle, E.max, .30 * gas)); V.rpm = damp(V.rpm, Math.min(E.max, to), B.spin, dt); return V.cut > .06 ? 0 : gas;
  }
  // rpm, load 0..1 and a pitch factor into the blended loops.
  drive(V, rpm, load, rate) {
    const t = this.ctx.currentTime, L = V.lay, q = clamp(rpm, L[0].at * .8, L.at(-1).at * 1.15); let i = 0; while (i < L.length - 2 && q > L[i + 1].at) i++; const k = clamp(Math.log(q / L[i].at) / Math.log(L[i + 1].at / L[i].at)), f = (rpm - V.E.idle) / (V.E.max - V.E.idle);
    L.forEach((l, j) => { l.g.setTargetAtTime(j === i ? Math.cos(k * Math.PI / 2) : j === i + 1 ? Math.sin(k * Math.PI / 2) : 0, t, .03); l.s.playbackRate.setTargetAtTime(q / l.at * rate, t, .03); });
    V.load = load; V.tone.frequency.setTargetAtTime(900 + 1900 * f + 4200 * load, t, .05); V.eng.gain.setTargetAtTime((.58 + .30 * f + .36 * load) * V.B.loud * .62, t, .05);
  }
  // Where it is heard from. R: the camera's right-hand side. Returns the pitch factor of the passing.
  place(V, x, z, cam, R, dt, near = 0, shut = 0) {
    const dx = x - cam.x, dz = z - cam.z, d = Math.max(near, Math.hypot(dx, dz)), t = this.ctx.currentTime; let w = V.d === undefined || Math.abs(d - V.d) > 2.5 ? 0 : clamp((d - V.d) / Math.max(dt, .004), -30, 30); V.d = d; V.w = damp(V.w || 0, near ? 0 : w, 9, dt);
    const g = 1 / (1 + (d / 5) ** 1.35); V.out.gain.setTargetAtTime(g * smooth(62, 42, d), t, .06); V.pan.pan.setTargetAtTime(near ? 0 : clamp((dx * R.x + dz * R.z) / Math.max(3, d), -1, 1) * .8, t, .06); V.air.frequency.setTargetAtTime(shut ? 1100 : 900 + 11000 * Math.exp(-d / 22), t, .08); return 1 / (1 + V.w / 343 * 1.25);
  }
  tyres(V, v, wet) { const t = this.ctx.currentTime, k = smooth(.6, 15, Math.abs(v)); V.road.g.setTargetAtTime(k * .30 * V.B.tyre, t, .1); V.road.f.setTargetAtTime(260 + 480 * k, t, .1); V.wet.g.setTargetAtTime(k * wet * .11 * V.B.tyre, t, .1); }
  // One sound from a place in the street.
  play(buf, x, z, vol, rate = 1) { const c = this.ctx; if (!c || !buf) return; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), l = c.createBiquadFilter(), C = this.cam || { x, z }, d = Math.hypot(x - C.x, z - C.z); s.buffer = buf; s.playbackRate.value = rate; l.type = 'lowpass'; l.frequency.value = 1200 + 12000 * Math.exp(-d / 26); g.gain.value = vol / (1 + (d / 9) ** 1.3); p.pan.value = this.R ? clamp(((x - C.x) * this.R.x + (z - C.z) * this.R.z) / Math.max(4, d), -1, 1) * .8 : 0; s.connect(l).connect(g).connect(p).connect(this.out()); s.start(); return s; }
  horn(o, vol = 1) { if (!this.ctx) return; o ??= this.G.mission?.rails?.[0]; /* in a chase, the one being chased */ const k = o?.g?.kind || o?.kind || 'car', S = this.need(HORNS[k] === undefined ? 'car' : k), P = o?.g?.position || this.cam || { x: 0, z: 0 }; const go = () => this.play(this.kit[HORNS[k] === undefined ? 'car' : k].horn, P.x, P.z, vol, 1 + r(.008)); if (S) go(); else { const K = this.kit[HORNS[k] === undefined ? 'car' : k]; K.then = go; K.at = this.ctx.currentTime; } }
  // ---- what the driver's own hands and feet do
  start(o) { const A = this.A, k = o.kind; if (k === 'cycle') { A.clink?.(.5); return; } this.flare = .9; if (k === 'bullet' || k === 'scooter') { this.hold = .42; A.burst(260, .8, .16, .30, 'lowpass', 90); A.tone(96, 50, .15, .28); A.burst(900, 2, .12, .05); } else if (k === 'auto') { this.hold = .40; A.burst(1400, 2.5, .30, .07, 'bandpass', 700); A.burst(300, .8, .14, .20, 'lowpass', 90); } else { const n = k === 'lorry' ? 7 : 5; this.hold = n * .105; for (let i = 0; i < n; i++) { A.tone(118 + (i % 2) * 16, 88, .10, .075, 'sawtooth', i * .105); A.tone(640 + i * 14, 560, .09, .018, 'sawtooth', i * .105); } } if (o.g.closed) this.door(.9); }
  door(v = 1) { const A = this.A; A.tone(118, 52, .13, .26 * v); A.burst(520, .8, .09, .22 * v, 'lowpass', 160); A.burst(2600, 2, .03, .06 * v); }
  sigh(x, z, v = 1) { this.hiss ??= (() => { const c = this.ctx, n = RATE * .75 | 0, b = c.createBuffer(1, n, RATE), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; y += (w - y) * .3; d[i] = (w - y) * Math.min(1, i / 160) * (Math.exp(-i / RATE / .17) + .18 * Math.max(0, 1 - i / n)) * .5; } return b; })(); this.play(this.hiss, x, z, v); }
  squeal(on, v) { const c = this.ctx, t = c.currentTime; if (!this.sq) { if (!on) return; const g = c.createGain(), s = c.createBufferSource(); g.gain.value = 0; s.buffer = this.A.noise; s.loop = true; const fs = [[940, 16, 1], [1390, 20, .55], [420, 2, .5]].map(([f, q, a]) => { const l = c.createBiquadFilter(), h = c.createGain(); l.type = 'bandpass'; l.frequency.value = f; l.Q.value = q; h.gain.value = a; s.connect(l).connect(h).connect(g); return l.frequency; }); g.connect(this.out()); s.start(); this.sq = { g: g.gain, fs }; } const wet = this.wet; this.sq.g.setTargetAtTime(on ? 1.5 * smooth(1.5, 7, v) * (1 - .75 * wet) : 0, t, on ? .04 : .09); this.sq.fs[0].setTargetAtTime(880 + v * 14 + r(40), t, .05); this.sq.fs[1].setTargetAtTime(1310 + v * 20 + r(60), t, .05); }
  // A hole in the road: the heavier and older the machine, the more of it rattles.
  bump(o, x, z) { const k = o.g.kind, y = Math.abs(o.sus?.y.v || 0); o.jar = Math.max(0, (o.jar || 0) - .016); if (y < .16 || o.jar > 0) return; o.jar = .22; const C = this.cam, d = Math.hypot(x - C.x, z - C.z), v = clamp((y - .1) * 2, 0, 1) / (1 + (d / 6) ** 1.4); if (v < .03) return; const A = this.A; A.burst(k === 'cycle' ? 420 : 150, .8, .11, .26 * v, 'lowpass', 60); if (k === 'cycle') A.tone(2900 + r(300), 2800, .05, .02 * v, 'triangle'); else if (k === 'bus' || k === 'lorry' || k === 'goods' || k === 'jeep') for (let i = 0; i < 3; i++) A.tone(700 + Math.random() * 1700, 600 + Math.random() * 900, .05, .028 * v, 'triangle', i * .035 + Math.random() * .03); }
  // ---- machines that a scene moves itself: the scooter of chapter one, the bus in the hills. v: 0..1.
  scene(kind, v, load) { this.sc = { kind, v, load }; } sceneOff() { this.sc = null; }

  update(dt, cam, R) {
    if (!this.ctx || this.ctx.state !== 'running') return; const G = this.G, W = G.wheels, T = G.traffic, cur = W.on ? W.cur : null; this.cam = cam; R = this.R = { x: R.x, z: R.z }; this.wet = clamp(Math.max(wind.uWet.value, G.open && cam.z < -75 && !G.land?.out(cam.x, cam.z) ? wind.uRoad.value : 0)); this.out().gain.setTargetAtTime(this.A.cur ? .5 : 1, this.ctx.currentTime, .15); if (dt <= 0) { if (G.frozen) for (const V of this.v.values()) V.out.gain.setTargetAtTime(0, this.ctx.currentTime, .1); return; }
    const keep = new Set(); this.need('scooter'); // chapter one wants it at once
    if (G.open && !cur) for (const o of W.list) if (Math.abs(o.g.position.x - cam.x) + Math.abs(o.g.position.z - cam.z) < 16) this.need(o.kind); // ready before he gets on
    // the one being driven
    if (cur !== this.was) { if (cur) this.start(cur); else if (this.was) { if (this.was.g.closed) this.door(); } this.was = cur; this.squeal(false, 0); }
    if (cur) { const k = cur.kind, V = this.v.get(cur) || this.open(cur, k), g = cur.g, P = g.position, gas = clamp(cur.gas || 0), sp = Math.abs(cur.v); keep.add(cur); this.squeal(cur.slide && k !== 'cycle', Math.hypot(cur.v, cur.vl || 0)); this.bump(cur, P.x, P.z);
      if (V) { this.place(V, P.x, P.z, cam, R, dt, 2.2); this.tyres(V, cur.v, this.wet); if (V.E) { this.hold = Math.max(0, (this.hold || 0) - dt); if (this.hold > 0) { V.rpm = V.E.idle * .8; V.eng.gain.setTargetAtTime(0, this.ctx.currentTime, .02); } else { const load = this.turns(V, dt, cur.v, gas); this.flare = Math.max(0, (this.flare || 0) - dt * 1.3); this.drive(V, (V.rpm + this.flare * .28 * (V.E.max - V.E.idle)) * (1 + r(.006)), Math.max(load, this.flare * .6), 1); } } else this.wheel(V, dt, cur, gas); }
      if (G.ctl && G.in.pressed('KeyH')) { this.horn(cur); this.onHorn?.(cur); }
      if ((k === 'lorry' || k === 'goods') && this.fast > 2.5 && sp < .3) this.sigh(P.x, P.z, k === 'lorry' ? .7 : .25); this.fast = sp < .3 ? 0 : Math.max(this.fast || 0, sp); }
    // the nearest of the traffic, and whoever a mission sends down the road
    const rails = G.mission?.rails || []; if (T.on || rails.length) { const n = [4, 3, 2][G.qi || 0], L = []; for (const o of [...T.list, ...rails]) { if ((!o.live && !rails.includes(o)) || !o.g.visible) continue; const P = o.g.position, d = Math.hypot(P.x - cam.x, P.z - cam.z) - (this.v.has(o) ? 4 : 0); if (d < 58) L.push([d, o]); } L.sort((a, b) => a[0] - b[0]);
      for (const [d, o] of L.slice(0, n)) { const g = o.g, P = g.position, V = this.v.get(o) || this.open(o, g.kind); keep.add(o); if (!V || !V.E) continue; const inside = T.aboard === o, rate = this.place(V, P.x, P.z, cam, R, dt, inside ? 1.5 : 0, inside), gas = clamp((o.af || 0) * .45 + (o.v > 1 ? .22 : 0)); this.tyres(V, o.v, this.wet); { const load = this.turns(V, dt, o.v, gas); this.drive(V, V.rpm * (1 + r(.005)), load, rate); } if (d < 20) this.bump(o, P.x, P.z);
        if (g.kind === 'bus' || g.kind === 'lorry') { const st = o.v < .25; if (st && o.ran > 2.5) this.sigh(P.x, P.z, .8); o.ran = st ? 0 : Math.max(o.ran || 0, o.v); } // the air brake lets go
        if (o.v > 4 && d < 24 && d < (o.wasD ?? 99) && !inside && (o.toot = (o.toot ?? 3 + Math.random() * 14) - dt) < 0) { o.toot = 16 + Math.random() * 30; this.horn(o, .8); } o.wasD = d; } } // nobody in Kerala overtakes in silence
    const s = this.sc; if (s && !cur) { const V = this.v.get('scene:' + s.kind) || this.open('scene:' + s.kind, s.kind); keep.add('scene:' + s.kind); if (V) { V.rpm = damp(V.rpm, lerp(V.E.idle, V.E.max, clamp(s.v)), 7, dt); this.place(V, cam.x, cam.z, cam, R, dt, 2.6); this.tyres(V, s.v * 14, this.wet); this.drive(V, V.rpm * (1 + r(.006)), clamp(s.load * .7 * smooth(0, .5, s.v) + .1), 1); } }
    for (const k of [...this.v.keys()]) if (!keep.has(k)) this.close(k);
  }
  // A bicycle has no engine: the chain whispers while he pedals, the freewheel ticks while he does not.
  wheel(V, dt, o, gas) { const A = this.A, sp = Math.abs(o.v); if (sp < .4) return; this.tk = (this.tk || 0) - dt * (gas > .05 ? sp * 1.6 : 5 + sp * 3.2); if (this.tk < 0) { this.tk = 1; gas > .05 ? A.burst(2100 + r(200), 5, .035, .07) : A.burst(4300 + r(250), 6, .014, .13); } }
}

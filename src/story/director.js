import * as THREE from 'three';
import { smooth, lerp, damp } from '../core/util.js';
import { LINES } from './script.js';
const DEAD = Symbol('cut');
// Cutscenes are plain async functions run against the game clock (not wall time), so pausing,
// slow motion and skipping all behave. Leaving the state kills the token and every pending wait.
export class Director {
  constructor(G) { this.G = G; this.waits = []; this.shot = null; this.line = null; this.token = 0; this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); }
  run(fn, done) { const id = ++this.token; this.waits.length = 0; const alive = () => { if (id !== this.token) throw DEAD; }; const D = this;
    const S = { wait: s => new Promise((res, rej) => { if (id !== D.token) return rej(DEAD); D.waits.push({ t: s, res, id }); }).then(alive), until: f => new Promise((res, rej) => { if (id !== D.token) return rej(DEAD); D.waits.push({ f, res, id }); }).then(alive),
      shot: o => { alive(); D.shot = { t: 0, dur: 5, fov: 42, ease: 1, hand: .5, ...o }; D.shot.to ??= o.from; D.shot.look2 ??= o.look; D.shot.fov2 ??= D.shot.fov; },
      say: async (id2, who, o = {}) => { alive(); D.speak(id2, who); const h = D.line; if (o.bg) return; await S.until(() => D.line !== h); await S.wait(o.gap ?? .12); } };
    fn(S).then(() => { alive(); done(); }).catch(e => { if (e !== DEAD) { console.error(e); if (id === this.token) done(); } }); }
  speak(id, who) { this.hush(); this.line = this.G.audio.say(id); this.line.who = who; if (who) who.talk = 1; this.G.ui.subtitle(Array.isArray(id) ? id : LINES[id]) /* a line may also be given whole: [speaker, Malayalam, English] */; }
  // The first shot after play grows out of the player's own view, if it is near enough; further away it is an honest cut.
  leave() { const c = this.G.R.camera; this.mix = { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov, t: 0 }; }
  hush() { const w = this.line?.who; if (w) { w.talk = 0; w.target.open = w.target.wide = w.target.round = 0; } this.line = null; this.G.ui.subtitle(null); }
  stop() { this.token++; this.mix = null; this.waits.length = 0; this.shot = null; this.hush(); this.G.audio.stop(); }
  update(dt) {
    if (this.line) { const l = this.line, out = l.who ? l.who.target : {}; if (this.G.audio.mouth(l, dt, out)) this.hush(); }
    if (this.waits.length) { const w = this.waits; this.waits = []; for (const k of w) { if (k.id !== this.token) continue; if (k.f ? k.f() : (k.t -= dt) <= 0) k.res(); else this.waits.push(k); } }
    const s = this.shot, c = this.G.R.camera; if (!s) return false; s.t += dt; let k = Math.min(1, s.t / s.dur); if (s.ease) k = k * k * (3 - 2 * k); const T = this.G.R.time, h = s.hand * .012; if (s.near) { const n = s.near; s.look = s.look2 = n.fist(1, new THREE.Vector3()); s.look.y += s.lift || 0; s.from = s.to = n.root.localToWorld(new THREE.Vector3(-.62, 1.50, 1.02)); } if (s.track) { s.look = s.look2 = (s.tv ??= new THREE.Vector3()).copy(s.track.position); s.look.y += .85; } const get = (v, o) => o.copy(v.isVector3 ? v : v.headPos ? v.headPos() : new THREE.Vector3(...v));
    c.position.lerpVectors(get(s.from, this.a), get(s.to, this.b), k); if (s.path) { s.path.getPoint(k, c.position); } c.position.x += Math.sin(T * .9) * h; c.position.y += Math.sin(T * 1.23 + 1) * h; const l1 = get(s.look, this.a), l2 = get(s.look2, this.b); l1.lerp(l2, k); l1.x += Math.sin(T * .7 + 2) * h; l1.y += Math.sin(T * .83) * h; c.up.set(Math.sin(T * .5) * h * .4 + (s.roll || 0), 1, 0); c.lookAt(l1); c.up.set(0, 1, 0); if (s.flip) c.rotateZ(lerp(s.flip[0], s.flip[1], k)); let f = lerp(s.fov, s.fov2, k) * (c.aspect < 1 ? 1.35 : 1); const m = this.mix; if (m) { if (!m.t && m.p.distanceTo(c.position) > 7) this.mix = null; else { m.t += dt; const u = smooth(0, 1, m.t / .7); c.position.lerpVectors(m.p, this.b.copy(c.position), u); c.quaternion.slerpQuaternions(m.q, (this.mq ??= new THREE.Quaternion()).copy(c.quaternion), u); f = lerp(m.f, f, u); if (u >= 1) this.mix = null; } } if (Math.abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); } return true;
  }
}

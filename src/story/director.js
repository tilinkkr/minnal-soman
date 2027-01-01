import * as THREE from 'three';
import { lerp } from '../core/util.js';
import { LINES } from './script.js'; import { Cine, ARM } from '../game/cine.js';
const DEAD = Symbol('cut');
// Cutscenes are plain async functions run against the game clock (not wall time), so pausing,
// slow motion and skipping all behave. Leaving the state kills the token and every pending wait.
export class Director {
  constructor(G) { this.G = G; this.waits = []; this.shot = null; this.line = null; this.token = 0; this.cine = new Cine(G); this.P = new THREE.Vector3(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); }
  run(fn, done) { const id = ++this.token; this.waits.length = 0; const alive = () => { if (id !== this.token) throw DEAD; }; const D = this;
    const S = { wait: s => new Promise((res, rej) => { if (id !== D.token) return rej(DEAD); D.waits.push({ t: s, res, id }); }).then(alive), until: f => new Promise((res, rej) => { if (id !== D.token) return rej(DEAD); D.waits.push({ f, res, id }); }).then(alive),
      shot: o => { alive(); D.shot = { t: 0, dur: 5, fov: 42, ease: 1, hand: .5, ...o }; D.shot.to ??= o.from; D.shot.look2 ??= o.look; D.shot.fov2 ??= D.shot.fov; },
      say: async (id2, who, o = {}) => { alive(); D.speak(id2, who); const h = D.line; if (o.bg) return; await S.until(() => D.line !== h); await S.wait(o.gap ?? .12); } };
    fn(S).then(() => { alive(); done(); }).catch(e => { if (e !== DEAD) { console.error(e); if (id === this.token) done(); } }); }
  speak(id, who) { this.hush(); this.line = this.G.audio.say(id); this.line.who = who; if (who) who.talk = 1; this.G.ui.subtitle(Array.isArray(id) ? id : LINES[id]) /* a line may also be given whole: [speaker, Malayalam, English] */; }
  // The first shot after play grows out of the player's own view, if it is near enough; further away it is an honest cut.
  leave() { this.cine.take(); }
  hush() { const w = this.line?.who; if (w) { w.talk = 0; w.target.open = w.target.wide = w.target.round = 0; } this.line = null; this.G.ui.subtitle(null); }
  stop() { this.token++; this.cine.drop(); this.waits.length = 0; this.shot = null; this.hush(); this.G.audio.stop(); }
  update(dt) {
    if (this.line) { const l = this.line, out = l.who ? l.who.target : {}; if (this.G.audio.mouth(l, dt, out)) this.hush(); }
    if (this.waits.length) { const w = this.waits; this.waits = []; for (const k of w) { if (k.id !== this.token) continue; if (k.f ? k.f() : (k.t -= dt) <= 0) k.res(); else this.waits.push(k); } }
    // The shot says where the scene would like the lens; the arm in cine.js decides how it gets there and what fits this screen.
    const s = this.shot, c = this.G.R.camera, A = this.cine; if (!s) return false; s.t += dt; let k = Math.min(1, s.t / s.dur); if (s.ease) k = k * k * (3 - 2 * k); if (s.near) { const n = s.near; s.look = s.look2 = n.fist(1, new THREE.Vector3()); s.look.y += s.lift || 0; s.from = s.to = n.root.localToWorld(new THREE.Vector3(-.62, 1.50, 1.02)); } if (s.track) { s.look = s.look2 = (s.tv ??= new THREE.Vector3()).copy(s.track.position); s.look.y += .85; } const get = (v, o) => v.isVector3 ? o.copy(v) : v.headPos ? v.headPos(o) : o.set(...v);
    const P = this.P.lerpVectors(get(s.from, this.a), get(s.to ?? s.from, this.b), k); if (s.path) s.path.getPoint(k, P); const L = get(s.look, this.a).lerp(get(s.look2 ?? s.look, this.b), k), f = A.film(s, P, L, lerp(s.fov, s.fov2 ?? s.fov, k), dt), T = this.G.R.time, h = (s.eyes ? 0 : s.hand ?? .5) * .012 * ARM.hand * A.screen.hand; this.a.copy(A.l);
    c.position.x += Math.sin(T * .9) * h; c.position.y += Math.sin(T * 1.23 + 1) * h; L.copy(A.l); L.x += Math.sin(T * .7 + 2) * h; L.y += Math.sin(T * .83) * h; c.up.set(Math.sin(T * .5) * h * .4 + (s.roll || 0), 1, 0); if (s.up) c.up.copy(s.up); c.lookAt(L); c.up.set(0, 1, 0); if (s.flip) c.rotateZ(lerp(s.flip[0], s.flip[1], k)); if (Math.abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); } return true;
  }
}

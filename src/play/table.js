// What the three tables share: pieces that travel, the other player's hand, marks on a board, small wooden sounds.
import * as THREE from 'three'; import { ring } from './scenery.js'; import { smooth } from '../core/util.js';
export const US = '#f0b13f', THEM = '#4fb4ff';
export class Table {
  constructor(hall, x, z) { this.hall = hall; this.G = hall.G; this.x = x; this.z = z; this.gap = .78; this.high = .73; this.half = .3; this.tilt = .98; this.level = 0; this.fly = []; this.timers = []; this.on = false; this.marks = []; this.g = new THREE.Group(); }
  get H() { return this.hall.play.hud; }
  base(root) { this.g.position.set(this.x, this.top, this.z); root.add(this.g); }
  // Move a piece to a place on the board; hop lifts it on the way.
  go(m, x, z, hop = .05, sec = .32, then) { this.fly = this.fly.filter(f => f.m !== m); this.fly.push({ m, a: m.position.clone(), x, z, y: m.userData.y || 0, hop, t: 0, sec, then }); }
  after(sec, fn) { this.timers.push({ t: sec, fn }); }
  stop() { this.on = false; this.timers = []; for (const f of this.fly) f.m.position.set(f.x, f.y, f.z); this.fly = []; this.clear(); this.reach(null); }
  update(dt) { for (const f of this.fly) { f.t = Math.min(1, f.t + dt / f.sec); const k = smooth(0, 1, f.t); f.m.position.set(f.a.x + (f.x - f.a.x) * k, f.a.y + (f.y - f.a.y) * k + Math.sin(k * Math.PI) * f.hop, f.a.z + (f.z - f.a.z) * k); } const done = this.fly.filter(f => f.t >= 1); if (done.length) { this.fly = this.fly.filter(f => f.t < 1); for (const f of done) f.then?.(); } for (const t of this.timers) t.t -= dt; const due = this.timers.filter(t => t.t <= 0); if (due.length) { this.timers = this.timers.filter(t => t.t > 0); for (const t of due) t.fn(); } }
  // The one across the table stretches a hand to what he moves.
  reach(m) { const c = this.who; if (!c) return; if (!m) { c.setHand(1, null); return; } const P = this.G.play.cur?.root.position; c.setHand(1, o => o.set(P.x + this.x + m.position.x, P.y + this.top + m.position.y + .09, P.z + this.z + m.position.z - .04)); c.curl[1] = .6; }
  mark(i, x, z, r, color, o = .9) { let m = this.marks[i]; if (!m) { m = this.marks[i] = ring(.72, 1, '#fff'); this.g.add(m); } m.visible = true; m.position.set(x, .004 + i * .00002, z); m.scale.setScalar(r); m.material.color.set(color); m.material.opacity = o; }
  clear() { for (const m of this.marks) if (m) m.visible = false; }
  tok(v = .3) { this.G.audio.tone(420, 190, .05, v, 'triangle'); this.G.audio.burst(1500, 1, .025, v * .7, 'bandpass', 700); }
}

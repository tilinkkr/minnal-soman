// ബലൂൺ വെടി, the shooting stall at a temple festival, with no graphics. Everything is in metres on the back board: x to the right, y up, 0 in the middle.
import { clamp } from '../core/util.js';
export const S = { w: 1.62, h: .92, shots: 15, time: 75, goal: 22, half: 12, r: .082 };
const H = Math.hypot;
export class Balloons {
  constructor({ rnd = Math.random } = {}) { this.R = rnd; this.ev = []; this.left = S.shots; this.time = S.time; this.score = 0; this.run = 0; this.best = 0; this.hits = 0; this.x = 0; this.y = 0; this.t = 0; this.cool = .4; this.T = []; this.phase = 'play';
    // a wall of plain ones, a turning wheel of eight, and two lines that slide past; the golden ones are worth most
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const x = (i - 4) * .36, y = (j - 1.5) * .46; if (H(x, y) > .68 && Math.abs(y) < .6) this.T.push({ k: 'wall', x, y, c: (i * 2 + j) % 5, v: 1 }); }
    for (let i = 0; i < 8; i++) this.T.push({ k: 'wheel', a: i * Math.PI / 4, c: i % 4 === 0 ? 5 : i % 5, v: i % 4 === 0 ? 5 : 2 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) this.T.push({ k: 'slide', s, u: i * .9, c: i === 1 ? 5 : (i + 2) % 5, v: i === 1 ? 5 : 3 }); this.place(); }
  say(type, o = {}) { this.ev.push({ type, ...o }); } take() { const e = this.ev; this.ev = []; return e; }
  place() { const t = this.t; for (const b of this.T) { if (b.k === 'wheel') { b.x = Math.cos(b.a + t * .75) * .44; b.y = Math.sin(b.a + t * .75) * .44; } else if (b.k === 'slide') { b.x = ((b.u + t * .34 + 1.8) % 3.6 - 1.8) * b.s; b.y = b.s * .84; b.hid = Math.abs(b.x) > S.w; } } }
  // The hand is never quite still: the real point of aim wanders round the one he wants.
  get aim() { const t = this.t, k = this.kick > 0 ? this.kick : 0; return [this.x + .020 * Math.sin(t * 1.9) + .012 * Math.sin(t * 4.3 + 1), this.y + .022 * Math.sin(t * 1.5 + 2) + .010 * Math.sin(t * 5.1) + k * .22]; }
  point(x, y) { this.x = clamp(x, -S.w, S.w); this.y = clamp(y, -S.h - .06, S.h + .06); }
  step(dt, inp = {}) { this.t += dt; this.cool -= dt; this.kick = Math.max(0, (this.kick || 0) - dt * 2.4); this.place(); if (this.phase !== 'play') { if (this.phase === 'end' && (this.out -= dt) <= 0) { this.phase = 'over'; this.say('over', { result: this.score >= S.goal ? 'win' : this.score >= S.half ? 'draw' : 'loss' }); } return; } this.time -= dt; if (inp.x || inp.y) this.point(this.x + (inp.x || 0) * dt * .85, this.y + (inp.y || 0) * dt * .85);
    if (inp.fire && this.cool <= 0) { const [x, y] = this.aim; this.left--; this.cool = .55; this.kick = .5; let hit = null, m = 9; for (const b of this.T) { if (b.gone || b.hid) continue; const d = H((b.x - x) / 1, (b.y - y) / 1.18); if (d < S.r && d < m) { m = d; hit = b; } } this.say('shot', { x, y, hit: !!hit }); if (hit) { hit.gone = true; this.hits++; this.run++; this.best = Math.max(this.best, this.run); const n = hit.v + (this.run % 3 === 0 ? 2 : 0); this.score += n; this.say('pop', { b: hit, n, row: this.run }); } else this.run = 0; }
    if (this.left <= 0 || this.time <= 0) { this.phase = 'end'; this.out = 1.3; } }
}

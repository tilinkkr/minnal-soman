// ചൂണ്ടയിടൽ, angling from a jetty, with no graphics. Hold to draw back, let go to cast; strike when the float goes under; then play the fish:
// winding pulls it nearer and tightens the line, letting go eases it.
import { clamp } from '../core/util.js';
export const A = { casts: 6, near: 3.5, far: 11, goal: 4, half: 2 };
// kg: lightest and heaviest. pull: how hard it fights. far: how far out it lives (0 by the jetty, 1 in the middle). n: how common.
export const FISH = [
  { id: 'paral', name: 'പരൽ', en: 'Paral', kg: [.05, .15], pull: .25, far: .1, n: 3, len: .16, color: 0xb9c2b4 },
  { id: 'karimeen', name: 'കരിമീൻ', en: 'Karimeen, pearl spot', kg: [.25, .7], pull: .5, far: .4, n: 4, len: .26, tall: 1, color: 0x5f6f52 },
  { id: 'varal', name: 'വരാൽ', en: 'Varal, snakehead', kg: [.5, 1.3], pull: .75, far: .5, n: 3, len: .46, color: 0x4a4a34 },
  { id: 'rohu', name: 'രോഹു', en: 'Rohu', kg: [.9, 2.2], pull: .85, far: .8, n: 2.4, len: .52, color: 0x9a8f78 },
  { id: 'vaala', name: 'വാള', en: 'Vaala, wallago', kg: [1.8, 3.6], pull: 1.1, far: 1, n: 1, len: .8, color: 0x8f9aa0 },
  { id: 'shoe', name: 'പഴയ ചെരിപ്പ്', en: 'An old slipper', kg: [0, 0], pull: .1, far: .2, n: .7, len: .26, color: 0x2f5c9c },
];
export class Fishing {
  constructor({ rnd = Math.random } = {}) { this.R = rnd; this.left = A.casts; this.kg = 0; this.bag = []; this.ev = []; this.ang = 0; this.ready(); }
  say(type, o = {}) { this.ev.push({ type, ...o }); } take() { const e = this.ev; this.ev = []; return e; }
  ready() { this.phase = 'aim'; this.draw = -1; this.fish = null; this.dist = 0; this.side = 0; }
  choose(k) { const w = FISH.map(f => f.n * Math.exp(-(((f.far - k) / .32) ** 2))), s = w.reduce((a, b) => a + b); let r = this.R() * s, i = 0; while (i < w.length - 1 && (r -= w[i]) > 0) i++; const f = FISH[i], u = this.R() ** 1.3; return { ...f, w: +(f.kg[0] + (f.kg[1] - f.kg[0]) * u).toFixed(2) }; }
  // inp: x the stick across (1 is to the right on the screen), hold, down (this frame), up (this frame)
  step(dt, inp = {}) { const p = this.phase; this.t = (this.t || 0) + dt;
    if (p === 'aim') { this.ang = clamp(this.ang + (inp.x || 0) * dt * .8, -.55, .55); if (inp.down) { this.draw = 0; this.say('draw'); } if (this.draw >= 0) { this.draw += dt / 1.15; const v = this.draw % 2; this.power = v > 1 ? 2 - v : v; if (inp.up || !inp.hold && !inp.down) { this.phase = 'fly'; this.t = 0; this.cast = A.near + (A.far - A.near) * this.power; this.dist = this.cast; this.left--; this.say('cast', { d: this.cast }); } } }
    else if (p === 'fly') { if (this.t > .9) { this.phase = 'wait'; this.t = 0; this.wait = 1.8 + this.R() * 3.6; this.nib = .9 + this.R(); this.say('splash', { v: .4 }); } }
    else if (p === 'wait') { if (inp.down) { this.say('early'); return this.again(1); } this.wait -= dt; if ((this.nib -= dt) <= 0) { this.nib = .7 + this.R() * 1.3; if (this.wait > .5) { this.dip = .22; this.say('nibble'); } } this.dip = Math.max(0, (this.dip || 0) - dt); if (this.wait <= 0) { this.phase = 'bite'; this.t = 0; this.fish = this.choose((this.cast - A.near) / (A.far - A.near)); this.say('bite'); } }
    else if (p === 'bite') { if (inp.down) { this.phase = 'fight'; this.t = 0; this.ten = .45; this.slack = 0; this.run = .6 + this.R(); this.going = false; this.say('hooked', { fish: this.fish }); } else if (this.t > 1.05) { this.say('gone'); this.again(1.2); } }
    else if (p === 'fight') { const f = this.fish, k = f.pull; this.run -= dt; if (this.run <= 0) { this.going = !this.going && k > .2; this.run = this.going ? .6 + this.R() * .9 * k : 1 + this.R() * 1.5; this.dir = this.R() < .5 ? -1 : 1; if (this.going) this.say('run'); } const g = this.going ? k : 0; this.ten += dt * (inp.hold ? .34 + .70 * g + .10 * k : -.66 + .40 * g); if (inp.hold) this.dist -= dt * (1.75 - .45 * k) * (this.going ? .3 : 1); else if (this.going) this.dist += dt * .75 * k; this.dist = Math.min(this.dist, A.far + 2); this.side = clamp(this.side + (this.going ? this.dir : -this.side * .5) * dt * 1.4, -2, 2); this.slack = this.ten <= .04 ? this.slack + dt : 0; this.ten = Math.max(0, this.ten);
      if (this.ten >= 1) { this.say('snap'); this.again(1.5); } else if (this.slack > 1.3) { this.say('gone'); this.again(1.3); } else if (this.dist < 1.1) { this.kg = +(this.kg + f.w).toFixed(2); this.bag.push(f); this.phase = 'show'; this.t = 0; this.say('caught', { fish: f }); } }
    else if (p === 'show') { if (this.t > 2.4) this.again(0); } else if (p === 'rest') { if ((this.t2 -= dt) <= 0) { if (this.left > 0) { this.ready(); this.say('ready'); } else { this.phase = 'over'; this.say('over', { result: this.kg >= A.goal ? 'win' : this.kg >= A.half ? 'draw' : 'loss' }); } } } }
  again(t) { this.phase = 'rest'; this.t2 = t + .1; }
}

// കളിസ്ഥലം: places to play without missions. Football in a kandam, cricket on a village ground, board games in an auditorium.
// Nothing of a game is loaded until the player is on the way to it. Each game is a module with one class:
//   new Game(G, play, at)   at: the middle of its plot in the world, {x, y, z}
//   async build(tick)       makes its meshes in this.root (once)
//   enter() / leave()       a visit starts / ends
//   update(dt), camera(dt)  every frame; control(dt) when it moves the hero itself
//   floor(x, z), keep(p)    the height to stand on; keeps a body inside
import * as THREE from 'three'; import './play.css'; import { stage } from '../story/chapter1.js'; import { HUD } from './hud.js'; import { label, board } from './scenery.js'; import { rest } from './anim.js'; import { carry } from '../actors/villagers.js';
// own: where a ground stands when the open country (world/land.js) is not there. plot: its name in the open country's list of grounds.
// door: where one walks in from the town, when there is no open country.
export const SPOTS = [
  { id: 'football', plot: 'kandam', icon: 'football', name: 'കണ്ടം ഫുട്ബോൾ', en: 'Kandam football', note: 'കൊയ്ത്തു കഴിഞ്ഞ പാടത്ത് മൂന്നു മിനിറ്റ് കളി', own: { x: 3400, y: 0, z: -500 }, land: { x: 146, y: 4.4, z: 96, gate: [146, 126] }, door: [-5.6, 21], load: () => import('./football.js') },
  { id: 'cricket', plot: 'cricket', icon: 'cricket', name: 'ക്രിക്കറ്റ്', en: 'Village cricket', note: 'രണ്ട് ഓവർ വീതം. അടിക്കൂ, എറിയൂ', own: { x: 3400, y: 0, z: 0 }, land: { x: -142, y: 8, z: 114, gate: [-142, 150] }, door: [38, -91], load: () => import('./cricket.js') },
  { id: 'hall', plot: 'auditorium', icon: 'chess', name: 'ഓഡിറ്റോറിയം', en: 'Chess, carrom, goats and tigers', note: 'ചെസ്സ്, കാരംസ്, ആടും പുലിയും', own: { x: 3400, y: 0, z: 500 }, land: { x: -150, y: 5.5, z: -101, gate: [-150, -121] }, door: [-38, -93], load: () => import('./hall.js') },
];
const E_ = 'KeyE';
export class Play {
  constructor(G) { this.G = G; this.on = false; this.cur = null; this.made = {}; this.making = {}; this.back = null; this.hud = new HUD(SPOTS); this.hud.onPick = id => { G.audio.start(); this.go(id); }; this.hud.onQuit = () => { G.audio.ui(); this.exit(); }; }
  // While a game is on, the ground under his feet, the walls, the camera and the mirror in the puddles are not those of the village.
  // They are taken over here, once, on the first visit, so that the game loop (main.js) needs to know almost nothing of this.
  wrap() { if (this.follow) return; const G = this.G, P = this, take = (o, n, fn) => { const was = o[n]; o[n] = function (...a) { return P.on ? fn(...a) : was.apply(this, a); }; return was; }; take(G, 'ground', (x, z) => P.floor(x, z)); take(G, 'floor', (x, z) => P.floor(x, z)); take(G, 'collide', p => P.keep(p)); take(G.refl, 'render', () => { }); this.follow = G.eye.follow.bind(G.eye); take(G.eye, 'follow', dt => P.camera(dt)); const R = G.R, up = R.update; R.update = function (dt, f) { return up.call(this, dt, P.on ? P.focus(f) : f); }; if (G.fx.floor) G.fx.floor = (x, z) => G.floor(x, z); }
  spot(id) { return SPOTS.find(s => s.id === id); }
  // The open country, if this version of the game has it, says where each ground is.
  at(s) { const L = this.G.land; if (!L) return s.own; const t = L.towns?.find(t => t.p.id === s.plot)?.p; return t ? { x: t.x, y: t.h + .04, z: t.z, gate: t.gate } : s.land; }
  // Scenes for the state machine, one for each ground. Free play scenes also learn to put the player back where he left.
  scenes(chapter) { const P = this, o = {}; for (const s of SPOTS) o[s.id] = { enter: G => P.enter(s), update() { }, exit: () => P.leave() }; for (const n of ['town', 'nadu']) { const was = chapter[n]; if (was) o[n] = { ...was, enter(G, d) { was.enter(G, d); P.resume(n); } }; } return o; }
  go(id) { const G = this.G; if (G.garage?.busy) return; if (!this.on) { const n = G.fsm.name, h = G.hero; this.back = ['town', 'nadu'].includes(n) && !G.tasks.a ? { n, x: h.pos.x, z: h.pos.z, yaw: h.yaw } : null; } this.hud.menu(false); G.fsm.go(id); }
  exit() { if (this.cur?.back?.()) return; this.G.fsm.go(this.back?.n || 'title'); }
  resume(n) { const b = this.back; this.back = null; if (!b || b.n !== n) return; const G = this.G, h = G.hero, yaw = b.yaw; G.land?.ready?.(b.x, b.z); h.place(b.x, G.floor(b.x, b.z), b.z, yaw); G.in.yaw = yaw; G.eye.reset(); G.after = null; G.ui.card(null); }
  enter(s) { this.wrap(); const G = this.G, token = this.token = {}; G.after = null; G.dir.stop(); stage(G, G.home); G.who = 'soman'; G.powers = false; G.indoor = false; G.R.setMood('day'); G.ctl = false; G.R.fade = 0; this.on = true; this.cur = null; this.s = s; document.body.classList.add('play'); document.body.dataset.play = s.id; this.hud.loading(s); G.onRoad = true;
    const at = this.at(s); G.rects = [[at.x - 90, at.x + 90, at.z - 90, at.z + 90]]; G.hero.place(at.x, at.y, at.z, 0);
    this.make(s).then(async g => { await g.people?.(); return g; }).then(g => { if (this.token !== token) return; this.hud.loading(null); for (const o of Object.values(this.made)) this.show(o, o === g, o === g); G.home.carry = null; this.cur = g; g.enter(); G.ctl = true; G.eye.reset(); G.R.fade = 0; G.fadeTo = [1, .6]; }).catch(e => { console.error(e); if (this.token === token) { this.hud.loading(null); this.exit(); } }); }
  // A ground is seen from the open country too, but its ball, bats and marks only while somebody plays.
  show(o, v, playing) { o.root.visible = v; for (const m of o.props || []) m.visible = playing; }
  make(s) { return this.made[s.id] ? Promise.resolve(this.made[s.id]) : this.making[s.id] ??= this.build(s).finally(() => { delete this.making[s.id]; }); }
  async build(s) { const G = this.G, tick = () => new Promise(r => setTimeout(r)), a = this.at(s), m = await s.load(), g = new m.Game(G, this, a); g.root = new THREE.Group(); g.root.position.set(a.x, a.y, a.z); g.root.visible = false; await g.build(tick); G.R.scene.add(g.root); if (G.R.qi === 2) G.R.gloss(false); g.root.visible = true; try { const wait = G.R.renderer.compileAsync(G.R.scene, G.R.camera); g.root.visible = false; await wait; } catch { } this.show(g, !!G.land && !this.on, false); if (s.id === 'hall') G.solids.add([{ x0: a.x - 8.7, x1: a.x + 8.7, z0: a.z - 12.2, z1: a.z + 14.2, h: a.y + 5 }]); return this.made[s.id] = g; }
  // In the open country a ground is made while he is still on his way to it.
  ahead() { if (!this.G.land || this.soon || Object.keys(this.making).length) return; const h = this.G.hero.pos; for (const s of SPOTS) if (!this.made[s.id]) { const a = this.at(s); if (Math.hypot(a.x - h.x, a.z - h.z) < 75) { this.soon = true; this.make(s).catch(e => console.warn(e)).finally(() => { this.soon = false; }); return; } } }
  leave() { const G = this.G; this.token = null; this.cur?.leave(); for (const c of G.cast) { rest(c); if (c.heldAt) carry(c, true); } this.cur = null; this.on = false; G.onRoad = false; document.body.classList.remove('play'); delete document.body.dataset.play; this.hud.clear(); for (const o of Object.values(this.made)) this.show(o, !!G.land, false); G.goal = null; }
  // ---- called by the game loop
  update(dt) { const G = this.G; this.dt = dt; if (this.on) { if (this.cur && dt > 0) { this.keys(); this.cur.update(dt); } return; } this.doors(); }
  keys() { const I = this.G.in; if (I.pressed('KeyX')) this.exit(); }
  control(dt) { return !this.cur || !!this.cur.control?.(dt); }
  // The village stops moving people who are 36 metres away. On a field everybody counts, so the far ones are moved here.
  camera(dt) { const G = this.G, p = G.R.camera.position, t = this.dt || 0; for (const c of G.cast) if (c.on && t > 0 && (c.pos.x - p.x) ** 2 + (c.pos.z - p.z) ** 2 >= 1300) { c.root.visible = true; if (c.clothMesh) c.clothMesh.visible = true; c.detail(true); c.update(t, t); } this.cur?.camera(dt); }
  // Where the shadows are needed: round the middle of the play, which is not always where he stands.
  focus(p) { return this.on && this.cur?.focus ? this.cur.focus() : p; }
  floor(x, z) { return this.cur ? this.cur.floor(x, z) : this.at(this.s).y; }
  keep(p) { this.cur?.keep?.(p); return false; }
  // ---- the way in from free play: a sign by the road, or the gate of the plot in the open country
  doors() { const G = this.G, free = G.open && !G.garage?.busy && G.ctl === true && !G.tasks.a && ['town', 'nadu'].includes(G.fsm.name); if (free && !G.land && !this.signs) this.sign(); if (this.signs && this.signs.visible !== !!G.open) this.signs.visible = !!G.open; if (free) this.ahead(); if (!free || G.wheels.on || G.ui.pr || G.fight.on) return; const h = G.hero.pos; for (const s of SPOTS) { const d = G.land ? this.at(s).gate : s.door, q = Math.hypot(d[0] - h.x, d[1] - h.z); if (q < (G.land ? 3.5 : 1.7)) { G.ui.prompt('E', s.name); if (G.in.pressed(E_)) { G.in.hit.delete(E_); this.go(s.id); } return; } } }
  sign() { const g = this.signs = new THREE.Group(), G = this.G, C = [['#1f5a3a', '#fff2c4'], ['#173a5e', '#ffe9b0'], ['#7d1320', '#ffe9b0']]; SPOTS.forEach((s, i) => { const [x, z] = s.door, b = board(g, label(s.name, ...C[i], 1024, 300, s.en), 1.9, .56, x, G.ground(x, z) + 1.55, z, i === 0 ? Math.PI / 2 : 0); b.position.x -= i === 0 ? .8 : 0; b.position.z -= i ? .8 : 0; }); G.R.scene.add(g); }
  // ---- what a finished game is worth. The one place where games pay. game/points.js (the garage's Minnal Points) decides the amount when it is
  // there; without it the same full pay goes straight to the save. id: football, cricket, chess, carrom or tigers. result: 'win', 'draw', 'loss'.
  award(id, result) { const G = this.G, pay = { football: 60, cricket: 60, chess: 60, carrom: 40, tigers: 40 }[id], k = { win: 1, draw: .5, loss: .25 }[result], name = { football: 'കണ്ടം ഫുട്ബോൾ', cricket: 'ക്രിക്കറ്റ്', chess: 'ചെസ്സ്', carrom: 'കാരംസ്', tigers: 'ആടും പുലിയും' }[id]; if (G.points?.award) return G.points.award({ id, pay, name, k }) ?? 0; const n = Math.round(pay * k / 5) * 5; G.save.finish('play_' + id); G.save.earn(n); return n; }
}

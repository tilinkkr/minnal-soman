// The named people of the town. Each keeps to one spot, breathes, blinks and looks at the player who comes near.
// They cost nothing outside the open town, and only the near ones move.
import { oneKind } from '../core/passes.js'; import { Character, figure, slim } from '../actors/character.js'; import { FOLK as TOWN } from '../actors/townsfolk.js'; import { TAKEN } from '../actors/roles.js'; import { LEGENDS } from '../actors/legends.js'; import { CHAT } from '../story/spoken.js'; import { loadPeople } from '../actors/people.js'; import { tier } from '../core/tier.js'; import { ahead } from '../actors/studio.js'; import { withTape } from '../actors/tape.js';
const FOLK = { ...TOWN, ...LEGENDS }, E = Math.PI / 2, W = -Math.PI / 2;
// x, z, facing. All on the shop side of the pavement, out of the walkers' way. First come first built: weak devices stop early.
export const SPOTS = {
  biji: [7.05, -89.4, W], josemon: [-7.0, -112.6, E - .2],
  sasi: [-7.15, -91.4, E], dasan: [-7.15, -103.2, E], sajan: [-7.05, -116.4, E + .6], varghese: [7.12, -96.1, W], vasuchettan: [-7.12, -87.2, E],
  kurian: [7.12, -109.2, W], saraswathi: [7.12, -103.6, W + .3], meenakshi: [-7.15, -96.6, E - .4], suresh: [6.95, -113.0, W - .3], anish: [-7.1, -138.6, E],
};
export class Residents {
  constructor(G) { this.G = G; this.L = []; this.wait = {}; this.plan = Object.keys(SPOTS).filter(k => !TAKEN.includes(k)).slice(0, [11, tier.tight ? 4 : 8, 4][tier.i]); this.on = false; }
  // They arrive one by one after the game has opened. Whoever is asked for by a mission before that comes first.
  get(k) { return this.wait[k] ??= this.make(k).catch(e => { console.warn('resident', k, e); return null; }); }
  async make(k) { const G = this.G, o = { ...FOLK[k](), grain: 1.45 }, [tape] = await Promise.all([ahead('folk', k, true), loadPeople([o.scan || k])]), [x, z, yaw] = SPOTS[k], c = withTape(tape, () => new Character(o, (a, b) => G.floor(a, b)));
    c.key = k; c.legend = o; c.grin = (o.smile ?? .12) * 1.5; c.addTo(G.R.scene); c.place(x, G.floor(x, z), z, yaw); c.mood.smile = c.grin; c.target.open = o.smile > .7 && !c.scan ? .16 : 0; c.stance = { wide: .03, stagger: .03 }; o.pose?.(c); c.show(false); if (tier.i) { let t = performance.now(); for (const _ of slim(c)) if (performance.now() - t > 4) { await new Promise(r => setTimeout(r)); t = performance.now(); } figure(c, true); } oneKind(c.root); if (G.R.qi === 2) G.R.gloss(false, c.root); if (tier.tight) { const L = []; c.root.traverse(m => L.push(m)); await G.R.compile(G.R.kinds(L)).catch(() => { }); } this.L.push(c); if (this.on) this.stand(c); return c; }
  show(on) { this.on = on; if (on && tier.tight && !this.called) { this.called = true; (async () => { for (const k of this.plan) await this.get(k); })(); } /* little memory: nobody is made before the town opens */ if (!on) for (const c of this.L) c.show(false); else for (const c of this.L) { if (!c.on) this.G.folk?.ease(c); /* back from a scene */ this.stand(c); } }
  stand(c) { if (c.on) return; const [x, z, yaw] = SPOTS[c.key]; c.place(x, this.G.floor(x, z), z, yaw); c.seen = false; }
  // A mission borrows one of them and gives them back.
  back(c) { if (this.L.includes(c)) { this.G.folk.ease(c); this.stand(c); } }
  // Somebody near enough to talk to, and with something to say.
  chat(p) { if (!this.on) return null; for (const c of this.L) if (!c.on && CHAT[c.key] && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < 1.5) return c; return null; }
  talk(c) { const L = CHAT[c.key], i = this.said = (this.said || 0) + 1, l = L[i % L.length], h = this.G.hero; h.yaw = Math.atan2(c.pos.x - h.pos.x, c.pos.z - h.pos.z); this.G.dir.speak([c.o.name, l[1], l[2]], c); }
  push(q, gap) { if (!this.on) return; for (const c of this.L) { if (c.on) continue; const dx = q.x - c.pos.x, dz = q.z - c.pos.z, m = dx * dx + dz * dz; if (m > gap * gap) continue; const d = Math.sqrt(m) || 1e-4; q.x += dx / d * (gap - d); q.z += dz / d * (gap - d); } }
  update(dt, cam, hero) { if (!this.on) return; const q = this.G.qi || 0, far = [34, 24, 16][q], live = [16, 12, 8][q], lim = [2.7, 1.9, 1.15][q];
    for (const c of this.L) c.away = Math.hypot(c.pos.x - cam.position.x, c.pos.z - cam.position.z); const most = [10, 4, 2][q], edge = this.L.map(c => c.away).sort((a, b) => a - b)[most] ?? 1e9; // only the nearest few are drawn on a phone
    for (const c of this.L) { if (c.on) continue; const d = c.away, vis = d < far && d > .6 && d < edge; if (c.root.visible !== vis) c.show(vis); if (!vis) continue; c.detail(d * cam.fov / 45 > lim); c.look = Math.hypot(c.pos.x - hero.pos.x, c.pos.z - hero.pos.z) < 4 ? hero : null; if (dt > 0 && (d < live || !c.seen)) { c.update(dt); c.seen = true; } } }
}

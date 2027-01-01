// The named people of the town. Each keeps to one spot, breathes, blinks and looks at the player who comes near.
// They cost nothing outside the open town, and only the near ones move.
import { Character } from '../actors/character.js'; import { FOLK } from '../actors/townsfolk.js'; import { loadPeople } from '../actors/people.js'; import { tier } from '../core/tier.js';
const E = Math.PI / 2, W = -Math.PI / 2;
// x, z, facing. All on the shop side of the pavement, out of the walkers' way. First come first built: weak devices stop early.
export const SPOTS = {
  sasi: [-7.15, -91.4, E], dasan: [-7.15, -103.2, E], sajan: [-7.05, -116.4, E + .6], varghese: [7.12, -96.1, W], // Vasu Chettan keeps the tea shop in the village
  kurian: [7.12, -109.2, W], saraswathi: [7.12, -103.6, W + .3], meenakshi: [-7.15, -96.6, E - .4], suresh: [6.95, -113.0, W - .3], anish: [-7.1, -138.6, E],
};
export class Residents {
  constructor(G, tick) { this.G = G; this.tick = tick; this.L = []; this.on = false; }
  async build() { const t0 = performance.now(), n = [9, 6, 3][tier.i]; await loadPeople(Object.keys(SPOTS).slice(0, n)); for (const k of Object.keys(SPOTS).slice(0, n)) { const [x, z, yaw] = SPOTS[k], o = { ...FOLK[k](), grain: 1.45 }, c = new Character(o, (a, b) => this.G.floor(a, b)); c.key = k; c.addTo(this.G.R.scene); c.place(x, this.G.floor(x, z), z, yaw); c.mood.smile = (o.smile ?? .12) * 1.5; c.target.open = o.smile > .7 && !c.scan ? .16 : 0; c.stance = { wide: .03, stagger: .03 }; o.pose?.(c); c.show(false); this.L.push(c); await this.tick(); } this.ms = Math.round(performance.now() - t0); }
  show(on) { this.on = on; if (!on) for (const c of this.L) c.show(false); else for (const c of this.L) { const [x, z, yaw] = SPOTS[c.key]; c.place(x, this.G.floor(x, z), z, yaw); c.seen = false; } }
  push(q, gap) { if (!this.on) return; for (const c of this.L) { const dx = q.x - c.pos.x, dz = q.z - c.pos.z, m = dx * dx + dz * dz; if (m > gap * gap) continue; const d = Math.sqrt(m) || 1e-4; q.x += dx / d * (gap - d); q.z += dz / d * (gap - d); } }
  update(dt, cam, hero) { if (!this.on) return; const q = this.G.qi || 0, far = [34, 24, 16][q], live = [16, 12, 8][q], lim = [2.7, 1.9, 1.15][q];
    for (const c of this.L) c.away = Math.hypot(c.pos.x - cam.position.x, c.pos.z - cam.position.z); const most = [10, 4, 2][q], edge = this.L.map(c => c.away).sort((a, b) => a - b)[most] ?? 1e9; // only the nearest few are drawn on a phone
    for (const c of this.L) { const d = c.away, vis = d < far && d > .6 && d < edge && !this.G.folk?.by[c.key]?.on; /* not in two places when a mission has called them */ if (c.root.visible !== vis) c.show(vis); if (!vis) continue; c.detail(d * cam.fov / 45 > lim); c.look = Math.hypot(c.pos.x - hero.pos.x, c.pos.z - hero.pos.z) < 4 ? hero : null; if (dt > 0 && (d < live || !c.seen)) { c.update(dt); c.seen = true; } } }
}

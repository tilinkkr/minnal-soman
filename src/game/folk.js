// The villagers, called in when a scene needs them. Each comes from a small file, one after the other with a breath between, so the game never stops.
// A mission may also have the sculpted people of the town and the legends ('*' before the name): one who already stands in town is borrowed.
import { VILLAGERS, villager, atEase } from '../actors/villagers.js'; import { Character } from '../actors/character.js'; import { FOLK } from '../actors/townsfolk.js'; import { LEGENDS } from '../actors/legends.js'; import { loadPeople } from '../actors/people.js'; import { ahead } from '../actors/studio.js'; import { withTape } from '../actors/tape.js';
export class Folk {
  constructor(G, tick) { this.G = G; this.tick = tick; this.by = {}; this.want = new Map(); this.line = Promise.resolve(); }
  // The fullest version of somebody that there is.
  best(k) { return k in LEGENDS || k in FOLK && (!(k in VILLAGERS) || k === 'vasuchettan' /* the face of the tea man */ || this.G.residents.plan.includes(k)) ? '*' + k : k; }
  call(keys) { for (const k of keys) if (!this.want.has(k)) this.want.set(k, this.line = this.line.then(() => this.make(k)).catch(e => { console.warn('villager', k, e); this.want.delete(k); })); return Promise.all(keys.map(k => this.want.get(k))); }
  async sculpt(k) { const G = this.G, r = G.residents.plan.includes(k) && await G.residents.get(k); if (r) return r; const o = { ...(LEGENDS[k] || FOLK[k])(), grain: 1.45 }; const [tape] = await Promise.all([ahead('folk', k, true), loadPeople([o.scan || k])]); await this.tick(); const c = withTape(tape, () => new Character(o, (x, z) => G.floor(x, z))); c.legend = o; c.grin = (o.smile ?? .12) * 1.5; return c; }
  async make(k) { const G = this.G, big = k[0] === '*', c = big ? await this.sculpt(k.slice(1)) : await villager(k, (x, z) => G.floor(x, z), import.meta.env.BASE_URL); if (!c.root.parent) { c.addTo(G.R.scene); c.show(false); } c.on = false; c.key = big ? k.slice(1) : k; c.legs.onPlant = (f, sp) => { if (sp > .3 && c.pos.distanceTo(G.hero.pos) < 4) G.audio.step(false); }; c.block = () => { }; this.by[k] = c; G.cast.push(c); if (G.R.qi === 2) G.R.gloss(false, c.root); c.mood.smile = c.grin; await this.tick(); await new Promise(r => setTimeout(r, 30)); return c; }
  // Both hands free and a plain stance, to fight or to work.
  loose(c) { if (!c.legend) return; c.setHand(0, null); c.setHand(1, null); c.over = null; c.crouch = 0; c.curl[0] = c.curl[1] = c.fold[0] = c.fold[1] = .25; }
  ease(c) { if (!c.legend) return atEase(c); this.loose(c); c.mood.smile = c.grin; c.stance = { wide: .03, stagger: .03 }; c.legend.pose?.(c); }
}

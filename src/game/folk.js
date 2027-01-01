// The villagers, called in when a scene needs them. Each comes from a small file, one after the other with a breath between, so the game never stops.
import { villager, atEase } from '../actors/villagers.js'; import { GUESTS, guest } from '../actors/roles.js';
export class Folk {
  constructor(G, tick) { this.G = G; this.tick = tick; this.by = {}; this.want = new Map(); this.line = Promise.resolve(); }
  call(keys) { for (const k of keys) if (!this.want.has(k)) this.want.set(k, this.line = this.line.then(() => this.make(k)).catch(e => { console.warn('villager', k, e); this.want.delete(k); })); return Promise.all(keys.map(k => this.want.get(k))); }
  async make(k) { const G = this.G, at = (x, z) => G.floor(x, z), c = await (k in GUESTS ? guest(k, at) : villager(k, at, import.meta.env.BASE_URL)); c.addTo(G.R.scene); c.show(false); c.on = false; c.key = k; c.legs.onPlant = (f, sp) => { if (sp > .3 && c.pos.distanceTo(G.hero.pos) < 4) G.audio.step(false); }; c.block = () => { }; this.by[k] = c; G.cast.push(c); if (G.R.qi === 2) G.R.gloss(false); c.mood.smile = c.grin; await this.tick(); await new Promise(r => setTimeout(r, 30)); return c; }
  ease(c) { atEase(c); }
}

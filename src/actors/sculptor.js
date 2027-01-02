// The background thread that sculpts people ahead of time (tape.js). It builds the whole person with the game's own code, without a screen.
import { Character, forget } from './character.js'; import { ROLES } from './roles.js'; import { FOLK } from './townsfolk.js'; import { LEGENDS } from './legends.js'; import { from, loadPeople } from './people.js'; import { tier } from '../core/tier.js'; import { blocks, record } from './tape.js'; import { fleet } from '../world/vehicles.js'; import { M } from '../world/kit.js'; import { MeshBasicMaterial } from 'three';
{ const any = new MeshBasicMaterial(); Object.setPrototypeOf(M, new Proxy({}, { get: () => any })); } // no pictures here, so every surface is the same plain one
self.onmessage = async ({ data: { id, kind, key, t, base } }) => {
  try { Object.assign(tier, t); from(base); if (kind === 'veh') { const [, tape] = record(() => fleet(key)); self.postMessage({ id, tape }, [...blocks(tape)]); return; } const o = spec(kind, key); if (o.scan || kind === 'folk') await loadPeople([o.scan || key]); forget(); const [, tape] = record(() => new Character(o, () => 0)); self.postMessage({ id, tape }, [...blocks(tape)]); } catch (e) { self.postMessage({ id, err: String(e?.stack || e) }); }
};
const spec = (kind, key) => kind === 'cast' ? ROLES[key]() : { ...(LEGENDS[key] || FOLK[key])(), grain: 1.45 };

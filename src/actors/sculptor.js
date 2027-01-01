// The background thread that sculpts people ahead of time (tape.js). It builds the whole person with the game's own code, without a screen.
import { Character, forget } from './character.js'; import { ROLES } from './roles.js'; import { FOLK } from './townsfolk.js'; import { LEGENDS } from './legends.js'; import { from, loadPeople } from './people.js'; import { tier } from '../core/tier.js'; import { blocks, record } from './tape.js';
self.onmessage = async ({ data: { id, kind, key, t, base } }) => {
  try { Object.assign(tier, t); from(base); const o = spec(kind, key); if (o.scan || kind === 'folk') await loadPeople([o.scan || key]); forget(); { /* somebody with another person's face: that one comes first, as in the game */ const own = kind === 'cast' && !o.scan && o.face && Object.keys(ROLES).find(k => k !== key && ROLES[k]().id === o.face); if (own) new Character(ROLES[own](), () => 0); } const [, tape] = record(() => new Character(o, () => 0)); self.postMessage({ id, tape }, [...blocks(tape)]); } catch (e) { self.postMessage({ id, err: String(e?.stack || e) }); }
};
const spec = (kind, key) => kind === 'cast' ? ROLES[key]() : { ...(LEGENDS[key] || FOLK[key])(), grain: 1.45 };

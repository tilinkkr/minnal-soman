// Who plays whom in the story. The story keeps its own names (Soman, Raghavan, Amma...); this says which person is seen.
// Four roles are people from the concept sheets. The others have no drawing: they keep their own clothes and wear a face made in Blender for them.
import { CAST } from './character.js'; import { LEGENDS } from './legends.js'; import { FOLK } from './townsfolk.js'; import { Character } from './character.js'; import { loadPeople } from './people.js';
// For a part with work to do: nothing in the hands, and the scene decides how the arms are held.
const act = o => ({ ...o, free: true, pose: null });
const face = (k, scan, more) => () => ({ ...CAST[k](), scan, headSize: 1.03, ...more });
export const ROLES = {
  soman: () => act(LEGENDS.joy()), suit: () => act(LEGENDS.idival()),
  // Raghavan has two looks: the man at the forge, and the man the lightning has made.
  raghavan: () => act(LEGENDS.divakaran()), kanal: () => ({ ...act(LEGENDS.kanal()), glow: 0xff5a2a }),
  chettan: () => act(FOLK.vasuchettan()),
  amma: face('amma', 'amma'), meera: face('meera', 'meera'), shaji: face('shaji', 'shaji', { stache: null }), unni: face('unni', 'unni'), vasu: face('vasu', 'vasu'), goonA: face('goonA', 'goona'), goonB: face('goonB', 'goonb'), contractor: face('contractor', 'contractor'),
};
export const loadRoles = () => loadPeople(Object.values(ROLES).map(f => f().scan));
// People from the sheets who are called into a mission or on to the bus, by the name the story uses for them.
export const GUESTS = { ...FOLK, biji: LEGENDS.biji, josemon: LEGENDS.josemon }; delete GUESTS.dasan; // the story's Dasan is an older man, not the conductor
export async function guest(k, floor) { const o = act(GUESTS[k]()); await loadPeople([o.scan]); const c = new Character(o, floor); c.key = k; c.size = o.size || 1; c.grin = (o.smile ?? .12) * .8; c.heldAt = []; c.pose = () => ({}); c.fold = [.25, .25]; return c; }

// Who plays whom in the story. The story keeps its own names (Soman, Raghavan, Amma...); this says which person is seen.
// Four roles are people from the concept sheets. The others have no drawing: they keep their own clothes and wear a face made in Blender for them.
import { CAST } from './character.js'; import { LEGENDS } from './legends.js'; import { FOLK } from './townsfolk.js'; import { loadPeople } from './people.js';
// For a part with work to do: nothing in the hands, and the scene decides how the arms are held.
const act = o => ({ ...o, free: true, pose: null });
const face = (k, scan, more) => () => ({ ...CAST[k](), scan, headSize: 1.03, ...more });
export const ROLES = {
  soman: () => act(LEGENDS.joy()), suit: () => ({ ...act(LEGENDS.idival()), scan: 'joy' }), // Joy's own head is under the mask, for the scenes where it comes off
  // Raghavan has two looks: the man at the forge, and the man the lightning has made.
  raghavan: () => act(LEGENDS.divakaran()), kanal: () => ({ ...act(LEGENDS.kanal()), glow: 0xff5a2a }),
  chettan: () => act(FOLK.vasuchettan()),
  amma: face('amma', 'amma'), meera: face('meera', 'meera'), shaji: face('shaji', 'shaji', { stache: null }), unni: face('unni', 'unni'), vasu: face('vasu', 'vasu'), goonA: face('goonA', 'goona'), goonB: face('goonB', 'goonb'), contractor: face('contractor', 'contractor'),
};
// They play a part in the story, so they don't also stand in the town.
export const TAKEN = ['joy', 'divakaran', 'vasuchettan'];
export const loadRoles = () => loadPeople(Object.values(ROLES).map(f => f().scan).filter(Boolean));

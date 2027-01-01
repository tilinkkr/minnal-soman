// How the people of the story look. Soman and Raghavan are the game's own, sculpted in code (character.js). The tea man is Vasu Chettan from the
// concept sheets. The others have no drawing: they keep their own clothes and wear a face made in Blender for them (tools/people).
import { CAST } from './character.js'; import { FOLK } from './townsfolk.js'; import { loadPeople } from './people.js';
const face = (k, scan, more) => () => ({ ...CAST[k](), scan, headSize: 1.03, ...more });
export const ROLES = {
  soman: CAST.soman, suit: CAST.suit, raghavan: CAST.raghavan,
  chettan: () => ({ ...FOLK.vasuchettan(), free: true, pose: null }), // nothing in his hands but what the tea needs
  amma: face('amma', 'amma'), meera: face('meera', 'meera'), shaji: face('shaji', 'shaji', { stache: null }), unni: face('unni', 'unni'), vasu: face('vasu', 'vasu'), goonA: face('goonA', 'goona'), goonB: face('goonB', 'goonb'), contractor: face('contractor', 'contractor'),
};
export const loadRoles = () => loadPeople(Object.values(ROLES).map(f => f().scan).filter(Boolean));

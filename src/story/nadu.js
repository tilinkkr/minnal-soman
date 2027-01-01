// നാട് ചുറ്റാം: the open country on its own, from the title. The same place as the `town` scene, without the story's next step and without
// moving the story's bookmark, so somebody can look around before, during or after the two chapters.
import { chapter2 } from './chapter2.js';
export const nadu = { nadu: { enter(G) { G.roam = true; G.R.setSoft(G.soft = .5); /* open land, low sun: less glare to play against */ try { chapter2.town.enter(G); } finally { G.roam = false; } }, update: (G, dt) => chapter2.town.update(G, dt), exit: G => { G.R.setSoft(G.soft = 1); chapter2.town.exit(G); } } };

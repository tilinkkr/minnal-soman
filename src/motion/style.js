// Nobody walks exactly like anybody else. A style bends the one shared gait to a person; it never adds a second one.
// stride: length of a step · width: gap between the feet · arm: swing · sway: hips over the standing foot · toe: feet turned out (rad) · lean: forward (rad) · bend: extra knee (rad)
export const PLAIN = { stride: 1, width: 1, arm: 1, sway: 1, toe: .10, lean: 0, bend: 0 };
const OWN = {
  soman: { stride: 1.03, arm: 1.05 }, suit: { stride: 1.05, arm: 1.15, lean: -.015 }, amma: { stride: .86, width: 1.1, arm: .6, sway: 1.2, lean: .05, bend: .07 }, meera: { stride: .95, width: .7, arm: .9, sway: 1.45, toe: .05 },
  shaji: { width: 1.15, arm: 1.15, toe: .16 }, unni: { stride: 1.06, arm: 1.3, width: .9 }, raghavan: { stride: 1.02, width: 1.25, arm: .8, toe: .15, lean: .03 }, vasu: { stride: .97, width: 1.5, arm: .85, sway: 1.35, toe: .22, lean: -.03 }, chettan: { stride: .88, arm: .7, lean: .05, bend: .06, toe: .17 },
};
// The same walks for the people who play them now (src/actors/roles.js).
for (const [who, as] of [['joy', 'soman'], ['idival', 'suit'], ['divakaran', 'raghavan'], ['kanal', 'raghavan'], ['vasuchettan', 'chettan']]) OWN[who] = OWN[as];
// People without an entry of their own get one from what they are: age shortens and stoops, a belly widens, and the seed keeps two strangers apart.
export function styleOf(o = {}) {
  if (OWN[o.id]) return { ...PLAIN, ...OWN[o.id] }; const s = o.seed || 7, r = n => { const x = Math.sin(s * 12.9898 + n * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }, age = Math.min(1, o.age || 0), fat = Math.min(1, (o.belly || 0) / .05), f = o.fem ? 1 : 0;
  return { stride: 1 - .13 * age - .04 * f + .05 * r(1), width: 1 + .3 * fat - .25 * f + .12 * r(2), arm: 1 - .3 * age + .18 * r(3), sway: 1 + .35 * f + .15 * r(4), toe: .10 + .07 * fat - .03 * f + .03 * r(5), lean: .045 * age + .012 * r(6), bend: .06 * age };
}

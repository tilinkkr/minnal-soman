// STEP 07 anticipation (combat) + STEP 14 kinetic chain: foot, hips, chest, shoulder, elbow, fist.
import * as THREE from 'three';
import { clamp, smooth } from '../core/util.js';
// Frame data in seconds. Player wind-ups are short (responsive); enemy wind-ups are long (readable).
export const MOVES = {
  jab: { side: 'L', wind: .06, rec: .15, power: 7, reach: .80, twist: .30, step: .30, hit: 'head' },
  cross: { side: 'R', wind: .09, rec: .20, power: 11, reach: .81, twist: .62, step: .34, hit: 'head' },
  hook: { side: 'L', wind: .10, rec: .24, power: 15, reach: .84, twist: .80, step: .30, hit: 'head', wideArc: .30 },
  finisher: { side: 'R', wind: .15, rec: .36, power: 26, reach: .84, twist: .95, step: .55, hit: 'head', low: .34, knock: true },
  body: { side: 'R', wind: .09, rec: .20, power: 10, reach: .73, twist: .60, step: .34, hit: 'chest', low: .20 },
  uppercut: { side: 'R', wind: .13, rec: .32, power: 20, reach: .66, twist: .85, step: .40, hit: 'head', low: .42, rise: .30 },
  haymaker: { side: 'R', wind: .36, rec: .46, power: 12, reach: .83, twist: .85, step: .60, hit: 'head', wideArc: .34, enemy: true },
  shove: { side: 'L', wind: .30, rec: .40, power: 9, reach: .86, twist: .4, step: .55, hit: 'chest', enemy: true },
  // The last blow: 45 frames of wind-up at 60 a second.
  smash: { side: 'R', wind: .75, rec: .85, power: 44, reach: .80, twist: 1.05, step: .7, hit: 'chest', low: .30 },
  // A roundhouse thrown in the air: the hips lead, the heel lands.
  axe: { side: 'R', wind: .15, rec: .34, power: 30, reach: .80, twist: .95, step: 0, hit: 'chest', kick: true },
  // Raghavan's iron: 380 ms or more of warning, then a lot of weight.
  hammer: { side: 'R', wind: .42, rec: .52, power: 17, reach: .82, twist: .90, step: .60, hit: 'head', over: true, enemy: true },
  backhand: { side: 'L', wind: .38, rec: .46, power: 14, reach: .84, twist: .80, step: .55, hit: 'head', wideArc: .36, enemy: true },
  gut: { side: 'R', wind: .40, rec: .44, power: 13, reach: .74, twist: .70, step: .65, hit: 'chest', low: .24, enemy: true },
  rod: { side: 'R', wind: .45, rec: .60, power: 18, reach: 1.35, twist: .75, step: .45, hit: 'head', over: true, enemy: true },
};
// Seconds after the wind-up at which each link of the chain fires. Each starts before the last one stops.
export const CHAIN = { foot: 0, hips: .040, chest: .080, shoulder: .100, fist: .140 }, WHIP = .075;
const out = t => 1 - (1 - clamp(t)) ** 3, seg = (t, m, at) => { const a = m.wind + at - WHIP * .5, back = m.wind + CHAIN.fist + .07; return smooth(a, a + WHIP, t) * (1 - smooth(back, back + m.rec, t)); };
export const impactAt = m => m.wind + CHAIN.fist, lengthOf = m => m.wind + CHAIN.fist + .07 + m.rec;
// Chain channels at time t: -coil during the wind-up, then +drive, one link after another.
export function chain(m, t) { const s = m.side === 'R' ? 1 : -1, c = out(t / m.wind), link = (at, coil, drive) => { const d = seg(t, m, at), k = c * (1 - smooth(m.wind + at - WHIP * .5, m.wind + at + WHIP * .5, t)); return s * (-coil * k + drive * d); }; return { hips: link(CHAIN.hips, m.twist * .45, m.twist * .62), chest: link(CHAIN.chest, m.twist * .75, m.twist * .70), coil: c * (1 - smooth(m.wind, m.wind + .1, t)), drive: seg(t, m, CHAIN.chest), arm: seg(t, m, CHAIN.shoulder), fist: smooth(m.wind + .070, m.wind + CHAIN.fist, t) * (1 - smooth(m.wind + CHAIN.fist + .06, m.wind + CHAIN.fist + .06 + m.rec * .8, t)) }; }
// Impulse grows with how much of the chain really took part: planted rear foot, facing, hip snap.
export const efficiency = (footPlanted, facing, twist) => clamp((footPlanted ? 1 : .55) * clamp(facing) * (.7 + twist), .35, 1.5);
const B = new THREE.Vector3(), G = new THREE.Vector3();
export function fistPath(m, t, guard, target, o) { // returns how far along the blow is, 0 to 1
  const c = chain(m, t), s = m.side === 'R' ? -1 : 1; G.copy(guard); B.set(guard.x + s * (.10 + (m.wideArc || 0) * .5), guard.y + (m.over ? .42 : -.10 - (m.low || 0)), guard.z - (m.over ? .30 : .26)); o.lerpVectors(G, B, c.coil).lerp(target, c.fist); if (m.wideArc) o.x += s * m.wideArc * Math.sin(Math.PI * c.fist) * (t < impactAt(m) ? 1 : .3); if (m.low) o.y -= .12 * Math.sin(Math.PI * c.fist); if (m.rise) { const u = Math.sin(Math.PI * c.fist) * (t < impactAt(m) ? 1 : .2); o.y -= m.rise * u; o.z -= .08 * u; } return c.fist; }

// STEP 01 gait + STEP 06 stride warping.
import { clamp, lerp, smooth } from '../core/util.js'; import { PLAIN } from './style.js';
// Authored gaits. stride = metres per full cycle at `speed`; duty = share of the cycle a foot is planted.
export const GAITS = {
  careful: { speed: .85, stride: .86, duty: .70, lift: .055, base: .905, arm: .10, lean: .04, elbow: .3 },
  walk: { speed: 1.5, stride: 1.42, duty: .62, lift: .065, base: .905, arm: .42, lean: .035, elbow: .30 },
  run: { speed: 4.6, stride: 2.9, duty: .27, lift: .20, base: .905, arm: .95, lean: .20, elbow: 1.45 },
  combat: { speed: 1.6, stride: .95, duty: .62, lift: .06, base: .850, arm: .0, lean: .14, elbow: 1.5 },
};
const mix = (a, b, t) => { const o = {}; for (const k in a) o[k] = lerp(a[k], b[k], t); return o; };
// Blend in gait space, then warp the stride to the real ground speed. Because cadence = speed / stride,
// the feet always cover exactly the distance the body does.
export function gaitAt(speed, { careful = 0, combat = 0, style = PLAIN, size = 1 } = {}) {
  let g = mix(GAITS.walk, GAITS.run, smooth(1.8, 2.9, speed)); if (careful) g = mix(g, GAITS.careful, careful); if (combat) g = mix(g, GAITS.combat, combat * (1 - smooth(2.4, 3.6, speed)));
  const ratio = speed / g.speed, cap = careful > .5 ? 1.0 : 1.45; g.warp = clamp(Math.pow(Math.max(ratio, 1e-3), .6), .35, cap); g.stride *= g.warp * lerp(style.stride, 1, combat) * Math.sqrt(size); g.arm *= style.arm; g.lean += style.lean * (1 - combat); g.cadence = speed / Math.max(g.stride, .12); g.duty += .10 * smooth(1.8, 2.9, speed) * clamp(1 - ratio) * (1 - careful); g.drop = -.08 * Math.max(0, g.warp - 1); return g;
}
// How far the standing knee is bent, in radians, from heel strike (0) to toe-off (1): it gives a little to take the weight, straightens as
// the body passes over it, and folds again as the heel comes up. Measured from ordinary walking; the pelvis is carried at the height this needs.
const KNEE = [[0, .12], [.2, .30], [.5, .16], [.68, .12], [.85, .28], [1, .66]];
export function stanceKnee(u) { let i = 1; while (i < KNEE.length - 1 && u > KNEE[i][0]) i++; const [a, x] = KNEE[i - 1], [b, y] = KNEE[i]; return lerp(x, y, smooth(a, b, u)); }
// Share of the weight a standing foot carries: taken over from the other leg, and handed on again.
export const load = u => smooth(-.02, .2, u) * (1 - smooth(.78, 1.02, u));
export class Gait {
  constructor() { this.phase = 0; this.g = gaitAt(0); }
  // One shared phase for every gait: left heel strikes at 0, right at 0.5. Blending can never scissor the legs.
  update(dt, speed, ctx) { this.g = gaitAt(speed, ctx); this.phase = (this.phase + this.g.cadence * dt) % 1; return this.g; }
  foot(i) { const p = (this.phase + i * .5) % 1, d = this.g.duty; return p < d ? { stance: true, u: p / d } : { stance: false, u: (p - d) / (1 - d) }; }
}

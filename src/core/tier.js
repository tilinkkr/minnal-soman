// How much the device can carry, decided once before anything is loaded: 0 high, 1 medium, 2 low.
// Weak devices then never download the big textures at all, which is where most of the memory goes.
export const tier = { i: 0, lite: false, small: false, touch: false, gpu: '' };
export function detect(gl, saved) {
  const ex = gl.getExtension('WEBGL_debug_renderer_info'), gpu = tier.gpu = ex ? String(gl.getParameter(ex.UNMASKED_RENDERER_WEBGL)) : '', mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8, touch = matchMedia('(pointer:coarse)').matches;
  let i = 0; if (touch || /Intel|Iris|Mali|Adreno|PowerVR|Apple GPU/i.test(gpu)) i = 1;
  if (mem <= 4 || cores <= 4 || /SwiftShader|Basic Render|HD Graphics|UHD Graphics|Mali-(4|T|G3|G5)|Adreno \(TM\) [2-5]\d\d|PowerVR (SGX|Rogue G)/i.test(gpu)) i = 2;
  const q = new URLSearchParams(location.search).get('q'); if (q !== null && q !== '') i = +q; else if (saved >= 0) i = saved; try { if (+sessionStorage.low) i = 2; } catch { } // the graphics chip gave up once in this visit: come back in the lightest form
  tier.i = Math.max(0, Math.min(2, i | 0)); tier.lite = tier.i === 2; tier.touch = touch;
  tier.small = touch && tier.i > 0 || tier.lite; // a phone's screen cannot show the 1k scans, and they are 26 MB to fetch against 2
  return tier.i;
}
// Watches frame TIME, not the average rate: a game that jumps between 10 and 40 ms feels worse than a steady 30.
export class Governor {
  // share: how many of the frames must be late before something gives. One heavy frame in three is enough to feel uneven on a phone.
  constructor(budget = 27, share = .65) { this.share = share; this.n = 48; this.a = new Float32Array(this.n); this.s = new Float32Array(this.n); this.i = 0; this.budget = budget; this.rest = 1.5; this.p50 = this.p95 = 0; }
  // Returns true when too many of the last 48 frames missed the budget.
  add(ms) { if (ms > 220) return false; if (this.rest > 0) { this.rest -= ms / 1000; return false; } this.a[this.i++] = ms; if (this.i < this.n) return false; this.i = 0; this.s.set(this.a); this.s.sort(); this.p50 = this.s[this.n >> 1]; this.p95 = this.s[this.n * .95 | 0]; const slow = this.s[this.n * (1 - this.share) | 0] > this.budget; if (slow) this.rest = 1; return slow; }
}
// Frames arrive unevenly even when the game is fast enough (16, 33, 16 ms). Moving by each raw step shows as a judder when running, so the
// steps are evened out. What is smoothed away is owed and paid back, so the clock never drifts.
export class Pace {
  constructor() { this.avg = 1 / 60; this.owed = 0; }
  step(raw) { if (raw > .12) { this.owed = 0; return raw; } this.avg += (raw - this.avg) * (Math.abs(raw - this.avg) > .03 ? .5 : .12); this.owed += raw - this.avg; const pay = Math.max(-.15 * this.avg, Math.min(.15 * this.avg, this.owed * .1)); this.owed -= pay; if (Math.abs(this.owed) > .06) { const r = this.owed; this.owed = 0; return Math.max(.001, this.avg + pay + r); } return this.avg + pay; }
}

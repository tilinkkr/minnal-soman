// How much the device can carry, decided once before anything is loaded: 0 high, 1 medium, 2 low. `i` sets what is loaded and how finely things are
// modelled, and stays. `start` is the level the picture begins at; that one may change while playing. rich: a desktop card with plenty to spare.
export const tier = { i: 0, start: 0, lite: false, small: false, touch: false, rich: false, tight: false, gpu: '' };
// Each level: px is the millions of pixels the world is drawn on, from min to max, and good is where it already looks sharp, so below it 30 frames a second are accepted rather than
// fewer pixels. out: the most the last pass draws, at the screen's own size. ao: slices and steps of contact shade. haze: share of the width fog is worked out on.
// Every level keeps shadows, contact shade, fog and smooth edges; they only get coarser. That is what makes a place look solid.
export const LEVELS = {
  0: { px: 2.6, min: 1.3, good: 2, max: 4.2, out: 5, shadow: 2048, radius: 3, ao: [2, 5], samples: 4, haze: 1, fog: 10, beam: 11, lamps: 4 },
  rich: { px: 3.7, min: 2, good: 2.8, max: 8.3, out: 8.3, shadow: 4096, radius: 4.5, ao: [3, 6], fog: 14, beam: 14 },
  phone: { px: 1.1, min: .5, good: .6, max: 2.2, out: 2.2, shadow: 1536, radius: 2.6, ao: [2, 3], samples: 2, haze: .5, fog: 8, beam: 8 }, // high, on a phone
  1: { px: .8, min: .45, good: .5, max: 1.7, out: 1.8, shadow: 1536, radius: 2.6, ao: [1, 3], samples: 2, haze: .5, fog: 6, beam: 7, lamps: 3 },
  2: { px: .55, min: .33, good: .42, max: .95, out: 1.1, shadow: 1024, radius: 1.6, ao: [1, 2], samples: 2, haze: .5, fog: 4, beam: 5, lamps: 2 },
};
export const level = i => i ? LEVELS[i] : tier.tight ? { ...LEVELS[0], ...LEVELS.phone, max: 1.5, out: 1.8 } : { ...LEVELS[0], ...tier.rich ? LEVELS.rich : tier.touch ? LEVELS.phone : {} };
// Which level suits a device. Little memory alone does not make a picture coarse any more: packed textures need a quarter of it. The graphics chip decides.
export function judge({ gpu = '', mem = 8, cores = 8, touch = false }) {
  if (mem <= 2 || /SwiftShader|llvmpipe|Basic Render|Mali-(4|T|G3|G5[127]|G68)|Adreno \(TM\) ([2-5]\d\d|6[1-4]\d)|PowerVR (SGX|Rogue G|B-Series)/i.test(gpu)) return { i: 2, start: 2 };
  if (touch) return { i: 1, start: mem >= 8 && /Adreno \(TM\) (7[3-9]\d|8\d\d)|Immortalis|Mali-G(71[05]|72\d)|Apple GPU/i.test(gpu) ? 0 : 1 };
  if (/Intel|Iris|HD Graphics|Adreno|Mali|PowerVR/i.test(gpu) && !/Arc/.test(gpu)) { const i = mem <= 4 || cores <= 4 || /Intel.*\bU?HD Graphics/i.test(gpu) ? 2 : 1; /* measured: 1.1 million triangles a frame against 0.73, and the eye finds no difference */ return { i, start: i }; }
  return { i: 0, start: 0, rich: /RTX|Radeon RX [5-9]\d{3}|Apple M\d+ (Pro|Max|Ultra)/i.test(gpu) };
}
export function detect(gl, saved) {
  const ex = gl.getExtension('WEBGL_debug_renderer_info'), gpu = tier.gpu = ex ? String(gl.getParameter(ex.UNMASKED_RENDERER_WEBGL)) : '', touch = tier.touch = matchMedia('(pointer:coarse)').matches;
  const j = judge({ gpu, touch, mem: navigator.deviceMemory || 8, cores: navigator.hardwareConcurrency || 8 }), set = i => { j.start = i; j.i = touch ? Math.max(1, i) : i; }; // a phone never needs desktop models: the screen cannot show the difference
  const q = new URLSearchParams(location.search).get('q'); if (q !== null && q !== '') { j.i = j.start = Math.max(0, Math.min(2, q | 0)); } else if (saved >= 0) set(Math.min(2, saved)); try { if (+sessionStorage.low) j.i = j.start = 2; else if (touch && !q && Date.now() - localStorage.soman_closed < 2592e6) j.i = j.start = 2; } catch { } // the graphics chip gave up once in this visit, or the phone closed the game in the last month (see watch): come back in the lightest form
  Object.assign(tier, { i: j.i, start: j.start, rich: !!j.rich, lite: j.i === 2, small: j.i > 0, tight: touch && !(navigator.deviceMemory > 4) }); // tight: a phone with little memory, or one that does not say (every iPhone): what is not seen is not loaded
  return tier.start;
}
// A phone that runs out of memory closes the page without telling it. So while somebody plays there is a mark, taken away whenever the page goes to the background or is
// left in the usual way. Finding one at the start means that the game was closed in the middle.
export function watch() {
  if (!matchMedia('(pointer:coarse)').matches) return; let L; try { L = localStorage; if (L.soman_playing) { L.soman_closed = Date.now(); delete L.soman_playing; } } catch { return; }
  const on = () => { try { if (document.hidden) delete L.soman_playing; else L.soman_playing = 1; } catch { } }; on(); document.addEventListener('visibilitychange', on); addEventListener('pageshow', on); addEventListener('pagehide', () => { try { delete L.soman_playing; } catch { } });
}
// Fits the number of pixels to what the device manages, while playing, both ways. It watches frame TIME, not the average rate: a game that jumps
// between 10 and 40 ms feels worse than a steady 30. Each answer is a new px, or 'less' when pixels no longer help and a whole level has to go.
// Fixed buffers, so it costs the same however long the game runs.
export class Governor {
  // share: how many of the frames must be late before something gives.
  constructor(share = .5) { this.share = share; this.n = 48; this.a = new Float32Array(this.n); this.s = new Float32Array(this.n); this.i = 0; this.p50 = this.p95 = 0; this.reset(); }
  reset() { this.i = 0; this.rest = 1.5; this.ok = 0; this.cap = Infinity; this.hold = 0; this.up = false; this.from = null; this.stuck = false; }
  // ms: this frame. px: pixels now. L: the level.
  add(ms, px, L) {
    if (ms > 220) return 0; this.hold = Math.max(0, this.hold - ms / 1000); if (!this.hold) this.cap = Infinity; if (this.rest > 0) { this.rest -= ms / 1000; return 0; }
    this.a[this.i++] = ms; if (this.i < this.n) return 0; this.i = 0; this.s.set(this.a); this.s.sort(); this.p50 = this.s[this.n >> 1]; this.p95 = this.s[this.n * .95 | 0]; const at = this.s[this.n * (1 - this.share) | 0];
    // Fewer pixels were tried. If the frames came no faster, the pixels were not what took the time (or the phone is held at 30 to save its battery): give them back.
    if (this.from) { const { px: was, t } = this.from; if (at > t * .94) { if (px < was * (t < 36 ? .8 : .6)) { this.from = null; this.stuck = true; this.stuckAt = t; this.rest = .5; if (t < 36) return was; } } else this.from = null; }
    if (this.stuck && at > this.stuckAt * 1.25) this.stuck = false;
    const late = at > (px > L.good * 1.01 ? 20.5 : 36);
    if (late) { this.ok = 0; if (this.up) { this.cap = px * .96; this.hold = 90; this.up = false; } if (this.stuck) return at > 36 ? 'less' : 0; this.rest = .4; if (px <= L.min * 1.01) return 'less'; this.from ??= { px, t: at }; return Math.max(L.min, px * (at > 30 ? .76 : .86)); }
    if (this.p95 > 19.5) { this.ok = 0; return 0; } this.stuck = false; if (++this.ok < 5) return 0; this.ok = 3; const to = Math.min(L.max, px * 1.12); if (to > this.cap || to < px * 1.02) return 0; this.up = true; this.rest = .3; return to;
  }
}
// Frames arrive unevenly even when the game is fast enough (16, 33, 16 ms). Moving by each raw step shows as a judder when running, so the
// steps are evened out. What is smoothed away is owed and paid back, so the clock never drifts.
export class Pace {
  constructor() { this.avg = 1 / 60; this.owed = 0; }
  step(raw) { if (raw > .12) { this.owed = 0; return raw; } this.avg += (raw - this.avg) * (Math.abs(raw - this.avg) > .03 ? .5 : .12); this.owed += raw - this.avg; const pay = Math.max(-.15 * this.avg, Math.min(.15 * this.avg, this.owed * .1)); this.owed -= pay; if (Math.abs(this.owed) > .06) { const r = this.owed; this.owed = 0; return Math.max(.001, this.avg + pay + r); } return this.avg + pay; }
}

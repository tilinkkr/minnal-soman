// Every engine and horn in the game, worked out from the machine itself instead of recorded, so there is nothing to download.
// An engine is a row of small explosions: how many cylinders, how many turns between them, how uneven they are. Each one is a push of gas
// that runs down the exhaust pipe, bounces at the open end and comes out through the silencer; the metal around it ticks and knocks.
// Pure arithmetic, no browser needed: it runs in a worker (engine-worker.js) and in the tests.
export const RATE = 22050;
// str: strokes. cyl: cylinders. idle/max: turns a minute. at: the speeds that are worked out in full; the game blends between them.
// pipe: exhaust length in metres. back: how strongly it rings. mute: where the silencer cuts, Hz. rise: length of a push, s.
// uneven: cylinder to cylinder. skip: weak beats at idle. gas: hiss in each push. knock: diesel rattle. tick: valves and chain. body: [Hz, sharpness, amount] of what rings along.
export const ENGINES = {
  auto: { str: 2, cyl: 1, idle: 1350, max: 5600, at: [1350, 2400, 3900, 5400], pipe: .62, back: .62, mute: 2600, rise: .0011, uneven: .10, skip: .30, gas: .55, knock: 0, tick: .30, body: [[240, 4, .8], [620, 5, .9], [1450, 6, .5]] },
  scooter: { str: 2, cyl: 1, idle: 1250, max: 5200, at: [1250, 2300, 3700, 5000], pipe: .74, back: .55, mute: 1900, rise: .0013, uneven: .09, skip: .26, gas: .42, knock: 0, tick: .22, body: [[190, 4, .8], [470, 5, .8], [1150, 6, .4]] },
  bullet: { str: 4, cyl: 1, idle: 820, max: 4300, at: [820, 1500, 2600, 4100], pipe: 1.25, back: .58, mute: 1250, rise: .0030, uneven: .07, skip: .05, gas: .30, knock: 0, tick: .34, body: [[84, 3, 1.3], [165, 4, .9], [410, 5, .35]] },
  car: { str: 4, cyl: 4, idle: 780, max: 4300, at: [780, 1500, 2700, 4200], pipe: 2.6, back: .42, mute: 900, rise: .0026, uneven: .16, skip: .03, gas: .24, knock: .05, tick: .46, body: [[95, 3, .9], [210, 4, .6], [520, 5, .3]] },
  hatch: { str: 4, cyl: 3, idle: 900, max: 5600, at: [900, 1900, 3400, 5300], pipe: 2.1, back: .46, mute: 1300, rise: .0020, uneven: .09, skip: .02, gas: .26, knock: 0, tick: .30, body: [[125, 3, .8], [300, 4, .6], [840, 5, .35]] },
  jeep: { str: 4, cyl: 4, idle: 760, max: 3700, at: [760, 1400, 2400, 3600], pipe: 2.2, back: .48, mute: 1000, rise: .0027, uneven: .13, skip: .02, gas: .30, knock: .62, tick: .30, body: [[88, 3, 1], [190, 4, .7], [430, 5, .4]] },
  goods: { str: 4, cyl: 2, idle: 820, max: 3500, at: [820, 1450, 2300, 3400], pipe: 1.6, back: .52, mute: 1200, rise: .0026, uneven: .12, skip: .02, gas: .34, knock: .75, tick: .28, body: [[105, 3, 1], [230, 4, .8], [560, 5, .45]] },
  lorry: { str: 4, cyl: 6, idle: 560, max: 2500, at: [560, 1000, 1650, 2400], pipe: 3.3, back: .50, mute: 820, rise: .0036, uneven: .14, skip: 0, gas: .36, knock: .58, tick: .18, body: [[62, 3, 1.2], [128, 4, .9], [310, 5, .5]] },
  bus: { str: 4, cyl: 6, idle: 600, max: 2600, at: [600, 1050, 1700, 2500], pipe: 3.8, back: .46, mute: 760, rise: .0034, uneven: .12, skip: 0, gas: .32, knock: .50, tick: .20, body: [[70, 3, 1.1], [142, 4, .9], [355, 5, .5]] },
};
const TAU = Math.PI * 2, seeded = s => () => ((s = s * 16807 % 2147483647) - 1) / 2147483646, bell = R => (R() + R() + R() + R() - 2) * 1.1;
// Filters run over the loop twice and keep the second lap, so the end meets the start without a click.
const twice = (x, f) => { const n = x.length, y = new Float32Array(n); for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) y[i] = f(x[i]); return y; };
const ring = (hz, q, sr) => { const w = TAU * hz / sr, a = Math.sin(w) / (2 * q), b0 = a / (1 + a), a1 = -2 * Math.cos(w) / (1 + a), a2 = (1 - a) / (1 + a); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
const low = (hz, sr) => { const k = 1 - Math.exp(-TAU * hz / sr); let y = 0; return x => y += (x - y) * k; }, high = (hz, sr) => { const f = low(hz, sr); return x => x - f(x); };
const level = (x, to, top = 1e9) => { let e = 0; for (const v of x) e += v * v; const k = to / Math.sqrt(e / x.length || 1); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k / top) * top; return x; };
// One seamless loop of an engine held at one speed.
export function engineLoop(kind, rpm, sr = RATE) {
  const S = ENGINES[kind], R = seeded(kind.length * 7919 + rpm), turn = (S.str === 4 ? 120 : 60) / rpm, slow = Math.max(0, 1 - (rpm / S.idle - 1) / 1.5), n = Math.ceil((slow > .5 ? 2.4 : 1.3) / turn), N = Math.round(n * turn * sr), cyc = N / n;
  const gas = new Float32Array(N), metal = new Float32Array(N), hiss = new Float32Array(N), put = (b, at, len, f) => { const i0 = Math.round(at); for (let i = 0; i < len; i++) b[((i0 + i) % N + N) % N] += f(i / sr); };
  const own = Array.from({ length: S.cyl }, () => 1 + bell(R) * S.uneven), rise = Math.min(S.rise, turn / S.cyl * .16), L = Math.min(rise * 9, turn * .9) * sr | 0;
  for (let k = 0; k < n; k++) for (let c = 0; c < S.cyl; c++) {
    const weak = R() < S.skip * (.15 + .85 * slow) ? .25 + R() * .3 : 1, at = (k + c / S.cyl + bell(R) * .006 * (1 + slow)) * cyc, a = own[c] * weak * (1 + bell(R) * .07);
    put(gas, at, L, t => { const u = t / rise, w = u * 6; return a * (u * Math.exp(1 - u) + .30 * w * Math.exp(1 - w) - .32 * (u / 3) * Math.exp(1 - u / 3)); }); // the valve cracks open, the rest follows, and the pipe sucks back
    put(hiss, at, L, t => a * S.gas * (R() * 2 - 1) * Math.exp(-t / rise / 2.2));
    if (S.knock) { const f = 1500 + R() * 500, g = 2700 + R() * 700, h = a * S.knock * (.75 + R() * .5); put(metal, at - .0004 * sr, .008 * sr | 0, t => h * (Math.sin(TAU * f * t) * Math.exp(-t / .0016) + .6 * Math.sin(TAU * g * t) * Math.exp(-t / .0010) + .25 * (R() * 2 - 1) * Math.exp(-t / .0006))); }
    for (let j = 0; j < 2; j++) { const f = 3300 + R() * 1500, h = S.tick * .28 * (.5 + R() * .7); put(metal, at + cyc * (.31 + .37 * j) / Math.max(1, S.cyl * .5), .004 * sr | 0, t => h * Math.sin(TAU * f * t) * Math.exp(-t / .0008)); }
  }
  { const h = twice(hiss, (() => { const a = low(1100, sr), b = low(1500, sr); return x => b(a(x)); })()); for (let i = 0; i < N; i++) gas[i] += h[i] * .9; }
  // The pipe: what comes back from the open end is turned over and has lost its edge.
  const D = Math.max(2, Math.round(2 * S.pipe / 480 * sr)), line = new Float32Array(D), soft = low(1700, sr); let p = 0; const pipe = twice(gas, x => { const y = x - S.back * soft(line[p]); line[p] = y; p = (p + 1) % D; return y; });
  // What reaches the air is the change of flow, not the flow: the pipe's mouth gives the crack, the metal around it the boom.
  const out = twice(pipe, (() => { const a = low(S.mute * 1.6, sr), b = low(S.mute * 3, sr), h = high(45, sr); let was = 0; return x => { const y = (x - was) * sr / 2600; was = x; return h(b(a(y + x * .10))); }; })()); for (const [hz, q, k] of S.body) { const y = twice(pipe, ring(hz, q, sr)); for (let i = 0; i < N; i++) out[i] += y[i] * k * .14; }
  level(out, 1); const m = twice(metal, low(5200, sr)); for (let i = 0; i < N; i++) out[i] += m[i] * 1.6; return level(out, .17, .8);
}
// Horns. f: the notes sounding together. seq: notes one after the other, [Hz, start, length]. edge: how brassy. sag: how far the note falls as the air runs out.
export const HORNS = {
  auto: { seq: [[262, 0, .17], [214, .21, .26]], edge: .74, form: 950, sag: .10, air: .10 }, // the rubber bulb
  scooter: { seq: [[455, 0, .30]], edge: .86, form: 2300, sag: 0, buzz: 50 }, bullet: { seq: [[372, 0, .38]], edge: .84, form: 1900, sag: 0 },
  car: { seq: [[332, 0, .46], [418, .012, .45]], edge: .82, form: 1700, sag: 0 }, hatch: { seq: [[415, 0, .32], [512, .01, .31]], edge: .80, form: 2200, sag: 0 },
  jeep: { seq: [[318, 0, .46], [395, .012, .45]], edge: .84, form: 1600, sag: 0 }, goods: { seq: [[352, 0, .40]], edge: .85, form: 1700, sag: 0 },
  bus: { seq: [[277, 0, .95], [349, .03, .92], [185, .05, .90]], edge: .88, form: 1300, sag: .012, air: .05 },
  lorry: { seq: [[311, 0, .17], [392, .17, .17], [466, .34, .17], [392, .51, .17], [523, .68, .52], [262, .68, .52]], edge: .88, form: 1500, sag: .010, air: .05 }, // pressure horn, one trumpet for each note
  cycle: null,
};
export function hornSound(kind, sr = RATE) {
  const R = seeded(kind.length * 104729 + 3), H = HORNS[kind];
  if (!H) { const N = sr * 1.5 | 0, o = new Float32Array(N); for (const [t0, n] of [[0, 9], [.34, 10]]) for (let i = 0; i < n; i++) { const s = (t0 + i * .027) * sr | 0, a = .5 + .5 * R(); for (const [f, k, d] of [[2210, 1, .30], [2238, .7, .26], [4790, .5, .14], [7350, .25, .07]]) for (let j = 0; j + s < N && j < d * 4 * sr; j++) o[s + j] += a * k * Math.sin(TAU * f * j / sr) * Math.exp(-j / sr / d) * .2; } return level(o, .11, .8); } // a thumb bell: two gongs, a little apart, struck by a spinning hammer
  const N = (Math.max(...H.seq.map(q => q[1] + q[2])) + .12) * sr | 0, o = new Float32Array(N);
  for (const [f0, t0, d] of H.seq) { const s = t0 * sr | 0, n = (d + .07) * sr | 0, K = Math.min(26, sr * .45 / f0 | 0); let ph = R(); for (let j = 0; j < n && s + j < N; j++) { const t = j / sr, env = Math.min(1, t / .018) * (t > d ? Math.exp(-(t - d) / .016) : 1), f = f0 * (1 - .05 * Math.exp(-t / .014) - H.sag * (t / d) ** 2) * (1 + .002 * Math.sin(t * 39)); ph += f / sr; let y = 0, a = 1; for (let k = 1; k <= K; k++) { const F = f * k; y += a * (.25 + Math.exp(-(((F - H.form) / (H.form * .6)) ** 2))) * Math.sin(TAU * ph * k + k * k * .7); a *= H.edge; } if (H.buzz) y *= .72 + .28 * Math.sign(Math.sin(TAU * H.buzz * 2 * t)); if (H.air) y += (R() * 2 - 1) * H.air * 3; o[s + j] += y * env; } }
  return level(o, .16, .8);
}

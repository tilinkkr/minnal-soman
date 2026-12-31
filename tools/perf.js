// const P = await import('/tools/perf.js'); await P.sweep()   measures one tier across the four heaviest places
import * as D from '/tools/dev.js';
export async function sweep(shots = '') { const l = await D.ready(); if (typeof l !== 'number') return l; const o = { load: l, tier: G.qi, size: G.R.renderer.domElement.width + 'x' + G.R.renderer.domElement.height }; for (const s of ['town', 'bout1', 'walk', 'follow']) { G.fsm.go(s); await __sim(1, 1 / 30, false); await __sim(.1, 1 / 30); if (shots) await __shot(shots + s); o[s] = await D.bench(36); } o.errs = D.errs; return o; }

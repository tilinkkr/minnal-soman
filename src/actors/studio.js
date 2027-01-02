// Hands people to the background threads and brings back their tapes. No thread, an old browser or an error: null, and the game sculpts the person itself.
import { tier } from '../core/tier.js'; import { far } from '../core/far.js';
let pool = [], jobs = [], busy = new Map(), n = 0, dead = typeof Worker === 'undefined';
const size = () => Math.max(1, Math.min(tier.touch ? 2 : 3, (navigator.hardwareConcurrency || 4) - 1));
function hire() { const w = new Worker(new URL('./sculptor.js', import.meta.url), { type: 'module' }); w.job = null; w.onmessage = ({ data }) => { const j = busy.get(data.id); if (data.err) console.warn('sculptor', j?.key, data.err); end(w, data.tape || null); }; w.onerror = e => { console.warn('sculptor', e.message); dead = true; for (const q of pool) end(q, null, true); pool = []; for (const j of jobs) j.done(null); jobs = []; }; pool.push(w); return w; }
function end(w, tape, stop) { const j = w.job; w.job = null; if (j) { clearTimeout(j.clock); busy.delete(j.id); j.done(tape); } if (stop) w.terminate(); else next(w); }
function next(w) { const j = jobs.shift(); if (!j) { if (tier.tight) setTimeout(() => { if (!w.job && pool.includes(w)) { pool = pool.filter(q => q !== w); w.terminate(); } }, 1500); return; } w.job = j; busy.set(j.id, j); j.clock = setTimeout(() => { pool = pool.filter(q => q !== w); end(w, null, true); if (jobs.length && !dead) next(hire()); }, 45000); w.postMessage({ id: j.id, kind: j.kind, key: j.key, t: { ...tier }, net: [far.lost, far.got], base: new URL(import.meta.env.BASE_URL, document.baseURI).href }); }
// soon: before the others that are waiting.
export function ahead(kind, key, soon = false) { if (dead) return Promise.resolve(null); return new Promise(done => { const j = { id: ++n, kind, key, done }; soon ? jobs.unshift(j) : jobs.push(j); try { const w = pool.find(q => !q.job) || (pool.length < size() ? hire() : null); if (w) next(w); } catch (e) { console.warn('sculptor', e); dead = true; done(null); } }); }
// The threads are let go when nobody waits, for the memory they hold.
export function rest() { if (busy.size || jobs.length) return; for (const w of pool) w.terminate(); pool = []; }

// Plays the village missions of chapter one (src/story/early.js) from start to end. In the page: (await import('/tools/storybot.js')).story('home').
// watch: let the scenes run instead of skipping them. bad: play badly, to see that a mission can be lost.
import { to } from '/tools/bots2.js';
const K = (c, o) => o ? G.in.keys.add(c) : G.in.keys.delete(c), clear = () => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'ShiftLeft'].forEach(k => K(k, 0));
export async function story(id, { watch = false, max = 260, wall = 60000, shot, bad = false } = {}) {
  const M = G.mission, log = [], t0 = performance.now(); let s = 0, last = '', d = 0; if (G.fsm.name !== id) { G.fsm.go(id, 'retry'); await __sim(1 / 30, 1 / 30, false); }
  while (G.fsm.name === id && s < max && performance.now() - t0 < wall) { const dt = M.cutting ? (watch ? .25 : .1) : 1 / 20; clear(); const q = M.step, h = G.hero, k = M.cutting ? 'cut' : q?.k || '-'; if (k !== last) { log.push(k + '@' + s.toFixed(0)); last = k; }
    if (document.querySelector('#fail.on, .on#fail')) return { id, end: 'lost', s: +s.toFixed(0), log: log.join(' ') };
    if (M.cutting) { if (!watch) G.in.hit.add('Enter'); } else if (k === 'use') { const [x, z] = q.at; if (Math.hypot(h.pos.x - x, h.pos.z - z) > q.r * .8) to(x, z, false); else K('KeyE', 1); } else if (k === 'go') to(q.at[0], q.at[1], false);
    else if (k === 'goat') { const p = q.p, n = Math.hypot(h.pos.x - p.x, h.pos.z - p.z); if (q.run ?? true ? n > .5 : n > 3.5) { to(p.x, p.z, !!q.run); } if (M.pr) G.in.hit.add('KeyE'); }
    else if (k === 'beat') { if (bad ? Math.random() < .1 : q.ok()) G.in.hit.add('KeyE'); } else if (k === 'tug') { if (!bad) { if (q.heave()) K('KeyE', 1); else if ((d += dt) > .17) { d = 0; G.in.hit.add('KeyE'); } } }
    if (shot) await shot(id, k, s); await __sim(dt, 1 / 30, false); s += dt; }
  clear(); return { id, end: G.fsm.name === id ? 'NOT finished' : 'then ' + G.fsm.name, s: +s.toFixed(0), log: log.join(' ') }; }

// Dev helper: plays the story with a bot at the keys and lays the frames out on one labelled sheet.
// const F = await import('/tools/film.js'); await F.film('wake', { name, every, max, until })
import { ready } from '/tools/lineup.js';
const K = (I, code, on) => { on ? I.keys.add(code) : I.keys.delete(code); };
// Keyboard only: pick W A S D from where the camera happens to look, exactly as a player would. The view is never touched.
const steer = (G, dx, dz) => { const I = G.in, l = Math.hypot(dx, dz) || 1, y = I.yaw, my = (Math.sin(y) * dx + Math.cos(y) * dz) / l, mx = (-Math.cos(y) * dx + Math.sin(y) * dz) / l; K(I, 'KeyW', my > .38); K(I, 'KeyS', my < -.38); K(I, 'KeyD', mx > .38); K(I, 'KeyA', mx < -.38); };
const still = G => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) K(G.in, k, false); };
export const bots = {
  home(G, t) { const I = G.in, h = G.hero, g = G.goal; still(G); if (G.ctl !== true || !g) return; const dx = g[0] - h.pos.x, dz = g[1] - h.pos.z, prompt = document.querySelector('#prompt')?.classList.contains('on'); if (prompt) { if (!G._e || t - G._e > .5) { I.hit.add('KeyE'); G._e = t; } return; } steer(G, dx, dz); },
  ride(G) { const I = G.in, r = G.ride; K(I, 'KeyW', r.z < 40); let want = 0, near = 1e9; for (const o of r.obs || []) { const dz = r.z - (o.z ?? 0); if (dz > 0 && dz < 24 && dz < near && !o.done) { near = dz; const n = o.n ?? 0; want = Math.abs(r.n - n) < 1.15 ? (n > 0 ? n - 1.35 : n + 1.35) : r.n; } } K(I, 'KeyA', false); K(I, 'KeyD', false); if (Math.abs(want - r.n) > .2) K(I, want > r.n ? G._rk || 'KeyD' : G._rk ? 'KeyD' : 'KeyA', true); },
  fight(G, t) { const I = G.in, F = G.fight; if (window.GOD) F.hp = 6; for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) K(I, k, false); const f = F.focus; if (!f) return; const c = f.c || f.ch || f, dx = c.pos.x - G.hero.pos.x, dz = c.pos.z - G.hero.pos.z, d = Math.hypot(dx, dz); if (F.live().some(q => (q.c || q).atk && (q.c || q).atk.t > .1) && Math.random() < .25) I.hit.add('KeyF'); else if (d > 1.25) steer(G, dx, dz); else if (Math.random() < .12) I.hit.add('KeyE'); },
  lucky(G) { const w = document.querySelector('#warn'); if (w?.classList.contains('on')) { if (/F/.test(w.textContent)) G.in.hit.add('KeyF'); else G.in.hit.add('KeyE'); } },
  walk(G) { const I = G.in, g = G.goal, h = G.hero; if (g && G.ctl) steer(G, g[0] - h.pos.x, g[1] - h.pos.z); else still(G); },
};
export async function film(scene, { name = 'f_' + scene, every = 2, max = 60, cols = 5, bot = { home: 'home', ride: 'ride', leap: 'ride', brawl: 'fight', lucky: 'lucky', walk: 'walk' }, stay = 1, W = 384 } = {}) {
  await ready(); G.lockQ = true; G.setQuality(1); if (scene && G.fsm.name !== scene) G.fsm.go(scene); const H = W * 9 / 16 | 0, shots = [], errs = [], seen = []; let t = 0; const src = G.R.renderer.domElement;
  const oe = e => errs.push(String(e.error?.stack || e.reason?.stack || e.message || e.reason)); addEventListener('error', oe); addEventListener('unhandledrejection', oe);
  while (t < max) {
    const n = Math.round(every * 10); for (let i = 0; i < n; i++) { const b = bots[bot[G.fsm.name]]; b?.(G, t); try { await __sim(.1, 1 / 30, false); } catch (e) { errs.push(String(e.stack).slice(0, 500)); t = 1e9; } t += .1; if (t > 1e8) break; for (const c of G.cast) if (c.on && !Number.isFinite(c.pos.x + c.pos.y + c.pos.z)) { errs.push('NaN ' + c.key); t = 1e9; } if (seen.at(-1) !== G.fsm.name) seen.push(G.fsm.name); }
    G.refl.render(); G.R.render(); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(src, 0, 0, W, H); x.fillStyle = '#000a'; x.fillRect(0, 0, W, 15); x.fillStyle = '#fff'; x.font = '11px sans-serif'; x.fillText(`${t.toFixed(1)}s ${G.fsm.name} ${G.step && G.fsm.name === 'home' ? G.step : ''} ${G.dir.line?.id || ''} ${G.fight.on ? 'hp' + G.fight.hp : ''}`, 4, 11); shots.push(c); if (t > 1e8 || (stay && scene && !seen.slice(-1)[0].startsWith(scene) && seen.length > 1)) break;
  }
  const rows = Math.ceil(shots.length / cols), S = document.createElement('canvas'); S.width = cols * W; S.height = rows * H; const x = S.getContext('2d'); shots.forEach((c, i) => x.drawImage(c, (i % cols) * W, (i / cols | 0) * H)); const b = await new Promise(r => S.toBlob(r, 'image/jpeg', .85)); await fetch('/__capture?name=' + name, { method: 'POST', body: b }); removeEventListener('error', oe); removeEventListener('unhandledrejection', oe); return { t, seen, errs: [...new Set(errs)].slice(0, 4), end: G.fsm.name, step: G.step };
}
export const go = (scene, o) => { window.FD = null; film(scene, o).then(r => window.FD = r, e => window.FD = String(e.stack)); };

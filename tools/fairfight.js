// Dev helper: can an ordinary player win the brawl? No cheats, no drawing. react = seconds from the glow to pressing F.
// const T = await import('/tools/fairfight.js'); await T.trials({ n: 6, react: .25, miss: .15 })
import { bots } from '/tools/film.js';
import { ready } from '/tools/lineup.js';
export async function trials({ n = 6, react = .25, miss = .15, max = 90 } = {}) {
  await ready(); window.GOD = 0; const out = []; const I = G.in;
  for (let k = 0; k < n; k++) {
    G.fsm.go('walk'); await __sim(.1, 1 / 30, false); G.fsm.go('brawl'); let t = 0, seen = null, plan = 0, won = null, tap = 0;
    while (t < max && won === null) {
      const F = G.fight, h = G.hero, f = F.focus; for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) I.keys.delete(c);
      const w = F.on && F.live().find(q => q.c.atk && !q.c.atk.hit); if (w && w.c.atk !== seen) { seen = w.c.atk; plan = Math.random() < miss ? 1e9 : t + react + Math.random() * .08; }
      if (w && t >= plan) { I.hit.add('KeyF'); plan = 1e9; } else if (!w && f && F.on) { const dx = f.pos.x - h.pos.x, dz = f.pos.z - h.pos.z, d = Math.hypot(dx, dz); if (d > 2.4) { const y = I.yaw, my = (Math.sin(y) * dx + Math.cos(y) * dz) / d, mx = (-Math.cos(y) * dx + Math.sin(y) * dz) / d; if (my > .38) I.keys.add('KeyW'); if (my < -.38) I.keys.add('KeyS'); if (mx > .38) I.keys.add('KeyD'); if (mx < -.38) I.keys.add('KeyA'); } else if (t - tap > .28) { tap = t; I.hit.add('KeyE'); } }
      await __sim(1 / 30, 1 / 30, false); t += 1 / 30; if (G.fsm.name === 'lucky') won = true; else if (G.fight.hp <= 0) won = false;
    }
    out.push({ won, t: +t.toFixed(0), hp: G.fight.hp, ...G.fight.stat });
  }
  return out;
}

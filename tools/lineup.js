// Dev helper, run in the page: await (await import('/tools/lineup.js')).lineup()
export const ready = () => new Promise(r => { const i = setInterval(() => { if (window.G?.loadMs) { clearInterval(i); r(); } }, 150); });
export async function lineup(tag = 't') {
  await ready(); G.lockQ = true; G.setQuality(0); G.dir.stop(); G.fsm.pending = null; for (const e of document.querySelectorAll('.on')) if (e.id !== 'c') e.classList.remove('on');
  const L = [G.home, G.suit, G.amma, G.meera, G.unni, G.shaji, G.rag, G.vasu, G.ga, G.gb, G.con];
  L.forEach((c, i) => { c.on = true; c.show(true); c.over = null; c.look = null; c.mood.smile = .3; c.place(-1 + (i % 6) * .85 - (i > 5 ? -.4 : 0), 0, 36 - (i > 5 ? 1.4 : 0), Math.PI); }); G.hero = G.home; await __sim(1.5);
  await __look([1.2, 1.55, 31.6], [1.2, 1, 36], 50, tag + '_all');
  for (const c of L) { const others = L.filter(q => q !== c); others.forEach(q => q.show(false)); c.show(true); const p = c.pos; await __look([p.x + .28, 1.62, p.z - .85], [p.x, 1.60, p.z], 30, tag + '_' + c.key); others.forEach(q => q.show(true)); }
  G.home.setHand(1, o => G.home.root.localToWorld(o.set(-.05, 1.35, .38)), true); G.rag.setHand(1, o => G.rag.root.localToWorld(o.set(-.05, 1.35, .38)), true); await __sim(1);
  for (const c of [G.home, G.rag]) { L.forEach(q => q.show(q === c)); const f = c.fist(1); await __look([f.x + .1, f.y + .22, f.z - .55], [f.x, f.y - .02, f.z], 34, tag + '_hand_' + c.key); }
}

// മിന്നൽ പോയിന്റ്: how play turns into points. Missions pay through Tasks.win, as they always have. Anything that can be played again and
// again (football, cricket, chess, carrom) pays through award(): the full amount for its first three results in a day, a third after that.
//   G.points?.award({ id: 'football', pay: 60, name: 'കണ്ടം ഫുട്ബോൾ', k: .5 })   k: 1 for a win, less for a draw or a loss
export const FULL = 3, LATER = .34;
// What one result is worth. n: how many were already paid today.
export const worth = (pay, k, n) => { const v = Math.max(0, pay) * Math.min(1, Math.max(0, k)) * (n < FULL ? 1 : LATER); return v > 0 ? Math.max(5, Math.round(v / 5) * 5) : 0; };
export const today = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export class Points {
  constructor(G) { this.G = G; }
  get total() { return this.G.save.d.points; }
  award({ id, pay, name = '', k = 1 }) { const S = this.G.save, g = S.d.games, t = today(); if (!/^[a-z]{2,16}$/.test(id) || !Number.isFinite(pay) || !Number.isFinite(k)) return 0; if (g.day !== t) { g.day = t; g.n = {}; } const n = worth(pay, k, g.n[id] || 0); if (!n) return 0; g.n[id] = (g.n[id] || 0) + 1; S.earn(n); this.G.ui.reward(n, name); return n; }
}

// One store for everything the player keeps: story nodes reached, Minnal points, upgrades, finished tasks, settings.
// Nothing is written to the device until the player says yes. Until then (or after a no) it all lives in memory.
import { GRAPH, WAS, furthest } from '../story/graph.js'; import { KINDS, HIRE_MAX } from '../game/fleet.js'; import { cleanGoods, LIFT } from '../game/goods.js';
const KEY = 'minnalsoman.save', VER = 2;
const blank = () => ({ v: VER, seen: {}, at: null, points: 0, earned: 0, up: { soman: {}, raghavan: {} }, done: {}, part: {}, went: {}, like: {}, own: {}, hire: {}, best: {}, fav: '', suit: {}, worn: { soman: 'amma', raghavan: 'smith' }, boost: {}, home: {}, paint: {}, games: { day: 0, n: {} }, set: { mute: false, quality: -1 } });
const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, num = (x, m = 1e6) => Number.isFinite(x) ? Math.min(m, Math.max(0, Math.floor(x))) : 0;
// A save can be old, half-written or edited by hand, so every field is checked on the way in.
export function clean(d) { const o = blank(); d = obj(d); for (const n in obj(d.seen)) { const k = WAS[n] || n; if (GRAPH[k]) o.seen[k] = 1; } const at = WAS[d.at] || d.at; o.at = GRAPH[at] ? at : furthest(o.seen); o.points = num(d.points); o.earned = Math.max(num(d.earned), o.points); for (const w of ['soman', 'raghavan']) for (const k in obj(obj(d.up)[w])) if (/^[a-z]{2,12}$/.test(k)) o.up[w][k] = num(d.up[w][k], 5); for (const k in obj(d.done)) if (/^\w{2,24}$/.test(k)) o.done[k] = num(d.done[k], 999); for (const k in obj(d.part)) if (/^\w{2,24}$/.test(k)) o.part[k] = num(d.part[k], 20); for (const k in obj(d.went)) if (/^[a-z]{2,16}$/.test(k)) o.went[k] = 1; for (const k of ['kurian', 'nadu']) if (Number.isFinite(obj(d.like)[k])) o.like[k] = Math.max(-9, Math.min(9, Math.round(d.like[k]))); for (const k of KINDS) { if (obj(d.own)[k]) o.own[k] = 1; else { const h = num(obj(d.hire)[k], HIRE_MAX); if (h) o.hire[k] = h; } const b = obj(d.best)[k]; if (b > 1 && b < 999) o.best[k] = b; } o.fav = o.own[d.fav] ? d.fav : ''; cleanGoods(d, o, obj, num); o.games.day = num(obj(d.games).day, 1e8); for (const k in obj(obj(d.games).n)) if (/^[a-z]{2,16}$/.test(k)) o.games.n[k] = num(d.games.n[k], 999); o.set.mute = !!obj(d.set).mute; const q = obj(d.set).quality; o.set.quality = [0, 1, 2].includes(q) ? q : -1; return o; }
export class Save {
  constructor(store) { this.store = store; this.allowed = null; this.d = blank(); this.subs = []; let raw = null; try { raw = store?.getItem(KEY); const old = store?.getItem('minnalsoman.scene'); if (!raw && old && GRAPH[WAS[old] || old]) raw = JSON.stringify({ seen: { [old]: 1 }, at: old }); if (raw) { this.d = clean(JSON.parse(raw)); this.allowed = true; } } catch { this.d = blank(); this.allowed = raw ? true : null; } }
  get asked() { return this.allowed !== null; }
  allow(yes) { this.allowed = yes; try { if (yes) this.write(); else { this.store?.removeItem(KEY); this.store?.removeItem('minnalsoman.scene'); } } catch { this.allowed = false; } }
  write() { if (!this.allowed) return; try { this.store.setItem(KEY, JSON.stringify(this.d)); } catch { } }
  on(f) { this.subs.push(f); f(this.d, 0); }
  tell(gain = 0) { this.write(); for (const f of this.subs) f(this.d, gain); }
  reach(n) { if (!GRAPH[n]) return; this.d.seen[n] = 1; this.d.at = n; this.tell(); }
  earn(n) { this.d.points += n; this.d.earned += n; this.tell(n); }
  spend(n) { if (this.d.points < n) return false; this.d.points -= n; this.tell(-n); return true; }
  level(who, k) { return this.d.up[who][k] || 0; }
  // What a power is worth right now: its level, and more while a snack lasts.
  might(who, k) { return this.level(who, k) + (this.d.boost[k] > 0 ? LIFT : 0); }
  raise(who, k) { this.d.up[who][k] = this.level(who, k) + 1; this.tell(); }
  finish(t) { this.d.done[t] = (this.d.done[t] || 0) + 1; this.tell(); return this.d.done[t]; }
  // How far a long mission has come: the parts behind him. 0 when it starts afresh.
  part(t) { return this.d.part[t] || 0; }
  mark(t, n) { if (n) this.d.part[t] = n; else delete this.d.part[t]; this.tell(); }
  visit(k) { if (this.d.went[k]) return false; this.d.went[k] = 1; this.tell(); return true; }
  // Who likes Soman, and who does not.
  like(k, n) { this.d.like[k] = Math.max(-9, Math.min(9, (this.d.like[k] || 0) + n)); this.tell(); }
  setting(k, v) { this.d.set[k] = v; this.tell(); }
  reset() { const s = this.d.set; this.d = blank(); this.d.set = s; this.tell(); }
}

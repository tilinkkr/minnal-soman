// What the garage has, what it costs, and who may drive what. Plain facts and rules, no graphics, so the tests read them too.
export const FREE = ['cycle', 'scooter']; // these are for everybody, so nobody is ever without wheels
// kind: [price, price for one hire]. Seven machines stand in the seven bays in this order.
export const PRICE = { auto: [150, 20], goods: [200, 25], bullet: [220, 30], hatch: [260, 35], car: [320, 40], lorry: [360, 45], jeep: [400, 50] };
export const KINDS = Object.keys(PRICE), HIRE = 600, HIRE_MAX = 3600; // seconds of driving in one hire, and the most that can be saved up
export const owns = (d, k) => !!d.own[k], hired = (d, k) => d.hire[k] || 0;
// busy: a mission is running, and a mission lends whatever it needs.
export const may = (d, k, busy) => busy || FREE.includes(k) || owns(d, k) || hired(d, k) > 0;
export function buy(S, k) { const p = PRICE[k]; if (!p || owns(S.d, k) || !S.spend(p[0])) return false; S.d.own[k] = 1; S.d.fav = k; delete S.d.hire[k]; S.tell(); return true; }
export function hire(S, k) { const p = PRICE[k]; if (!p || owns(S.d, k) || hired(S.d, k) + HIRE > HIRE_MAX || !S.spend(p[1])) return false; S.d.hire[k] = hired(S.d, k) + HIRE; S.tell(); return true; }
// Time runs only while the hired machine is being driven. Returns true at the moment it runs out.
export function use(S, k, dt) { const h = S.d.hire; if (!h[k]) return false; h[k] -= dt; if (h[k] > 0) return false; delete h[k]; S.write(); return true; }

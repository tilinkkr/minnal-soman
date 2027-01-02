// നാട്: the open country round Nellikkavu. Everything here is plain numbers and needs no graphics, so the ground, the map, the traffic,
// the missions and the tests all read the same facts. x grows to the east, z grows to the south, so the north of the map is -z.
import { clamp, fbm, lerp, smooth } from '../core/util.js'; import { PEAKS, SUMMIT, peakAt, raise, stands } from './peaks.js'; export { PEAKS, SUMMIT, peakAt };
const roadX = z => 2.4 * Math.sin(z * .055) * smooth(60, 20, Math.abs(z)), riverZ = x => -66 + 5 * Math.sin(Math.max(0, Math.abs(x) - 26) * .045) * Math.sign(x);
export const WORLD = { x: 300, z: 236 };
// CORE: the old village and town, shaped by terrain.js alone. HOLE: where the detailed old ground mesh is drawn; outside it the country's own mesh takes over.
export const CORE = { x0: -66, x1: 66, z0: -176, z1: 44 }, HOLE = { x0: -92, x1: 92, z0: -196, z1: 64 };
export const inHole = (x, z) => x > HOLE.x0 && x < HOLE.x1 && z > HOLE.z0 && z < HOLE.z1;

// The panchayats. ax: the way the road runs through the place. (u, v): metres along the road and across it, from the middle. h: height of its ground.
export const PLACES = [
  { id: 'nellikkavu', name: 'നെല്ലിക്കാവ്', en: 'Nellikkavu', x: 0, z: -70, color: '#d9a441', home: 1, about: 'സോമന്റെ നാട്' },
  { id: 'karimbana', name: 'കരിമ്പനക്കുന്ന്', en: 'Karimbanakkunnu', x: 195, z: -150, ax: 'x', h: 10, color: '#6fae5a', about: 'തേയിലക്കുന്ന്, കാവൽഗോപുരം' },
  { id: 'vellippadam', name: 'വെള്ളിപ്പാടം', en: 'Vellippadam', x: 225, z: 25, ax: 'z', h: 1.2, color: '#c8c24e', about: 'നെൽപ്പാടം, പമ്പ് ഹൗസ്' },
  { id: 'chembaka', name: 'ചെമ്പകത്തറ', en: 'Chembakathara', x: 0, z: 180, ax: 'x', h: 6, color: '#d0705a', about: 'ആഴ്ചച്ചന്ത, വാട്ടർ ടാങ്ക്' },
  { id: 'deepakkavu', name: 'ദീപക്കാവ്', en: 'Deepakkavu', x: -215, z: 95, ax: 'z', h: 8, color: '#b07ac0', about: 'കാവ്, ദീപസ്തംഭം, കുളം' },
  { id: 'vanchikkara', name: 'വഞ്ചിക്കര', en: 'Vanchikkara', x: -215, z: -28, ax: 'z', h: 2.2, color: '#57a6c8', about: 'ചീനവല, വള്ളക്കടവ്' },
];
export const VILLAGES = PLACES.filter(p => !p.home), place = id => PLACES.find(p => p.id === id);
export const at = (p, u, v) => p.ax === 'x' ? [p.x + u, p.z + v] : [p.x + v, p.z + u];
const FLAT = { u: 46, v: 37 };
// 0 in the middle of a village's levelled ground, 1 at its edge, more outside.
export const within = (p, x, z) => { const a = Math.abs(x - p.x), b = Math.abs(z - p.z); return p.ax === 'x' ? Math.max(a / FLAT.u, b / FLAT.v) : Math.max(b / FLAT.u, a / FLAT.v); };
// Places to play, each a level piece of ground beside the ring road with its gate towards the road. (x, z): the middle; hx, hz: half its size;
// round: a circle of hx instead of a box; gate: where the map leads to and the gold mark stands. What is built there is in PLAN (gramam.js).
// u runs north to south and v west to east here, so at(p, p.hz, 0) is the middle of the south side.
export const GROUNDS = [
  { id: 'kandam', name: 'കണ്ടം ഫുട്ബോൾ', en: 'Kandam football', x: 146, z: 96, hx: 20, hz: 28, h: 4.4, ax: 'z', gate: [146, 126], color: '#8a6a3c' },
  { id: 'cricket', name: 'ക്രിക്കറ്റ് ഗ്രൗണ്ട്', en: 'Cricket ground', x: -142, z: 114, hx: 34, hz: 34, round: 1, h: 8, ax: 'z', gate: [-142, 150], color: '#7fae4e' },
  { id: 'auditorium', name: 'ഓഡിറ്റോറിയം', en: 'Auditorium: chess, carrom', x: -150, z: -101, hx: 13, hz: 17.5, h: 5.5, ax: 'z', gate: [-150, -121], color: '#c9a25a' },
  { id: 'garage', name: 'ഗാരേജ്', en: 'Garage: rent, buy, test drive', x: 116, z: -104, hx: 18, hz: 14, h: 3.6, ax: 'z', gate: [116, -122], color: '#9aa4a8' },
  { id: 'badminton', name: 'ബാഡ്മിന്റൺ കോർട്ട്', en: 'Badminton court', x: -22, z: 104, hx: 8, hz: 11, h: 3.6, ax: 'x', gate: [-10.6, 104], color: '#b0603c' },
  { id: 'kabaddi', name: 'കബഡി കളം', en: 'Kabaddi court', x: 116, z: -153, hx: 11, hz: 10, h: 5.4, ax: 'z', gate: [116, -140.6], color: '#9a7a4c' },
  { id: 'parambu', name: 'ഉത്സവപ്പറമ്പ്', en: 'Festival ground: balloon shooting', x: 100, z: 193, hx: 9, hz: 7, h: 6.8, ax: 'z', gate: [100, 183.4], color: '#c9813c' },
  { id: 'kadavu', name: 'ചൂണ്ടക്കടവ്', en: 'Fishing jetty', x: -178, z: -84.6, hx: 7, hz: 6, h: 2.2, ax: 'x', gate: [-187.4, -84.6], color: '#6f9a8a' },
];
// How many metres outside a play ground a point is; 0 or less is inside.
export const beyond = (p, x, z) => p.round ? Math.hypot(x - p.x, z - p.z) - p.hx : Math.max(Math.abs(x - p.x) - p.hx, Math.abs(z - p.z) - p.hz);
// Ground let down inside a village: two paddy fields and a temple pond. [place, u0, u1, v0, v1, depth]
export const DIPS = [['vellippadam', -40, -3, 15, 35, .55], ['vellippadam', 1, 40, 15, 35, .55], ['deepakkavu', 24, 38, 18, 31, 1.5]].map(([id, u0, u1, v0, v1, d]) => { const a = at(place(id), u0, v0), b = at(place(id), u1, v1); return { x0: a[0], x1: b[0], z0: a[1], z1: b[1], d, pond: d > 1 }; });

// Roads: [x, z, height]. One ring through every village, and the old village road going south to meet it.
const RING_ = [[62, -122, .12], [80, -122, .3], [105, -126, 3], [135, -138, 7], [163, -150, 10], [195, -150, 10], [225, -150, 10], [239, -135, 8], [240, -114, 5.4], [240, -94, 2.5], [240, -67, 2.4], [240, -40, 2.4], [235, -20, 1.5], [225, -4, 1.2], [225, 25, 1.2], [225, 57, 1.2], [214, 86, 2.6], [188, 118, 5], [150, 148, 6.6], [105, 168, 7], [65, 178, 6.2], [32, 180, 6], [0, 180, 6], [-32, 180, 6], [-70, 178, 7], [-115, 170, 9], [-160, 155, 9], [-198, 144, 8], [-215, 126, 8], [-215, 95, 8], [-215, 63, 8], [-215, 38, 5.4], [-215, 12, 2.4], [-215, -28, 2.2], [-215, -50, 2.4], [-215, -70, 2.4], [-215, -92, 2.4], [-205, -112, 3.2], [-180, -126, 5.2], [-142, -130, 6.4], [-108, -125, 3.2], [-80, -122, .3], [-62, -122, .12]];
const SOUTH_ = [[roadX(38), 38, .02], [roadX(48), 48, .1], [0, 62, .7], [0, 92, 2.7], [0, 130, 4.8], [0, 158, 6], [0, 180, 6]];
// A smooth curve through the points, sampled about every `step` metres: [x, z, height, metres from the start].
function curve(P, step = 3) { const o = []; let L = 0; const put = (x, z, h) => { const q = o.at(-1); if (q) L += Math.hypot(x - q[0], z - q[1]); o.push([x, z, h, L]); };
  for (let i = 0; i < P.length - 1; i++) { const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c, l = Math.hypot(c[0] - b[0], c[1] - b[1]), la = Math.hypot(b[0] - a[0], b[1] - a[1]) || l, ld = Math.hypot(d[0] - c[0], d[1] - c[1]) || l, n = Math.max(1, Math.round(l / step));
    const m0 = k => (c[k] - a[k]) / (la + l) * l, m1 = k => (d[k] - b[k]) / (l + ld) * l;
    for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t, f = k => (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0(k) + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1(k); put(f(0), f(1), f(2)); } }
  put(...P.at(-1)); return o; }
export const RING = curve(RING_), SOUTH = curve(SOUTH_), HALF = 3.5;
// Every road piece is filed under the map squares it comes near, so "how far is the road" looks at a few pieces, not at all of them.
const SQ = 24, REACH = 21, file = new Map();
for (const R of [RING, SOUTH]) for (let i = 1; i < R.length; i++) { const a = R[i - 1], b = R[i], s = [a[0], a[1], a[2], b[0] - a[0], b[1] - a[1], b[2] - a[2]]; for (let X = Math.floor((Math.min(a[0], b[0]) - REACH) / SQ); X <= Math.floor((Math.max(a[0], b[0]) + REACH) / SQ); X++) for (let Z = Math.floor((Math.min(a[1], b[1]) - REACH) / SQ); Z <= Math.floor((Math.max(a[1], b[1]) + REACH) / SQ); Z++) { const k = X * 1000 + Z; file.has(k) ? file.get(k).push(s) : file.set(k, [s]); } }
const hit = { d: 99, h: 0, x: 0, z: 0 };
export function road(x, z) { hit.d = 99; const l = file.get(Math.floor(x / SQ) * 1000 + Math.floor(z / SQ)); if (l) for (const s of l) { const t = clamp(((x - s[0]) * s[3] + (z - s[1]) * s[4]) / (s[3] * s[3] + s[4] * s[4] || 1)), X = s[0] + s[3] * t, Z = s[1] + s[4] * t, d = Math.hypot(x - X, z - Z); if (d < hit.d) { hit.d = d; hit.h = s[2] + s[5] * t; hit.x = X; hit.z = Z; } } return hit; }

// Bridges of the ring over the river.
export const DECKS = [240, -215].map(x => ({ x, z: riverZ(x), hw: 4.3, hl: 13.5, y: 2.4 }));
export const deck = (x, z) => { for (const d of DECKS) if (Math.abs(x - d.x) < d.hw && Math.abs(z - d.z) < d.hl) return d; return null; };

// Takes the height the old hills would have here and gives back the height of the open country. The river is cut afterwards, in terrain.js.
export function shape(x, z, y) { const out = Math.max(CORE.x0 - x, x - CORE.x1, CORE.z0 - z, z - CORE.z1); if (out <= 0) return y; const w = smooth(0, 14, out);
  y = lerp(y, 2.5 + 11 * fbm(x * .013 + 9, z * .013 + 4, 2, 3), smooth(26, 84, out) * .88); y = lerp(y, 1.4, smooth(44, 13, Math.abs(z - riverZ(x))) * smooth(20, 60, out)); y += 17 * smooth(24, -16, Math.min(WORLD.x - Math.abs(x), WORLD.z - Math.abs(z)));
  const r = road(x, z); if (r.d < REACH) y = lerp(y, r.h, smooth(20, 7.5, r.d) * smooth(0, 3, out)); // the road cuts through the old hills from the first metre
  for (const p of VILLAGES) { const k = within(p, x, z); if (k < 1.5) y = lerp(y, p.h, smooth(1.5, 1.02, k)); } for (const p of GROUNDS) { const k = beyond(p, x, z), c = Math.max(1.5, Math.min(12, r.d - 3.5)); if (k < c) y = lerp(y, p.h, smooth(c, .5, k)); } for (const d of DIPS) { const m = Math.min(x - d.x0, d.x1 - x, z - d.z0, d.z1 - z); if (m > 0) y -= d.d * smooth(0, 2.2, m); } return raise(x, z, y); }

// ---- where one may go. Outside the old ground: anywhere but the river and the edge of the world. Three lanes lead out through the old hills.
const WET = 10.4, LANES = [[42, -122, 96, -124, 6.6], [-42, -122, -96, -123, 6.6], [roadX(36), 34, 0, 62, 4.6], [0, 60, 0, 70, 5]];
const free = (x, z) => Math.abs(x) <= WORLD.x - 4 && Math.abs(z) <= WORLD.z - 4 && !inHole(x, z) && Math.abs(z - riverZ(x)) >= WET && climbs(x, z);
// On the two hills: the path, the top and the gentle slopes. A rock face stops him like a wall, and a drop holds him back.
const climbs = (x, z) => { const p = peakAt(x, z); return !p || stands(p, x, z, (X, Z) => raise(X, Z, p.base)); };
const lane = (l, x, z) => { const t = clamp(((x - l[0]) * (l[2] - l[0]) + (z - l[1]) * (l[3] - l[1])) / ((l[2] - l[0]) ** 2 + (l[3] - l[1]) ** 2)); return [l[0] + (l[2] - l[0]) * t, l[1] + (l[3] - l[1]) * t]; };
export function holds(x, z) { if (free(x, z)) return true; const d = deck(x, z); if (d && Math.abs(x - d.x) <= d.hw - .55) return true; for (const l of LANES) { const q = lane(l, x, z); if (Math.hypot(x - q[0], z - q[1]) <= l[4]) return true; } return false; }
// The nearest allowed point, for somebody who has just stepped over an edge.
export function nearest(x, z) { let b = null, m = 1e9; const offer = (X, Z) => { const d = (X - x) ** 2 + (Z - z) ** 2; if (d < m && holds(X, Z)) { m = d; b = [X, Z]; } }; for (const l of LANES) { const q = lane(l, x, z), d = Math.hypot(x - q[0], z - q[1]) || 1, k = Math.min(1, (l[4] - .01) / d); offer(q[0] + (x - q[0]) * k, q[1] + (z - q[1]) * k); }
  const X = clamp(x, -WORLD.x + 4.01, WORLD.x - 4.01), Z = clamp(z, -WORLD.z + 4.01, WORLD.z - 4.01), e = .01; offer(X, Z); if (inHole(X, Z)) { offer(HOLE.x0 - e, Z); offer(HOLE.x1 + e, Z); offer(X, HOLE.z0 - e); offer(X, HOLE.z1 + e); } for (const s of [-1, 1]) offer(X, riverZ(X) + s * (WET + e)); for (const d of DECKS) offer(clamp(X, d.x - d.hw + .56, d.x + d.hw - .56), clamp(Z, d.z - d.hl + e, d.z + d.hl - e)); if (peakAt(x, z)) for (const r of [.04, .1, .25, .6, 1.5, 3.5, 8]) { if (b) break; for (let i = 0; i < 16; i++) offer(x + Math.cos(i * .3927) * r, z + Math.sin(i * .3927) * r); } return b; }

// Which panchayat is this? The nearest middle, with the town and the old village counted as one long place.
export function panchayat(x, z) { let b = PLACES[0], m = Math.hypot(Math.max(0, Math.abs(x) - 40), Math.max(0, -140 - z, z - 20)) * 1.05; for (const p of VILLAGES) { const d = Math.hypot(x - p.x, z - p.z); if (d < m) { m = d; b = p; } } return b; }

// ---- the way there. Shortest path along the roads, for the gold line on the map.
const NODE = [], EDGE = []; const node = (x, z) => { const i = NODE.findIndex(n => Math.hypot(n[0] - x, n[1] - z) < 1.2); if (i >= 0) return i; NODE.push([x, z]); EDGE.push([]); return NODE.length - 1; }, join = P => { for (let i = 1; i < P.length; i++) { const a = node(...P[i - 1]), b = node(...P[i]), d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (a !== b) { EDGE[a].push([b, d]); EDGE[b].push([a, d]); } } };
{ const thin = (R, keep = []) => R.filter((p, i) => i % 4 === 0 || i === R.length - 1 || keep.some(k => Math.hypot(k[0] - p[0], k[1] - p[1]) < .01)).map(p => [p[0], p[1]]); join(thin(RING, [[0, 180]])); join(thin(SOUTH)); const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); join(line([62, -122], [0, -122], 6)); join(line([0, -122], [-62, -122], 6)); join(line([0, -152], [0, -122], 3)); join([...line([0, -122], [0, -48], 8), ...Array.from({ length: 15 }, (_, i) => [roadX(-42 + i * 5.7), -42 + i * 5.7]), [roadX(38), 38]]); }
// Both ends first step onto the nearest point of the nearest road, so the line never runs past a place and comes back.
const onto = (x, z) => { let b = null; EDGE.forEach((l, i) => { for (const [j] of l) { if (j < i) continue; const p = NODE[i], q = NODE[j], dx = q[0] - p[0], dz = q[1] - p[1], t = clamp(((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz || 1)), X = p[0] + dx * t, Z = p[1] + dz * t, d = Math.hypot(x - X, z - Z); if (!b || d < b.d) b = { d, i, j, p: [X, Z] }; } }); return b; };
export function way(x0, z0, x1, z1) { const A = onto(x0, z0), B = onto(x1, z1), far = (n, p) => Math.hypot(NODE[n][0] - p[0], NODE[n][1] - p[1]), ends = [[x0, z0], A.p]; /* past the road, on the last leg over open ground */ if (Math.hypot(x1 - x0, z1 - z0) < B.d + 12) return [[x0, z0], [x1, z1]]; if (A.i === B.i && A.j === B.j) return [...ends, B.p, [x1, z1]];
  const D = NODE.map(() => 1e9), from = [], open = new Set([B.i, B.j]); D[B.i] = far(B.i, B.p); D[B.j] = far(B.j, B.p); while (open.size) { let i = -1; for (const k of open) if (i < 0 || D[k] < D[i]) i = k; open.delete(i); for (const [j, d] of EDGE[i]) if (D[i] + d < D[j]) { D[j] = D[i] + d; from[j] = i; open.add(j); } }
  const e = D[A.i] + far(A.i, A.p) < D[A.j] + far(A.j, A.p) ? A.i : A.j; for (let i = e; i !== undefined; i = from[i]) ends.push(NODE[i]); ends.push(B.p, [x1, z1]); return ends; }
// The side of the road a vehicle keeps to: k = +1 goes with the ring (clockwise on the map, on its left side), -1 against it. i0, i1: ring samples.
export const RJ = RING.findIndex(p => Math.hypot(p[0], p[1] - 180) < .01);
export function side(i0, i1, off = 1.9) { const o = [], s = Math.sign(i1 - i0); for (let i = i0; i !== i1 + s; i += s) { const a = RING[clamp(i - 1, 0, RING.length - 1)], b = RING[clamp(i + 1, 0, RING.length - 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l * s, dz = (b[1] - a[1]) / l * s; o.push([RING[i][0] + dz * off, RING[i][1] - dx * off]); } return o; }

// What Minnal points buy besides vehicles and powers, and the rules for buying it. Plain facts, no graphics, so the save and the tests read them too.
// Nothing here is ever needed to finish a mission.
// Suits in the order of SUITS (actors/suits.js). The first of each man is his own and costs nothing.
export const SUIT_IDS = { soman: ['amma', 'festival', 'forged', 'storm', 'legend'], raghavan: ['smith', 'burnt', 'chain', 'ember', 'thunder'] }, SUIT_PRICE = [0, 120, 250, 400, 650];
// Snacks: a power one of the wardrobe's kinds, two levels up, for some seconds of play.
export const LIFT = 2, BOOST_MAX = 900;
export const FOOD = [
  { id: 'tea', name: 'ചൂടുചായ', en: 'Hot tea', say: 'വേഗത്തിൽ ഓടാം · 3 മിനിറ്റ്', note: 'Run faster for 3 minutes', cost: 10, boost: { speed: 180 } },
  { id: 'vada', name: 'പരിപ്പുവട', en: 'Parippu vada', say: 'ഇടിക്ക് ശക്തി കൂടും · 3 മിനിറ്റ്', note: 'Hit harder for 3 minutes', cost: 15, boost: { power: 180 } },
  { id: 'pori', name: 'പഴംപൊരി', en: 'Banana fritters', say: 'രണ്ട് ഹൃദയം കൂടുതൽ · 5 മിനിറ്റ്', note: 'Two more hearts in a fight for 5 minutes', cost: 15, boost: { shield: 300 } },
  { id: 'soda', name: 'ഗോലി സോഡ', en: 'Goli soda', say: 'മിന്നൽ വേഗം നിറയും · 3 മിനിറ്റ്', note: 'Lightning is ready sooner for 3 minutes', cost: 15, boost: { bolt: 180 } },
  { id: 'meal', name: 'ബിരിയാണി', en: 'Biriyani', say: 'എല്ലാ ശക്തിയും കൂടും · 5 മിനിറ്റ്', note: 'All four for 5 minutes', cost: 45, boost: { speed: 300, power: 300, shield: 300, bolt: 300 } },
];
// Things for Amma's yard. They stay. Where each one stands is in world/yard.js.
export const HOME = [
  { id: 'kolam', name: 'പൂക്കളം', en: 'Flower carpet', say: 'മുറ്റത്ത് ഒരു ഓണപ്പൂക്കളം', note: 'A carpet of petals in the yard', cost: 40 },
  { id: 'pots', name: 'പൂച്ചട്ടികൾ', en: 'Flower pots', say: 'മതിലിനരികെ പൂക്കൾ നിരക്കും', note: 'A row of flowers along the wall', cost: 70 },
  { id: 'lights', name: 'മാല ബൾബ്', en: 'Coloured lights', say: 'പൂമുഖത്ത് മിന്നുന്ന വിളക്കുകൾ', note: 'Blinking lights along the veranda', cost: 100 },
  { id: 'swing', name: 'ഊഞ്ഞാൽ', en: 'Swing', say: 'ഓണക്കാലത്തെ പോലെ ഒരു ഊഞ്ഞാൽ', note: 'A wooden swing in the yard', cost: 150 },
  { id: 'pond', name: 'താമരക്കുളം', en: 'Lotus pond', say: 'ചെറിയ കുളം, നിറയെ താമര', note: 'A small stone pond with lotus', cost: 220 },
  { id: 'gold', name: 'സ്വർണമിന്നൽ', en: 'Golden bolt', say: 'നെല്ലിക്കാവിന്റെ വീരന് ഒരു സ്മാരകം', note: 'A golden monument for the hero', cost: 500 },
];
// Fireworks burn once. rockets: how many go up; fountains: how many burn on the ground; chain: a string of crackers; sec: how long it lasts.
export const FIRE = [
  { id: 'flower', name: 'പൂത്തിരി', en: 'Fountains', say: 'നിലത്ത് സ്വർണപ്പൂക്കൾ', note: 'Golden fountains on the ground', cost: 10, rockets: 0, fountains: 3, sec: 7 },
  { id: 'chain', name: 'മാലപ്പടക്കം', en: 'String of crackers', say: 'പട പട പട!', note: 'A long red string of crackers', cost: 15, rockets: 0, fountains: 0, chain: 1, sec: 7 },
  { id: 'rocket', name: 'വാണം', en: 'Rockets', say: 'ആറെണ്ണം ആകാശത്തേക്ക്', note: 'Six rockets', cost: 25, rockets: 6, fountains: 0, sec: 9 },
  { id: 'pooram', name: 'പൂരം വെടിക്കെട്ട്', en: 'Pooram show', say: 'നാട് മുഴുവൻ കാണും', note: 'The whole show, rockets and all', cost: 70, rockets: 22, fountains: 4, chain: 1, sec: 16 },
];
// Paint for a vehicle that is his. from: the colour the maker gave it. The first is the maker's own and is free.
export const PAINT = 40, COLOURS = [['', 'പഴയ നിറം', 'As it came', ''], ['red', 'ചുവപ്പ്', 'Red', '#a8141a'], ['orange', 'ഓറഞ്ച്', 'Orange', '#d9600f'], ['yellow', 'മഞ്ഞ', 'Yellow', '#e0aa12'], ['green', 'പച്ച', 'Green', '#1c7a3c'], ['blue', 'നീല', 'Blue', '#14489c'], ['purple', 'വയലറ്റ്', 'Violet', '#5a2390'], ['pink', 'റോസ്', 'Pink', '#c93a72'], ['gold', 'സ്വർണം', 'Gold', '#b8862a']];

export const suitPrice = (who, i) => SUIT_IDS[who]?.[i] ? SUIT_PRICE[i] : undefined;
export const hasSuit = (d, who, i) => i === 0 || !!d.suit[SUIT_IDS[who]?.[i]];
export const worn = (d, who) => { const i = SUIT_IDS[who].indexOf(d.worn[who]); return i > 0 && hasSuit(d, who, i) ? i : 0; };
export function putOn(S, who, i) { if (!SUIT_IDS[who]?.[i] || !hasSuit(S.d, who, i)) return false; S.d.worn[who] = SUIT_IDS[who][i]; S.tell(); return true; }
export function buySuit(S, who, i) { const p = suitPrice(who, i); if (!p || hasSuit(S.d, who, i) || !S.spend(p)) return false; S.d.suit[SUIT_IDS[who][i]] = 1; return putOn(S, who, i); }
const find = (L, id) => L.find(q => q.id === id);
// Full already: another one of these would be money thrown away.
export const full = (d, f) => Object.entries(f.boost).every(([k, s]) => (d.boost[k] || 0) + s > BOOST_MAX);
export function eat(S, id) { const f = find(FOOD, id); if (!f || full(S.d, f) || !S.spend(f.cost)) return false; for (const k in f.boost) S.d.boost[k] = Math.min(BOOST_MAX, (S.d.boost[k] || 0) + f.boost[k]); S.tell(); return true; }
// Time runs only while he plays. Returns the powers that have just run out.
export function digest(S, dt) { const b = S.d.boost, gone = []; for (const k in b) if ((b[k] -= dt) <= 0) { delete b[k]; gone.push(k); } if (gone.length) S.write(); return gone; }
export function furnish(S, id) { const h = find(HOME, id); if (!h || S.d.home[id] || !S.spend(h.cost)) return false; S.d.home[id] = 1; S.tell(); return true; }
export function light(S, id) { const f = find(FIRE, id); return !!f && S.spend(f.cost); }
// c: a colour's name, or '' to bring the old one back for nothing.
export function spray(S, k, c) { if (!S.d.own[k] || !COLOURS.some(q => q[0] === c) || (S.d.paint[k] || '') === c) return false; if (c && !S.spend(PAINT)) return false; if (c) S.d.paint[k] = c; else delete S.d.paint[k]; S.tell(); return true; }
// Anything of these in a saved game that makes no sense is dropped.
export function cleanGoods(d, o, obj, num) { for (const w in SUIT_IDS) { for (const id of SUIT_IDS[w].slice(1)) if (obj(d.suit)[id]) o.suit[id] = 1; o.worn[w] = SUIT_IDS[w].includes(obj(d.worn)[w]) ? d.worn[w] : SUIT_IDS[w][0]; if (!worn(o, w)) o.worn[w] = SUIT_IDS[w][0]; } for (const k of ['speed', 'power', 'shield', 'bolt']) { const s = num(obj(d.boost)[k], BOOST_MAX); if (s) o.boost[k] = s; } for (const h of HOME) if (obj(d.home)[h.id]) o.home[h.id] = 1; for (const k in o.own) if (COLOURS.some(q => q[0] && q[0] === obj(d.paint)[k])) o.paint[k] = d.paint[k]; }

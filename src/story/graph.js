// The story as a graph. A node is a scene; `next` are the scenes it opens. Saving stores the set of nodes reached, so
// "continue" is the furthest open node and the story map can offer any scene already seen. who: whose eyes we use.
export const GRAPH = {
  hook: { ch: 1, who: 'both', name: 'ഇരുട്ടിൽ രണ്ടുപേർ', en: 'Two men in the dark', next: ['wake'] },
  wake: { ch: 1, who: 'soman', name: 'നെല്ലിക്കാവ്', en: 'Morning in Nellikkavu', next: ['home'] },
  home: { ch: 1, who: 'soman', name: 'പ്രേമലേഖനവും ആടും', en: 'The goat and the love letter', next: ['palm'] },
  palm: { ch: 1, who: 'soman', name: 'കുരുത്തോല', en: 'Tender leaves from the palm', next: ['eat'] },
  eat: { ch: 1, who: 'soman', name: 'പ്ലേറ്റിനടിയിലെ കത്ത്', en: 'The letter under the plates', next: ['cousins'] },
  cousins: { ch: 1, who: 'soman', name: 'ഒരിഞ്ച്', en: 'One inch', next: ['ride'] },
  ride: { ch: 1, who: 'soman', name: 'ബ്രേക്കില്ലാ സവാരി', en: 'No brakes', next: ['junction'] },
  junction: { ch: 1, who: 'soman', name: 'കവല', en: 'The junction', next: ['brawl'] },
  brawl: { ch: 1, who: 'soman', name: 'കവലയിലെ അടി', en: 'The brawl', next: ['lucky'] },
  lucky: { ch: 1, who: 'soman', name: 'ഭാഗ്യം', en: 'Lucky', next: ['vadam'] },
  vadam: { ch: 1, who: 'soman', name: 'വടംവലി', en: 'Tug of war', next: ['vallam'] },
  vallam: { ch: 1, who: 'soman', name: 'വള്ളംകളി', en: 'The snake boat race', next: ['walk'] },
  walk: { ch: 1, who: 'soman', name: 'വീട്ടിലേക്ക്', en: 'Walking home', next: ['cliff'] },
  cliff: { ch: 1, who: 'soman', name: 'കറുത്ത കാർ', en: 'The black car', next: ['kunnu'] },
  kunnu: { ch: 2, who: 'soman', name: 'കരിമ്പാറ', en: 'Alone on the hill', next: ['marunnu'] },
  marunnu: { ch: 2, who: 'raghavan', name: 'ലക്ഷ്മിയുടെ മരുന്ന്', en: 'The same hour: Lakshmi\'s medicine', next: ['after'] },
  after: { ch: 2, who: 'soman', name: 'നീല വിരലുകൾ', en: 'Blue fingers', next: ['bus'] },
  bus: { ch: 2, who: 'soman', name: 'മലയിലേക്കുള്ള ബസ്സ്', en: 'The bus to the hills', next: ['brake'] },
  brake: { ch: 2, who: 'soman', name: 'ബ്രേക്ക് പോയ ബസ്സ്', en: 'No brakes, nobody must see', next: ['kokka'] },
  kokka: { ch: 2, who: 'soman', name: 'കൊക്ക', en: 'The ninth bend', next: ['rain'] },
  rain: { ch: 2, who: 'soman', name: 'മഴയുള്ള രാത്രി', en: 'Home in the rain', next: ['town'] },
  town: { ch: 2, who: 'soman', name: 'പട്ടണം', en: 'The town · side missions', next: ['ember'] },
  ember: { ch: 2, who: 'raghavan', name: 'ചുവന്ന വിരലുകൾ', en: 'Red fingers', next: ['forge'] },
  forge: { ch: 2, who: 'raghavan', name: 'രാഘവന്റെ രാത്രി', en: 'Raghavan\'s night', next: ['bridge'] },
  bridge: { ch: 2, who: 'both', name: 'പാലത്തിൽ രണ്ടുപേർ', en: 'Two on the bridge', next: ['duel'] },
  duel: { ch: 2, who: 'soman', name: 'ഒരു മിന്നൽ, രണ്ടു പാതി', en: 'One lightning, two halves', next: ['scar'] },
  scar: { ch: 2, who: 'soman', name: 'അമ്മയുടെ പാട്', en: 'Amma\'s scar', next: [] },
};
// Scenes that had another name in an older save.
export const WAS = { follow: 'kunnu' };
export const ORDER = Object.keys(GRAPH);
// Depth of each node from the start, one breadth-first pass, O(nodes + edges).
export const DEPTH = (() => { const d = { hook: 0 }, q = ['hook']; for (let i = 0; i < q.length; i++) for (const n of GRAPH[q[i]].next) if (!(n in d)) { d[n] = d[q[i]] + 1; q.push(n); } return d; })();
export const furthest = seen => ORDER.reduce((b, n) => seen[n] && (b === null || DEPTH[n] > DEPTH[b]) ? n : b, null);

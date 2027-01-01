// Sculpting a person takes a third of a second on a laptop and a second on a phone, and the game stands still meanwhile. So a background thread
// (sculptor.js) builds the same person first and keeps what every slow step gave: that is a tape. The game then builds the person with the tape playing,
// and each slow step hands back what is on it. Two kinds of steps: keyed ones (a whole head, a shirt), found by name, and the others, in the order they come.
// Every step carries a sign of what it was asked for. If the sign does not match, the tape stops and the rest is worked out here, as if there were none.
import * as THREE from 'three';
let rec = null, play = null, deep = 0;
// Runs make() and returns [result, tape].
export function record(make) { rec = { key: {}, list: [] }; deep = 0; try { const r = make(); return [r, rec]; } finally { rec = null; } }
export function withTape(t, make) { play = t && { t, i: 0 }; try { return make(); } finally { play = null; } }
// key: a name that is the same in both threads, or null for a step that is found by its place.
export function taped(key, sign, make) {
  if (play) { if (key) { const e = play.t.key[key]; if (e !== undefined) { delete play.t.key[key]; return unpack(e); } } else { const e = play.t.list[play.i]; if (e && e[0] === sign) { play.i++; const v = e[1]; e[1] = null; return unpack(v); } play = null; } return make(); }
  if (!rec || deep) return make();
  deep++; let r; try { r = make(); } finally { deep--; } if (key) rec.key[key] = pack(r); else rec.list.push([sign, pack(r)]); return r;
}
// Shapes as plain arrays. Two shapes that share points still share them after the journey, because both look the array up by identity.
export function pack(x, seen = new Map()) {
  if (x === null || typeof x !== 'object') return typeof x === 'function' ? undefined : x; if (seen.has(x)) return seen.get(x); const put = o => { seen.set(x, o); return o; };
  if (ArrayBuffer.isView(x)) return put(x.slice()); if (Array.isArray(x)) { const o = put([]); for (const v of x) o.push(pack(v, seen)); return o; }
  if (x.isBufferAttribute) { const o = put({ $: 'a', n: x.itemSize, z: x.normalized }); o.a = x.array.slice(); return o; }
  if (x.isBufferGeometry) { const o = put({ $: 'g' }); o.at = pack({ ...x.attributes }, seen); o.ix = pack(x.index, seen); o.mo = pack({ ...x.morphAttributes }, seen); o.rel = x.morphTargetsRelative; o.ud = pack(x.userData, seen); return o; }
  if (x.isTexture || x.isMaterial || x.isObject3D) return undefined; const o = put({}); for (const k in x) { const v = pack(x[k], seen); if (v !== undefined) o[k] = v; } return o;
}
export function unpack(x, seen = new Map()) {
  if (x === null || typeof x !== 'object' || ArrayBuffer.isView(x)) return x; if (seen.has(x)) return seen.get(x); const put = o => { seen.set(x, o); return o; };
  if (Array.isArray(x)) { const o = put([]); for (const v of x) o.push(unpack(v, seen)); return o; }
  if (x.$ === 'a') return put(new THREE.BufferAttribute(x.a, x.n, x.z));
  if (x.$ === 'g') { const g = put(new THREE.BufferGeometry()); for (const k in x.at) g.setAttribute(k, unpack(x.at[k], seen)); if (x.ix) g.setIndex(unpack(x.ix, seen)); for (const k in x.mo) g.morphAttributes[k] = unpack(x.mo[k], seen); g.morphTargetsRelative = x.rel; Object.assign(g.userData, unpack(x.ud, seen)); return g; }
  const o = put({}); for (const k in x) o[k] = unpack(x[k], seen); return o;
}
// The memory blocks of a tape, to hand over instead of copying.
export function blocks(x, out = new Set(), seen = new Set()) { if (x === null || typeof x !== 'object' || seen.has(x)) return out; seen.add(x); if (ArrayBuffer.isView(x)) out.add(x.buffer); else for (const k in x) blocks(x[k], out, seen); return out; }

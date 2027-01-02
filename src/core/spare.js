// Memory. Safari closes a page that holds too much, without a word, and an iPhone counts the graphics chip's share as well (docs/performance.md, tools/memory.mjs).
// Here is what three.js keeps twice and the game does not need twice.
import * as THREE from 'three';
// Every expression of a face is a picture of numbers for the graphics chip. three.js makes one of 32-bit numbers for each shape, so a face with four shapes for four
// distances carries the same one four times, and keeps a copy of each in ordinary memory for good. Here they become 16-bit, equal ones are shared, and the copy goes
// once the chip has it. A texture is looked at (version) just before it is sent: that is the moment for it, when three.js has filled it in.
const made = new Map(), half = new Uint16Array(1), F = THREE.DataUtils.toHalfFloat;
function squeeze(t) {
  t._done = true; const m = t.image, a = m?.data; if (t._type !== THREE.FloatType || !(a instanceof Float32Array)) return;
  const b = new Uint16Array(a.length); let h = 2166136261, k = 5381; for (let i = 0; i < a.length; i++) { const v = a[i]; if (v === 0) continue; const q = b[i] = F(v); h = Math.imul(h ^ q ^ i, 16777619); k = Math.imul(k, 33) + q + i | 0; }
  const key = [m.width, m.height, m.depth, h, k].join(), was = made.get(key)?.deref(); t._type = THREE.HalfFloatType; if (was) { t.source = was; return; } m.data = b; made.set(key, new WeakRef(t.source));
}
const sent = t => { if (t._done && t.image) t.image.data = null; };
export function sparing() {
  const P = THREE.DataArrayTexture.prototype; if (Object.hasOwn(P, 'version')) return;
  Object.defineProperties(P, {
    version: { get() { if (this._v > 0 && !this._done) squeeze(this); return this._v; }, set(v) { this._v = v; } },
    type: { get() { return this._type; }, set(v) { this._type = v; } },
    onUpdate: { get() { return sent; }, set() { } },
  });
}
// A picture that never changes: once it is on the chip only its size is kept.
export const once = t => { t.onUpdate = () => { t.onUpdate = null; const s = t.source, d = s.data; if (t.isCompressedTexture) { for (const m of t.mipmaps) m.data = null; return; } if (!d) return; if (d.data) { d.data = null; return; } s.data = { width: d.width, height: d.height }; if (d.close) d.close(); else if (d.getContext) d.width = d.height = 0; }; return t; };

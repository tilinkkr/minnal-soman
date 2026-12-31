// A fixed pool of real point lights. Every lamp, forge and bolt in the game is a VLight: a place, a colour and a strength.
// Each frame the few that matter most at the camera's subject get a real light. A phone therefore never shades more than
// `n` lamps per pixel, and because the number never changes, no material has to be rebuilt when the scene does.
import * as THREE from 'three'; import { damp } from './util.js';
const all = [], V = new THREE.Vector3();
export class VLight extends THREE.Object3D { constructor(color, intensity = 1, distance = 10, decay = 2) { super(); this.color = new THREE.Color(color); this.intensity = intensity; this.distance = distance; this.decay = decay; this.wp = new THREE.Vector3(); this.score = 0; this.slot = null; all.push(this); } }
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
export class Lamps {
  constructor(scene, n = 4) { this.scene = scene; this.slots = []; this.resize(n); }
  resize(n) { while (this.slots.length > n) { const s = this.slots.pop(); if (s.src) s.src.slot = null; this.scene.remove(s.l); s.l.dispose(); } while (this.slots.length < n) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); this.scene.add(l); this.slots.push({ l, src: null, k: 0 }); } }
  update(dt, focus) { const S = this.slots, n = S.length; // the best n, kept in order by insertion: O(lamps x n)
    const best = this.best ??= []; best.length = 0; for (const v of all) { v.score = 0; if (v.intensity <= .01 || !shown(v)) continue; v.getWorldPosition(v.wp); const d = v.wp.distanceTo(focus); v.score = v.intensity * (v.distance ? Math.max(0, 1 - d / (v.distance * 2.4)) : 1) / (4 + d * d); if (v.score <= 0) continue; if (v.slot) v.score *= 1.25; let i = best.length; while (i > 0 && best[i - 1].score < v.score) i--; if (i < n) { best.splice(i, 0, v); if (best.length > n) best.pop(); } }
    for (const s of S) if (s.src && !best.includes(s.src)) { s.k = damp(s.k, 0, 18, dt); if (s.k < .03 || dt > .2) { s.src.slot = null; s.src = null; s.k = 0; s.l.intensity = 0; } }
    for (const v of best) if (!v.slot) { const s = S.find(q => !q.src); if (s) { s.src = v; v.slot = s; s.k = v.snap || dt > .2 ? 1 : 0; } }
    for (const s of S) { const v = s.src; if (!v) continue; if (best.includes(v)) s.k = v.snap ? 1 : damp(s.k, 1, 14, dt); s.l.position.copy(v.wp); s.l.color.copy(v.color); s.l.distance = v.distance; s.l.decay = v.decay; s.l.intensity = v.intensity * s.k; } }
}

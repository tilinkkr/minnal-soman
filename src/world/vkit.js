// The workshop the vehicles are built in. Three ideas keep ten detailed machines cheap:
// 1. Bodies are cut from drawings: a side, a front and a plan outline in metres, intersected and rounded into one skin.
// 2. Paint is one sheet per vehicle (both sides, nose and tail), projected straight on in the shader, so any shape takes it without UVs.
// 3. Everything bolted on is merged into a single mesh that carries colour, metalness and roughness per vertex.
// +z is forward, +x is the vehicle's left, the origin is on the ground midway between the axles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { polygonise, smax } from '../actors/sculpt.js'; import { coarse } from '../actors/character.js'; import { tier } from '../core/tier.js'; import { M, xf, wind } from './kit.js'; import { rng } from '../core/util.js'; import { NOISE } from '../actors/surface.js';
const PI = Math.PI, H = Math.hypot; export const V3 = (...a) => new THREE.Vector3(...a);

// ---- outlines ----
// Corners are [u, v, radius]; the result is a plain polygon with the corners rounded.
export function rp(pts, n = 5) {
  const out = [], N = pts.length;
  for (let i = 0; i < N; i++) {
    const [x, y, r = 0] = pts[i]; if (!r) { out.push([x, y]); continue; }
    const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N], la = H(a[0] - x, a[1] - y), lb = H(b[0] - x, b[1] - y), ta = Math.min(r, la * .49) / la, tb = Math.min(r, lb * .49) / lb;
    const p = [x + (a[0] - x) * ta, y + (a[1] - y) * ta], q = [x + (b[0] - x) * tb, y + (b[1] - y) * tb];
    for (let k = 0; k <= n; k++) { const t = k / n, s = 1 - t; out.push([s * s * p[0] + 2 * s * t * x + t * t * q[0], s * s * p[1] + 2 * s * t * y + t * t * q[1]]); }
  }
  return out;
}
export const oval = (u, v, a, b = a, n = 24) => Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * 2 * PI) * a, v + Math.sin(i / n * 2 * PI) * b]);
export const box4 = (u0, v0, u1, v1, r = 0) => [[u0, v0, r], [u1, v0, r], [u1, v1, r], [u0, v1, r]];
export const mir = pts => pts.map(([u, v, r]) => [-u, v, r]).reverse();
export const arcPts = (u, v, r, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [u + Math.cos(a) * r, v + Math.sin(a) * r]; });
// Signed distance to an outline, in its own plane.
export function inside(pts) {
  const P = rp(pts, 4), n = P.length, E = new Float64Array(n * 6); for (let i = 0, j = n - 1; i < n; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1]; E.set([P[i][0], P[i][1], P[j][1], ex, ey, 1 / (ex * ex + ey * ey || 1)], i * 6); }
  return (x, y) => {
    let d = 1e9, s = 1;
    for (let i = 0; i < n * 6; i += 6) {
      const py = E[i + 1], ex = E[i + 3], ey = E[i + 4], wx = x - E[i], wy = y - py; let t = (wx * ex + wy * ey) * E[i + 5]; t = t < 0 ? 0 : t > 1 ? 1 : t; const bx = wx - ex * t, by = wy - ey * t, q = bx * bx + by * by;
      if (q < d) d = q; const a = y >= py, b = y < E[i + 2], c = ex * wy > ey * wx; if (a === b && a === c) s = -s;
    }
    return s * Math.sqrt(d);
  };
}
// The body common to three views. Any view may be left out; front may be a plain half width.
export function hull({ side, front, plan, k = .05 }) {
  const a = inside(side), b = typeof front === 'number' ? x => x - front : front && inside([...front, ...mir(front).filter(p => p[0] < -1e-6)]), c = plan && inside([...plan, ...mir(plan).filter(p => p[0] < -1e-6)]);
  return (x, y, z) => { const q = Math.abs(x); let d = a(z, y); if (b) d = smax(d, b(q, y), k); if (c) d = smax(d, c(q, z), k); return d; };
}
// Where a line from outside first meets the body: lets lamps, bars and handles sit exactly on the paint.
export const meet = (f, p, d, far = 4) => { let t = 0; for (let i = 0; i < 90 && t < far; i++) { const k = f(p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t); if (k < .0015) break; t += Math.max(.002, k * .7); } return [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]; };

// ---- solids ----
// Flat pieces remember which view they belong to (face), so their edges and backs take the same paint as their fronts.
export const slab = (pts, x0, x1, holes = [], bevel = .006) => { const s = new THREE.Shape(rp(pts).map(p => new THREE.Vector2(...p))); for (const h of holes) s.holes.push(new THREE.Path(rp(h).map(p => new THREE.Vector2(...p)))); const g = new THREE.ExtrudeGeometry(s, { depth: x1 - x0 - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevel > 0 && !tier.lite ? 2 : 1, bevelOffset: -bevel, curveSegments: 1 }).translate(0, 0, bevel).rotateY(-PI / 2).translate(x1, 0, 0); g.userData.face = [x0 + x1 >= 0 ? 1 : -1, 0, 0]; return g; };
export const plate = (pts, z0, z1, holes = [], bevel = .006) => { const g = slab(pts, 0, z1 - z0, holes, bevel).rotateY(PI / 2).translate(0, 0, z1); g.userData.face = [0, 0, z0 + z1 >= 0 ? 1 : -1]; return g; };
export const bend = (g, fn) => { const p = g.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { fn(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
// A cloth or panel stretched over cross-sections: rows of [x, y, z] points, all the same length.
export function loft(rows, flat) { const P = [], I = [], m = rows[0].length; for (const r of rows) for (const p of r) P.push(...p); for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; I.push(a, a + 1, b, a + 1, b + 1, b); } let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g; }
// A mudguard: a curved strip that follows a wheel from angle a0 to a1 (0 = forward, 90 degrees = up).
export function guard(z, y, r, a0, a1, half, drop = .05, n = 22) { const rows = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, row = []; for (let j = 0; j <= 8; j++) { const b = PI * j / 8, x = Math.cos(b) * half, q = r - drop + Math.pow(Math.sin(b), .6) * drop; row.push([x, y + Math.sin(a) * q, z + Math.cos(a) * q]); } rows.push(row); } return loft(rows); }

// ---- finishes: [metalness, roughness] ----
export const F = { chrome: [1, .2], steel: [.85, .42], worn: [.6, .6], paint: [0, .36], satin: [0, .58], rubber: [0, .88], vinyl: [0, .5], cloth: [0, .95], wood: [0, .8], black: [.2, .55] };
const WET = 'uniform float uWet;\n', finish = s => { s.uniforms.uWet = wind.uWet; s.vertexShader = 'attribute vec2 mr; varying vec2 vMR; varying vec3 vP0;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMR=mr; vP0=position;'); s.fragmentShader = WET + 'varying vec2 vMR; varying vec3 vP0;\n' + (tier.lite ? '' : NOISE) + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vMR.y,vMR.y*.45,uWet*.8); diffuseColor.rgb*=1.-.2*uWet;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMR.x;' + (tier.lite ? '' : ` { float a=ns(vP0*7.), b=ns(vP0*46.), soft=smoothstep(.5,.8,vMR.y); diffuseColor.rgb*=.86+.20*a+.08*b; roughnessFactor=clamp(roughnessFactor*(.82+.40*b),.05,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.13,.085),soft*.38*smoothstep(.45,.75,a)*(1.-.5*uWet)); }`)); if (!tier.lite) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float fd=1.-smoothstep(2.,7.,length(vViewPosition)); if(fd>0.) normal=skBump(-vViewPosition,normal,(.00035*ns(vP0*55.)+.00018*ns(vP0*210.))*fd*(.3+vMR.y)); }`); };
let partM, lampBase; const partsMat = () => { if (!partM) { partM = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: .9 }); partM.onBeforeCompile = finish; partM.customProgramCacheKey = () => 'vehicle-parts'; } return partM; };
// Every lens on a vehicle is one mesh with one material, so the game dims and lights them together.
const lampMat = () => { lampBase ??= new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, emissive: 0xffe2b0, emissiveIntensity: .3, roughness: .12 }); const m = lampBase.clone(); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=vColor.rgb;'); }; m.customProgramCacheKey = () => 'vehicle-lamps'; return m; };

export class Kit {
  constructor() { this.hi = []; this.lo = []; this.gl = []; this.lm = []; this.fine = false; this.col = new THREE.Color(); }
  dress(g, color, fin) { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); const n = g.attributes.position.count; if (!g.attributes.color) { const c = new Float32Array(n * 3); this.col.set(color); for (let i = 0; i < n; i++) this.col.toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } if (fin) { const q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { q[i * 2] = fin[0]; q[i * 2 + 1] = fin[1]; } g.setAttribute('mr', new THREE.BufferAttribute(q, 2)); } for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'mr'].includes(k)) g.deleteAttribute(k); return g; }
  // fine parts vanish from the far shape.
  add(g, color, fin = F.paint) { this.dress(g, color, fin); this.hi.push(g); if (!this.fine) this.lo.push(g); return this; }
  box(w, h, d, x, y, z, color, fin, o = {}) { const m = Math.min(w, h, d); if (!o.r && !tier.lite && m > .018) { const put = g => this.dress(xf(g, x, y, z, o.rx, o.ry, o.rz), color, fin || F.paint); this.hi.push(put(new RoundedBoxGeometry(w, h, d, 1, Math.min(.012, m * .24)))); if (!this.fine) this.lo.push(put(new THREE.BoxGeometry(w, h, d))); return this; } return this.add(xf(o.r ? new RoundedBoxGeometry(w, h, d, o.r > .04 ? 2 : 1, o.r) : new THREE.BoxGeometry(w, h, d), x, y, z, o.rx, o.ry, o.rz), color, fin); }
  cyl(r0, r1, h, x, y, z, color, fin, o = {}) { return this.add(xf(new THREE.CylinderGeometry(r0, r1, h, o.n || 14, 1, !!o.open), x, y, z, o.rx, o.ry, o.rz), color, fin); }
  ball(r, x, y, z, color, fin, s = 1, n = 14) { return this.add(xf(new THREE.SphereGeometry(r, n, n * .7 | 0), x, y, z, 0, 0, 0, s), color, fin); }
  lathe(pts, x, y, z, color, fin, o = {}) { return this.add(xf(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), o.n || 20), x, y, z, o.rx, o.ry, o.rz), color, fin); }
  tube(pts, r, color, fin = F.chrome, seg = 0, n = 6) { const P = pts.map(p => V3(...p)), c = P.length === 2 ? new THREE.LineCurve3(...P) : new THREE.CatmullRomCurve3(P, false, 'centripetal'); return this.add(new THREE.TubeGeometry(c, seg || (P.length === 2 ? 1 : P.length * 5), r, n), color, fin); }
  loop(pts, r, color, fin = F.chrome, seg = 0, n = 6) { const P = pts.map(p => V3(...p)); return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true, 'centripetal'), seg || P.length * 4, r, n, true), color, fin); }
  // A flattened bar such as a bumper: a tube stretched upwards about its own height.
  bar(pts, r, tall, color, fin, seg) { const y = pts[0][1], P = pts.map(p => V3(...p)); return this.add(bend(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'centripetal'), seg || P.length * 6, r, 10), v => { v.y = y + (v.y - y) * tall; }), color, fin); }
  // A sculpted piece. fn paints it by position; the far shape is the same piece on a wider grid.
  sdf(f, lo, hi, h, color, fin = F.paint, fn, far = 2.4) { h *= tier.lite ? 1.35 : 1; const mk = s => { const g = polygonise(f, lo, hi, s); if (fn) { const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { this.col.set(color); fn(this.col, p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); this.col.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } return this.dress(g, color, fin); }; this.hi.push(mk(h)); if (!this.fine) this.lo.push(mk(h * far)); return this; }
  glass(g) { this.gl.push(this.dress(g, 0xffffff)); return this; }
  lens(x, y, z, r, color = 0xffffff, o = {}) { const c = this.col.set(color); if (z > .3 && Math.min(c.r, c.g, c.b) > .5) (this.beams ??= []).push([x, y, z, o.box ? Math.max(...o.box) / 2 : r]); this.lm.push(this.dress(xf(o.box ? new RoundedBoxGeometry(...o.box, 2, Math.min(...o.box) * .3) : new THREE.SphereGeometry(r, 16, 10), x, y, z, o.rx, o.ry, o.rz, o.box ? 1 : o.s || [1, 1, .4]), color)); return this; }
  both(fn) { fn(1); fn(-1); return this; }
}

// The background thread has no paper: there every brush stroke goes nowhere.
const blank = new Proxy(() => blank, { get: () => blank, set: () => true });
// ---- the paint sheet ----
// Left side and nose on the top row, right side and tail below. Painters work in metres, in the plane they are looking at.
export class Sheet {
  constructor({ z0, z1, y0 = 0, y1, hw, s }) { Object.assign(this, { z0, z1, y0, y1, hw }); s = this.s = s * (tier.lite ? .5 : tier.tight ? .65 : 1); this.gap = 8; this.w = Math.ceil((z1 - z0 + hw * 2) * s + this.gap); this.h = Math.ceil((y1 - y0) * s) * 2; const mk = () => { if (typeof document === 'undefined') return blank; const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; return c.getContext('2d', { willReadFrequently: true }); }; this.c = mk(); this.m = mk(); this.cs = [this.c, this.m]; if (!tier.lite && typeof document !== 'undefined') { this.n = mk(); this.cs.push(this.n); this.n.fillStyle = 'rgb(128,128,128)'; this.n.fillRect(0, 0, this.w, this.h); } this.R = rng(7); }
  // Paint one panel: 'L', 'R', 'F' or 'B'. L and R share a drawing in (z, y), and lettering stays readable on both. F and B are in (right, y) as seen by somebody facing them.
  on(names, fn) { for (const k of names) { const s = this.s, row = k === 'L' || k === 'F' ? 0 : this.h / 2, end = k === 'F' || k === 'B', X = (this.z1 - this.z0) * s + this.gap; this.flip = k === 'L' ? -1 : 1; this.k = k; for (const c of this.cs) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(end ? X - 4 : 0, row, end ? this.w : X - 4, this.h / 2); c.clip(); c.setTransform(this.flip * s, 0, 0, -s, end ? X + this.hw * s : (this.flip < 0 ? this.z1 : -this.z0) * s, row + this.y1 * s); c.lineJoin = c.lineCap = 'round'; } this.R = rng(k === 'L' ? 7 : 11); fn(this, k); for (const c of this.cs) c.restore(); } return this; }
  // Height, for the normal map: 128 is the sheet itself, darker is pressed in, lighter stands out.
  dent(pts, v, w = 0, close = true) { const c = this.n; if (!c) return this; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); if (w) { c.strokeStyle = `rgb(${v},${v},${v})`; c.lineWidth = w; c.stroke(); } else { c.fillStyle = `rgb(${v},${v},${v})`; c.fill(); } return this; }
  rivets(u0, u1, v, step = .11, r = .008) { for (let u = u0; u <= u1; u += step) { this.dent(oval(u, v, r, r, 8), 190); this.c.globalAlpha = .25; this.c.fillStyle = '#000'; this.c.beginPath(); this.c.ellipse(u, v - r * .5, r, r, 0, 0, 7); this.c.fill(); this.c.globalAlpha = 1; } return this; }
  grey(r) { const v = Math.round(r * 255); return `rgb(${v},${v},${v})`; }
  path(c, pts) { const P = rp(pts); c.beginPath(); P.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); }
  base(col, r = .36) { this.c.fillStyle = col; this.m.fillStyle = this.grey(r); for (const c of [this.c, this.m]) c.fillRect(-20, -5, 40, 20); return this; }
  fill(pts, col, r = .36) { this.path(this.c, pts); this.c.fillStyle = col; this.c.fill(); this.path(this.m, pts); this.m.fillStyle = this.grey(r); this.m.fill(); return this; }
  box(u0, v0, u1, v1, col, r, rad = 0) { return this.fill(box4(Math.min(u0, u1), Math.min(v0, v1), Math.max(u0, u1), Math.max(v0, v1), rad), col, r); }
  disc(u, v, a, b, col, r) { return this.fill(oval(u, v, a, b), col, r); }
  line(pts, w, col, close, a = 1) { const c = this.c; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); c.strokeStyle = col; c.lineWidth = w; c.globalAlpha = a; c.stroke(); c.globalAlpha = 1; return this; }
  // A panel gap: a dark line with a thin light beside it.
  seam(pts, close, w = .009) { const q = rp(pts); this.dent(q, 150, w * 3.2, close); this.dent(q, 40, w * 1.5, close); this.line(rp(pts).map(([u, v]) => [u + .006, v - .004]), w * .7, '#fff', close, .22); return this.line(rp(pts), w, '#0c0a08', close, .72); }
  glass(pts, o = {}) { const c = this.c, P = rp(pts), us = P.map(p => p[0]), vs = P.map(p => p[1]), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs); if (o.frame !== 0) { this.line(P, o.frame || .035, o.trim || '#161616', true); this.dent(P, 185, o.frame || .035); } this.dent(P, 112); this.fill(pts, '#0d1517', .05); c.save(); this.path(c, pts); c.clip(); let g = c.createLinearGradient(0, v1, 0, v0); g.addColorStop(0, 'rgba(150,178,184,.62)'); g.addColorStop(.55, 'rgba(70,92,98,.45)'); g.addColorStop(1, 'rgba(20,28,30,.2)'); c.fillStyle = g; c.fillRect(u0, v0, u1 - u0, v1 - v0); o.in?.(this, u0, u1, v0, v1); c.fillStyle = 'rgba(225,240,242,.20)'; const w = v1 - v0, q = u0 + (u1 - u0) * (o.glint ?? .3); for (const [a, b] of [[0, .26], [.34, .08]]) { c.beginPath(); c.moveTo(q + a * w, v0); c.lineTo(q + (a + b) * w, v0); c.lineTo(q + (a + b + .55) * w, v1); c.lineTo(q + (a + .55) * w, v1); c.fill(); } c.restore(); return this; }
  text(t, u, v, size, col, o = {}) { const c = this.c; c.save(); c.translate(u, v); c.scale(this.flip * size / 100, -size / 100); if (o.rot) c.rotate(o.rot); c.font = `${o.italic ? 'italic ' : ''}${o.w || 800} 100px ${o.font || '"Arial Narrow", "Roboto Condensed", Arial, sans-serif'}`; c.textAlign = 'center'; c.textBaseline = 'middle'; if (o.edge) { c.lineWidth = 14; c.strokeStyle = o.edge; c.strokeText(t, 0, 8, o.max ? o.max / size * 100 : undefined); } c.fillStyle = col; c.fillText(t, 0, 8, o.max ? o.max / size * 100 : undefined); c.restore(); return this; }
  plate(t, u, v, w, h, bg = '#efece0', fg = '#16140f') { this.dent(box4(u - w / 2, v - h / 2, u + w / 2, v + h / 2), 160); this.box(u - w / 2 - .008, v - h / 2 - .008, u + w / 2 + .008, v + h / 2 + .008, '#22201c', .5, .012); this.box(u - w / 2, v - h / 2, u + w / 2, v + h / 2, bg, .45, .01); const L = t.split('\n'); L.forEach((q, i) => this.text(q, u, v + h * ((L.length - 1) / 2 - i) / L.length, h / L.length * .95, fg, { max: w * .92 })); return this; }
  // Dust low down, rust along the edges, faded patches: the sheets show machines that have worked for years.
  wear(u0, u1, v0, v1, n, cols = ['#5a3216', '#7a4a26', '#3a2414'], a = .22) { const c = this.c; for (let i = 0; i < n; i++) { const u = u0 + this.R() * (u1 - u0), k = this.R(), v = v0 + k * k * (v1 - v0), r = .01 + this.R() * .05; c.globalAlpha = a * (.3 + this.R() * .7); c.fillStyle = cols[i % cols.length]; c.beginPath(); c.ellipse(u, v, r * (1 + this.R() * 2), r * .6, 0, 0, 7); c.fill(); } c.globalAlpha = 1; return this; }
  shade(v0, v1, a = .5, col = '40,26,14') { const c = this.c, g = c.createLinearGradient(0, v0, 0, v1); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(-20, v0 - 2, 40, v1 - v0 + 2); return this; }
  material(top, o = {}) {
    if (typeof document === 'undefined') return new THREE.MeshBasicMaterial();
    const a = this.c.getImageData(0, 0, this.w, this.h), b = this.m.getImageData(0, 0, this.w, this.h).data, d = a.data; for (let i = 0; i < d.length; i += 4) d[i + 3] = b[i];
    const t = new THREE.DataTexture(new Uint8Array(d.buffer), this.w, this.h); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; t.onUpdate = () => { t.source.data.data = null; t.onUpdate = null; };
    let nt = null; if (this.n) { const W = this.w, H2 = this.h, h = this.n.getImageData(0, 0, W, H2).data, o2 = new Uint8Array(W * H2 * 2); for (let y = 0; y < H2; y++) for (let x = 0; x < W; x++) { const i = y * W + x, a = h[(y * W + Math.max(0, x - 1)) * 4], b = h[(y * W + Math.min(W - 1, x + 1)) * 4], c = h[(Math.max(0, y - 1) * W + x) * 4], e = h[(Math.min(H2 - 1, y + 1) * W + x) * 4]; o2[i * 2] = Math.max(0, Math.min(255, 128 + (b - a) * .5)); o2[i * 2 + 1] = Math.max(0, Math.min(255, 128 + (e - c) * .5)); }
      nt = new THREE.DataTexture(o2, W, H2, THREE.RGFormat); nt.unpackAlignment = 1; nt.generateMipmaps = true; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.anisotropy = 4; nt.needsUpdate = true; nt.onUpdate = () => { nt.source.data.data = null; nt.onUpdate = null; }; }
    for (const c of this.cs) c.canvas.width = c.canvas.height = 0; // painted: three big canvases for each vehicle are let go
    const m = tier.lite ? new THREE.MeshStandardMaterial({ envMapIntensity: .8 }) : new THREE.MeshPhysicalMaterial({ clearcoat: Math.min(1, (o.coat ?? .45) * 1.15), clearcoatRoughness: .17, envMapIntensity: .6 }); if (o.double) m.side = THREE.DoubleSide;
    const U = { uSk: { value: t }, uSkN: { value: nt }, uMud: { value: o.mud ?? .5 }, uSkA: { value: new THREE.Vector4(this.z0, this.z1, this.y1, this.hw) }, uSkB: { value: new THREE.Vector4(this.s / this.w, this.s / this.h, ((this.z1 - this.z0) * this.s + this.gap) / this.w, o.end ?? .5) }, uSkT: { value: new THREE.Vector4(...new THREE.Color(top).toArray(), o.topR ?? .4) } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { uWet: wind.uWet }); s.vertexShader = 'attribute vec3 pn; varying vec3 vP0,vN0;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP0=position; vN0=pn;');
      s.fragmentShader = WET + `varying vec3 vP0,vN0; uniform sampler2D uSk,uSkN; uniform float uMud; uniform vec4 uSkA,uSkB,uSkT; vec3 skG=vec3(0.); float mud=0.;\n` + (tier.lite ? '' : 'uniform mat3 normalMatrix;\n' + NOISE) + s.fragmentShader.replace('#include <map_fragment>', `vec3 nA=abs(normalize(vN0)), pX=dFdx(vP0), pY=dFdy(vP0); vec4 sk=uSkT; bool up=vN0.y>-.8;
        bool fb=nA.z>uSkB.w&&nA.z>nA.x*.8; if(up&&(fb||nA.x>.42)){ float g=fb?(vN0.z>0.?1.:-1.):(vN0.x>0.?-1.:1.); vec2 k=uSkB.xy; float u=fb?uSkB.z+(g*vP0.x+uSkA.w)*k.x:(g>0.?vP0.z-uSkA.x:uSkA.y-vP0.z)*k.x; bool low=fb?g<0.:g>0.;
          float v=(uSkA.z-vP0.y)*k.y+(low?.5:0.); sk=textureGrad(uSk,vec2(u,v),vec2(g*(fb?pX.x:pX.z)*k.x,-pX.y*k.y),vec2(g*(fb?pY.x:pY.z)*k.x,-pY.y*k.y)); ${tier.lite ? '' : 'vec2 q2=texture2D(uSkN,vec2(u,v)).rg*2.-1.; skG=fb?vec3(g*q2.x,-q2.y,0.):vec3(0.,-q2.y,g*q2.x);'} } else if(!up) sk=vec4(.012,.011,.010,.9); diffuseColor.rgb*=sk.rgb*(1.-.2*uWet);
        ${tier.lite ? '' : 'float pa=ns(vP0*2.6), pb=ns(vP0*19.); diffuseColor.rgb*=.91+.13*pa+.05*pb; mud=uMud*smoothstep(.80,.12,vP0.y+.42*pa+.16*pb)*(.55+.45*ns(vP0*60.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.25,.165,.105)*(1.-.35*uWet),mud*.8); sk.a=mix(sk.a*(.85+.3*pb),.92,mud);'}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=max(.11,mix(sk.a,sk.a*.45,uWet*.8));'); if (!tier.lite) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float fd=1.-smoothstep(3.,11.,length(vViewPosition)); normal=normalize(normal-normalMatrix*skG*1.5*faceDirection); if(fd>0.){ float bd=uWet*smoothstep(.62,.80,ns(vP0*95.)); normal=skBump(-vViewPosition,normal,(.0016*ns(vP0*4.5)+.00003*ns(vP0*230.)+.0012*bd+.0016*mud*ns(vP0*75.))*fd); } }`)
        .replace('#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\n#ifdef USE_CLEARCOAT\n clearcoatNormal=normalize(mix(nonPerturbedNormal,normal,.75));\n#endif').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\n material.clearcoat*=1.-.9*clamp(mud*1.4,0.,1.);\n#endif'); };
    m.customProgramCacheKey = () => 'vehicle-skin'; return m;
  }
}

// ---- wheels ----
// One mesh per wheel, its outer face towards +x. The profile is drawn as [distance along the axle, radius].
export function wheelKit(o) {
  const k = new Kit(), { r, w, rim = .6, color = 0xa9a79e, style } = o, R = r * rim, tyre = [[-w / 2 * .8, R], [-w / 2, R + (r - R) * .35], [-w / 2, r * .93], [-w / 2 * .72, r], [w / 2 * .72, r], [w / 2, r * .93], [w / 2, R + (r - R) * .35], [w / 2 * .8, R]], turn = (pts, c, f, n) => k.lathe(pts.map(([a, b]) => [b, a]), 0, 0, 0, c, f, { rz: -PI / 2, n }), N = tier.lite ? 24 : r > .3 ? 40 : 30;
  turn(tyre, 0x1e1d1b, F.rubber, N); if (o.white) { k.fine = true; turn([[w / 2 + .002, r * .69], [w / 2 + .004, r * .87]], 0xe2dcc8, F.satin, N); k.fine = false; }
  if (style === 'spoke') {
    turn([[-w * .3, R + .004], [-w * .22, R - .014], [w * .22, R - .014], [w * .3, R + .004]], color, F.chrome, N); k.cyl(o.hub, o.hub, o.hubW, 0, 0, 0, 0x9a988f, F.steel, { rz: PI / 2, n: 16 }); if (o.drum) k.cyl(o.drum, o.drum, o.hubW * .6, o.hubW * .25, 0, 0, 0xa5a39a, F.steel, { rz: PI / 2, n: 22 }); k.fine = true;
    for (let i = 0; i < o.spokes; i++) { const a = i / o.spokes * 2 * PI, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? .5 : -.5); k.tube([[s * o.hubW * .42, Math.cos(b) * (o.drum || o.hub) * .85, Math.sin(b) * (o.drum || o.hub) * .85], [0, Math.cos(a) * (R - .012), Math.sin(a) * (R - .012)]], .0016, 0xb8b6ac, F.steel, 1, 3); }
  } else {
    const dish = [[w * .42, R * 1.02], [w * .44, R * .95], [w * .26, R * .88], [w * .20, R * .62], [w * .30, R * .42], [w * .30, 0]]; turn(dish, color, o.fin || F.steel, N); if (o.twin) turn(dish.map(([a, b]) => [-a, b]).reverse(), color, o.fin || F.steel, N); else turn([[-w * .3, R * .99], [-w * .3, R * .3]], 0x15130f, F.black, 16); k.fine = true; const n = o.holes ?? 8, X = w * .24;
    for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; k.cyl(R * (o.hole || .085), R * (o.hole || .085), .014, X, Math.cos(a) * R * .74, Math.sin(a) * R * .74, 0x0c0b09, F.rubber, { rz: PI / 2, n: 8 }); }
    for (let i = 0; i < (o.nuts ?? 5); i++) { const a = i / (o.nuts ?? 5) * 2 * PI; k.cyl(R * .05, R * .05, .016, w * .31, Math.cos(a) * R * .32, Math.sin(a) * R * .32, 0x6b6860, F.steel, { rz: PI / 2, n: 6 }); }
    k.fine = false; for (const e of o.twin ? [1, -1] : [1]) turn([[w * .29, R * .36], [w * (o.cap || .42), R * .3], [w * (o.cap || .42) + R * .10, R * .12], [w * (o.cap || .42) + R * .11, 0]].map(([a, b]) => [a * e, b]), o.capColor || 0xc4c2ba, o.capFin || F.chrome, 16);
  }
  // Tread: blocks across the running surface.
  if (o.lugs) { k.fine = true; for (let i = 0; i < o.lugs; i++) { const a = i / o.lugs * 2 * PI; for (const s of [-1, 1]) k.box(w * .44, r * .035, r * (2.6 / o.lugs), s * w * .27, Math.cos(a + s * .04) * (r + .001), Math.sin(a + s * .04) * (r + .001), 0x191816, F.rubber, { rx: a }); } }
  return shapes(k.hi, k.lo);
}
const shapes = (hi, lo) => { const f = l => { const g = mergeGeometries(l); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }, a = f(hi); return [a, lo.length && lo.length < hi.length || lo.some((g, i) => g !== hi[i]) ? f(lo) : a]; };

// ---- assembly ----
// plan: { kit, skin: { geo, mat, cell }, wheels: [[x, r, z, shape, steers]], tilt, ... }. Built once, then every copy shares its buffers.
const shop = {};
export function assemble(name, draw, opts = {}) {
  const P = shop[name] ??= (() => { const p = draw(), k = p.kit; p.parts = shapes(k.hi, k.lo); p.glass = k.gl.length && shapes(k.gl, [])[0]; p.lens = k.lm.length && shapes(k.lm, [])[0]; if (p.skin) { const l = p.skin.geo.map(g => { if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); for (const q of Object.keys(g.attributes)) if (!['position', 'normal'].includes(q)) g.deleteAttribute(q); const f = g.userData.face; g.setAttribute('pn', f ? new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => f[i % 3]), 3) : g.attributes.normal.clone()); return g; }), g = mergeGeometries(l); g.computeBoundingSphere(); g.computeBoundingBox(); p.skin.hi = g; p.skin.lo = g.index.count > 9000 ? coarse(g, p.skin.cell || .07, 'veh') : g; } return p; })();
  const g = new THREE.Group(), body = new THREE.Group(), lods = [], put = (to, pair, mat) => { const m = new THREE.Mesh(pair[0], mat); m.castShadow = m.receiveShadow = true; if (pair[1] !== pair[0]) lods.push([m, pair[0], pair[1]]); to.add(m); return m; };
  g.add(body); if (P.skin) put(body, [P.skin.hi, P.skin.lo], P.skin.mat); put(body, P.parts, partsMat()); if (P.glass) body.add(new THREE.Mesh(P.glass, M.glass)); let lamp = null; if (P.lens) { lamp = lampMat(); body.add(new THREE.Mesh(P.lens, lamp)); }
  const wheels = P.wheels.map(([x, r, z, shape, , inward]) => { const w = new THREE.Group(); w.rotation.order = 'YXZ'; w.position.set(x, r, z); w.userData.r = r; for (const q of (shape[0].isBufferGeometry ? [shape] : shape).map(q => q.pair ? q : { pair: q })) { const m = put(w, q.pair, partsMat()); m.position.x = (q.at || 0) * (x < 0 ? -1 : 1); if ((x < 0) !== !!inward) m.rotation.y = PI; } (P.two ? body : g).add(w); return w; });
  let crank; if (P.crank) { P.crankG ??= shapes(P.crank.hi, P.crank.lo); crank = put(body, P.crankG, partsMat()); crank.position.set(...P.at); }
  if (!P.spots) { const b = P.kit.beams || [], m = Math.max(0, ...b.map(q => q[3])); P.spots = b.filter(q => q[3] > m * .8).slice(0, 2); }
  g.userData.lods = lods; return Object.assign(g, { spots: P.spots, wheels, front: wheels.filter((_, i) => P.wheels[i][4]), lamp, body, crank }, P.tilt || P.two ? { tilt: body } : {}, P.spec, opts);
}

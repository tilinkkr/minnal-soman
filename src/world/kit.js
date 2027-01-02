import * as THREE from 'three';
import { tier } from '../core/tier.js'; import { still, hold } from '../core/passes.js'; import { relief } from '../core/relief.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../core/util.js'; import { once } from '../core/spare.js';

export const wind = { uTime: { value: 0 }, uWind: { value: .5 }, uWet: { value: 0 }, uRoad: { value: .6 }, uHeroPos: { value: new THREE.Vector3() } };
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
const tl = new THREE.TextureLoader(), packed = {}, SETS = ['bark_brown_02', 'brown_mud_leaves_01', 'clay_roof_tiles_02', 'leafy_grass', 'palm_tree_bark', 'red_dirt_mud_01', 'red_laterite_soil_stones', 'weathered_brown_planks', 'white_plaster_rough_01', 'worn_mossy_plasterwall'], KINDS = ['BaseColor', 'NormalGL', 'Roughness'];
// Static geometry lives on the GPU only: once uploaded, the copy in main memory is let go.
const audit = new URLSearchParams(globalThis.location?.search || '').has('audit');
export function release(g) { if (audit) return g; g.computeBoundingSphere(); g.computeBoundingBox(); const big = hold(g, (g.index || g.attributes.position).count), drop = function () { if (big && !this.late) this.sent = true; else this.array = null; }; for (const k in g.attributes) g.attributes[k].onUpload(drop); if (g.index) g.index.onUpload(drop); return g; }
// Phones and small graphics chips get the full-size pictures too, in a form the chip reads as it is (tools/pack): half the memory of the 512 ones they had, at four times the detail.
// Whatever cannot be read falls back to the small JPEG.
export async function loadPacked(renderer) {
  if (!tier.small) return; const B = import.meta.env.BASE_URL, L = new KTX2Loader().setTranscoderPath(B + 'basis/').setWorkerLimit(Math.min(tier.tight ? 2 : 4, Math.max(1, (navigator.hardwareConcurrency || 2) - 1))).detectSupport(renderer);
  const all = Promise.all(SETS.flatMap(n => KINDS.map(k => L.loadAsync(`${B}pack/polyhaven_${n}/${n}_1k_${k}.ktx2`).then(t => { packed[n + k] = once(t); }).catch(e => console.warn('packed picture not read:', n, k, e?.message)))));
  await Promise.race([all, new Promise(r => setTimeout(r, 25000))]); all.finally(() => L.dispose());
}
const tex = (n, k, srgb) => { const t = packed[n + k] || tl.load(`${import.meta.env.BASE_URL}${tier.small ? 'lite/' : ''}textures/polyhaven_${n}/${n}_1k_${k}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
const cache = {};
export const maps = n => cache[n] ??= { map: tex(n, 'BaseColor', true), normalMap: tex(n, 'NormalGL'), roughnessMap: tex(n, 'Roughness') };

// Rain darkens albedo and drops roughness on every surface that opts in, driven by one shared uniform.
export function wettable(m, amt = 1) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { prev?.call(m, s, r); s.uniforms.uWet = wind.uWet;
    s.fragmentShader = 'uniform float uWet;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,roughnessFactor*.38,uWet*${amt.toFixed(2)}); diffuseColor.rgb*=1.-.38*uWet*${amt.toFixed(2)};`); };
  const k = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => 'wet' + amt + (m.userData.key || ''); return m;
}
const std = (o, wet = .8) => wettable(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), wet);
export const M = {};
export function initMaterials() {
  M.plaster = std({ ...maps('white_plaster_rough_01'), color: 0xffffff }); M.mossy = std({ ...maps('worn_mossy_plasterwall') });
  M.tile = std({ normalMap: maps('white_plaster_rough_01').normalMap, roughness: .82, color: 0xffffff, side: THREE.DoubleSide }, 1);
  { const was = M.tile.onBeforeCompile; M.tile.userData.key = 'under'; M.tile.onBeforeCompile = (s, r) => { was.call(M.tile, s, r); // seen from below, a roof is in the dark: the sky cannot reach it
    s.vertexShader = 'varying vec3 vTP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vTP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vTP;\n' + s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 gT=normalize(cross(dFdx(vTP),dFdy(vTP))); if(gT.y<0.) gT=-gT; if(gT.y>.3&&dot(gT,cameraPosition-vTP)<0.){ reflectedLight.indirectDiffuse*=.20; reflectedLight.indirectSpecular*=.08; reflectedLight.directDiffuse*=.7; reflectedLight.directSpecular*=.2; } }`); }; }
  M.wood = std({ ...maps('weathered_brown_planks'), color: 0xffffff }, .7); M.bark = std({ ...maps('bark_brown_02') }); M.palmBark = std({ ...maps('palm_tree_bark') });
  M.laterite = relief(std({ ...maps('red_laterite_soil_stones'), color: 0xffffff }), 'r', .04);
  relief(M.mossy, 'g', .022, 8); relief(M.bark, 'b', .035, 9);
  M.pane = new THREE.MeshStandardMaterial({ color: 0x1c2a2c, roughness: .12, emissive: 0xff9a3c, emissiveIntensity: 0, vertexColors: true }); // window glass: dark by day, lamp light after sunset
  M.oxide = new THREE.MeshPhysicalMaterial({ color: 0x6b2418, roughness: .42, clearcoat: .25, clearcoatRoughness: .3, envMapIntensity: .45, vertexColors: true, normalMap: maps('white_plaster_rough_01').normalMap, normalScale: new THREE.Vector2(.25, .25) });
  M.paint = std({ roughness: .55 }); M.cloth = std({ roughness: .95, side: THREE.DoubleSide });
  M.metal = std({ roughness: .42, metalness: .9 }, .4); M.brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: .24, vertexColors: true });
  M.dark = new THREE.MeshStandardMaterial({ color: 0x0b0806, roughness: 1, vertexColors: true });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0xdff2ee, roughness: .06, transparent: true, opacity: .11, depthWrite: false, envMapIntensity: .8, vertexColors: true });
  M.bulb = new THREE.MeshStandardMaterial({ color: 0x201004, emissive: 0xffa64a, emissiveIntensity: 4, vertexColors: true });
  M.ember = new THREE.MeshStandardMaterial({ color: 0x100400, emissive: 0xff4a10, emissiveIntensity: 4, vertexColors: true });
  return M;
}

export function boxUV(g, s = 1) { // world-scale box projection, so texel density is constant everywhere
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let u, v; if (ay > ax && ay > az) { u = x; v = z; } else if (ax > az) { u = z; v = y; } else { u = x; v = y; } uv[i * 2] = u / s; uv[i * 2 + 1] = v / s; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
export const xf = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(m4.compose(v1.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), typeof s === 'number' ? v2.set(s, s, s) : v2.set(...s)));

// Collects static parts and merges them per material: a whole house becomes a handful of draw calls.
export class Batch {
  constructor() { this.b = new Map(); this.col = new THREE.Color(); }
  add(mat, g, color = 0xffffff, uv = 1.6) {
    if (g.index) g = g.toNonIndexed(); if (uv) boxUV(g, uv);
    if (!g.attributes.color) { this.col.set(color); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c[i * 3] = this.col.r; c[i * 3 + 1] = this.col.g; c[i * 3 + 2] = this.col.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!this.b.has(mat)) this.b.set(mat, []); this.b.get(mat).push(g); return this;
  }
  box(mat, w, h, d, x, y, z, color, o = {}) { return this.add(mat, xf(new THREE.BoxGeometry(w, h, d), x, y, z, o.rx, o.ry, o.rz), color, o.uv); }
  cyl(mat, r0, r1, h, x, y, z, color, o = {}) { return this.add(mat, xf(new THREE.CylinderGeometry(r0, r1, h, o.n || 14, o.hs || 1, !!o.open), x, y, z, o.rx, o.ry, o.rz), color, o.uv); }
  ball(mat, r, x, y, z, color, s = [1, 1, 1]) { return this.add(mat, xf(r < .08 && tier.i ? new THREE.SphereGeometry(r, 8, 6) : new THREE.SphereGeometry(r, 16, 12), x, y, z, 0, 0, 0, s), color); }
  lathe(mat, pts, x, y, z, color, n = 24) { return this.add(mat, xf(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n), x, y, z), color); }
  tube(mat, pts, r, color, seg = 24, n = 6) { return this.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, n), color); }
  build(matrix, o = {}) {
    const g = new THREE.Group();
    for (const [mat, list] of this.b) { const geo = mergeGeometries(list); if (matrix) geo.applyMatrix4(matrix); const m = new THREE.Mesh(geo, mat); m.castShadow = !mat.transparent && mat !== M.bulb; m.receiveShadow = true; release(geo); if (o.layer) m.layers.set(o.layer); g.add(still(m)); }
    return g;
  }
}

// One slope of a Mangalore-tile roof: eave line a-b, ridge line c-d. Real tile relief, per-tile colour and moss.
// lean: two bends to a tile instead of four, for roofs that are only seen from the street.
export function tileSlope(a, b, c, d, seed = 1, damage, lean = false) {
  lean = tier.i === 2 || lean && tier.i === 1;
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c), D = new THREE.Vector3(...d), R = rng(seed);
  const W = A.distanceTo(B), H = A.clone().lerp(B, .5).distanceTo(C.clone().lerp(D, .5)), cols = Math.round(W / .25), rows = Math.round(H / .30);
  const n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); if (n.y < 0) n.negate();
  const prof = lean ? [0, .05, .004] : [0, .035, .05, .035, .004], ns = prof.length - 1, pos = [], nor = [], col = [], P = new THREE.Vector3(), L = new THREE.Vector3(), Q = new THREE.Vector3(), k = new THREE.Color();
  const at = (u, v, h) => { L.lerpVectors(A, B, u); Q.lerpVectors(C, D, u); return P.lerpVectors(L, Q, v).addScaledVector(n, h).clone(); };
  for (let r = 0; r < rows; r++) for (let c0 = 0; c0 < cols; c0++) {
    if (damage?.(c0 / cols, r / rows)) continue;
    const j = R(); k.setHSL(.028 + j * .022, .52 + R() * .16, .23 + R() * .13); const moss = Math.max(0, 1 - r / rows * 1.5) * R(); if (moss > .4) k.lerp(new THREE.Color(0x3c4423), moss * .6); if (R() < .05) k.multiplyScalar(.5);
    const lift = R() * .012;
    for (let s = 0; s < ns; s++) { const u0 = (c0 + s / ns) / cols, u1 = (c0 + (s + 1) / ns) / cols;
      const p0 = at(u0, r / rows, prof[s] + .03 + lift), p1 = at(u1, r / rows, prof[s + 1] + .03 + lift), p2 = at(u1, (r + 1.06) / rows, prof[s + 1] + lift), p3 = at(u0, (r + 1.06) / rows, prof[s] + lift);
      const e0 = at(u0, r / rows, prof[s] - .005), e1 = at(u1, r / rows, prof[s + 1] - .005);
      for (const [x, y, z] of tier.i === 2 ? [[p0, p1, p2], [p0, p2, p3]] : [[p0, p1, p2], [p0, p2, p3], [e0, e1, p1], [e0, p1, p0]]) { const N = y.clone().sub(x).cross(z.clone().sub(x)).normalize(); if (N.dot(n) < -.01) N.negate(); for (const w of [x, y, z]) { pos.push(w.x, w.y, w.z); nor.push(N.x, N.y, N.z); col.push(k.r, k.g, k.b); } } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
export function hipRoof(B, w, d, y, h, o = .9, inset = 0.5, seed = 1, damage) { // w along x, d along z, ridge along z
  const X = w / 2 + o, Z = d / 2 + o, i = Z - X * inset * 1.4, t = y + h, lo = y - .25;
  B.add(M.tile, tileSlope([-X, lo, -Z], [-X, lo, Z], [0, t, -i], [0, t, i], seed, damage), 0, 1); B.add(M.tile, tileSlope([X, lo, Z], [X, lo, -Z], [0, t, i], [0, t, -i], seed + 1), 0, 1);
  B.add(M.tile, tileSlope([-X, lo, Z], [X, lo, Z], [-.02, t, i], [.02, t, i], seed + 2), 0, 1); B.add(M.tile, tileSlope([X, lo, -Z], [-X, lo, -Z], [.02, t, -i], [-.02, t, -i], seed + 3), 0, 1);
  const ridge = 0x7d3520; B.cyl(M.tile, .1, .1, i * 2 + .2, 0, t + .05, 0, ridge, { rx: Math.PI / 2, n: 8 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const a = new THREE.Vector3(sx * X, lo + .05, sz * Z), b = new THREE.Vector3(0, t + .05, sz * i); B.add(M.tile, new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, .09, 7), ridge); }
  for (const s of [-1, 1]) { B.box(M.wood, .05, .2, Z * 2, s * X * .99, lo - .02, 0, 0x6b4630); B.box(M.wood, X * 2, .2, .05, 0, lo - .02, s * Z * .99, 0x6b4630); }
  const slope = Math.atan2(h + .25, X), len = Math.hypot(h + .25, X); for (let z = -i; z <= i; z += .6) for (const s of [-1, 1]) B.box(M.wood, len, .1, .06, s * X / 2, (lo + t) / 2 - .09, z, 0x5b3a26, { rz: -s * slope });
}
export function canvasTex(w, h, draw, srgb = true) { if (typeof document === 'undefined') return new THREE.Texture(); /* the sculptor's thread needs no pictures */ const c = document.createElement('canvas'), x = c.getContext('2d'), k = tier.tight && w * h >= 1e6 ? .5 : 1; /* the biggest ones at half size where memory is short */ c.width = w * k; c.height = h * k; x.scale(k, k); draw(x, w, h); const t = new THREE.CanvasTexture(c); if (tier.touch) once(t); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

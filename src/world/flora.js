import { onPlot, GROVE } from './illam.js'; import { tier } from '../core/tier.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, fbm, smooth } from '../core/util.js';
import { M, wind, wettable, canvasTex } from './kit.js';
import { light, plant, still } from '../core/passes.js'; import { groundY, roadX, trackX, PADDY } from './terrain.js'; import { CORE, inHole, road } from './naadu.js';

// Foliage: vertex-shader wind (cost O(1) on the CPU for any number of plants) and sun shining through leaves.
function leafMat(o, sway, key) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: .85, envMapIntensity: .55, ...o }); m.userData.key = key;
  m.onBeforeCompile = s => { s.uniforms.uTime = wind.uTime; s.uniforms.uWind = wind.uWind;
    s.vertexShader = 'uniform float uTime,uWind; attribute float flex;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip=instanceMatrix[3].xyz;
      #else
      vec3 ip=vec3(0.);
      #endif
      float ph=ip.x*.35+ip.z*.27; float gust=.5+.5*sin(uTime*.7+ip.x*.06+ip.z*.05); float amp=flex*${sway.toFixed(3)}*uWind;
      transformed.x+=amp*(sin(uTime*1.7+ph+position.y*.6)*.5+gust*.75); transformed.z+=amp*(cos(uTime*1.3+ph*1.3+position.x*.8)*.4+gust*.35); transformed.y-=amp*abs(sin(uTime*2.9+ph+position.x*1.7+position.z))*.35;`);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.indirectSpecular*=vec3(.34,.40,.16); // leaves are dark, so a full sheen of blue sky would turn them teal
      #if NUM_DIR_LIGHTS > 0
      { float tb=pow(clamp(dot(-geometryViewDir,directionalLights[0].direction),0.,1.),3.); reflectedLight.directDiffuse+=directionalLights[0].color*diffuseColor.rgb*vec3(1.1,1.2,.5)*tb*.15; }
      #endif`); };
  m.customProgramCacheKey = () => 'leaf' + key; return wettable(m, .5);
}
const depthFor = () => null;
export class Geo { constructor() { this.p = []; this.c = []; this.f = []; this.u = []; }
  tri(a, b, c, col, fa, fb, fc, uv) { for (const [v, f, k] of [[a, fa, 0], [b, fb, 1], [c, fc, 2]]) { this.p.push(v[0], v[1], v[2]); this.c.push(col.r, col.g, col.b); this.f.push(f); this.u.push(...(uv ? uv[k] : [0, 0])); } }
  quad(a, b, c, d, col, fa, fb, fc, fd, uv) { this.tri(a, b, c, col, fa, fb, fc, uv && [uv[0], uv[1], uv[2]]); this.tri(a, c, d, col, fa, fc, fd, uv && [uv[0], uv[2], uv[3]]); }
  done(up = 0) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('flex', new THREE.Float32BufferAttribute(this.f, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals();
    if (up) { const n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < n.count; i++) { v.fromBufferAttribute(n, i); if (v.y < 0) v.negate(); v.y += up; v.normalize(); n.setXYZ(i, v.x, v.y, v.z); } } return g; } }
const hsl = (h, s, l) => new THREE.Color().setHSL(h, s, l);

export function palmGeo(seed, H = 11, lean = 2, fr = 21, lf = 26) {
  const R = rng(seed), trunk = new Geo(), leaf = new Geo(), T = t => [lean * t * t, H * t, lean * .25 * Math.sin(t * 3)], rad = t => .21 - .10 * t + .16 * Math.exp(-t * 22), NS = 18, NR = 9;
  for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) { const P = (a, b) => { const t = a / NS, th = b / NR * Math.PI * 2, c = T(t), r = rad(t) * (1 + .06 * (a % 2)); return [c[0] + Math.cos(th) * r, c[1], c[2] + Math.sin(th) * r]; }; const k = hsl(.09, .12, .42 + .1 * (i % 2)), U = (a, b) => [b / NR, a / NS * H * .5]; trunk.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), k, 0, 0, 0, 0, [U(i, j), U(i + 1, j), U(i + 1, j + 1), U(i, j + 1)]); }
  const top = T(1);
  for (let f = 0; f < fr; f++) {
    const az = f * 2.39996 + R() * .3, tier = f / fr, el = 1.25 - tier * 1.75 + R() * .15, L = 3.5 + R() * .8, dead = tier > .93, col = dead ? hsl(.09, .45, .3) : hsl(.21 + R() * .035, .55, .17 + R() * .07 + (1 - tier) * .03);
    const dir = [Math.cos(az), Math.sin(az)], pt = s => { const a = el - s * (1.15 + tier * .35), r = L * s * Math.cos(el * .55 - s * .5) * .95; return [top[0] + dir[0] * r, top[1] + L * (Math.sin(el) * s - (.55 + .35 * tier) * s * s * 1.15), top[2] + dir[1] * r]; }, side = [-dir[1], 0, dir[0]], stem = hsl(.17, .5, .3);
    for (let i = 0; i < 8; i++) { const a = pt(i / 8), b = pt((i + 1) / 8), w = .045 * (1 - i / 9); leaf.quad([a[0] - side[0] * w, a[1], a[2] - side[2] * w], [a[0] + side[0] * w, a[1], a[2] + side[2] * w], [b[0] + side[0] * w, b[1], b[2] + side[2] * w], [b[0] - side[0] * w, b[1], b[2] - side[2] * w], stem, i / 8, i / 8, (i + 1) / 8, (i + 1) / 8); }
    for (let i = 1; i <= lf; i++) for (const sd of [-1, 1]) { const s = .14 + .86 * i / lf, a = pt(s), b = pt(Math.min(1, s + .022)), ll = (.95 * Math.sin(Math.PI * (.16 + s * .78)) + .12) * (.85 + R() * .3), dr = .42 + R() * .3, w = 26 / lf;
      const fw = [dir[0] * ll * .42, 0, dir[1] * ll * .42], m = [a[0] + side[0] * sd * ll * .5 + fw[0] * .5, a[1] - ll * dr * .22, a[2] + side[2] * sd * ll * .5 + fw[2] * .5], tip = [a[0] + side[0] * sd * ll * .86 + fw[0], a[1] - ll * dr, a[2] + side[2] * sd * ll * .86 + fw[2]];
      const m2 = [m[0] + dir[0] * .06 * w, m[1] + .02, m[2] + dir[1] * .06 * w]; b[0] = a[0] + (b[0] - a[0]) * w; b[2] = a[2] + (b[2] - a[2]) * w; leaf.quad(a, m, m2, b, col, s, s * 1.15, s * 1.15, s); leaf.tri(m, tip, m2, col, s * 1.15, s * 1.35, s * 1.15); }
  }
  const nuts = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, g = new THREE.SphereGeometry(.13, ...(tier.i && lf < 16 ? [5, 4] : [8, 6])).toNonIndexed(); g.scale(1, 1.18, 1); g.translate(top[0] + Math.cos(a) * .27, top[1] - .22 - (i % 3) * .14, top[2] + Math.sin(a) * .27); const c = hsl(i % 3 ? .22 : .1, .5, .24), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(n).fill([c.r, c.g, c.b]).flat(), 3)); g.setAttribute('flex', new THREE.Float32BufferAttribute(new Float32Array(n), 1)); nuts.push(g); }
  return { trunk: trunk.done(), leaf: mergeGeometries([leaf.done(.35), ...nuts]) };
}
export function bananaGeo(seed) {
  const R = rng(seed), g = new Geo(), H = 1.9 + R() * .5;
  for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) { const P = (a, b) => { const t = a / 4, th = b / 9 * Math.PI * 2, r = .13 - .07 * t; return [Math.cos(th) * r, H * t, Math.sin(th) * r]; }; g.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), hsl(.2, .35, .3 - .03 * (j % 3)), 0, 0, 0, 0); }
  for (let f = 0; f < 9; f++) { const az = f * 2.4 + R(), el = 1.28 - f * .13, L = 1.9 + R() * .7, d = [Math.cos(az), Math.sin(az)], sd = [-d[1], d[0]], n = 18, base = hsl(.23 + R() * .03, .6, .24 + R() * .08);
    const pt = s => { const c = Math.cos(el - s * 1.0), S = Math.sin(el); return [d[0] * L * s * (c * .6 + .3), H - .1 + L * (S * s - .75 * s * s), d[1] * L * s * (c * .6 + .3)]; }, W = s => s < .12 ? .025 : .33 * Math.pow(Math.sin(Math.PI * Math.min(1, (s - .08) / .95)), .6);
    for (let i = 0; i < n; i++) for (const k of [-1, 1]) { const s0 = i / n, s1 = (i + 1) / n, a = pt(s0), b = pt(s1), w0 = W(s0) * (R() < .2 ? .7 : 1), w1 = W(s1) * (R() < .15 ? .75 : 1), col = i % 2 ? base : base.clone().multiplyScalar(.88); g.quad(a, [a[0] + sd[0] * w0 * k, a[1] - w0 * .42, a[2] + sd[1] * w0 * k], [b[0] + sd[0] * w1 * k, b[1] - w1 * .42, b[2] + sd[1] * w1 * k], b, col, s0, s0 * 1.4, s1 * 1.4, s1); } }
  return g.done(.4);
}
export function tuftGeo(n, h, w, spread, hue, seed) { const R = rng(seed), g = new Geo(); for (let i = 0; i < n; i++) { const a = R() * 6.28, r = R() * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, H = h * (.6 + R() * .6), b = R() * 6.28, l = H * (.2 + R() * .45), c0 = hsl(hue, .5, .10), c1 = hsl(hue - .015 + R() * .03, .58, .26 + R() * .1), px = -Math.sin(b) * w, pz = Math.cos(b) * w, m = [x + Math.cos(b) * l * .3, H * .6, z + Math.sin(b) * l * .3], t = [x + Math.cos(b) * l, H, z + Math.sin(b) * l]; g.quad([x - px, 0, z - pz], [x + px, 0, z + pz], [m[0] + px * .8, m[1], m[2] + pz * .8], [m[0] - px * .8, m[1], m[2] - pz * .8], c0.lerp(c1, .5), 0, 0, .5, .5); g.tri([m[0] - px * .8, m[1], m[2] - pz * .8], [m[0] + px * .8, m[1], m[2] + pz * .8], t, c1, .5, .5, 1); } return g.done(1.6); }
export function crownGeo(seed, n, rx, ry, y0, card, hue) { const R = rng(seed), g = new Geo(), v = new THREE.Vector3(), e = new THREE.Euler(), q = new THREE.Quaternion(), nr = [];
  for (let i = 0; i < n; i++) { let a = R() * 6.28, u = R() * 2 - 1, r = .55 + .45 * Math.cbrt(R()); const s = Math.sqrt(1 - u * u), lump = .8 + .4 * fbm(Math.cos(a) * s * 1.6 + 9, u * 1.6, Math.sin(a) * s * 1.6 + seed, 2), c = [Math.cos(a) * s * rx * r * lump, y0 + u * ry * r * lump, Math.sin(a) * s * rx * r * lump]; q.setFromEuler(e.set(R() * 6, R() * 6, R() * 6)); const S = card * (.7 + R() * .6), P = (x, y) => { v.set(x * S, y * S, 0).applyQuaternion(q); return [c[0] + v.x, c[1] + v.y, c[2] + v.z]; }, col = hsl(hue + R() * .03, .5, (.15 + R() * .1) * (.55 + .55 * (u * .5 + .5) * r)); g.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), col, .5, .5, .6, .6, [[0, 0], [1, 0], [1, 1], [0, 1]]); v.set(c[0] / rx, (c[1] - y0) / ry + .35, c[2] / rx).normalize(); for (let k = 0; k < 6; k++) nr.push(v.x, v.y, v.z); }
  const o = g.done(); o.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); return o; }
const leafCard = () => canvasTex(256, 256, (c) => { const R = rng(5); c.clearRect(0, 0, 256, 256); for (let i = 0; i < 46; i++) { const a = R() * 6.28, r = R() * 88, l = 26 + R() * 18; c.save(); c.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c.rotate(a + R() - .5); const g = 150 + R() * 105 | 0; c.fillStyle = `rgb(${g},${g},${g})`; c.beginPath(); c.moveTo(-l * .5, 0); c.quadraticCurveTo(0, -l * .42, l * .7, 0); c.quadraticCurveTo(0, l * .42, -l * .5, 0); c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-l * .5, 0); c.lineTo(l * .7, 0); c.stroke(); c.restore(); } });

export function buildFlora(scene, colliders) {
  const R = rng(77), O = new THREE.Object3D(), C = new THREE.Color();
  // Plants are bucketed into map cells in one O(n) pass. Each cell is its own InstancedMesh, so the camera,
  // the shadow map and the reflection each draw only the cells they can see.
  const cells = [];
  const bare = (x, z) => road(x, z).d < 4 || !inHole(x, z) || Math.abs(x) > CORE.x1 && Math.abs(z + 122) < 9; // the open country plants its own (land.js), and the ring road starts here
  const inst = (geo, mat, list, { shadow = true, layer = 0, cell = 26, far = 0, lo = null, swap = 34 } = {}) => { const by = new Map(); for (const p of list) { const k = Math.floor(p[0] / cell) + ',' + Math.floor(p[2] / cell); by.has(k) ? by.get(k).push(p) : by.set(k, [p]); }
    for (const l of by.values()) { const m = new THREE.InstancedMesh(geo, mat, l.length); let cx = 0, cz = 0; l.forEach((p, i) => { cx += p[0] / l.length; cz += p[2] / l.length; O.position.set(p[0], p[1], p[2]); O.rotation.set(p[5] || 0, p[3], p[6] || 0); O.scale.setScalar(bare(p[0], p[2]) ? 0 : p[4]); O.updateMatrix(); m.setMatrixAt(i, O.matrix); const k = .82 + R() * .34; m.setColorAt(i, C.setRGB(k * (.95 + R() * .12), k, k * .95)); }); m.castShadow = shadow; m.receiveShadow = true; m.userData.soft = mat !== M.palmBark && mat !== M.bark; m.layers.set(layer); m.computeBoundingSphere(); m.boundingSphere.radius += 1.5; scene.add(still(m)); light(m, lo); plant(m, lo, cx, cz, swap); if (far) cells.push([m, cx, cz, far + cell * .7]); } };
  const palmLeaf = leafMat({ roughness: .6 }, .55, 'palm'), soft = leafMat({}, .16, 'soft'), card = leafMat({ map: leafCard(), alphaTest: .45 }, .12, 'card');
  const blocked = (x, z, m = 0) => onPlot(x, z, m) || (m > 0 && GROVE.some(g => Math.hypot(g[0] - x, g[1] - z) < 1.6)) || (z < -54 + m && z > -176 - m && Math.abs(x) < 70 + m) || (z < 15 && z > -24 && Math.abs(x - trackX(z)) < 2.2 + m) || (x > -10.5 - m && x < -3 && z > -38.5 - m && z < -29.5 + m) || Math.abs(x - roadX(z)) < 3.1 + m || (x > 6 - m && x < 21 + m && z > 10 - m && z < 33 + m) || (x > 3.4 - m && x < 14 + m && z > -43 - m && z < -13 + m);
  const home = (x, z, m = .6) => x > 20 - m && x < 39 + m && z > 11 - m && z < 33 + m; // Soman's back yard: cleared ground
  const inPaddy = (x, z) => x > PADDY.x0 && x < PADDY.x1 && z > PADDY.z0 && z < PADDY.z1;

  // Coconut palms: hand-placed framing palms, then procedural instancing.
  const near = [[], [], []], far = [[], []];
  const hero = [[-6.2, 28], [-6.4, 17], [-6.6, -7], [-6.2, -26.5], [-6.4, -44], [6.2, 4], [7.8, -2], [6.4, -9], [13.8, -12.5], [13.6, -23.4], [15, -24], [23, 14], [22.8, 27], [18, 34.5], [9, 36], [15.6, -36], [14.8, -45], [6.5, -47]].filter(p => !onPlot(...p, .2));
  hero.forEach(([x, z], i) => { near[i % 3].push([x, groundY(x, z) - .1, z, x < 0 ? 2.6 + R() : R() * 6.28, .82 + R() * .3]); colliders.push([x, z, .35]); });
  for (let i = 0, n = 0; i < 1600 && n < 150; i++) { const a = R() * 6.28, r = 20 + R() * 90, x = Math.cos(a) * r, z = Math.sin(a) * r * 1.1; if (blocked(x, z, 1.5)) continue; if (inPaddy(x, z)) { const cx = (x + 100) % 13; if (Math.min(cx, 13 - cx) > .5 || R() > .5) continue; } n++; (r < 34 && x > 0 ? near[n % 3] : far[n % 2]).push([x, groundY(x, z) - .15, z, R() * 6.28, .75 + R() * .5]); }
  const clear = l => { for (let i = l.length - 1; i >= 0; i--) if (home(l[i][0], l[i][2])) l.splice(i, 1); }; [...near, ...far].forEach(clear); for (let i = colliders.length - 1; i >= 0; i--) if (Array.isArray(colliders[i]) && colliders[i][2] === .35 && home(colliders[i][0], colliders[i][1])) colliders.splice(i, 1);
  const inWalk = (x, z) => x > -48 && x < 50 && z < 40 && z > -174; for (const l of [...near, ...far]) for (const p of l) if (inWalk(p[0], p[2])) colliders.push([p[0], p[2], .24 * p[4]]);
  near.forEach((l, i) => { const g = palmGeo(11 + i, [10.5, 12.5, 9][i], [2.2, 1.2, 3.1][i], tier.i === 2 ? 15 : 21, tier.i === 2 ? 14 : 26); inst(g.trunk, M.palmBark, l); inst(g.leaf, palmLeaf, l, { lo: tier.i ? palmGeo(11 + i, [10.5, 12.5, 9][i], [2.2, 1.2, 3.1][i], 15, 9).leaf : null }); });
  far.forEach((l, i) => { const g = palmGeo(31 + i, 11 + i, 1.8, 13, 9); inst(g.trunk, M.palmBark, l, { shadow: false }); inst(g.leaf, palmLeaf, l, { shadow: false }); });

  const scatter = (n, tries, f) => { const l = []; for (let i = 0; i < tries && l.length < n; i++) { const p = f(); if (p) l.push([p[0], groundY(p[0], p[1]) - .03, p[1], R() * 6.28, p[2] ?? (.75 + R() * .5)]); } return l; };
  const ban = scatter(46, 900, () => { const x = 4.8 + R() * 32, z = -52 + R() * 100; return !blocked(x, z, .3) && fbm(x * .1, z * .1, 8) > .43 && [x, z]; }); [[7.4, 31], [8.6, 32], [20, 12.6], [21, 13.8], [13.2, -40.8], [12.6, -42]].forEach(([x, z]) => ban.push([x, groundY(x, z), z, R() * 6, 1.05]));
  clear(ban); for (const p of ban) colliders.push([p[0], p[2], .17 * p[4]]);
  [0, 1].forEach(k => inst(bananaGeo(3 + k), soft, ban.filter((_, i) => i % 2 === k)));
  // Mango / jackfruit crowns, hedges and hibiscus.
  const trees = [[25, 3], [11, 6.5], [20, -15], [18.5, -31], [-49, 10], [-50, -25], [20, 40], [33, 24.5], [12, -52], [26, -42]].map(([x, z]) => [x, groundY(x, z) - .1, z, R() * 6, .85 + R() * .4]); Object.assign(trees.find(t => t[0] === 33), { 3: 0, 4: 1.12 });
  for (let i = 0; i < 70; i++) { const a = R() * 6.28, r = 55 + R() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!inPaddy(x, z) && !blocked(x, z, 2)) trees.push([x, groundY(x, z) - .2, z, R() * 6, 1.1 + R() * .9]); }
  const tk = new Geo(); for (const [ax, ay, az, bx, by, bz, r0, r1] of [[0, 0, 0, .1, 3, .1, .34, .24], [.1, 2.8, .1, 1.5, 5, .6, .17, .07], [.1, 2.8, .1, -1.4, 5.2, -.4, .17, .07], [.1, 2.8, .1, .1, 5.6, -1.2, .15, .06]]) for (let j = 0; j < 9; j++) { const c = (a, t) => { const th = a / 9 * 6.2832, r = t ? r1 : r0; return [(t ? bx : ax) + Math.cos(th) * r, t ? by : ay, (t ? bz : az) + Math.sin(th) * r]; }; tk.quad(c(j, 0), c(j, 1), c(j + 1, 1), c(j + 1, 0), hsl(.08, .2, .5), 0, 0, 0, 0, [[j / 5, 0], [j / 5, 2], [(j + 1) / 5, 2], [(j + 1) / 5, 0]]); }
  const nt = trees.slice(0, 10), ft = trees.slice(10); inst(tk.done(), M.bark, trees); inst(crownGeo(4, 430, 3, 2.3, 5.6, .60, .245), card, nt, { lo: tier.i ? crownGeo(4, 160, 3, 2.3, 5.6, .95, .245) : null, swap: 42 }); inst(crownGeo(4, 150, 3.2, 2.5, 5.6, 1.0, .245), card, ft, { shadow: false }); trees.forEach((t, i) => { if (i < 10 || inWalk(t[0], t[2])) colliders.push([t[0], t[2], .36 * t[4]]); });
  const hedge = []; for (let z = -58; z < 152; z += z > 58 ? 1.5 : .9) for (const s of [-1, 1]) { const x = roadX(z) + s * (3.7 + R() * .9); if (s < 0 ? R() < .5 : (z > 9 && z < 34) || (z < -13 && z > -44)) continue; if (s < 0 && z < 17 && z > -44) continue; if (s > 0 && z > -5 && z < 0) continue; /* the way in to the gatehouse */ if (z < -53.2) continue; // the river path crosses here
     hedge.push([x, groundY(x, z) - .05, z, R() * 6, .5 + R() * .6]); }
  for (let i = 0; i < 26; i++) { const x = i < 13 ? 21.6 : 7 + R() * 14, z = i < 13 ? 11 + i * 1.7 : 33.6; hedge.push([x, .15, z, R() * 6, .8 + R() * .5]); }
  clear(hedge); for (const h of hedge) if (inWalk(h[0], h[2])) colliders.push([h[0], h[2], .58 * h[4], h[1] + 1.1 * h[4]]);
  inst(crownGeo(8, 130, .72, .6, .55, .24, .25), card, hedge, { cell: 16, lo: tier.i ? crownGeo(8, 48, .72, .6, .55, .38, .25) : null, swap: 30 });
  const fl = new Geo(); for (let i = 0; i < 5; i++) { const a = i * 1.2566, c = hsl(.985, .85, .36); fl.quad([0, 0, 0], [Math.cos(a - .45) * .075, .035, Math.sin(a - .45) * .075], [Math.cos(a) * .1, .015, Math.sin(a) * .1], [Math.cos(a + .45) * .075, .035, Math.sin(a + .45) * .075], c, .2, .2, .2, .2); } fl.quad([0, 0, .006], [0, 0, -.006], [.02, .1, -.006], [.02, .1, .006], hsl(.12, .9, .55), .2, .2, .2, .2);
  const fls = []; hedge.forEach((h, i) => { if (i % 3) return; for (let k = 0; k < 9; k++) { const a = R() * 6.28, u = R(), r = .7 * h[4], s = Math.sqrt(1 - u * u * .8); fls.push([h[0] + Math.cos(a) * r * s, h[1] + (.6 + u * .52) * h[4], h[2] + Math.sin(a) * r * s, a, 1 + R() * .4, (R() - .5) * 1.4, -(.4 + R())]); } }); inst(fl.done(.3), soft, fls, { shadow: false, layer: 1, cell: 16, far: 32 });
  // Grass and rice, procedural instancing; both skip the reflection pass.
  const grass = scatter(13000, 32000, () => { const z = R() < .7 ? -58 + R() * 116 : 58 + R() * 94, x = roadX(z) + (R() < .5 ? -1 : 1) * (2.2 + Math.pow(R(), 1.7) * 17); if (blocked(x, z, -.9) || inPaddy(x - .3, z)) return; return fbm(x * .5, z * .5, 2, 2) > .27 && [x, z, .5 + R() * .8]; }); { const dirt = [...colliders]; for (const p of scatter(6500, 16000, () => { const x = -46 + R() * 92, z = -153 + R() * 77; if (Math.abs(x) < 7.8 || Math.abs(z + 122) < 7.4 || fbm(x * .3, z * .3, 6, 2) < .42) return; for (const o of dirt) if (!Array.isArray(o) && x > o.x0 - .15 && x < o.x1 + .15 && z > o.z0 - .15 && z < o.z1 + .15) return; return [x, z, .55 + R() * .9]; })) grass.push(p); } inst(tuftGeo(7, .30, .013, .14, .225, 1), soft, grass, { shadow: false, layer: 1, cell: 11, far: 30 });
  const rice = []; for (let x = PADDY.x0 + 1; x < PADDY.x1 - .8; x += .46) for (let z = PADDY.z0 + 1; z < PADDY.z1 - 1; z += .46) { if (groundY(x, z) > -.3 || onPlot(x, z, -.3) || (x < -24 && R() < .55) || fbm(x * .07, z * .07, 4, 2) < .34) continue; rice.push([x + R() * .1, -.42, z + R() * .1, R() * 6, .85 + R() * .4 + (x < -24 ? .5 : 0)]); } inst(tuftGeo(7, .60, .013, .07, .205, 2), soft, rice, { shadow: false, layer: 1, cell: 13, far: 42 });
  return { cells, palmLeaf, card, soft, shrub: [crownGeo(12, 210, .95, .85, .55, .26, .25), crownGeo(17, 240, 1.05, .8, .5, .30, .235)], shrubLo: tier.i ? [crownGeo(12, 74, .95, .85, .55, .42, .25), crownGeo(17, 84, 1.05, .8, .5, .48, .235)] : [], counts: { grass: grass.length, rice: rice.length, palms: hero.length + 150 } };
}

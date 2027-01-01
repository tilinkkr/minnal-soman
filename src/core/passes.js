// The shadow map and the puddle mirror draw the world again, small and soft. On phones and weak laptops they draw the far shapes, which
// nobody can tell apart there, so the frame that refreshes them costs about as much as the frames around it and movement stays even.
import { tier } from './tier.js';
const list = []; let was = [];
// mesh: what is drawn. lo: its light shape. hi: only swap while this one is on (the mesh may already show its far shape).
export function light(mesh, lo, hi = mesh.geometry) { if (tier.i && lo && lo !== hi) { if (!lo.boundingSphere) lo.boundingSphere = hi.boundingSphere?.clone() ?? (lo.computeBoundingSphere(), lo.boundingSphere); list.push([mesh, hi, lo]); } return mesh; }
export function thin(draw) { for (const [m, hi, lo] of list) if (m.geometry === hi) { m.geometry = lo; was.push(m, hi); } try { return draw(); } finally { for (let i = 0; i < was.length; i += 2) was[i].geometry = was[i + 1]; was.length = 0; } }
// People and vehicles. far: for each mesh, [mesh, near, far]. make(mesh, shape, step) gives lighter versions of `far`: step 1 is drawn beyond d[0] metres,
// step 2 beyond d[1] and in the two passes above. dust: parts smaller than a dot from d[1] on (eyelids, teeth); the mirror never draws them.
const movers = [];
export function lighten(root, far, make, d, dust = []) {
  if (!tier.i) return; const two = new Map(far.map(([m, a, b]) => [m, [a, b]])), L = [];
  root.traverse(m => { if (!m.isMesh || m.isInstancedMesh) return; const [a, b] = two.get(m) || [m.geometry, m.geometry], n = (b.index ? b.index.count : b.attributes.position.count) / 3, c = n > 400 && make(m, b, 2); if (!c) { light(m, b, a); return; } const q = make(m, b, 1) || b; if (!b.boundingSphere) b.computeBoundingSphere(); q.boundingSphere ??= b.boundingSphere; light(m, c, a); light(m, c, b); if (q !== b) light(m, c, q); L.push([m, b, q, c]); });
  for (const m of dust) m.layers.set(1);
  movers.push({ root, L, a: d[0] * d[0], b: d[1] * d[1], dust, now: 0 });
}
// Parts whose shadow falls inside the shadow of a bigger part (collar, buttons, door handles) cast none of their own: each would be a draw call for nothing seen.
export function plainShadow(root, keep, least = 0) { if (!tier.i) return; const L = []; root.traverse(m => { if (!m.isMesh || !m.castShadow) return; const g = m.geometry; if (!g.boundingSphere) { if (!g.attributes.position.array) return; g.computeBoundingSphere(); } L.push([g.boundingSphere.radius, m]); }); L.sort((a, b) => b[0] - a[0]).forEach(([r, m], i) => { if (i >= keep || r < least) m.castShadow = m.userData.cast = false; }); }
// k: how much smaller a thing looks here than through the ordinary lens on a laptop, squared; on a small screen the light shapes come sooner.
export function moverDetail(p, k = 1) { for (const o of movers) { const g = o.root; if (!g.visible) continue; const dx = g.position.x - p.x, dy = g.position.y - p.y, dz = g.position.z - p.z, q = (dx * dx + dy * dy + dz * dz) * k, v = q > o.b * (o.now > 1 ? .85 : 1) ? 2 : q > o.a * (o.now > 0 ? .85 : 1) ? 1 : 0;
  if ((v === 2) !== (o.now === 2)) for (const m of o.dust) m.layers.mask = v === 2 ? 0 : 2; if (!v && !o.now) continue; o.now = v; for (const e of o.L) { const m = e[0], h = m.geometry; if ((h === e[1] || h === e[2] || h === e[3]) && h !== e[v + 1]) m.geometry = e[v + 1]; } } }
// Houses, shops, walls: everything big that stands still. Two lighter versions share the points of the first and only need their own list of corners.
// They come where a grid step is smaller than a dot on this screen. One eighth of the list is looked at in a frame.
// Big shapes keep their points in memory until their light versions are made; after that the graphics chip has the only copy.
let held = []; export const hold = (g, n) => { if (!held || !tier.i || n < 3600) return false; held.push(g); return true; };
const fixed = [], STEPS = [[.05, 26], [.13, 62]]; let turn = 0;
export function* stand(scene, skip, make) { if (!tier.i) return; const taken = new Set(list.map(l => l[0])), L = [], S = { c: null }; scene.traverse(m => { if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.isBatchedMesh || !m.frustumCulled || taken.has(m) || m.material.isShaderMaterial || m.geometry.morphAttributes.position) return; for (let p = m; p; p = p.parent) if (skip.has(p)) return; L.push(m); });
  for (const m of L) { const g = m.geometry, p = g.attributes.position; if (!p?.array || p.usage !== 35044 || !g.attributes.normal || g.groups.length || (g.index || p).count < 3600) continue; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius > 45 || g.boundingSphere.radius < .5) continue; const a = make(g, STEPS[0][0], 'far1'); yield; const b = make(g, STEPS[1][0], 'far2'); yield; for (const q of [a, b]) q.boundingSphere = g.boundingSphere; light(m, a, g); fixed.push([m, g, a, b]); }
  const H = held; held = null; for (const g of H) for (const b of [...Object.values(g.attributes), g.index]) if (b) { if (b.version >= 0 && b.sent) b.array = null; else b.late = true; } }
export function standDetail(p, k) { for (let i = turn = (turn + 1) % 8; i < fixed.length; i += 8) { const f = fixed[i], m = f[0], s = f[1].boundingSphere, e = m.matrixWorld.elements, c = s.center, x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12] - p.x, y = e[1] * c.x + e[5] * c.y + e[9] * c.z + e[13] - p.y, z = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14] - p.z, d = (Math.sqrt(x * x + y * y + z * z) - s.radius) * k, g = d > STEPS[1][1] ? f[3] : d > STEPS[0][1] ? f[2] : f[1]; if (m.geometry !== g && (m.geometry === f[1] || m.geometry === f[2] || m.geometry === f[3])) m.geometry = g; } }
export const counts = () => ({ fixed: fixed.length, movers: movers.length, list: list.length });
// Plants swap to their far shape by themselves, cell by cell.
const plants = []; export const plant = (mesh, lo, x, z, d) => { if (tier.i && lo) plants.push([mesh, mesh.geometry, lo, x, z, d * d]); };
export function plantDetail(p) { for (const [m, hi, lo, x, z, q] of plants) { const dx = x - p.x, dz = z - p.z; m.geometry = dx * dx + dz * dz > q ? lo : hi; } }
// Things that never move need no new matrix every frame.
export const still = o => { o.updateMatrix(); o.matrixAutoUpdate = false; return o; };
// Where everything stands, worked out once for a picture and only for what is shown. The shadow map, the mirror and the picture all read the same
// answer. A thing that was hidden is worked out again from the top when it comes back.
export function settle(o, f = false) {
  if (!o.visible) { o.late = true; return; } if (o.late) { o.late = false; f = true; }
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || f) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); o.matrixWorldNeedsUpdate = false; f = true; if (o.isSkinnedMesh && o.bindMode === 'attached') o.bindMatrixInverse.copy(o.matrixWorld).invert(); }
  const c = o.children; for (let i = 0; i < c.length; i++) settle(c[i], f);
}
// One material on two kinds of mesh (with and without a moving face, say) makes three.js choose its shader anew at every change between them, in every
// frame. So each kind gets its own view of the material: a thin object that reads everything from the original, colours and switches included.
const sorts = new WeakMap(), kindOf = o => { const g = o.geometry, m = g.morphAttributes; return (o.isSkinnedMesh ? 1 : 0) + (o.isInstancedMesh ? 2 : 0) + (o.isInstancedMesh && o.instanceColor ? 4 : 0) + (o.isBatchedMesh ? 8 : 0) + (g.attributes.color?.itemSize === 4 ? 16 : 0) + (g.attributes.tangent ? 32 : 0) + 64 * (m.position?.length || m.normal?.length || 0); };
export function oneKind(root) { const own = m => Object.hasOwn(m, 'isView') ? Object.getPrototypeOf(m) : m, fit = (m, k) => { m = own(m); let S = sorts.get(m); if (!S) sorts.set(m, S = new Map()); let v = S.get(k); if (!v) { v = S.size ? Object.create(m) : m; if (v !== m) v.isView = true; S.set(k, v); } return v; };
  root.traverse(o => { if (!o.isMesh || !o.material || !o.geometry) return; const k = kindOf(o); if (Array.isArray(o.material)) { const A = o.material.map(m => fit(m, k)); if (A.some((m, i) => m !== o.material[i])) o.material = A; } else { const m = fit(o.material, k); if (m !== o.material) o.material = m; } }); }

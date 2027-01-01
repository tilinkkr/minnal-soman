// The shadow map and the puddle mirror draw the world again, small and soft. On phones and weak laptops they draw the far shapes, which
// nobody can tell apart there, so the frame that refreshes them costs about as much as the frames around it and movement stays even.
import { tier } from './tier.js';
const list = []; let was = [];
// mesh: what is drawn. lo: its light shape. hi: only swap while this one is on (the mesh may already show its far shape).
export function light(mesh, lo, hi = mesh.geometry) { if (tier.i && lo && lo !== hi) { if (!lo.boundingSphere) lo.boundingSphere = hi.boundingSphere?.clone() ?? (lo.computeBoundingSphere(), lo.boundingSphere); list.push([mesh, hi, lo]); } return mesh; }
export function thin(draw) { for (const [m, hi, lo] of list) if (m.geometry === hi) { m.geometry = lo; was.push(m, hi); } try { return draw(); } finally { for (let i = 0; i < was.length; i += 2) was[i].geometry = was[i + 1]; was.length = 0; } }
// People and vehicles. far: for each mesh, [mesh, near, far]; make(shape) gives the lightest version, used in the two passes and, for
// vehicles, beyond `d` metres as well.
const movers = [];
export function lighten(root, far, make, d = 0) {
  if (!tier.i) return; const two = new Map(far.map(([m, a, b]) => [m, [a, b]])), L = [];
  root.traverse(m => { if (!m.isMesh || m.isInstancedMesh) return; const [a, b] = two.get(m) || [m.geometry, m.geometry], n = (b.index ? b.index.count : b.attributes.position.count) / 3, c = n > 400 && make(m, b); if (!c) { light(m, b, a); return; } light(m, c, a); light(m, c, b); L.push([m, b, c]); });
  if (d) movers.push([root, L, d * d, false]);
}
export function moverDetail(p) { for (const o of movers) { const g = o[0], dx = g.position.x - p.x, dz = g.position.z - p.z, out = dx * dx + dz * dz > o[2]; if (!out && !o[3]) continue; o[3] = out; for (const [m, b, c] of o[1]) if (out ? m.geometry === b : m.geometry === c) m.geometry = out ? c : b; } }
// Plants swap to their far shape by themselves, cell by cell.
const plants = []; export const plant = (mesh, lo, x, z, d) => { if (tier.i && lo) plants.push([mesh, mesh.geometry, lo, x, z, d * d]); };
export function plantDetail(p) { for (const [m, hi, lo, x, z, q] of plants) { const dx = x - p.x, dz = z - p.z; m.geometry = dx * dx + dz * dz > q ? lo : hi; } }
// Things that never move need no new matrix every frame.
export const still = o => { o.updateMatrix(); o.matrixAutoUpdate = false; return o; };

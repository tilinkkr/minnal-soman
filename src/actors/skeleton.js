// The 19-bone skeleton. No rendering in here, so the motion tests can run it in Node.
import * as THREE from 'three';
export const A = .61, sA = Math.sin(A), cA = Math.cos(A), SH = [.166, 1.386, -.005], L1 = .285, L2 = .255, HEAD = [0, 1.615, .012];
export const along = (s, t) => [s * (SH[0] + sA * t), SH[1] - cA * t, SH[2]];
export const J = { hips: [0, .95, 0], spine: [0, 1.06, 0], chest: [0, 1.24, 0], neck: [0, 1.46, -.012], head: [0, 1.555, -.005], armL: along(1, 0), foreL: along(1, L1), handL: along(1, L1 + L2), armR: along(-1, 0), foreR: along(-1, L1), handR: along(-1, L1 + L2), thighL: [.092, .92, 0], shinL: [.1, .50, .006], footL: [.1, .085, -.005], thighR: [-.092, .92, 0], shinR: [-.1, .50, .006], footR: [-.1, .085, -.005] };
export const PAR = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
export const NAMES = Object.keys(J), ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export function buildBones() {
  const bones = {}, root = new THREE.Group(), body = new THREE.Group(), list = NAMES.map(n => { const b = new THREE.Bone(); b.name = n; return bones[n] = b; });
  for (const n of NAMES) { const p = PAR[n], a = J[n], q = p ? J[p] : [0, 0, 0]; bones[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) bones[p].add(bones[n]); }
  root.add(body); body.add(bones.hips); root.updateMatrixWorld(true); return { bones, root, body, list };
}

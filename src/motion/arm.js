// STEP 12 hand IK: damped least squares on the arm Jacobian, dTheta = J^T (J J^T + lambda^2 I)^-1 e.
import * as THREE from 'three';
import { clamp } from '../core/util.js';
const V = () => new THREE.Vector3(), a = [V(), V(), V(), V()], J = [V(), V(), V(), V()], e = V(), y = V(), el = V(), wr = V(), up = V(), fo = V(), qf = new THREE.Quaternion(), dq = new THREE.Quaternion(), w = V(), M = new THREE.Matrix3(), inv = new THREE.Matrix3();
export const LAMBDA = .06, ELBOW = [.04, 2.55];
// shoulder: world/char position. qa: upper-arm rotation (same space, modified). bend: elbow angle. Returns {bend, err}.
export function solveArm(shoulder, qa, bend, target, rig, iters = 8, lambda = LAMBDA) {
  let err = 0; for (let n = 0; n < iters; n++) {
    up.copy(rig.upper).applyQuaternion(qa); el.copy(shoulder).add(up); a[3].copy(rig.hinge).applyQuaternion(qa); qf.setFromAxisAngle(rig.hinge, bend).premultiply(qa); fo.copy(rig.lower).applyQuaternion(qf); wr.copy(el).add(fo); e.subVectors(target, wr); err = e.length(); if (err < 5e-4) break; if (err > .16) e.multiplyScalar(.16 / err);
    a[0].set(1, 0, 0); a[1].set(0, 1, 0); a[2].set(0, 0, 1); w.subVectors(wr, shoulder); for (let i = 0; i < 3; i++) J[i].crossVectors(a[i], w); J[3].crossVectors(a[3], fo); if ((bend <= ELBOW[0] && J[3].dot(e) < 0) || (bend >= ELBOW[1] && J[3].dot(e) > 0)) J[3].set(0, 0, 0);
    let xx = lambda * lambda, yy = xx, zz = xx, xy = 0, xz = 0, yz = 0; for (const j of J) { xx += j.x * j.x; yy += j.y * j.y; zz += j.z * j.z; xy += j.x * j.y; xz += j.x * j.z; yz += j.y * j.z; } M.set(xx, xy, xz, xy, yy, yz, xz, yz, zz); inv.copy(M).invert(); y.copy(e).applyMatrix3(inv);
    w.set(J[0].dot(y), J[1].dot(y), J[2].dot(y)); const ang = w.length(); if (ang > 1e-7) { dq.setFromAxisAngle(w.divideScalar(ang), Math.min(ang, .7)); qa.premultiply(dq).normalize(); } bend = clamp(bend + clamp(J[3].dot(y), -.7, .7), ...ELBOW); }
  return { bend, err };
}

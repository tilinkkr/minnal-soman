# Movement and camera: overview

All 15 steps are running code, not plans. Each file says what the step does, which numbers it uses, where it lives and how it was checked.

| Step | File |
|---|---|
| 1. Gait | [01_gait.md](01_gait.md) |
| 2. Foot locking | [02_foot_locking.md](02_foot_locking.md) |
| 3. Counter rotation | [03_counter_rotation.md](03_counter_rotation.md) |
| 4. Overlapping action | [04_overlapping_action.md](04_overlapping_action.md) |
| 5. Additive lean | [05_additive_lean.md](05_additive_lean.md) |
| 6. Stride warping | [06_stride_warping.md](06_stride_warping.md) |
| 7. Anticipation | [07_anticipation.md](07_anticipation.md) |
| 8. Hang time | [08_hang_time.md](08_hang_time.md) |
| 9. Landing recovery | [09_landing_recovery.md](09_landing_recovery.md) |
| 10. Motion warping | [10_motion_warping.md](10_motion_warping.md) |
| 11. Surface normal | [11_surface_normal.md](11_surface_normal.md) |
| 12. Hand IK | [12_hand_ik.md](12_hand_ik.md) |
| 13. Inertialization | [13_inertialization.md](13_inertialization.md) |
| 14. Kinetic chain | [14_kinetic_chain.md](14_kinetic_chain.md) |
| 15. Active ragdoll | [15_active_ragdoll.md](15_active_ragdoll.md) |
| Extra: flight and energy | [16_flight_and_energy.md](16_flight_and_energy.md) |
| Extra: the scene camera | [17_scene_camera.md](17_scene_camera.md) |

## The order inside one frame

`Rig.updateRig()` in `src/motion/rig.js` runs the steps in this order. Changing the order breaks them: feet must be locked after the pelvis has moved, and hands must be solved after the chest has turned.

1. Measure real speed and turning
2. Gait and stride warping (1, 6)
3. Jump, hang time, landing (7, 8, 9)
4. Slope, counter rotation, lean (11, 3, 5)
5. Strike and flinch (14, 15)
6. Inertialization of the upper body (13)
7. Pelvis height, then foot locking and surface normal (2, 11)
8. Inertialization of the legs (13)
9. Hands (12)

Cloth and springs (4) run last, in `src/actors/character.js`. Motion warping (10) moves the body before all of this. One character costs 0.018 ms per frame in `npm test`. The cost grows in a straight line with the number of characters.

## The camera for keyboard players

The camera is in `src/game/camera.js`. A player using only W A S D never needs the mouse.

| Behaviour | Value |
|---|---|
| Swings behind Soman | time constant 0.45 s walking, 0.28 s running |
| Fastest turn | 1.15 rad/s walking, 1.45 rad/s running |
| Walking toward the lens (S) | the view does not spin round |
| Mouse touched | the mouse has control for 1.3 s, then the camera helps again |
| Looks ahead of him | 0.6 m walking, 1.9 m running |
| Wall in the way | moves in within 0.05 s, back out over 0.60 s |
| Height | critically damped spring, omega 6, so steps do not jolt the view |
| Fight | frames both men from the side, 1.0 rad off the line between them |
| People right in front of the lens | hidden while the player has control |
| After a cutscene | glides from the last shot into play in 0.4 to 1.3 s, no cut |
| Scooter | tips 15 % of the bank, at most 2.5 degrees |

## Running the checks

```
npm test
```

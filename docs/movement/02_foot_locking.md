# Step 2: Foot locking

**What the player sees.** A planted foot stays on its patch of red earth. No sliding.

## How it works

1. When a foot lands, its world position is stored. The leg is then solved from hip to that point.
2. The ankle pivots about the heel at landing and about the ball at push-off, so the contact point stays still while the foot rolls.
3. A swinging foot aims at a predicted landing point that is updated every frame, so turning mid-step still lands under the body.
4. Standing still, the feet hold until the body has moved 11 cm or turned 0.5 rad, then one foot takes a corrective step.
5. If a leg cannot reach, the pelvis sinks until it can. This avoids a knee snapping straight.
6. The landing event also makes the footstep sound and the dust puff.

## Numbers in the code

| Setting | Value |
|---|---|
| Longest leg reach before the pelvis drops | 98.5 % |
| Largest pelvis drop | 22 cm |
| Corrective step | 0.27 s |
| Slip measured, worst case | 0.37 cm |

## Where it lives

- `src/motion/legs.js`: `Legs.plant()`, `Legs.update()`, `Legs.ankle()`, `twoBone()`
- `src/motion/rig.js`: `solveLegs()`

## How it is checked

`npm test` measures how far the planted ball of the foot moves: 0.01 cm careful, 0.37 cm walking, 0.26 cm running. The brief set 1.5 cm as the drift limit.

## If you want to change the feel

Raise the 0.11 m threshold in `Legs.update()` if characters shuffle too often while standing.

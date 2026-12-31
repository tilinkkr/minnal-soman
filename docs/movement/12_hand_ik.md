# Step 12: Hand IK

**What the player sees.** Both hands stay on the kettle, his palm finds a post beside him, and his hands stay on the scooter grips over every bump.

## How it works

1. The arm is solved with damped least squares on four joints: three at the shoulder, one at the elbow.
2. The damping keeps the arm calm when the target is out of reach. It just points.
3. Carried things ride on their own spring in front of the chest, and the hands are solved onto their handles.
4. A carried pot tilts when he speeds up or turns. Past its limit it spills, so walking gently is the game.
5. Near a post or tree, the closer hand reaches out and rests on it.
6. Punches use the same solver, with the fist path as the target.

## Numbers in the code

| Setting | Value |
|---|---|
| Damping | 0.06 |
| Passes | up to 10 per arm per frame |
| Elbow range | 0.04 to 2.55 rad |
| Bracing distance | 0.58 m |
| Spill limit | 0.16 rad of tilt |

## Where it lives

- `src/motion/arm.js`: `solveArm()`
- `src/motion/rig.js`: `arms()`, `setHand()`
- `src/game/carry.js`: `Carry`
- `src/game/ride.js`: `mount()` for the grips
- `src/main.js`: bracing

## How it is checked

`npm test`: 300 of 300 random targets reached within 1 cm, and an unreachable target stays steady.

## If you want to change the feel

To make carrying easier, raise `limit` where `carry.take()` is called.

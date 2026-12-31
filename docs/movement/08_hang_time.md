# Step 8: Hang time

**What the player sees.** The scooter leaves the broken bridge, everything slows, and the chapter card appears while they hang in the air.

## How it works

1. Gravity depends on vertical speed: normal going up, light around the top, heavy coming down.
2. Soman and the scooter use the same rule.
3. At the top the pose spreads, and it closes again on the way down.
4. The bridge leap adds slow motion at take-off. Just before the top the picture holds, and the scene ends there.
5. The last punch of the brawl uses the same idea: quarter speed while the camera swings around the two men.

## Numbers in the code

| Setting | Value |
|---|---|
| Going up | 1.0 g |
| Near the top (below 1.8 m/s) | 0.62 g |
| Coming down | 1.38 g |
| Bridge leap | 0.22 speed |
| Final punch | 0.25 speed, camera orbit of 0.95 rad (54 degrees) |

## Where it lives

- `src/motion/air.js`: `gravityScale()`
- `src/game/ride.js`: airborne part of `update()`
- `src/story/chapter1.js`: states `leap` and `lucky`

## How it is checked

`npm test`: a 0.69 m jump lasts 0.91 s, of which 0.59 s is near the top.

## If you want to change the feel

`APEX` sets how long the float lasts. The 1.38 sets how hard he comes down.

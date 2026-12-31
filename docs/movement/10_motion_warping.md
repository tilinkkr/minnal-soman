# Step 10: Motion warping

**What the player sees.** A punch thrown from a step too far still lands on the jaw. A dodge ends exactly where it should.

## How it works

1. Each move has a target point that is read again every frame, so the target may move.
2. Each frame removes the same share of the remaining distance as the ease curve has left.
3. Correction is therefore zero where the curve is still, so the feet do not skate, and the last frame is exact.
4. If the target is too far to be believable, the warp is refused and he simply swings where he stands.

## Numbers in the code

| Setting | Value |
|---|---|
| Player strike | ends at 92 % of the time to impact, at most 1.9 m |
| Enemy strike | ends on impact, at most 2.4 m |
| Dodge | 1.05 m in 0.30 s |
| Slow motion after a clean dodge | 0.55 s at 0.38 speed |

## Where it lives

- `src/motion/warp.js`: `Warp.start()`, `Warp.update()`
- `src/game/fight.js`: `attack()`, `tryDodge()`, enemy `strike` state

## How it is checked

`npm test` warps to a moving target and lands on it exactly.

## If you want to change the feel

`maxStretch` decides how generous the reach is. Above 2.5 m it looks like gliding.

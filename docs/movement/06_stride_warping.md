# Step 6: Stride warping

**What the player sees.** His steps get longer when he hurries and shorter when he slows, instead of the same step played faster.

## How it works

1. The real ground speed is compared with the gait's own speed.
2. The stride is stretched by that ratio to the power 0.6. The step rate takes up the rest, as it does in people.
3. Speed is read from how far the body really moved. Player input, cutscene walks and motion warps all animate the same way.
4. Longer strides lower the pelvis a little so the legs can reach.
5. With something in his hands the stride may shorten but never lengthen.

## Numbers in the code

| Setting | Value |
|---|---|
| Stretch range | 0.35 to 1.45 |
| Careful carrying | capped at 1.0 |
| Pelvis drop | 8 cm per unit of extra stretch |

## Where it lives

- `src/motion/gait.js`: `gaitAt()`, fields `warp`, `cadence`, `drop`

## How it is checked

`npm test` checks that step rate times stride equals ground speed, and that both limits hold.

## If you want to change the feel

Raise the 0.6 power for longer, slower steps. Lower it for quick little ones.

# Step 3: Counter rotation

**What the player sees.** Hips and shoulders twist against each other, and his eyes reach a corner before his body does.

## How it works

1. The pelvis turns with the forward leg, the ribcage turns the other way, and the neck cancels what is left so the gaze stays level.
2. When the player presses a new direction, three springs answer at different speeds: head first, then chest, then hips.
3. Carrying something carefully cuts the twist to 45 %. The fighting guard cuts it by up to 70 %.

## Numbers in the code

| Setting | Value |
|---|---|
| Pelvis | 6.5 degrees walking, about 10 running |
| Ribcage | about 10 degrees walking, 15 running, the other way |
| Head spring | omega 18 |
| Chest spring | omega 11 |
| Body turn rate | 9 per second, 14 in a fight |

## Where it lives

- `src/motion/torso.js`: `Torso.update()`

## How it is checked

`npm test` confirms the ribcage turns against the pelvis, with 6.5 degrees at the hips.

## If you want to change the feel

Scale the `hy` and `chest` lines together. If only one changes, he looks like he is dancing.

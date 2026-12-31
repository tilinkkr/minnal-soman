# Step 11: Surface normal

**What the player sees.** Feet tilt to the slope of the bund, the back leans into a climb and the camera looks slightly up or down the hill.

## How it works

1. Four points around each foot are sampled on the ground to find its slope.
2. A sudden step in height, such as a veranda edge, is ignored: it is a step, not a slope.
3. The foot turns toward the slope only while planted, and levels out in the air.
4. The slope along the walking direction also bends the spine and pitches the follow camera.
5. The ground is a height formula, so this needs no raycasts.

## Numbers in the code

| Setting | Value |
|---|---|
| Largest foot tilt | 35 degrees |
| Turning speed | 14 per second |
| Step edge ignored above | 11 cm |
| Spine share of the slope | 55 % |

## Where it lives

- `src/motion/legs.js`: `footNormal()`
- `src/motion/rig.js`: `slope`
- `src/game/camera.js`: pitch in `follow()`

## How it is checked

`npm test`: the foot reads 19.3 degrees on a 19 degree slope, soles sit within 1.4 cm of the hill, and cliffs clamp at 35 degrees.

## If you want to change the feel

Lower the 14 for a softer, lazier ankle.

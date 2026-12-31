# Step 4: Overlapping action

**What the player sees.** The scarf, sari end, mundu hem and hair arrive late, overshoot and settle.

## How it works

1. Soft body parts and hanging objects use springs with less than full damping, so they overshoot.
2. The scarf and sari end are real cloth: a 6 by 12 grid pinned at the shoulder, with spheres for the body.
3. The mundu, hair and pots use springs only, which costs far less.
4. During a hit-stop the body freezes, but cloth and sparks keep moving slowly. The frame feels held, not broken.
5. When a character is moved to a new place the cloth is reset, so it cannot whip across the screen.

## Numbers in the code

| Setting | Value |
|---|---|
| Cloth | 2 substeps, 5 constraint passes |
| Mundu and body springs | 1.7 to 3.2 Hz, damping 0.3 to 0.42 |
| Pot tilt | 1.7 Hz, damping 0.24 |
| Body speed in hit-stop | 0.02 |
| Cloth and spark speed in hit-stop | 0.15 |

## Where it lives

- `src/motion/springs.js`: `Osc`, `Cloth`
- `src/actors/character.js`: cloth, mundu and hair
- `src/main.js`: `soft` time in `frame()`

## How it is checked

`npm test` confirms an overshoot to 1.15 followed by settling.

## If you want to change the feel

`new Osc(frequency, damping)`. Lower damping gives more wobble. Below 0.2 everything looks like jelly.

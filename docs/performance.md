# Running well on phones, weak laptops and low memory

## What the reading gave us

| Source | What it covers | What the game took from it |
|---|---|---|
| JAITI paper, a first-person folklore game in Three.js | Terrain from a seed, instancing, one central text table, black-box testing on three laptops without a graphics card | Instancing, one lines file (`src/story/script.js`), the checklist below. Its players scored navigation lowest, so every task has an arrow and a distance |
| Thesis comparing Babylon.js and Three.js | How to measure: frame rate, frame time and memory together. A steady frame matters more than a high average | `tools/perf.js` reports the middle and the slow (95th percentile) frame, draw calls, triangles and heap |
| Three.js Essentials (Dirksen, 2014) | Merge geometry, simple shapes for collision, bones for bodies, move by elapsed time | One merged mesh per material, circles and boxes for walls, everything moves by elapsed time |
| 4680, Gaussian splatting | Compressing scanned scenes | Only the general advice to ship small files. The game has no scanned scenes |

None of them covers colour grading, and only the 2014 book touches character animation, briefly. The movement rules come from `docs/movement`; the grading was tuned by eye in `src/core/render.js` (`MOODS`).

## Measured

Laptop with Intel UHD graphics, 1024 x 768 window, middle frame in milliseconds (16.7 is 60 frames a second, 33 is 30). `slow` is the 95th percentile.

| Place | Low | Medium | High |
|---|---|---|---|
| Town | 14.6 (slow 19.8) | 24.6 (28.7) | 36.8 (38.5) |
| Courtyard fight | 12.4 (14.9) | 24.5 (27.4) | 34.7 (36.4) |
| Village walk | 19.2 (24.1) | 29.0 (33.9) | 41.3 (49.3) |
| Bridge road in rain | 17.3 (20.8) | 29.2 (31.9) | 40.8 (44.1) |
| Load time | 7.2 s | 11.8 s | 15.0 s |

The town before this work, on medium: 67.1 ms, 5.6 million triangles, 424 draw calls. Now, on medium: 24.6 ms, 1.0 million, 254. Low draws fewer pixels as well (844 x 633).

Played in real time on low, the same laptop shows a frame every 11 ms in town and the courtyard, 13 ms on the bridge road and 16 ms in the village. After a full run of Chapter 2 the town is still 11 ms and the count of meshes and textures is unchanged.

Memory did not clearly improve. The browser's own figure moves between about 310 and 590 MB from run to run, against 411 MB before. No real phone has been measured yet.

## How it is done

- **Three levels**, picked from the graphics chip and changed while playing if most frames miss the budget (`src/core/tier.js`).
- **Geometry first.** Halving the pixels only saved a tenth, so the work went into triangles: far characters, crowd and vehicles use simpler shapes, and solid shapes are sculpted on a wider grid on weak devices.
- **Lamps are a pool.** Dozens of lamps exist; only the nearest 2 to 4 are real lights.
- **Shadows and reflections** refresh every second to fourth frame.
- **Small files** for weak devices in `public/lite`. `tools/shrink-hdr.py` makes the skies and keeps the sun's brightness.
- **Each frame costs a fixed amount per character, vehicle and lamp**, so time and memory grow in line with how many there are.

## Checklist

| Check | How |
|---|---|
| Movement, saving, boss choices, crates, voices, no leaked key | `npm test` |
| Speed in the four heaviest places | `(await import('/tools/perf.js')).sweep()` in the browser console, with `?q=0`, `1` or `2` |
| All of Chapter 2, by its own transitions | `(await import('/tools/bots2.js')).chapter('follow')` |
| Every side mission | `.tasks('town')` and `.tasks('forge')` from the same file |
| Every vehicle | `.drive()` from the same file |
| Controls that overlap or leave the screen | `(await import('/tools/phone.js')).clash()` |

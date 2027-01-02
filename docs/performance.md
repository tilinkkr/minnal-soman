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

## Phones, January 2027

Counted in a phone-sized window (touch, 844 x 390 or smaller) on a computer without a graphics card, so the times only compare the two versions with each other. The triangle and download counts are exact. Still no real phone.

| Medium, the level most phones get | Before | After |
|---|---|---|
| Textures and skies to download | 26.4 MB | 4.2 MB |
| Loading, same computer | 20.1 s | 16.8 s |
| Town, triangles in an ordinary frame | 1.27 million | 0.85 million |
| Town, in a frame that also redraws the shadows | 2.22 million | 1.21 million |
| Town, in a frame that also redraws the puddle mirror | 2.10 million | 1.23 million |
| A village in the open country, ordinary frame | 0.53 to 0.63 million | 0.34 to 0.37 million |
| A village, in a frame that also redraws the shadows | 0.99 to 1.08 million | 0.50 million |

What changed, and why running felt like it lagged:

- **Townspeople are drawn by distance** (`Crowd.draw`): full figures within 20 m, light ones further off, nobody behind the camera who cannot throw a shadow into the picture.
- **Run and walk no longer flicker.** The stick asked for 92% tilt to run, so a thumb near the edge switched between 4.6 and 1.6 m/s. Once he runs he now keeps running until the stick is clearly back (62%).
- **Even steps.** Each frame moved him by its own raw length. The steps are smoothed (`Pace` in `src/core/tier.js`) and the clock stays right.
- **No heavy frame in every three.** Shadows and the mirror draw the far shapes (`src/core/passes.js`). A new model joins with `light(mesh, lightShape)` or `lighten(group, lods, make)`.
- **Loading in two stages.** Behind the loading screen only what the title shows is prepared (`Render.warm`). The rest follows while playing, a few thousandths of a second in a frame (`src/core/parts.js`): first all shaders, then the townspeople, then shapes and pictures. A scene asked for before that is done is prepared behind the loading bar first (`settle` in `main.js`). `G.partLog` holds the slowest steps.
- **People are sculpted in background threads** (`src/actors/studio.js`, `sculptor.js`). Each slow step's result is recorded on a tape and replayed by the game (`tape.js`); without threads the game does the work itself.
- 120 Hz phones draw every second frame, to stay cool.
- **Sculpting skips the parts that cannot reach.** Same shapes to the last digit in half the time (`src/actors/sculpt.js`).

## Memory, January 2027

Safari closes a page that holds too much, without a message. An iPhone counts the graphics chip's share as well, and it does not say how much memory it has, so the game took every iPhone for a big phone. `tier.tight` is now on for every phone with 4 GB or less and for those that do not say.

| As an iPhone, page and graphics chip together | Before | Now |
|---|---|---|
| Highest in the first minute | 2.4 GB | 1.5 GB |
| Still held after a clean-up, lightest form | | 0.85 GB |

Measured with desktop Chrome made to look like an iPhone, which itself needs a good part of it. The numbers are for comparing, not what a real iPhone shows.

- Nobody of the town is made before the town opens; then four, one after the other.
- Expressions: 16-bit instead of 32-bit, shared by the four shapes of a face, and not kept in ordinary memory once the chip has them (`sparing()`).
- Pictures that never change keep only their size after they are sent (`once()`). Do not read `texture.image` of such a picture later.
- Voices stay MP3 in memory; a line is unpacked when it is spoken.
- `watch()` in `tier.js` leaves a mark while somebody plays. If it is still there at the next start, the phone closed the game, and the next month begins with level 2.

## Answering at once: the speed score

Vercel's score (Real Experience Score) is made of first paint, largest paint, layout shift and the time until the page answers a touch or a key. Frames per second are not in it. The first three were good; a tap while the game loaded could wait for seconds.

| Tapping all through the loading, then playing | Before | Now |
|---|---|---|
| Longest job, laptop | 5.5 s | 0.3 s |
| Slowest answer, laptop | 0.3 s (up to 5 s while loading) | 0.1 to 0.3 s |
| Slowest answer, phone | 13 s (slowed down twice) | 0.3 to 3.6 s, differs from run to run |

- The seconds that are left on a phone are the graphics chip preparing materials behind the loading screen; the page itself has answered by then. This is the next thing to improve.
- `Render.patient()`: a thing whose shader is not ready is left out of the frame instead of holding everything up. Behind the loading screen that goes for everything, later only for things in the world and their shadows.
- `pacer()` and `breath()` in `util.js`: long building steps pause every 24 ms. Use them for anything new that takes longer than that.
- Vehicles are worked out on the background thread (`YARD` in `vehicles.js`), people as before.

## Where the files come from

Vercel sends one small page. Its first lines (`boot` in `vite.config.js`) ask Cloudflare for the code; the folders named in `DIRS` of `src/core/far.js` come from there too. Such files cost nothing there. All of them also lie on Vercel, and the Cloudflare address is a complete copy of the game that runs by itself. What Cloudflare does not have is taken from there; after three errors, or 6 seconds without any answer, the rest of the visit uses Vercel only.

- Before every publishing to Vercel: `npm run files`. The page asks for the code by its exact name; if Cloudflare does not have it, the whole visit falls back to Vercel, silently. Browsers keep a file for a day, so give a changed file a new name if it must be seen at once.
- New code that loads such a file uses `grab()` in place of `fetch()`, and `show()` for a picture element. What three.js loads needs nothing.
- To try it here: `VITE_FILES=<address>/ npx vite build`, then `npx vite preview`. The dev server always uses the files on this computer.

## Good looking on a small device: the quality levels

The speed work above left phones with a poor picture: Medium drew a sixth of a phone screen's pixels and Low a ninth, Low had jagged edges and no shade where things touch, and both used 512-pixel textures. What a level means now (`LEVELS` in `src/core/tier.js`):

| | Low | Medium | High, phone | High, desktop | High, strong card |
|---|---|---|---|---|---|
| Who starts here | oldest and cheapest chips, 2 GB | most phones, Intel laptops | newest phones with 8 GB | desktop cards | RTX, RX 5000 and up, Apple Pro and Max |
| World drawn on, million pixels | 0.38 to 0.95 | 0.6 to 1.7 | 0.8 to 2.2 | 1.3 to 4.2 | 2 to 8.3 |
| Last pass, up to | 1.5 | 2.2 | 2.6 | 5 | 8.3 (4K) |
| Shadow picture | 1024 | 1536 | 1536 | 2048 | 4096 |
| Contact shade, slices x steps | 1 x 2 | 1 x 3 | 2 x 3 | 2 x 5 | 3 x 6 |
| Edge smoothing | 2x | 2x | 2x | 4x | 4x |
| Fog steps | 4, half size | 6, half size | 8, half size | 10 | 14 |
| Models | light | light | light | full | full |

- **The graphics chip decides the level, not memory alone.** A 4 GB phone used to get Low whatever its chip.
- **Two sizes of picture.** The world is drawn on as many pixels as the device manages; the last pass brings it to the screen's own pixels (Catmull-Rom, then sharpening that leaves strong edges alone). `R.inner` is the world's size, for anything measured in pixels.
- **The size follows the device, both ways** (`Governor`). It starts from a short timing behind the loading screen (`Render.probe`), falls when frames are late and climbs again when they are not. Down to `good` it holds out for 60 frames a second; below that it accepts 30 rather than blur more. If fewer pixels did not help, it gives them back. Only then does a level go.
- **Packed textures** (`tools/pack`, `public/pack`): the full 1024 pictures in KTX2, which the chip reads as they are. They hold four times the detail of the 512 ones, in about half the graphics memory on a phone (21 MB against 42). All thirty are 7.2 MB to download, against 2 for the small ones and 26 for the JPEGs, which only High on a desktop still uses.
- **Fog at half size** (`src/core/haze.js`), laid over the picture by depth, so edges stay clean.
- **Wet roads read a blurred copy of the mirror** instead of scattered points of it: three reads on every level and no glitter.

Measured on the same computer without a graphics card, both at the same number of pixels: a frame on Medium takes 502 ms against 559. Low takes 222 against 208 without edge smoothing, which a phone's chip does almost for free but this computer does not (282 with it). No real phone yet: `G.R.px`, `G.R.probed` and `G.gov.p50` in the console say what a device settled on.

### Work and memory grow in line with what is there

Each frame does one pass over the people, vehicles and lamps nearby, and walls are looked up in a grid, so twice as much costs twice as much and never four times. Passes over the picture cost the same per pixel. The governor keeps two arrays of 48 numbers, however long the game runs.

For anything new: give it a light shape (`light`, `lighten` in `src/core/passes.js`), put surfaces that read the mirror on layer 1, build it before the game starts so that `src/core/parts.js` prepares it, take counts from `tier.i` (what is built) or `G.qi` (what runs), and use `maps(name)` for textures so phones get the packed ones. A new picture in `public/textures` needs `tools/pack/pack.mjs` and a line in `SETS` in `src/world/kit.js`.

## How it is done

- **Three levels** and a richer one for strong desktop cards, see the next part (`src/core/tier.js`).
- **Geometry first.** Halving the pixels only saved a tenth, so the work went into triangles: far characters, crowd and vehicles use simpler shapes, and solid shapes are sculpted on a wider grid on weak devices.
- **Lamps are a pool.** Dozens of lamps exist; only the nearest 2 to 4 are real lights.
- **Shadows and reflections** refresh every second to fourth frame.
- **Small files** for weak devices in `public/lite`. `tools/shrink-hdr.py` makes the skies and keeps the sun's brightness.
- **Each frame costs a fixed amount per character, vehicle and lamp**, so time and memory grow in line with how many there are.

## Checklist

| Check | How |
|---|---|
| Movement, saving, boss choices, crates, voices, no leaked key | `npm test` |
| The whole game: every scene, mission and job, a player who presses anything at any time, collisions, the camera, modules that break, memory, buttons; laptop and phone size | `npm run test:all`, or one part such as `npm run test:all -- phone drive` |
| Speed in the four heaviest places | `(await import('/tools/perf.js')).sweep()` in the browser console, with `?q=0`, `1` or `2` |
| All of Chapter 2, by its own transitions | `(await import('/tools/bots2.js')).chapter('kunnu')` |
| Every side mission | `.tasks('town')` and `.tasks('forge')` from the same file |
| Every vehicle | `.drive()` from the same file |
| Controls that overlap or leave the screen | `(await import('/tools/phone.js')).clash()` |
| Speed on eight made-up phones | `node tools/phones.mjs redmi12c,iphone12 --scenes town,ride` with the dev server running and the game closed everywhere else |

## Made-up phones

`tools/phones.mjs` gives the game the real screen size, touch and chip name of a phone, so it picks the level it would pick there. The speed is worked out: the time measured on the laptop, set right against a fixed job, times how much slower that phone is. Those factors are rough, so the numbers are good for comparing before and after, not as a promise for a real phone.

What gives way when frames take too long, in this order: pixels, the picture level (0, 1, 2), then `G.less()` steps 1 and 2, which draw fewer pixels in the last pass, refresh shadows and puddles less often, use the light shapes sooner and thin out passers-by.

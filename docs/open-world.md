# The open country

Six panchayats on a 600 by 472 m map: Nellikkavu (the village and town of the story), Karimbanakkunnu, Vellippadam, Chembakathara, Deepakkavu and Vanchikkara. One ring road of 1.3 km joins the five outer ones, and the old village road runs south to meet it. Scene `nadu` (title button "നാട് ചുറ്റാം", or `?scene=nadu`) opens it without moving the story's bookmark; the `town` scene uses the same world.

| File | What it holds |
| --- | --- |
| `src/world/naadu.js` | All the facts as plain numbers: places, play grounds, roads, bridges, where one may walk, the shortest way along the roads |
| `src/world/land.js` | Draws the ground, roads, river and woods; builds a village when the player comes near and lets it go when he is far |
| `src/world/gramam.js` | What stands in each village (`PLAN`) and how each kind of thing is drawn and bumped into (`KIND`) |
| `src/world/peaks.js` | The two hills one can climb as plain numbers: outline, height, path, and where one may stand |
| `src/world/mountains.js` | Draws the hills, the blue ranges round the map, the boulders and the waterfall from the shapes made in Blender |
| `src/world/nadan.js` | What makes a village lived in: yards, fences, houses, reading room, banyan, animals, footpaths. `MORE` lists it for each village |
| `src/world/greens.js` | Trees with real branches near by, lumpy crowns far off, and the grass that travels with the player |
| `src/game/minimap.js` | The round map, and the picture of the whole country both maps use. `guide()` is the navigation: distance by road, time, next turn, and the point the marker hangs on |
| `src/game/bhupadam.js` | The full map: tap the round map or press M. Drag, pinch, tap a place to set a pin (`G.pin`). The key on the left hides or shows each kind; `marks()` lists what a finger can find |

`x` grows to the east and `z` to the south. `at(place, u, v)` gives a point `u` metres along a place's road and `v` metres across it. `G.floor(x, z)` is the height to stand on.

## Play grounds

`GROUNDS` in `naadu.js` keeps eight level pieces of ground free of trees, each beside the ring road and shown on both maps with a green star at its `gate`.

| id | Panchayat | Middle (x, z) | Half size | Height | Gate |
| --- | --- | --- | --- | --- | --- |
| `kandam` | Vellippadam | 146, 96 | 20 by 28 | 4.4 | 146, 126 (south) |
| `cricket` | Deepakkavu | -142, 114 | circle of 34 | 8 | -142, 150 (south) |
| `auditorium` | Vanchikkara | -150, -101 | 13 by 17.5 | 5.5 | -150, -121 (north) |
| `garage` | Karimbanakkunnu side, just east of the town | 116, -104 | 18 by 14 | 3.6 | 116, -122 (north) |
| `badminton` | Chembakathara, by the south road | -22, 104 | 8 by 11 | 3.6 | -10.6, 104 (east) |
| `kabaddi` | Karimbanakkunnu | 116, -153 | 11 by 10 | 5.4 | 116, -140.6 (south) |
| `parambu` (balloon stall) | Chembakathara | 100, 193 | 9 by 7 | 6.8 | 100, 183.4 (north) |
| `kadavu` (fishing) | Vanchikkara, north bank | -178, -84.6 | 7 by 6 | 2.2 | -187.4, -84.6 (west) |

To build one, add its things to `PLAN` in `gramam.js` and any new sort of thing to `KIND`: `solids(p, o)` returns what a body bumps into, `draw(B, o, { p, g, own, land })` adds to the batch `B` or puts its own meshes in the group `g`. Anything in `own` is disposed when the player goes far away.

## Cost

Ground and roads are always drawn in squares; villages and woods only within 165 to 250 m, by quality level. Only one piece of a village is built in a frame.

## Missions

Chapter one has four village missions of its own in `src/story/early.js` (`home` goat, `palm`, `vadam` tug of war, `vallam` boat race). They are scenes of the story, run by the same engine through `G.tasks.solo`. `tools/storybot.js` plays them: `(await import('/tools/storybot.js')).story('vallam')`.

What ties the open country's missions to the story: the contractor is the third person the lightning touched, and he wants the land cheap. Each side mission has one line about that. In the scene `town` the main missions wait until `scar` has been seen, because they tell how the story ends; in free roam (`nadu`) they are always there.

### Long missions

`src/story/epics.js` holds three long ones: `flood` (6 parts), `yakshi` (6) and `chest` (5, opens in the story after `scar`). Each part is a small mission with its own scene, place and cast. `G.save.mark(id, part)` is written after each part and pays a little; `G.save.part(id)` says where to go on. Who loses a part starts that part again after two seconds, without the talk: `M.cut(fn, end)` then runs only `end()`, so `end()` must put everybody in place. What is special to do in them (boat, water, following, guards, falling stones, wheels, digging, lamps) is in `src/game/feats.js`. Play one part by machine: `(await import('/tools/missionbot.js')).mission('flood', { part: 1 })`.

### Short missions

The missions are in `src/story/missions.js`, one entry each: name, place, points, the villagers it needs (`cast`) and `run(M, G)`, which is read from top to bottom like a script. `src/game/mission.js` is the engine behind `M`.

| | Missions |
|---|---|
| Main, one after the other (`after`) | `blackout`, `bus`, `second`, `festival`, `scar` |
| Side, open from the start | `chayarun`, `auto`, `ticket`, `josemon`, `basket`, `posters`, `sajan`, `banana` |

- `M.cut(scene, end, { suit })` plays a scene. `end` puts everything where the scene leaves it, so that skipping gives the same result. `suit: 1` makes sure he wears the suit afterwards.
- `M.change(S)` is the change into the suit. `guise(G, 'suit' | 'plain')` swaps without a scene. The tasks put him back in plain clothes after the mission.
- `M.go`, `use`, `collect`, `pick`, `fight`, `rail` and `bring` are the things a mission can ask for. Each returns a promise; leaving or losing the mission ends all of them.
- Cameras in scenes go through `M.clear`, which walks round to a free view when a wall or a person is in the way. Use `M.sun()` to keep the sun behind the camera.
- A person who is not in the cast of the branch is played by a stand-in (`PART`).
- New lines are written in place as `[name, Malayalam, English]`. `npm run voices3` records every line that has no voice yet into `public/voices/m/`; the file name comes from the Malayalam text, so a changed line is recorded again.
- Points go through `G.save.earn`. A choice in `posters` is kept with `G.save.like`.

To play one by itself in the page: `(await import('/tools/missionbot.js')).mission('blackout')`, with `{ watch: true }` to let the scenes run.

## Hills and animals made in Blender

| Hill | Middle (x, z) | Top | The path starts |
| --- | --- | --- | --- |
| Karimpara, the black rock | -135, 14 | 36 m, bare and level for 4 m round the middle | West side, from the ring road at Vanchikkara |
| Pulimala, with the waterfall | 148, 6 | 41 m | South side, from the ring road east of Chembakathara |

`SUMMIT` in `peaks.js` is the top of Karimpara, kept free of trees for 24 m, for the scene there. The walked ground is read from the carved shape itself, so feet and rock agree.

To make the shapes again (needs `pip install bpy numpy scipy pillow`), after any change in `peaks.js`:

```
node tools/peaks/field.mjs /tmp/field
python3 tools/peaks/make.py /tmp/field public/peaks all
python3 tools/nadan/animals.py public/nadan
```

Village things are kept off the roads, off each other and off the mission spots by their numbers in `MORE`; `walks(p)` in `gramam.js` finds where people can stroll. Most triangles in view are measured standing in each place and looking four ways, against the version before: phone settings (`?q=2`) 1 to 9% more, medium 7 to 14%, high 9 to 16%.

## Surface depth, water, beams and air

- **Displacement** (`src/core/relief.js`): the eye's ray is followed into a height picture (`public/relief`, one surface per colour channel, remade with `python3 tools/relief.py`), then once more towards the sun for the small shadows. It costs pixels, never triangles, and fades out 11 to 13 m away. Steps by level: 14, 9, 5. For a new material: `relief(material, 'r', depth)`. Road tar uses the same pictures for its chippings and works out its cracks.
- **Mirror**: one `Reflection` for the whole map. `Land.mirror(camera)` says how high it lies: the river, the nearest pool, or the ground of a wet village; `null` means nothing near mirrors and it is not drawn. What shall show in the water of the open country is on layer 2.
- **River**: one flow map for its whole length. New bridge piers belong in `DECKS`.
- **Beams** (`uBeam` in `src/core/render.js`): the haze asks the sun's shadow picture along the first 30 m. Steps by level in `LEVELS.beam`. They only reach as far as the shadow box round the hero.
- **Air** (`src/world/airs.js`): spray, smoke, fireflies. Each grain is placed by the vertex shader from the clock.
- **Light after dark**: windows use `M.pane`, lit by `mood.night`.

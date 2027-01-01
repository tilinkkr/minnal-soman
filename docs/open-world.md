# The open country

Six panchayats on a 600 by 472 m map: Nellikkavu (the village and town of the story), Karimbanakkunnu, Vellippadam, Chembakathara, Deepakkavu and Vanchikkara. One ring road of 1.3 km joins the five outer ones, and the old village road runs south to meet it. Scene `nadu` (title button "നാട് ചുറ്റാം", or `?scene=nadu`) opens it without moving the story's bookmark; the `town` scene uses the same world.

| File | What it holds |
| --- | --- |
| `src/world/naadu.js` | All the facts as plain numbers: places, play grounds, roads, bridges, where one may walk, the shortest way along the roads |
| `src/world/land.js` | Draws the ground, roads, river and woods; builds a village when the player comes near and lets it go when he is far |
| `src/world/gramam.js` | What stands in each village (`PLAN`) and how each kind of thing is drawn and bumped into (`KIND`) |
| `src/game/minimap.js` | The round map, and the picture of the whole country both maps use |
| `src/game/bhupadam.js` | The full map: tap the round map or press M. Drag, pinch, tap a place to set a flag (`G.pin`) |

`x` grows to the east and `z` to the south. `at(place, u, v)` gives a point `u` metres along a place's road and `v` metres across it. `G.floor(x, z)` is the height to stand on.

## Play grounds

`GROUNDS` in `naadu.js` keeps four level pieces of ground free of trees, each beside the ring road and shown on both maps with a green star at its `gate`.

| id | Panchayat | Middle (x, z) | Half size | Height | Gate |
| --- | --- | --- | --- | --- | --- |
| `kandam` | Vellippadam | 146, 96 | 20 by 28 | 4.4 | 146, 126 (south) |
| `cricket` | Deepakkavu | -142, 114 | circle of 34 | 8 | -142, 150 (south) |
| `auditorium` | Vanchikkara | -150, -101 | 13 by 17.5 | 5.5 | -150, -121 (north) |
| `garage` | Karimbanakkunnu side, just east of the town | 116, -104 | 18 by 14 | 3.6 | 116, -122 (north) |

To build one, add its things to `PLAN` in `gramam.js` and any new sort of thing to `KIND`: `solids(p, o)` returns what a body bumps into, `draw(B, o, { p, g, own, land })` adds to the batch `B` or puts its own meshes in the group `g`. Anything in `own` is disposed when the player goes far away.

## Cost

Ground and roads are always drawn in squares; villages and woods only within 165 to 250 m, by quality level. Only one piece of a village is built in a frame.

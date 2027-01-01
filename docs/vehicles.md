# Vehicles

Ten vehicles, each modelled in code from a drawn model sheet (side, front, rear and plan). There are no model files. `src/world/vehicles.js` holds the vehicles and `src/world/vkit.js` the tools they are built with.

| Builder | Vehicle | On the road | To drive |
| --- | --- | --- | --- |
| `bus` | Minnal Express bus | two | |
| `auto` | Suresh Auto | two | yes |
| `car` | Ambassador | one | yes |
| `jeep` | Kerala Police jeep | one | yes |
| `hatch` | small red hatchback | one | yes |
| `goods` | goods carrier | one | yes |
| `lorry` | All Kerala Permit truck | one | yes |
| `bullet` | Bullet motorcycle | | yes |
| `scooter`, `moped` | Chetak scooter (Chapter 1's has a crate instead of the spare wheel) | | yes |
| `cycle` | bicycle | | two |

## How one is made

1. **Body.** The outlines on the sheet are typed in as points in metres: side, front and plan. `hull` keeps the space inside all three, and `polygonise` turns it into a mesh.
2. **Paint.** `Sheet` is one canvas for each vehicle, holding both sides, the front and the rear. Stripes, seams, rust, lettering and closed windows are drawn there, and the shader lays it on by position. Roughness is in the alpha channel.
3. **Parts.** Bumpers, mirrors, racks and seats go into a `Kit`. They end up as one mesh, whatever they are made of. Glass is one more, lamps another.
4. **Distance.** Every vehicle carries a near and a far shape. `k.fine = true` leaves small parts out of the far one. `vehicleDetail(g, far)` swaps them.

Axes: +z is forward, +x is the vehicle's own left, and the origin is on the ground between the axles. The driver sits on the right, at −x.

`assemble(name, draw)` builds a shape once and shares it between copies. The result carries `wheels`, `front`, `lamp`, `len`, `wid`, `base`, and for open vehicles `seat`, `grip` and `foot`, so that a rider fits.

## Looking at one

Run `npm run dev` and open `/vehicles.html?v=bus&view=side`. Views are `three`, `side`, `front` and `rear`; `far=1` shows the distant shape.

## Choices

- Closed vehicles have dark glass with seats painted behind it. The auto and the jeep have real interiors.
- The truck sheet shows different rear axles in different views. The model has one, with twin tyres.
- Makers' badges are replaced by plain ornaments.
- Misspelt lettering on the sheets is corrected.

## Surfaces

The sheet also carries heights: seams are pressed in, window frames and number plates stand out, rivets are dots. `material()` turns them into a normal map. The shader adds uneven paint, road dirt low on the body and rain beads from procedural noise, and lacquer (clear coat) that dirt dulls. Low quality leaves all of this out.

## On the road

- `src/game/springing.js`: three damped springs for each vehicle (height, nose, lean). `FEEL` holds the numbers for each kind. `rough(x, z)` is the road as a tyre feels it, potholes included.
- `src/game/roadfx.js`: exhaust smoke, spray, tyre marks, road lettering, oil stains, and the beams of headlamps and street lamps.
- The wet street is part of the road material in `src/world/town.js`. `wind.uRoad` sets how wet it is when it isn't raining (0 is dry).

## Sound

The engines, starts, horns, skids, doors, air brakes and wet road are real recordings from Freesound, all marked CC0 (free for any use, no credit needed). They are not the exact models: an old Volvo stands in for the Ambassador, a Mini for the hatchback, a school bus for the KSRTC bus. `tools/sfx/cut.py` cuts them: it follows how often the engine fires, evens it out, and joins the end to the start at a matching point. The result is one small file for each vehicle in `public/sfx` (0.7 MB in all, each fetched the first time its vehicle is near) and the cutting list `src/audio/recorded.json`.

`src/audio/motors.js` blends two to four loops by engine speed, runs a four-speed gearbox, and adds tyres, bumps and distance. The two to four nearest vehicles in traffic are heard, by picture quality. If a file can't be fetched, `src/audio/engines.js` works the engine and horn out from the vehicle's layout instead, in a worker.

| Sound | Freesound | Recorded by |
| --- | --- | --- |
| Bullet: idle, start | [825379](https://freesound.org/s/825379/) | sementesonora |
| Bullet: running | [274962](https://freesound.org/s/274962/) | rsn267 |
| Bullet: horn | [451697](https://freesound.org/s/451697/) | kyles |
| scooter: idle, fast, start | [448131](https://freesound.org/s/448131/) | derjuli |
| scooter: running | [448130](https://freesound.org/s/448130/) | derjuli |
| scooter: horn | [461679](https://freesound.org/s/461679/) | 15HPanska_Ruttner_Jan |
| auto: idle (recorded in India) | [353664](https://freesound.org/s/353664/) | Kriaa |
| auto: running | [158891](https://freesound.org/s/158891/) | druki |
| auto: start | [127592](https://freesound.org/s/127592/) | ahnoj |
| auto: rubber horn | [882290](https://freesound.org/s/882290/) | Qvantor |
| Ambassador: idle | [546814](https://freesound.org/s/546814/) | monotraum |
| Ambassador: running, start | [573177](https://freesound.org/s/573177/) | TRP |
| Ambassador: horn | [828939](https://freesound.org/s/828939/) | SpliceSound |
| hatchback: engine | [686742](https://freesound.org/s/686742/) | Dokuta_Gerovv |
| hatchback: start | [511766](https://freesound.org/s/511766/) | jerry.berumen |
| hatchback: horn | [547667](https://freesound.org/s/547667/) | DuranBurrus |
| jeep: idle, start | [500193](https://freesound.org/s/500193/) | chlund |
| jeep: running | [616811](https://freesound.org/s/616811/) | TRP |
| jeep and goods carrier: horns | [635681](https://freesound.org/s/635681/) | LaurenPonder |
| goods carrier: engine | [448217](https://freesound.org/s/448217/) | Evilmikie |
| goods carrier: start | [622829](https://freesound.org/s/622829/) | Mullumbimby |
| truck: engine | [405086](https://freesound.org/s/405086/) | kyles |
| truck: start | [435656](https://freesound.org/s/435656/) | YellowJacketStudios |
| truck: musical horn | [371450](https://freesound.org/s/371450/) | redafs |
| bus: idle | [453415](https://freesound.org/s/453415/) | kyles |
| bus: running | [451692](https://freesound.org/s/451692/) | kyles |
| bus: start | [868287](https://freesound.org/s/868287/) | Mihacappy |
| bus: horn | [570603](https://freesound.org/s/570603/) | ikbenraar |
| bicycle: bell | [828919](https://freesound.org/s/828919/) | Johnnie_Holiday |
| bicycle: freewheel | [274481](https://freesound.org/s/274481/) | yurkobb |
| tyres skidding | [71738](https://freesound.org/s/71738/) | audible-edge |
| wet road | [768514](https://freesound.org/s/768514/) | tymur_hryhorian |
| door | [474048](https://freesound.org/s/474048/) | Sheyvan |
| air brake | [801435](https://freesound.org/s/801435/) | okpato123 |

To change a voice, edit its line in `tools/sfx/cut.py` and run it on a folder of the recordings. A new vehicle kind needs a line there, one in `ENGINES` and `HORNS` (`engines.js`) and one in `BOX` (`motors.js`). A scene that moves a vehicle itself calls `G.audio.engine(v, load, kind)` and `G.audio.horn({ kind })`.

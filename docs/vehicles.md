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

No recordings are used, so nothing is downloaded and no licence is needed. `src/audio/engines.js` works out each engine from its real layout (strokes, cylinders, idle and top turns, exhaust length, diesel knock) as four seamless loops, and each horn from its notes. A worker does this the first time a kind is near. `src/audio/motors.js` blends the loops by engine speed, runs a four-speed gearbox, and adds tyres, wet road, brakes, doors, air brakes and bumps. The two to four nearest vehicles in traffic are heard, by picture quality.

To change a voice, edit its line in `ENGINES` or `HORNS`. A new vehicle kind needs a line there and one in `BOX` in `motors.js`. A scene that moves a vehicle itself calls `G.audio.engine(v, load, kind)` and `G.audio.horn({ kind })`.

# The garage and Minnal points

The garage stands beside the ring road just east of the town (`garage` in `GROUNDS`, `src/world/naadu.js`). The title button "ഗാരേജ്" or `?scene=garage` starts there.

| File | What it holds |
| --- | --- |
| `src/game/fleet.js` | Prices, length of a hire, and who may drive what. Change prices here |
| `src/game/garage.js` | The page with the turntable, the test drive, and the bought vehicle that waits where play begins |
| `src/game/points.js` | Points for games that can be played again and again |
| `src/world/gramam.js` | `KIND.garage`: how the building looks and what one bumps into |

## Rules

- Bicycles and scooters are free, always.
- Every other parked vehicle is locked in free play until its kind is rented or bought. This opens that kind everywhere, not only the one in the garage.
- While a mission runs (`G.tasks.busy()`), every vehicle is open to everybody, so no mission needs points.
- A hire is ten minutes of driving. Standing still outside the vehicle, missions and test drives do not use it up. When it ends, the player may finish the ride.
- The test drive is free: about 280 m from the gate over the hill to the bridge, with the best time kept for each vehicle.
- The check is only in the action button (`Garage.offer`), so story code can always call `G.wheels.enter(o)`.

| Vehicle | Rent | Buy |
| --- | --- | --- |
| Auto-rickshaw | 20 | 150 |
| Goods carrier | 25 | 200 |
| Motorcycle | 30 | 220 |
| Small car | 35 | 260 |
| Ambassador | 40 | 320 |
| Truck | 45 | 360 |
| Jeep | 50 | 400 |

## Paying points

Missions pay by themselves through `Tasks.win`: full the first time, about a third after that. A game calls this once when it ends:

```js
G.points?.award({ id: 'football', pay: 60, name: 'കണ്ടം ഫുട്ബോൾ', k: 1 }); // k: 1 a win, .5 a draw, .25 a loss
```

Each `id` pays in full three times a day and a third after that.

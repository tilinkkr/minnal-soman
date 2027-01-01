# Play grounds

Places to play without missions. They open from **കളിസ്ഥലം** on the first screen, or from a sign by the road during free play. Leaving puts the player back where he stood.

| Scene | Place | Game |
|---|---|---|
| `football` | harvested paddy field, Vellippadam | four a side (three on weak devices), three minutes |
| `cricket` | grove ground, Deepakkavu | two overs each, three wickets (two on weak devices) |
| `hall` | auditorium, Vanchikkara | chess, carrom, aadu puli attam (goats and tigers), three levels each |

## Controls

| | Keys | Phone |
|---|---|---|
| Football | WASD run; hold E and let go to shoot, E tackles without the ball; F passes, or calls for the ball | stick and two buttons |
| Batting | WASD aims the stroke; E along the ground, F in the air; E while the ball is out asks for one more run | same |
| Bowling | WASD moves the landing ring; F fast or spin; E starts the run-up, E again in the green | same |
| Hall | walk to a table, E sits down; then click | tap; on the carrom board slide the striker, pull back, let go |
| Leave | X | door button |

## Rules worth knowing

- Cricket: with no stick the ball goes straight. Early strokes go to the leg side, late ones to the off side. Automatic runs are safe ones; the extra run is the player's own risk.
- Carrom: the player has white. The queen must be covered in the same or the next stroke, and must go before the last man. A foul (striker in a pocket) brings one man back.
- Goats and tigers: 15 goats, three tigers. Tigers win with five goats. Goats win when no tiger can move, or after 40 moves without a loss.
- Pay: football, cricket and chess 60 for a win, carrom and goats and tigers 40; half for a draw, a quarter for a loss, nothing for leaving early. All of it goes through `award()` in `play.js`, which uses `G.points` when the garage is in the game.

## Code (`src/play`)

- `play.js` is the only file the game loop knows. It lists the grounds, loads one when it is wanted, and takes over floor, walls and camera while a game is on.
- `*-sim.js`, `chess.js`, `carrom.js`, `tigers.js` hold rules and computer players with no graphics. `npm run test:play` plays whole matches with them.
- `football.js`, `cricket.js`, `hall.js` and `table-*.js` draw them. `anim.js` has the kicks, dives, bowling arm and throws; `scenery.js` the ground, trees and crowd; `hud.js` and `play.css` everything on the screen.
- Where a ground stands: `own` in the list, far from the village, with its own scenery. When the open country (`G.land`) is in the game, its plots `kandam`, `cricket` and `auditorium` are used and the ground is made while the player is on his way to it.
- To add a ground: one row in `SPOTS`, and a module with a `Game` class (`build`, `enter`, `leave`, `update`, `camera`, `control`, `floor`).

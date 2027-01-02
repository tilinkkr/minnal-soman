# Play grounds

Places to play without missions. They open from **കളിസ്ഥലം** on the first screen, or from their gates in the open country (they are on the map under കളിസ്ഥലങ്ങൾ). Leaving puts the player back where he stood.

| Scene | Place | Game |
|---|---|---|
| `football` | harvested paddy field, Vellippadam | four a side (three on weak devices), three minutes |
| `cricket` | grove ground, Deepakkavu | two overs each, three wickets (two on weak devices) |
| `hall` | auditorium, Vanchikkara | chess, carrom, aadu puli attam (goats and tigers), three levels each |
| `badminton` | court by the south road, Chembakathara | singles to seven, two clear, at most nine; three levels |
| `kabaddi` | court at Karimbanakkunnu | four a side (three on weak devices), ten raids, three levels |
| `fishing` | jetty on the north bank, Vanchikkara | six casts, 4 kg to win, 2 kg for a draw |
| `balloon` | stall on the festival ground, Chembakathara | fifteen shots in 75 seconds, 22 points to win, 12 for a draw |

## Controls

| | Keys | Phone |
|---|---|---|
| Football | WASD run; hold E and let go to shoot, E tackles without the ball; F passes, or calls for the ball | stick and two buttons |
| Batting | WASD aims the stroke; E along the ground, F in the air; E while the ball is out asks for one more run | same |
| Bowling | WASD moves the landing ring; F fast or spin; E starts the run-up, E again in the green | same |
| Hall | walk to a table, E sits down; then click | tap; on the carrom board slide the striker, pull back, let go |
| Badminton | WASD run, and aim once he swings; E hits hard (a smash when it is high), F drops it behind the net | stick and two buttons |
| Kabaddi, raiding | WASD run; E reaches out; F steps away; when held, press E fast | same |
| Kabaddi, defending | WASD run; E dives at the raider; once he is held, press E fast | same |
| Fishing | A and D aim; hold E and let go to cast; E when the float goes under; then hold to wind, let go to ease | stick and one button |
| Balloons | the mouse aims, click or E fires | drag a finger anywhere, one button fires |
| Leave | X | door button |

## Rules worth knowing

- Cricket: with no stick the ball goes straight. Early strokes go to the leg side, late ones to the off side. Automatic runs are safe ones; the extra run is the player's own risk.
- Carrom: the player has white. The queen must be covered in the same or the next stroke, and must go before the last man. A foul (striker in a pocket) brings one man back.
- Goats and tigers: 15 goats, three tigers. Tigers win with five goats. Goats win when no tiger can move, or after 40 moves without a loss.
- Badminton: without the stick he drifts towards the shuttle by himself, more slowly than he can run. The white ring is where it will land; the ring round it turns green when he can reach it.
- Kabaddi: who was touched is out if the raider gets home; every point brings one man back; all out is two more. Coming home with nobody is only allowed after crossing the orange line. Breath lasts 22 seconds.
- Fishing: the further out, the bigger the fish. The line breaks when the bar is full, and the fish gets off when it stays empty.
- Balloons: plain 1, turning 2, sliding 3, gold 5, and 2 more for every third hit in a row.
- Pay: football, cricket, chess, badminton and kabaddi 60 for a win, the others 40; half for a draw, a quarter for a loss, nothing for leaving early. All of it goes through `award()` in `play.js`, which uses `G.points` when the garage is in the game.

## Code (`src/play`)

- `play.js` is the only file the game loop knows. It lists the grounds, loads one when it is wanted, and takes over floor, walls and camera while a game is on.
- `*-sim.js`, `chess.js`, `carrom.js`, `tigers.js` hold rules and computer players with no graphics. `npm run test:play` plays whole matches with them.
- `football.js`, `cricket.js`, `badminton.js`, `kabaddi.js`, `fishing.js`, `balloon.js`, `hall.js` and `table-*.js` draw them. `anim.js` has the kicks, dives, bowling arm and throws; `scenery.js` the ground, trees and crowd; `hud.js` and `play.css` everything on the screen.
- Where a ground stands: on its `plot` in `GROUNDS`, `src/world/naadu.js`. It is made while the player is on his way to it.
- To add a ground: one row in `SPOTS`, and a module with a `Game` class (`build`, `enter`, `leave`, `update`, `camera`, `control`, `floor`).

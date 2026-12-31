# Step 5: Additive lean

**What the player sees.** He leans into a turn, forward when he sets off, back when he brakes. The scooter banks and the horizon tips slightly with it.

## How it works

1. Lean is added on top of whatever the body is doing, so it works in every gait.
2. Roll comes from turning speed times running speed. Pitch comes from acceleration.
3. The neck takes back about half of it, so the head stays level.
4. The scooter leans by the angle its speed and curve would really need.
5. The camera tips only on the scooter. On foot it stays level.

## Numbers in the code

| Setting | Value |
|---|---|
| Largest body roll | 0.34 rad (19.5 degrees); the brief allowed 22 |
| Pitch range | -0.20 to 0.24 rad |
| Scooter bank limit | 0.55 rad |
| Camera roll | 15 % of the bank, at most 2.5 degrees |

## Where it lives

- `src/motion/torso.js`: body lean
- `src/game/ride.js`: `pose()` for the bank, `camera()` for the horizon

## How it is checked

`npm test` measures 18.3 degrees into a turn.

## If you want to change the feel

The `.052` in `torso.js` sets how strongly turning tips the body.

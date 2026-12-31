# Step 9: Landing recovery

**What the player sees.** A small hop gives a knee bend. A big drop gives a deep crouch, or a roll if he is moving.

## How it works

1. The speed at touchdown picks one of four landings.
2. The knees are a spring that is kicked by the impact, so the bend matches the fall.
3. In the heavier landings the chest folds and the arms come forward for balance.
4. If he is moving fast he rolls once and keeps going.
5. The camera dips and recovers on its own spring.

## Numbers in the code

| Setting | Value |
|---|---|
| Soft | under 4.5 m/s |
| Medium | 4.5 to 8.5 m/s, 0.32 s |
| Heavy | over 8.5 m/s, 0.62 s |
| Roll | over 8.5 m/s while moving faster than 2.2 m/s, 0.62 s |
| Knee spring | 3.2 Hz, damping 0.62 |

## Where it lives

- `src/motion/air.js`: `landTier()`, `dip`, `pose()`, `spin`
- `src/main.js`: camera dip and sound on landing

## How it is checked

`npm test` checks the tier limits. Chapter 1 has no drop high enough for the heavy landing or the roll, so those two are tested by numbers but not seen in the story yet.

## If you want to change the feel

Change the limits in `landTier()`.

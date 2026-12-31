# Step 7: Anticipation

**What the player sees.** He dips before a jump and coils before a punch. Bullies wind up for longer and glow, so the player can read them.

## How it works

1. Every strike begins with a wind-up in which hips, chest and fist move away from the target.
2. The player's wind-ups are short so keys feel instant. The enemies' are long so dodging is fair.
3. An enemy's shirt and face glow orange from the wind-up until the blow lands or misses.
4. The camera joins in: the view narrows 2 degrees as Soman winds up and opens 4 degrees on the hit.
5. About one punch in eight throws a single spark. It is the only early hint of what he will become.

## Numbers in the code

| Setting | Value |
|---|---|
| Jab / cross / hook | 60 / 90 / 100 ms |
| Finisher | 150 ms, longer than the 60 to 110 ms in the brief so that the last blow has weight |
| Shove / haymaker / iron rod | 300 / 360 / 450 ms |
| Jump crouch | 90 ms, 13 cm |
| Late key presses | remembered for 220 ms |

## Where it lives

- `src/motion/strike.js`: `MOVES`
- `src/motion/air.js`: `WIND`
- `src/game/fight.js`: `glow()`, `attack()`

## How it is checked

`npm test` checks that player wind-ups stay within 60 to 150 ms and enemy wind-ups within 280 to 450 ms.

## If you want to change the feel

To make the fight easier, raise `wind` on `haymaker`, `shove` and `rod`.

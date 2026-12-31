# Step 14: Kinetic chain

**What the player sees.** A punch starts at the back foot and arrives at the fist. Soman looks untrained but the blow has weight.

## How it works

1. Each link fires a little after the one before: foot, hips, chest, shoulder, fist.
2. Every link starts before the last one stops, which gives the whip.
3. Damage depends on how much of the body took part: planted back foot, facing, hip twist.
4. A hit stops time for a moment, shakes the camera, throws dust and pushes the other man back.
5. A clean dodge leaves the enemy open for 1.3 s, and hits in that window do 1.6 times the damage.
6. After three straight hits a man braces. He shrugs off punches (15 % damage) and swings back. Mashing E therefore costs hearts, and dodging is the better answer.

## Numbers in the code

| Setting | Value |
|---|---|
| Foot / hips / chest / shoulder / fist | 0 / 40 / 80 / 100 / 140 ms |
| Shoulder timing | 100 ms; the brief said 115, but the arm then had too little time to straighten |
| Efficiency | 0.35 to 1.5 |
| Hit-stop | 50 ms, 85 ms for the finisher, 70 ms when Soman is hit, 130 ms on the last punch |

## Where it lives

- `src/motion/strike.js`: `CHAIN`, `chain()`, `efficiency()`, `fistPath()`
- `src/game/fight.js`: `hitFoe()`

## How it is checked

`npm test`: hips, chest, arm and fist fire at 141, 184, 190 and 195 ms, in that order. All seven strikes connect. The six bare-hand strikes end 8.0 to 10.5 cm from the target, about the thickness of a fist. The rod's figure is 49.6 cm because it is measured from the hand, not from the tip of the rod.

`tools/fairfight.js` plays the brawl without cheats. An attentive and a slow player each won 8 of 8 with 5 or 6 of 6 hearts left. A player who only mashed E won 4 of 4 with one heart left.

## If you want to change the feel

`power`, `twist` and `rec` in `MOVES` change damage, body turn and how long he is exposed afterwards.

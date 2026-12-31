# Extra: Flight and energy (the fight in the sky)

**What the player sees.** Soman and Raghavan leave the courtyard and fight in the storm. Forward always means "towards him", and Soman follows his height by himself, so nobody has to steer a camera in the air.

## How it works

1. Every move sets a wanted velocity. The body chases it with a limited acceleration, so starts and stops have weight.
2. The dash bends towards where Raghavan is going, not where he was. Raghavan's charge aims ahead of Soman in the same way.
3. Fast bodies are checked along their whole path between two frames, so they cannot pass through each other.
4. A combo uses the kinetic chain of step 14 with the feet hanging free. The last blow throws him away.
5. Slow motion on a dodge and a short stop on a hit show the player that it worked.

## Energy (0 to 100)

| What | Change |
|---|---|
| Flying calmly | about +7.5 a second |
| Flying fast (Shift) | -9 a second |
| Dash (E) | -9 |
| Dodge (F) | -7 |
| Lightning (Q) | -34 |
| Each blow that lands | +4 |
| Fireball sent back (E when it is near) | +10 |
| Dodge in time | +14, and he is open for 1.1 s |

An open enemy takes 1.6 times the damage. When Raghavan runs out of energy he hangs in the air, open.

**Where it lives.** `src/game/sky.js` (rules), `src/game/skyfx.js` (clouds, fire, rings, trails), `tools/airbot.js` (a bot that plays it from start to end).

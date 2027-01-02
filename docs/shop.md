# Spending Minnal Points

Points come from missions and games. Besides vehicles ([garage.md](garage.md)) and the powers in the wardrobe, they buy the following. All prices and rules are in `src/game/goods.js`; no mission ever needs any of it.

| Where | What | Price |
| --- | --- | --- |
| Shop, പലഹാരം | Tea (run faster), vada (hit harder), banana fritters (two more hearts), soda (lightning sooner), biriyani (all four), for 3 to 5 minutes of play | 10 to 45 |
| Shop, വീട് | Flower carpet, flower pots, coloured lights, swing, lotus pond, golden bolt for Amma's yard. They stay | 40 to 500 |
| Shop, പടക്കം | Fountains, a string of crackers, rockets, the Pooram show. They burn once | 10 to 70 |
| Wardrobe | Four more suits for each man, worn in the whole game once bought | 120, 250, 400, 650 |
| Garage | Eight colours for a vehicle he owns; the old colour is free | 40 |

The shop is one page (`src/game/kada.js`) that opens at two counters, the tea shop in the village and the provision store in the town, each under a turning coin, and from "കട" on the title screen.

- A snack counts as two levels of that power (`LIFT`). Play code asks `G.save.might(who, k)`, which is the level plus the snack; the wardrobe asks `level`. Time runs only while the player is in control, up to 15 minutes can be stored.
- `src/world/yard.js` builds the yard things the first time they are seen. They stand only in the open country, so no story scene has to work around them. `SPOT` holds the places and the page's camera for each.
- `src/game/vedikettu.js` draws every firework from one pool of sparks, sized by quality level.
- `src/world/paint.js` swaps the maker's colour for another inside the vehicle's shader. The bay vehicle gets its own material; traffic keeps the shared one.
- Saved fields: `suit`, `worn`, `boost`, `home`, `paint`, checked by `cleanGoods`.

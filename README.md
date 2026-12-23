# Tinies

Web prototype of the creature systems for a game with the working title *Critter Sack*:
grow tiny creatures at home, pack them into a sack, and fight in the wild by throwing them.
The aim is to prove the systems are fun in a browser, then hand the design to a Unity build.

- **Play:** GitHub Pages serves `index.html` from `main`.
- **Run locally:** `npm run serve`, then open http://localhost:8080 (there is no build step).
- **Test:** `npm test` (Node 22 or later, no dependencies).
- **Headless playtest:** `npm run playtest` runs a scripted player through 72 runs and prints what happened (reactions, payoffs, sack events, losses, the home economy). Add `key=value` to try a tuning change, for example `npm run playtest -- energy.ratePerSecond=1`.

## Controls

WASD move, Shift sprint, Space jump, mouse or arrow keys look. 1, 2 and 3 throw a creature of
your hand (hold to aim). The mouse wheel chooses one, and click or F throws it; X swaps it for
the next in the pile. Q whistles everyone back, T feeds the sack with what you gathered.
Right click or V is your own attack, G eats the chosen creature so that you take on its
nature for a while (your attack carries its status), E to scoop creatures or gather
materials, R to swing the net at a wild creature or at a hostile one you have just defeated
(it lies dazed for a few seconds; net it to keep it, or press E to take what it drops instead),
L to set down or pick up the lantern,
J opens the journal, C shows the full creature card, H the keys, and backquote opens the debug
panel (spawn, statuses, sack, day or night run, tuning, lab). Tuning changes made there are
kept in the browser until reset and can be copied out as JSON.

The game starts at home, a yard you walk around. Your stored creatures roam the meadow and
each planted plot shows its crop. E uses whatever you are standing at (a plot, the packing
bench, the evolution station, the cottage, the gate) or picks a roaming creature up into the
sack; click or F lets the top one out again; T pets a creature. Go out through the gate by
day or by night, and walk back through the gate in the wild to come home. Progress is saved
in the browser; add `?fresh` to the URL to start over, or `?time=day` / `?time=night` to skip
home and try the wild with a default sack.

**Ways to fight** (M at home) has five test modes: One card, Swarm, One friend, The line, and Stop and go.
Each has its own rules and keys, shown in its menu, and none of them touches your progress.
`?mode=swarm` (or `card`, `friend`, `line`, `rounds`) starts one directly.

## Models and pictures

Creatures are placeholder shapes until they have a model. `ASSETS.md` says how to add one, and
`model.html?creature=puddleSlug` shows a model beside its placeholder.

These switches in the address help to take the same picture before and after a change:
`?hud=0` hides everything drawn over the game, `?freeze=300` plays 300 steps and holds still,
`?cam=top`, `side` or `close` fixes the camera, and `?look=puddleSlug` says which species
`close` looks at. For example `?time=day&seed=1&hud=0&freeze=300&cam=top`.

`tools/shots.js` takes a whole set of such pictures and measures speed. `LOOK.md` says what the game
should look like.

## Layout

| Path | What it is |
|------|------------|
| `data/` | Species, innate traits, effects, materials, sack patches, the wild area and every tuning value, as JSON. |
| `src/core/` | The sim core: decoder, combat, statuses, reactions, drives, energy, the sack, the wild area, the journal, home, the home yard, evolution and the world simulation. No DOM or renderer references, so it runs under Node and ports directly. |
| `assets/models/` | Finished models the game loads, listed in `data/models.json`. |
| `art/` | Originals of models and pictures. |
| `src/game/` | three.js rendering, input and the game loop. Thin adapters over the core. `creatures/` holds creatures modelled in code, `yard/` and `wild/` the two places, `scenery/` what both are built with, `effects/` statuses, reactions and rings. |
| `src/ui/` | Creature cards, the debug panel and the latent-space viewer. |
| `tools/` | The headless playtest script and the local server. |
| `tests/` | Unit tests for the core, including the acceptance checks for each milestone. |
| `vendor/` | three.js and the add-ons the game uses, vendored so the page needs no network beyond this repo. |
| `DECISIONS.md` | Choices made where the brief was silent, plus findings from building it. |

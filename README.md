# Tinies

Web prototype of the creature systems for a game with the working title *Critter Sack*:
take a few tiny creatures into the wild, free others, and bring home what you find.
The aim is to prove the systems are fun in a browser, then hand the design to a Unity build.

- **Play:** GitHub Pages serves `index.html` from `main`.
- **Run locally:** `npm run serve`, then open http://localhost:8080 (there is no build step).
- **Test:** `npm test` (Node 22 or later, no dependencies).
- **Scripted trips:** `node tools/trip.js games=4 trips=4 nests=3` plays the game without a screen.
- **Headless playtest of the older game:** `npm run playtest` runs a scripted player through 72 runs and prints what happened (reactions, payoffs, sack events, losses, the home economy). Add `key=value` to try a tuning change, for example `npm run playtest -- energy.ratePerSecond=1`.

## Playing

Go out with one friend, break nests, free the creatures they hold, and get home before the danger is too
much. What reaches the gate in your sack makes the next trip go further. If you fall, the sack is lost.
`TRIP.md` explains the whole idea.

**In the wild:** WASD move, Shift dodges and runs while held, Space jumps, the mouse or arrow keys turn the camera. V, or Space again in the air,
is the move of your staff. Z keeps a foe in view. C sneaks. T lets a friend change when it can. Click or F
strikes with the staff. Hold Q to aim and let go to throw what is chosen in the sack; the wheel chooses. 1 calls your friend, 2 sends it, 3 lets it do its special thing, 4 and 5 are what your staff can do. The right
button, held, shows them all. R sends up the drone: fly ahead with the same keys, tag nests and finds with a click, R again comes back. E picks up, frees a creature or wakes the far ring. X drops what is chosen. M
pauses, J opens the journal, H hides the keys.

**On a phone or tablet:** hold it sideways. The left thumb walks, a finger on the right turns the camera, and the buttons do the rest.

**At home:** your creatures roam the yard. E uses whatever you stand at: a creature, the stables (stalls and training), the workbench
(staffs and their levels, sack), the hearth, the cottage and the gate. T pets a creature.

Progress is saved in the browser. `?fresh` starts over without touching the save, and `?trip=day` or
`?trip=night` skips home.

**Test area:** backquote (or the Debug button) opens the debug panel. Its first tab starts the other ways to
fight and the older sack of cards. None of them touches your progress. `?mode=swarm` (or `card`, `friend`,
`line`, `rounds`) starts one directly, and `?time=day` the sack of cards.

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
| `tools/` | Scripted players, the balance and page checks, pictures, and the local server. |
| `tests/` | Unit tests for the core, including the acceptance checks for each milestone. |
| `src/net/` | Playing together: how games reach each other, and the shared world (`PARTY.md`). |
| `vendor/` | three.js and the add-ons the game uses, vendored so the page needs no network beyond this repo. PeerJS (MIT), loaded only for a party. |
| `NEXT.md` | What to build next, in steps. |
| `CLOUD.md` | How an agent in a cloud session works on this repo. |
| `DECISIONS.md` | Choices made where the brief was silent, plus findings from building it. |

# Tinies

Web prototype of the creature systems for a game with the working title *Critter Sack*:
grow tiny creatures at home, pack them into a sack, and fight in the wild by throwing them.
The aim is to prove the systems are fun in a browser, then hand the design to a Unity build.

- **Play:** GitHub Pages serves `index.html` from `main`.
- **Run locally:** `npm run serve`, then open http://localhost:8080 (any static file server works; there is no build step).
- **Test:** `npm test` (Node 22 or later, no dependencies).
- **Headless playtest:** `npm run playtest` runs a scripted player through 72 runs and prints what happened (reactions, payoffs, sack events, losses, the home economy). Add `key=value` to try a tuning change, for example `npm run playtest -- energy.ratePerSecond=1`.

## Controls

WASD move, Shift sprint, Space jump, mouse or arrow keys look. 1–3 reach for one of the top
three creatures in the sack, hold click or F to throw, G to eat, E to scoop creatures or gather
materials, R to swing the net at a wild creature, L to set down or pick up the lantern,
Q auto-scoop, J opens the journal, C hides the in-hand card, and backquote opens the debug
panel (spawn, statuses, sack, day or night run, tuning, lab). Tuning changes made there are
kept in the browser until reset and can be copied out as JSON. The game starts at home: pack a sack,
then go out by day or by night. At home, the evolution station exposes a planted crop to a
material and breeds a new strain from the survivors. Progress is saved in the browser; add `?fresh` to the URL to
start over, or `?time=day` / `?time=night` to skip home and try the wild with a default sack.

## Layout

| Path | What it is |
|------|------------|
| `data/` | Species, innate traits, effects, materials, sack patches, the wild area and every tuning value, as JSON. |
| `src/core/` | The sim core: decoder, combat, statuses, reactions, drives, energy, the sack, the wild area, the journal, home, evolution and the world simulation. No DOM or renderer references, so it runs under Node and ports directly. |
| `src/game/` | three.js rendering, input and the game loop. Thin adapters over the core. |
| `src/ui/` | Creature cards, the debug panel and the latent-space viewer. |
| `tools/` | The headless playtest script. |
| `tests/` | Unit tests for the core, including the acceptance checks for each milestone. |
| `vendor/` | three.js, vendored so the page needs no network beyond this repo. |
| `DECISIONS.md` | Choices made where the brief was silent, plus findings from building it. |

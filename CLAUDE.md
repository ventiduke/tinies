# Tinies

A browser game about growing tiny creatures, packing them in a sack and throwing them at hostile
ones. Three.js 0.188 from `vendor/`, plain ES modules, no build step, no npm packages. GitHub Pages
serves `main` at https://ventiduke.github.io/tinies/, so **a merge is a release**. The repo is public.

## Commands

- `npm test`: Node 22+, about 2 seconds. Must pass before a merge.
- `npm run serve`: http://localhost:8080
- `node tools/shots.js OUTDIR [only=home,day,night,fight,effects,player,creatures]`: the fixed
  pictures, always from the same places. `node tools/shots.js OUTDIR perf`: frame time and draw
  calls. Both need `SHOTS_MODULES` set to a `node_modules` folder outside the repo with `playwright-core`.
- `python tools/art/gemini.py ...`: pictures from the Gemini API, with a cost limit.

## Where things are

| Path | What |
|---|---|
| `src/core/` | The rules. No Three.js, no page. A test enforces it |
| `data/*.json` | Every gameplay number, position and size |
| `src/game/render.js` | Keeps the drawing in step with the state, turns events into effects |
| `src/game/yardScene.js`, `yard/` | Home |
| `src/game/wild/` | The wild: land, materials, lantern |
| `src/game/scenery/` | Kit, light, ground and plants for both places |
| `src/game/creatures/`, `player.js` | Bodies made in code, and how everything moves |
| `src/game/effects/` | Realistic effects: `sprites.js` fire, smoke, bolts, drops; `pieces.js` ice, honey, rubble; `marks.js` the ground; `air.js` shared noise and light; then `statuses.js`, `bursts.js` (reactions, hits), `zones.js`, `floor.js` (rings) |
| `src/game/models.js` | Loads the models listed in `data/models.json` |
| `src/ui/`, `src/game/hud.js` | HUD, cards, menus. Build menus from `ui/parts.js` and `styles/menus.css`; no emoji. `ui/icons.js` draws every icon, `game/portraits.js` takes the creature pictures |
| `src/core/modes/`, `data/modes.json` | The five test modes ("Ways to fight", M at home): rules and numbers. They leave the save alone |
| `src/game/modes/`, `src/ui/modesView.js`, `modeHud.js` | How they look: small bodies, foes, the staff, their menu and what is on screen |
| `tools/modes.js` | Scripted players for them: `node tools/modes.js mode=swarm games=4 style=lead`. Leading (`lead`) should beat the simplest play (`lazy`) |
| `tools/duel.js` | Scripted fights, careless against planned: `node tools/duel.js 30 pack=fire` |
| `art/` | Originals. `art/look/` has the target pictures and the "before" set |

Read `LOOK.md` before changing how anything looks, `ASSETS.md` before adding a model or picture,
`HANDOFF.md` for the design, and `DECISIONS.md` for why things are as they are.

## Rules

- **Visual work is drawing only.** Do not change `src/core/` or gameplay data for it. Art fits the
  sizes, positions and hit areas in the data. Suggest gameplay changes, do not make them.
- **The game must stay readable** by day and at night: friend from foe, each status, the five
  terrains, and where a throw will land.
- **Reactions are discoveries.** Never explain one on screen.
- Scenery uses seeded randomness, never `Math.random()`, so a view always gives the same picture.
- A model or texture that fails to load falls back to something simple. Never a blank screen.
- Keep keys and private work out of the repo. `GEMINI_API_KEY` is never printed, logged or saved.
- Do not spend Tripo credits, or pass the limits in `tools/art/gemini.py`, without asking.

## Facts that save time

- The ground is y = 0, +Z is a creature's front, yaw 0 faces +Z. Units are metres.
- The camera is 7.2 m behind the player and 2.8 m up (`NEAR` in `render.js`; the test modes use `eye` in `data/modes.json`), so the **sack on the player's back** is on screen all the time.
- What blocks the way is a list: `solids` in `data/world.json` and `data/home.json` (`src/core/solids.js`).
  Move a rock there, and the drawing follows. The camera comes closer when one is behind the player.
- `render.js` reads `sim` every frame and gets events through `onEvent`. An effect that needs
  a new event does not get one: work it out from the state.
- Rings, areas and the landing ring are drawn straight after the ground, without a depth test
  (`renderOrder` -8.4 to -7.8), so creatures always stand in front of them.
- Add-ons go in `vendor/addons/`, from the same Three.js version. 0.188 removed several old
  post-processing passes, so check before copying an example.
- `?mode=swarm` (or `card`, `friend`, `line`, `rounds`) starts a test mode at once, `&time=night` by night.
- `globalThis.tinies` and `globalThis.__game` are there for checks and the console.

## Working here

- Small pull requests, one topic each. Merge when the tests pass, then look at the live page.
- Look at visual changes at home, by day and at night before calling them done.
- Give the plain link. Addresses with `cam`, `look` or `freeze` are for our own pictures.
- New choices go in `DECISIONS.md`, new assets in `ASSETS.md`.
- Explain things in plain, short words, with pictures.

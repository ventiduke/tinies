# Tinies

A browser game about going into the wild with one to three tiny friends, freeing others and getting
home with what you found (`TRIP.md`). Three.js 0.188 from `vendor/`, plain ES modules, no build step, no npm packages. GitHub Pages
serves `main` at https://ventiduke.github.io/tinies/, so **a merge is a release**. The repo is public.

**In a cloud session (`CLAUDE_CODE_REMOTE` is `true`), read `CLOUD.md` first:** what works there, and how to send changes.

## Commands

- `npm test`: Node 22+, about half a minute. Must pass before a merge.
- `node tools/balance.js`: the usual scripted trips, about half a minute, with what each is meant to be.
- `node tools/page.js [OUTDIR]`: plays through the real page and reports what broke. After any change to menus, controls or saving.
- `npm run serve`: http://localhost:8080
- `node tools/shots.js OUTDIR [only=home,day,night,fight,effects,player,robots,creatures]`: the fixed
  pictures, always from the same places. `node tools/shots.js OUTDIR perf`: frame time and draw
  calls; `cost` counts draw calls and triangles without a graphics card; `against=DIR` makes before-and-after sheets. These and `page.js` need `playwright-core` outside the repo: `tools/browser.js` says how.
- `node tools/nature.js OUTDIR`: pictures of the nature library, and a check of every place. `OUTDIR effects`: every group of effects.
- `python tools/art/gemini.py ...`: pictures from the Gemini API, with a cost limit.

## Where things are

| Path | What |
|---|---|
| `src/core/` | The rules. No Three.js, no page. A test enforces it |
| `data/*.json` | Every gameplay number, position and size |
| `src/game/render.js` | Keeps the drawing in step with the state, turns events into effects |
| `src/game/yardScene.js`, `yard/` | Home. `yard/homeland.js` draws the fence and the land that grows, `yard/buildings.js` each building |
| `src/game/wild/` | The wild: `squares.js` the endless land, built a little at a time, `country.js` how each kind of country looks, `land.js` the hand-made middle and the air, `hours.js` the hour and the weather of a trip (sums only, tested), `horizon.js` mountains, clouds and the moon far off, `animals.js` harmless animals, `pieces.js` rocks and gates for both, materials, lantern |
| `src/game/scenery/` | Kit, light, ground and plants for both places |
| `src/game/nature/`, `assets/nature/`, `nature.html` | **The nature library**: 277 trees, plants, rocks, ruins, homes, village things, relics, lairs and sky pieces, weather, water, seventeen places. The big wild is made of it. `NATURE.md` says how to use it. Shapes: `art/blender/nature/`, built with `tools/art/nature.js` |
| `src/game/beasts/`, `assets/beasts/`, `creatures.html` | **38 more creatures, monsters and machines** that walk, fight, sleep and cheer by themselves. Ten are foes on trips. `CREATURES.md` says how to use one or put it in |
| `src/game/fx/`, `effects.html` | **128 more effects**: hits, fire, water, storm, earth, light, dark, machines, finds. `trip/shows.js` plays some of them on trips. `EFFECTS.md` says how to play one or make one |
| `src/game/creatures/`, `player.js`, `cape.js` | Bodies made in code, and how everything moves |
| `src/game/players/`, `assets/players/`, `src/ui/robotView.js` | **The player's three robots** (ball, tracks, wheel) and their two highlight colours: `look.js` what there is, `motion.js` how they move, `hue.js` and `paint.js` the colours. The ball is `player.js`, the others are made in Blender (`art/blender/nature/players.py`). `ASSETS.md` says how to make another |
| `src/game/effects/` | Realistic effects: `sprites.js` fire, smoke, bolts, drops; `pieces.js` ice, honey, rubble; `marks.js` the ground; `air.js` shared noise and light; then `statuses.js`, `bursts.js` (reactions, hits), `zones.js`, `floor.js` (rings) |
| `src/game/sound/`, `src/ui/soundView.js`, `sounds.html` | **Sound**, all of it made in code: `recipes.js` what each is made of and how loud it is, `cues.js` what makes which, `engine.js` how it is played. `sounds.html` plays every one, before and now. `SOUND.md` says how to add one |
| `src/game/models.js` | Loads the models listed in `data/models.json` |
| `src/ui/`, `src/game/hud.js` | HUD, cards, menus. Build menus from `ui/parts.js` and `styles/menus.css`; no emoji. `ui/icons.js` draws every icon, `game/portraits.js` takes the creature pictures |
| `src/core/trip/`, `data/trip.json` | **The main game**: friends, levels, forms, sack, danger, the drone and what is known (`drone.js`), camp and its save. `TRIP.md` says what each part is for |
| `src/core/trip/abilities.js`, `data/builds.json`, `src/game/trip/buildsView.js` | **One creature, one staff**: roles, what each creature learns, its special thing, what each staff strikes with and can do, its levels and ways (rules, numbers, drawing). `COMBAT.md` says why. `node tools/pairs.js` plays every creature with every staff |
| `src/core/trip/treasures.js`, `data/treasures.json`, `src/game/trip/huntView.js`, `treasureShapes.js` | **What to look for**: 23 treasures with lasting effects, where they hide, chests, falling stars, what a trip is for, more to win the later it is (rules, numbers, drawing). The shelf at home: `src/game/yard/shelf.js` |
| `src/core/trip/combat/`, `data/combat.json`, `src/game/trip/combatView.js`, `src/ui/combatHud.js` | **Combat mode** (B): a way to fight for each type of staff, one file each (rules, numbers, drawing), and `spirit.js`: it is earned and runs out. `COMBAT.md`, section 13. `node tools/spirit.js` measures how long both take. `combat=1` makes the scripted players of `raids.js`, `big.js`, `trip.js`, `pairs.js`, `party.js` and `balance.js` use it (`tools/fighter.js`) |
| `src/core/trip/training.js`, `src/ui/trainView.js` | **The training ground** (`?train`): any staff against any foe. It is a trip that keeps nothing |
| `src/core/party/`, `src/net/`, `data/party.json`, `src/ui/partyView.js`, `src/game/trip/matesView.js` | **Playing together**: up to four in one wild. The shared world, each player's side of it, how they reach each other, the panel, how the others are drawn. `PARTY.md`. `node tools/party.js` plays it with scripted players. If the messages change, raise `version` in the data |
| `src/core/trip/brews.js`, `data/recipes.json`, `src/ui/brewView.js` | **Recipes**: three finds make a drink or a big throw. Pages, mixing (Y), the research station at home, the last step of each staff |
| `src/core/trip/sneak.js`, `src/game/creatures/guests.js` | Going quietly, sleeping nests and what can be taken from them (rules). Friends whose bodies come from the creature library: the bee and the fox |
| `src/core/trip/mountain.js`, `data/mountain.json` | Evolution (one switch: `evolution` in `data/trip.json`): the 84 evolutions of each kind on seven floors, what a find can teach, what each is worth, which ability it changes (`twist` in `data/trip.json`). `camp.js` keeps what is known and the pack, `friends.js` deals the cards on a trip, `src/ui/mountainView.js` shows all of it |
| `src/core/trip/world.js`, `wilds.js`, `data/lands.json` | The big wild: what lies in each square of 60 m, from the save's seed (`world.js`, never moves); what lives there on this trip, asleep far from the player (`wilds.js`). `map.js` remembers which squares were seen and the player's pins. `src/ui/mapView.js` is the map screen, `mapLand.js` paints its land, `compass.js` the compass of a trip |
| `src/core/trip/regions.js`, `roads.js`, `data/towns.json`, `tools/towns.js` | Big regions of one kind of country each, the towns and ruins in them, roads and small finds. Run `tools/towns.js` after changing pieces: it works out what blocks the way |
| `src/core/trip/city.js`, `data/city.json` | The ruined city: streets along the squares, up to eight buildings around each yard, what blocks the way there |
| `src/core/trip/relief.js`, `ground.js`, `src/game/heights.js` | Hills, ridges and rivers: how high the land is, how hard it is to walk, what hides what. `heights.js` lifts everything that is drawn onto it |
| `src/core/trip/homeland.js`, `yard.js`, `data/buildings.json` | The home the player builds: land, lots, buildings, who loves what (`homeland.js`); walking around, carrying, visiting (`yard.js`) |
| `src/core/modes/foeMoves.js`, `src/game/trip/foesView.js` | Foes with moves of their own, small ones and the three big ones: warning, strike, rest, falling over (rules); their bodies, the warnings and what the attacks look like (drawing). Numbers: `foes` in `data/modes.json`. Lairs: `src/core/trip/world.js` and `data/lands.json` |
| `src/core/trip/walk.js`, `src/game/strides.js` | How the player walks, jumps, dodges, and the move of each staff (rules); how that looks (drawing) |
| `src/game/input.js`, `touch.js`, `follow.js`, `styles/touch.css` | Keys and mouse, two thumbs, and how the camera follows. All feed the same `input.state` |
| `src/game/trip/`, `src/ui/campView.js`, `tripHud.js` | How a trip looks, the menus of home, the sack on screen. `creatures/forms.js` dresses the evolutions |
| `tools/trip.js` | Scripted trips: `node tools/trip.js games=4 trips=4 nests=3 style=lead`. Two nests should be safe, three exciting, four a gamble (only the first is near the gate), `lazy` worse than `lead`. `reach=middle`, `far` or `deep` goes farther out |
| `src/core/home.js`, `evolution.js`, `tools/playtest.js` | The older game's home. Tested, but without a screen |
| `src/core/modes/`, `data/modes.json` | The five test modes (debug panel, "Test area"): rules and numbers. They leave the save alone. `field.js` also runs the trip |
| `src/game/modes/`, `src/ui/modesView.js`, `modeHud.js` | How they look: small bodies, foes, the staff, their menu and what is on screen |
| `tools/modes.js` | Scripted players for them: `node tools/modes.js mode=swarm games=4 style=lead`. Leading (`lead`) should beat the simplest play (`lazy`) |
| `tools/big.js`, `tools/dodge.js` | Scripted fights with the big foes, careful against careless: `node tools/big.js games=12 who=giant team=emberMite,gnasherGrub style=idle,silent,careful`. Try several teams. `careful` should mostly win in one and a half to three minutes, `silent` (no orders) clearly less often, `idle` never |
| `tools/raids.js`, `tools/orders.js` | Scripted fights against the hunters of a trip, and how the scripted player leads: `node tools/raids.js games=10 stage=2 style=idle,silent,careful`. `careful` should mostly win at stage 2, `idle` hardly ever |
| `tools/duel.js` | Scripted fights, careless against planned: `node tools/duel.js 30 pack=fire` |
| `art/` | Originals. `art/look/` has the target pictures and the "before" set |

Read `NATURE.md` before making scenery or buildings, `CREATURES.md` before making a creature and `EFFECTS.md` before making an effect: it may be there already. Read `LOOK.md` before changing how anything looks, `ASSETS.md` before adding a model or picture,
`NEXT.md` for what to build next, `COMBAT.md` for what combat and builds are about (one creature, one staff), `TRIP.md` and `HANDOFF.md` for the design (`EVOLUTION.md`: the options that evolution was picked from), and `DECISIONS.md` for why things are as they are.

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

- In the rules a height (`pos[1]`) counts from the ground below, and on trips the land goes up and down (`sim.ground`). Drawing with `D` and `floor` lifts itself, everything else needs `high()` from `heights.js`.
- At home and in the test modes the ground is y = 0, +Z is a creature's front, yaw 0 faces +Z. Units are metres.
- On trips and at home the camera is free (`eye` and `aimEye` in `data/trip.json`): `player.yaw` is where it looks, `player.face` where the body faces. It swings behind by itself (`follow.js`). `between.js` moves everything between two steps for the drawing only. The test modes keep the plain walk of `sim.js`, stay over the shoulder (`eye` in `data/modes.json`) and have no `face`.
- What blocks the way is a list: `solids` in `data/world.json` and `data/home.json` (`src/core/solids.js`).
  Move a rock there, and the drawing follows. On a trip `sim.solids` is looked up by place (`solidGrid`), not a list to walk through. The camera comes closer when one is behind the player.
- A phone shows the page 1100 pixels wide (`touch.js`), so a screen part is laid out for 1100 x 509 at the smallest. Anything with `data-key` can be tapped once touch is on. Try it with `node tools/page.js only=touch`.
- `render.js` reads `sim` every frame and gets events through `onEvent`. An effect that needs
  a new event does not get one: work it out from the state.
- Rings, areas and the landing ring are drawn straight after the ground, without a depth test
  (`renderOrder` -8.4 to -7.8), so creatures always stand in front of them.
- Add-ons go in `vendor/addons/`, from the same Three.js version. 0.188 removed several old
  post-processing passes, so check before copying an example.
- `?trip=day` or `?trip=night` skips home. `?mode=swarm` (or `card`, `friend`, `line`, `rounds`) starts a test mode at once, `?train` the training ground, `&time=night` by night. `?robot=wheel,orange,white` shows another robot in other colours. `?party=tabs` in two tabs makes parties without the net, `&join=CODE` enters one.
- On trips the light changes all the time (`hours.js`, `air.hour`). For pictures hold it: `tinies.view.sky = { hour: 'sunset', front: 0.9 }` (0 clear, 1 storm), `null` lets it go again.
- `globalThis.tinies` and `globalThis.__game` are there for checks and the console.

## Working here

- Small pull requests, one topic each. Merge when the tests pass, then look at the live page.
- Look at visual changes at home, by day and at night before calling them done.
- Give the plain link. Addresses with `cam`, `look` or `freeze` are for our own pictures.
- New choices go in `DECISIONS.md`, new assets in `ASSETS.md`.
- Explain things in plain, short words, with pictures.

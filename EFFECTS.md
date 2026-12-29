# The effects library

128 effects for fights, weather, wonders, machines and finds. A shelf to take from, like `NATURE.md` and `CREATURES.md`.
Trips play about fifteen of them (`src/game/trip/shows.js`: throws, reactions, levels, evolutions, finds, nests, howls). The small, frequent ones are still in `src/game/effects/`.

**Look first:** https://ventiduke.github.io/tinies/effects.html (or `npm run serve` and `/effects.html`).
Pick a group, change the time of day, slow it down or stop it with the slider, give it another colour. Click one for its
length and the line of code that plays it. "See it in the wild" puts it in one of the library's places.

![Six of them in the wild](art/look/effects-library.jpg)

∞ goes on until it is stopped. → goes from one point to another.

| Group | Effects |
|---|---|
| Blows and movement (21) | `hit` `heavyhit` `finisher` `slash` `broadcut` `backcut` `quickcut` `doubleslash` `spinslash` `claws` `bite` `pierce`→ `block` `parry` `dash`→ `jump` `dizzy`∞ `defeated` `aimcircle` `aimlane`→ `aimcone`→ |
| Fire (14) | `candle`∞ `torch`∞ `campfire`∞ `burning`∞ `fireball`→ `explosion` `flamejet`∞→ `firewall`∞ `firering` `meteor` `firestorm`∞ `eruption` `fireworks` `wisp`∞ |
| Water and ice (15) | `splash` `waterbolt`→ `geyser`∞ `wave`→ `whirlpool`∞ `bubble`∞ `steam` `steamvent`∞ `iceshards` `icelance`→ `frostbreath`∞→ `icecage`∞ `snowburst` `blizzard`∞ `healrain`∞ |
| Storm and wind (11) | `lightning` `chain`→ `charged`∞ `ballLightning`∞ `sparkburst` `staticfield`∞ `thunderclap` `gust`→ `airblade`→ `tornado`∞ `dustdevil`∞ |
| Earth and growing things (15) | `rockspikes`→ `groundslam` `boulder`→ `landing` `footstep` `sandblast`→ `mudsplash` `roots`∞ `vinelash`→ `leafwhirl` `bloom`∞ `petals`∞ `spores`∞ `crystals` `stonewall`∞ |
| Light and wonder (16) | `heal` `shield`∞ `barrier`∞ `sigil`∞ `summon` `portal`∞ `vanish` `appear` `sunbeam` `beam`∞→ `missiles`→ `starfall` `charging`∞ `blessing`∞ `slowtime`∞ `levelup` |
| Poison, goo and shadow (12) | `toxiccloud` `poisoned`∞ `acid`→ `honeysplash` `oilsplash` `web`→ `shadowbolt`→ `dread` `cursed`∞ `drain`∞→ `blackhole`∞ `slimetrail`∞ |
| Machines (11) | `muzzle`→ `laser`→ `plasma`→ `rocket`→ `pulse` `scan`∞ `hologram`∞ `thruster`∞ `shortcircuit`∞ `repair`∞ `exhaust`∞ |
| Finds and places (13) | `pickup` `loot`∞ `chest` `coins` `confetti` `hearts` `befriend` `chimney`∞ `fireflies`∞ `waterfallmist`∞ `lanternglow`∞ `heatshimmer`∞ `build` |

## Play one

```js
import { createFx } from './game/fx/library.js';

const fx = createFx(scene, { place: 'day', sun: [1, 2, 1] });  // day, home or night: the light on smoke, water and ice
fx.play('explosion', { at: [3, 0, -2] });
fx.play('fireball', { at: [0, 0, 0], to: [6, 0, 3] });         // flies there, as long as the way takes

const fire = fx.play('burning', { at: [0, 0, 0] });            // goes on
fire.move(x, y, z);                                            // carry it along; its smoke stays behind
fire.stop();                                                   // dies down by itself. cut() ends it at once

fx.update(dt, camera);        // every frame, before drawing
renderer.render(scene, camera);
fx.after(renderer, camera);   // after drawing: heat haze and ripples in the air. May be left out
```

- `size`, `yaw`, `tint` (the main colour), `second` (the other one), `speed`, `seed` (which of its many shapes), `warm: true` (a lasting one that is already going).
- `at` is on the ground, under the creature. Things worn on a body fit one about 1 m high at `size: 1`.
- `fx.shake` is how hard the view should tremble now, 0 to 1. The library does not move the camera.
- `fx.quality({ many: 0.5, steps: 10 })` for a weak computer: fewer pieces, plainer smoke. `fx.speed` slows everything down.
- The scene's ground needs a `renderOrder` below -9, because marks on the ground are drawn right after it.
- **An effect is a picture only.** It hurts nobody and knows no rules. Match its size to the area in `data/`, never the other way round.

## Make a new one

An effect is one function in a file in `src/game/fx/`, with a line that says what it is:

```js
thud: [{ long: 0.8, span: 1, tone: '#d8c8a8', note: 'What it looks like, in a sentence.' }, (P, t) => {
  dust(P, t, 1.2);                                                                     // ready parts: common.js
  burst(P, t, 20, 'spark', (p) => p.from(0, 0.1, 0).round(3, 2, 0.1).fall(9, 0.5).size(0.02).last(0.6).paint(P.tone));
}],
```

- **It draws the moment `t`, and remembers nothing.** So it can be stopped, slowed, turned back and tested. Chance comes from `R()` and `pick()`, never `Math.random()`.
- `P` can draw: `sprite` and `streak` (smoke, fire, sparks, light), `ribbon` (trails, lightning, vines), `sheet` (shields, waves, whirlwinds), `solid` (stones, ice, coins), `mark` (the ground), `bend` (haze), `shine` (a real light), `shake`. The names of all kinds are in `kinds.js`.
- `burst` throws pieces once, `stream` keeps throwing them (`bits.js`).
- Keep the middle open: the creature it happens to must stay visible. `LOOK.md`, "Effects", says what it should look like.
- Look at it with `effects.html?strip=thud&n=8`: eight moments side by side. Then by day, at home and at night.

## Checks and cost

- `npm test` plays every effect: same moment, same picture; nothing out of bounds; lasting ones clear away.
- `node tools/nature.js OUTDIR effects` takes pictures of every group. `OUTDIR bang="effects:strip=explosion"` takes one.
- All effects share one set of layers, about 40 draw calls at most, whatever plays. On our test computer (Intel Arc, 1920×1080) one effect usually takes under 1 ms a frame, the heaviest about 5, and eight big ones at once about 8. An ordinary laptop was not tried.

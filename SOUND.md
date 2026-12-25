# Sound

Every sound is **made in code** on the player's own computer. Nothing is downloaded, and there are no sound files in the repo. After the first
click or key it takes a few seconds in the background until all of them are there.

**Listen first:** https://ventiduke.github.io/tinies/sounds.html (or `npm run serve` and `/sounds.html`). Every sound, the one from before next to the one of now,
and a few scenes. Mark what is good and what is not, and copy your notes.

| File in `src/game/sound/` | What |
|---|---|
| `dsp.js` | The parts: blows on wood, stone, metal, crystal, flesh and earth; air, water, fire, electricity, throats, wings. And `loudness`, which measures |
| `recipes.js` | About 200 sounds: what each is made of, how loud, how many versions |
| `cues.js` | What makes which sound: events of the rules, the land, the weather, the hour, the ground, how the player rolls |
| `engine.js` | Plays them: place, distance, echo, long sounds, how many at once, the two groups with their sliders |
| `worker.js` | Makes them beside the game |
| `page.js`, `names.js` | `sounds.html`, and what each sound is called there |
| `before/` | The sounds as they were, only for that page |

## How loud

Every recipe says how loud it is, in decibels as an ear hears them. `make` brings it there, whatever it is made of. 10 less sounds half as loud.

| | dB |
|---|---|
| Explosion, thunder, a big one | -17 to -21 |
| Your hit, being hit | -20 |
| What it hit, a friend's hit, a staff | -25 to -31 |
| Friends, foes, finds | -26 to -34 |
| Your ball rolling, with the ground under it | -45 to -50 |
| Menus | -35 to -39 |
| The land at its strongest: storm, rain, river, fire | -40 to -45 |
| The wind of a calm day | -67 |

**The land always stays far below a blow, and on a calm day below your ball.** Tests add up all that goes on, on a calm day and in the worst storm.

## What makes it sound real

- **A blow** is a short press, then the ring of the material, then what falls off: `knock(out, { what: 'stone', freq: 330 })`. High parts die first, and no two blows are alike.
- **Noise, not tones.** Most of what is real is filtered noise. No slides, wobbles or chimes. Only a bell rings cleanly.
- **Nothing is even.** `drift` gives something that wanders like wind does. Use it for loudness, for pitch, and for the time between two sounds.
- **The player's ball whirs.** It goes on for the whole trip, so it is quiet, smooth and not deep, with a breath of the ground under it. No knocks while it rolls: they were heard as thumping. A test measures that.
- **Long ones** (`loop`) are played twice at two speeds, and each has another length. Together they never come round the same.
- **Friends are small animals:** they chirr, flutter, grunt, squelch and breathe. Five words each (`yes`, `happy`, `ouch`, `call`, `sleepy`).
- **Magic** may be a little unreal: `glow`, soft tones that swell. A tune only for a level, a treasure, a new place and coming home. No music.

## A new sound

Add it to `recipes.js` with `add(id, dB, seconds, make)`, give it a name in `names.js`, and say in `cues.js` when it plays. `npm test` measures it: loudness, no clicks, no holes,
long ones that close. Then look for it on `sounds.html`. In the console: `tinies.sound.play('level')`. `tinies.sound.state` says what was played.

**Louder or silent:** the speaker in the corner, or the three sliders in the pause menu: everything, effects, ambience.

**Recorded sounds** are possible too, if some of these are not good enough: put a small file in `assets/sounds/`, load it in `engine.js` in place of the recipe, and note where it
is from in `ASSETS.md`. Only CC0 or bought ones. The designer wants sounds made in code for now.

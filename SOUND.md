# Sound

Every sound is **made in code** on the player's own computer. Nothing is downloaded, and there are no sound files in the repo. After the first
click or key it takes about two seconds in the background until all of them are there.

| File in `src/game/sound/` | What |
|---|---|
| `dsp.js` | The parts: tones, filtered hiss, struck things (wood, stone, metal, ice, bell), grains, plucked strings, voices |
| `recipes.js` | About 180 sounds: what each is made of, how loud, how many versions |
| `cues.js` | What makes which sound: events of the rules, the land, the weather, the hour, how the player rolls |
| `engine.js` | Plays them: place, distance, echo, loops, how many at once |
| `worker.js` | Makes them beside the game |

**What there is:** staffs, hits (yours full, a friend's lighter, a poor match dull), being hurt, throws and reactions, abilities, foes, finds,
short tunes for levels, treasure and coming home, menus. Friends have voices: five words each (`yes`, `happy`, `ouch`, `call`, `sleepy`) in ten voices.
The land: wind, leaves, rain, storm, thunder, rivers, the sea, fire, crickets, and birds and animals of each country by day and by night. Birds fall silent
in a fight. A low hum grows with the danger. No music.

**A new sound:** add it to `recipes.js` with `add(id, loudness, seconds, make)`, and say in `cues.js` when it plays. `npm test` measures it: no clicks, no holes, loops that close.
Try one in the console: `tinies.sound.play('level')`. `tinies.sound.state` says what was played.

**Louder or silent:** the speaker in the corner, or the slider in the pause menu.

**Recorded sounds** are possible too, if some of these are not good enough: put a small file in `assets/sounds/`, load it in `engine.js` in place of the recipe, and note where it
is from in `ASSETS.md`. Only CC0 or bought ones.

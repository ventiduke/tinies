# Tinies: handoff to the Unity build

**For:** Unity Spark (the agent building the Unity version).
**From:** the web prototype in `github.com/ventiduke/tinies`, playable at https://ventiduke.github.io/tinies/ (add `?fresh` for a clean save).
**Working titles:** "Tinies" (repo) and "Critter Sack" (original brief). Neither is final.

This document is meant to be enough on its own. If you can read the repository, it is the
reference implementation: where this document and the code disagree, the code and its
tests are what was actually proven, and the disagreement is a bug in this document.

## 1. How to use this document

1. Read all of it before building. Sections 3 to 14 are the design as it stands. Section 15 is what the prototype taught us. Section 18 is your milestone plan.
2. Build the milestones in order. Each ends with acceptance checks. Do not start the next until they pass.
3. Where this document is silent or ambiguous, pick the simplest reasonable option and record it in a `DECISIONS.md` in the Unity project.
4. Do not silently change a rule stated here. Ask the designer. Section 16 lists the questions that are already known to be open; those are the designer's calls, not yours.
5. Every number here is a starting point for tuning, not a final value. All of them live in one tuning asset (section 20).

## 2. The game in one page

A single-player 3D game about tiny creatures. You grow them at a cozy home, pack them into a
sack, walk out into a hostile wild and fight by throwing them. You bring back what you
caught and gathered, breed new strains, and go out again.

**The loop**

1. **Home:** a yard with a cottage, garden plots and a meadow where your creatures roam. Plant crops, breed strains, sew sack patches, pack the sack.
2. **Out through the gate**, by day or by night (different things are about).
3. **In the wild:** throw creatures at hostile ones, shoot with your own attack, eat a creature to take on its nature, scoop your creatures back, net wild ones, gather materials, net or loot what you defeat.
4. **Back through the gate:** everything in the sack goes home. If you fall instead, the sack and everything in it is lost.

**Design pillars**

- **Shared rules, not scripts.** Every creature is a point in a four-dimensional space. Stats, statuses, movement, feeding, matchups and reactions all come from that one vector. Combinations nobody scripted should happen. If a combo only works because of `if (species == ...)`, the system is wrong.
- **The card is the truth.** Everything a creature will do is readable from its card, which is always visible. The raw vector is never shown as numbers.
- **Reactions are discovered.** They are not on cards. Players learn them by seeing them, and the journal records them.
- **Consume or deploy.** Every creature in the sack is either a fighter you throw or a power you eat.
- **Home is a place.** A cozy home and farm you walk around, not a menu. The designer's words: "a cozy home + farm, personal social space kinda."
- **Evolution moves strengths around a fixed core.** A species always stays what it is; breeding shifts its strengths and weaknesses, and some weaknesses can be reduced but never removed.

## 3. Status of the web prototype

**Built and tested** (189 automated tests, all passing; a scripted headless player; browser checks):
the core model and decoder, cards, the effect catalog, drives, combat with the type cycle and
reactions, energy and payoffs, the sack, eating, the wild area with spawn rules and tools,
materials, the journal and latent map, home with plots and packing, death and return,
evolution, a tuning editor, and the four changes from the first playtest (section 3.1).

**Played by a person:** once, by the designer, on the build before the playtest changes.
Their verdict: "seems like it's working", and it is "neat watching them kill things".
The changes in 3.1 came from that session and **have not yet been played by a person**.

**Not built:** anything social, final art, audio, story, gamepad, more than one wild area.

### 3.1 What the first playtest changed

These replace rules in the original brief, at the designer's direction. Treat them as the
current design.

| Designer's observation | What changed |
|---|---|
| "My character itself can't attack or anything." Eating gave an effect but "it wasn't really clear why that was useful." | The player has their own weak ranged attack. Eating a creature gives the player its *nature* for 20 s, which empowers that attack (section 8). |
| "I pretty much just hit 1, then spam click to throw everything." Suggested "a simpler deploy 3 at a time based on sack order" and "jump to jumble." | First a volley of three and a jump that shuffled. The second playtest replaced both (3.2). |
| "It wasn't clear why I would attack something. Do they drop materials, or turn into a creature I can collect?" | Both. A defeated hostile creature lies dazed: net it to keep it, or take the material it drops. Drops sew sack patches (section 10.5). |
| Home "needs to feel like a Space, not a menu. It should be a cozy home + farm, personal social space kinda." | Home is a walkable yard in the same simulation, in a peaceful mode (section 11). The social side is not built. |

### 3.2 What the second playtest changed

| Designer's observation | What changed |
|---|---|
| "I just spam F to throw everyone at an enemy, and see what happens." | One creature at a time from a hand of three, which refills slowly (section 9). |
| "The feel of intentional deck building (deck == pack)." | Four kinds at most, the order matters, creatures return under the pile (section 9). |
| "More dynamic creature behaviour after throwing." | Every species has a signature move (7.6), then tires and runs home. |
| "Everything is instant, so it's hard to see what's really happening." | Wind-ups, fuses and travelling chains (7.5), and preparing is separate from setting off. |
| "Gathering materials during play helps keep it fuelled." | Materials are the sack's fuel (section 9). |

### 3.3 What the third playtest changed

The designer found the packing more meaningful but the fight itself still "wait to throw and throw when you can", and asked for
several kinds of combat to try. They are **test modes**, now in the debug panel under "Test area". Do not carry any of them to Unity
until the designer has chosen.

| Mode | The decision it is built on |
|---|---|
| **One card** | One creature is drawn. Hold it and it warms up (a weak entrance at once, a very strong one after 3.5 s), throw it cold, or draw again (3.5 s to recharge). Two out at most; a third calls the first home. |
| **Swarm** | The sack makes small units over time. Choose which kind it favours, throw groups, and command with the staff: to me, spread out, get it, no fear, breath of wind. Two finds that fit open a pocket for a new kind. Break three nests. |
| **One friend** | One creature and one item. Food fills a bar, and a full bar is a choice: grow, or split in two. The item is the player's own attack, and can react with the friend's status. |
| **The line** | Units trail behind the player. Closing a loop makes everyone in it strike what is inside, front to back; the same kind in a row hits harder. Foes bite through the line. |
| **Stop and go** | Time waits while three breaths are spent on placing creatures. Every foe shows its next move. Then a few seconds play out. |

Rules in `src/core/modes/`, numbers in `data/modes.json`, scripted players in `tools/modes.js`.

### 3.4 One friend was chosen

"One friend was the best, hands down." **It is now the main game, and it changes the frame of this document.** Read `TRIP.md`
first. Where it disagrees with sections 2, 9, 11 and 12, `TRIP.md` is newer.

| Designer's direction | What changed |
|---|---|
| "Addition of a friend slot, maybe based on staff power", no more than 2 or 3 kinds | The staff sets how many follow. Making it stronger adds a slot, three at most. |
| "Each creature should just have an auto-selected path" | Growing or splitting happens by itself at each level. |
| Interactions through player abilities or thrown finds | Finds are thrown from a small sack. The same finds are what home needs. |
| "Growing creatures doesn't really make sense anymore; maybe we have stables" | Stables, changing stones (two forms for each creature), workbench and hearth in place of plots and breeding. |
| "What do we collect, why, what's at risk?" | Heartstones, materials and captives; rising danger; a fall loses the sack. |

After playing it: level and health became one thing, home shows the kinds that are unlocked (no stock), with a
stall and a starting level for each, and the camera is a free third-person one that swings behind (`DECISIONS.md` B37 to B49).

The plots, strains and packing of sections 9, 11 and 12 still exist in the core and its tests, but have no screen. **Do not
build them in Unity before asking the designer.**

## 4. Architecture rules to carry over

These held up well and made the prototype fast to change. Keep them.

- **Pure sim core.** One plain C# assembly with no `UnityEngine` references. It holds the decoder, combat, statuses, reactions, drives, energy, the sack, the wild rules, home, the yard, evolution, the journal and the RNG. MonoBehaviours are thin adapters that read core state and send input.
- **The whole world simulation is in the core**, not only the rules: positions, drives, throws, projectiles, zones. It steps at a fixed 1/60 s with `Step(dt, input)` and returns a list of events (`hit`, `attack`, `death`, `reaction`, `payoff`, `sack`, `scoop`, `net`, `gather`, `land`, `journal`, `runEnd`, `yard` and so on). Rendering, HUD, audio and VFX only consume state and events. This is why every acceptance check below can be an EditMode test.
- **Data-driven.** Species, innate traits, effects, materials, sack patches, the wild area, home and tuning are data (JSON in the prototype; ScriptableObjects or JSON in Unity). The core is handed parsed data and never loads files. Two tests enforce "no species or reaction is named in core code"; port them.
- **One tuning asset** holds every constant, editable at runtime from a debug panel, with a way to export the changed values.
- **Seeded RNG everywhere** (the prototype uses mulberry32 with `next`, `range`, `int`, `chance`, `pick`, `fork`). Tests use fixed seeds. Evolution dice are seeded from the game seed and the number of exposures so far, so a reload cannot reroll.
- **Debug tools, built early and kept growing:** spawn any species on any side, apply any status, trigger payoffs, time scale, god mode, pack any species, start a day or night run without touching the save, stock home with materials, unlock everything; a **latent-space viewer** that plots effect anchors with radii, creatures as dots and reaction checks as they happen; a **lab** that edits a strain's vector with sliders and shows the card update live.
- **A headless scripted playtest** that plays whole campaigns and prints reactions, payoffs, sack events, losses and the home economy. It caught most of the balance findings in section 15.
- **Placeholder art:** primitives tinted by dominant fundamental (Light yellow, Matter brown, Null indigo, Soul green), statuses as icons and simple particles.

Suggested mapping from the prototype's files:

| Prototype (`src/core/`) | Unity core |
|---|---|
| `vec.js`, `rng.js` | `Vec4`, `Rng` |
| `data.js` | data loading into a `Database` |
| `decoder.js` | `Decoder`, `Card`, `Variant` |
| `combat.js` | `Runtime`, `Hit`, statuses, `ReactionCheck`, `ResolveHit` |
| `drives.js` | `Drives` |
| `energy.js` | energy and payoffs |
| `sack.js` | `Sack` |
| `wild.js` | wild area rules: terrains, spawns, materials, drops |
| `home.js`, `yard.js` | `Home` (storage, plots, loadout, patches, save), `Yard` |
| `evolution.js` | `Evolution` |
| `journal.js` | `Journal` |
| `sim.js` | `Sim`: world state, stepping, the player, agents, projectiles, zones |

## 5. Core model

### 5.1 The vector

Four fundamentals: **Null, Light, Matter, Soul**, always written in the order N / L / M / S.
A vector is four non-negative amounts.

- **Composition** = the amounts divided by their sum. Four shares adding up to 1. It sets a creature's character.
- **Intensity** = the sum. It sets potency: stats, energy capacity, sack weight.

Rough meanings: Light is energy, heat, speed, aggression. Matter is substance, mass,
durability. Null is absence, cold, quiet, evasion. Soul is life, will, growth, and the
strength of drives.

### 5.2 Species (authored, never changes)

- **Body plan:** locomotion (walk, crawl, fly, burrow, float), attack style (melee, ranged, pulse), swarm size, base stats (speed m/s, health, damage per attack, attacks per second, range m, size, weight, base shield).
- **Innate traits** (section 5.3).
- **Base vector:** a composition and an intensity.
- **Drops** (hostile species only): a material and a count.

A **swarm** is one creature with a unit count. Its stats describe the whole group at full
size; damage scales with the units still alive; it is one item in the sack.

### 5.3 Innate traits

Each can set locomotion, apply a permanent status, add a resistance or weakness, or put a
floor or ceiling on a fundamental's share. The floors are why some weaknesses can be bred
down but never out.

| Trait | Effect | Constraint |
|---|---|---|
| Winged | Flies; ignores ground zones and puddles (melee can still hit it) | none |
| Stone body | Takes 70% melee and impact damage; no knockback | Matter ≥ 0.60 |
| Shell | Has a shield; it refills after 8 s without taking damage | Matter ≥ 0.30 |
| Always burning | Permanently Burning | Light ≥ 0.40 |
| Always charged | Permanently Charged | Light ≥ 0.40 |
| Always wet | Permanently Wet; leaves puddles | Matter ≥ 0.40 |
| Slick hide | Permanently Oiled | Matter ≥ 0.35 |
| Always glowing | Permanently Glowing | Light ≥ 0.35 |
| Cold body | Drains Light-heavy statuses, and the energy of Light-dominant creatures, from what it touches (0.25) | Null ≥ 0.45 |
| Burrower | Buried and untargetable except for 1.2 s after each attack, or while something Glowing is within 5 m | none |
| Predator | Gains energy by eating smaller creatures | none |
| Swarm | A group of units sharing one card | none |
| Flammable fur | Burning lasts twice as long; harm from Burning-like exposures ×1.5 in evolution | none |

A creature's own innate statuses never hurt or slow it.

### 5.4 Variant (a "strain"; changes only through evolution)

`{ speciesId, offset[4], acquired[], generation, name }`. The base strain of a species has a
zero offset and uses the species id as its id.

**Effective vector** = species base vector + offset, negatives clipped to zero, then the
composition is clamped to the innate constraints and renormalized: each violated share is
pinned to its bound and the others are rescaled proportionally, repeating until nothing is
violated. Intensity is unchanged by the clamp (minimum 0.05).

### 5.5 Runtime state (one run only)

Health, shield, energy, active statuses (id, strength 0 to 1, time left), payoff buffs,
reaction cooldown, suppressed innate statuses. It travels with a creature through the sack
(scooped creatures keep their health, statuses, energy and buffs) and resets at home.
Nothing in the field ever changes a variant.

### 5.6 The decoder

`Decode(species, variant) → Card`, a pure function. With composition shares N, L, M, S and
intensity I:

| Stat | Formula |
|---|---|
| Speed | base × (1 + 0.6 L − 0.4 M) |
| Health | base × (1 + 0.8 M) × √I |
| Damage | base × (1 + 0.6 L + 0.2 S) × √I |
| Shield | base shield × (1 + M) |
| Evasion chance | 0.4 N |
| Status resistance | 0.5 N |
| Weight | base weight × I |
| Energy capacity | 10 × I |
| Aggression | 1 × (1 + 0.6 L − 0.5 N) |
| Loyalty | 1 × (1 + 0.6 M + 0.3 S) |
| Pull | 0.3 × (1 + 1.5 S) |
| Fear | 0.3 × (1 + 1.5 S) |

**Effect affinities.** Every Status, Control, Self and Reaction effect has an anchor (a
composition), a radius r and a minimum intensity. For composition c:

```
affinity(effect) = exp(−|c − anchor|² / (2 r²)) × smoothstep(Imin, Imin + 0.2, I)
```

This is a radial basis function network with hand-placed centres. Do not replace it with a
learned model: designers must keep control of where each effect lives.

From the affinities, with threshold 0.35:

- **Hits apply:** the strongest Status- or Control-kind effect at or above the threshold, plus any acquired ones.
- **Eat effect:** the strongest Self-kind effect at or above the threshold, else an acquired one.
- **Eat status** (what the player carries after eating it): its first hit status, else its first innate status.
- **Payoff:** by dominant fundamental (ties resolve N, L, M, S), unless overridden: Light → Charged attack, Matter → Grow, Null → Cloak, Soul → Multiply. The override slot is where "casts" go later.
- **Feeds on:** every Status-kind effect whose anchor has cosine similarity ≥ 0.8 with its composition.
- **Strong against / weak against:** from the type cycle (section 7.3). List every fundamental whose multiplier is ≥ 1.1, strongest first, and always the single best one if it is above 1 at all.
- **Pips:** each stat mapped linearly to 1 to 5 between a low and a high value in tuning. A zero shield shows none.

Reaction-kind effects are never assigned to cards.

### 5.7 The player

Composition .25 / .25 / .25 / .25, intensity 1.5, a flat 100 health, status resistance from
its Null share, no evasion roll. The player is not decoded from a species but takes
statuses and joins reactions like any creature.

## 6. Effects catalog and roster

### 6.1 Effects

Anchors are N / L / M / S.

| Effect | Kind | Anchor | Radius | Min intensity | Does (prototype numbers) |
|---|---|---|---|---|---|
| Burning | Status | 0 / .55 / .35 / .10 | .15 | 0 | 2 damage/s × strength. Spreads on contact to Oiled things and Flammable fur. Builds twice as fast on Oiled targets. |
| Wet | Status | .35 / 0 / .50 / .15 | .15 | 0 | Speed ×0.85 |
| Charged | Status | .30 / .60 / 0 / .10 | .15 | 0 | The carrier zaps what it next touches in melee, either direction: 3 damage × strength, counted as a Charged hit. A temporary charge is used up; an innate one recharges after 1 s. |
| Frozen | Status | .60 / 0 / .35 / .05 | .15 | 0 | Builds up; at full strength the target cannot move for 2 s, then drops to 0.5 |
| Oiled | Status | .20 / .35 / .45 / 0 | .15 | 0 | Slides and steers poorly; catches fire easily |
| Sticky | Status | .20 / 0 / .50 / .30 | .15 | 0 | Speed ×0.6; spreads to creatures under 70% of the carrier's size |
| Toxic | Status | .40 / 0 / .30 / .30 | .15 | 0 | 1.5 damage/s × strength; blocks healing |
| Glowing | Status | 0 / .70 / 0 / .30 | .15 | 0 | Seen from 1.5× range; reveals cloaked and buried things within 5 m |
| Lure | Control | 0 / .40 / 0 / .60 | .15 | 0 | Things nearby are drawn to the carrier (Attract ×3, 10 m) |
| Fear | Control | .50 / 0 / 0 / .50 | .15 | 0 | Things nearby flee the carrier (Repel ×3) |
| Heal | Self | 0 / 0 / .40 / .60 | .20 | 0 | Restores 40% health |
| Shield | Self | 0 / 0 / .80 / .20 | .20 | 0 | Shield worth 30% of health for 20 s |
| Grow | Self | 0 / .10 / .50 / .40 | .20 | 0 | 20 s: +30% max health (healed), shield 30% of base health, damage ×1.3, speed ×0.85, size ×1.25 |
| Cloak | Self | .65 / .35 / 0 / 0 | .20 | 0 | 6 s or until it attacks: hidden from the other side; seen through by Glowing within 5 m |
| Haste | Self | .10 / .70 / .10 / .10 | .20 | 0 | Speed ×1.4 for 10 s |
| Charged attack | Payoff | by dominant (Light) | | | Next attack ×3 damage and applies its status at full strength |
| Multiply | Payoff | by dominant (Soul) | | | Splits in two, permanent for the run. A swarm adds half its base size in units, up to twice its base size |
| Shock chain | Reaction | .33 / .26 / .28 / .13 | .10 | 1.2 | 8 damage and 1 s stun, jumping to every Wet or Charged target within 4 m, and through Wet or Charged zones. Removes nothing. Skips whoever caused it. |
| Steam | Reaction | .20 / .24 / .43 / .13 | .08 | 1.0 | Removes Burning and Wet; mist cloud, radius 4 m, 6 s |
| Explosion | Reaction | .11 / .44 / .41 / .04 | .07 | 1.4 | 18 damage and knockback within 3 m; removes Oiled and Burning |
| Shatter | Reaction | .29 / .05 / .58 / .08 | .08 | 1.6 | 30 bonus damage; removes Frozen |
| Toxic cloud | Reaction | .23 / .24 / .32 / .21 | .08 | 1.2 | Leaves a Toxic area: radius 3 m, 10 s, strength 0.8 |

Reaction effects are data: each one's parameters say whether it chains, blasts, adds bonus
damage, or leaves a mist or a status cloud. Reaction anchors sit where two statuses'
anchors average out, so the combos in section 7.4 fire from the math alone.

Statuses last 6 s, refreshed on each hit, and keep their strength until they expire.

### 6.2 Player species

Body numbers are the prototype's and are the least-considered numbers in the build.

| Species | Locomotion, attack | Swarm | Speed | Health | Damage | Rate /s | Range | Size | Weight | Shield | Innate traits | Composition N/L/M/S | Intensity |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ember Mite | walk, melee | 5 | 4.5 | 30 | 6 | 1.5 | 1.0 | 0.14 | 2.0 | 0 | Always burning, Swarm | 0 / .60 / .25 / .15 | 1.0 |
| Spark Moth | fly, ranged | 1 | 5.5 | 18 | 5 | 1.0 | 7.0 | 0.20 | 1.5 | 0 | Winged, Always charged | .20 / .60 / 0 / .20 | 1.0 |
| Puddle Slug | crawl, ranged | 1 | 2.5 | 35 | 4 | 0.8 | 6.0 | 0.40 | 2.5 | 0 | Always wet | .30 / 0 / .55 / .15 | 1.2 |
| Slick Beetle | walk, melee | 1 | 3.5 | 40 | 6 | 1.0 | 1.2 | 0.45 | 3.0 | 12 | Shell, Slick hide | .15 / .30 / .50 / .05 | 1.4 |
| Frost Snail | crawl, melee | 1 | 2.0 | 40 | 5 | 0.8 | 1.2 | 0.45 | 3.0 | 12 | Shell, Cold body | .55 / 0 / .40 / .05 | 1.3 |
| Glowworm | burrow, pulse | 1 | 3.0 | 25 | 4 | 0.6 | 3.5 | 0.35 | 2.0 | 0 | Always glowing, Burrower | 0 / .55 / .10 / .35 | 0.8 |
| Gnasher Grub | crawl, melee | 6 | 3.5 | 30 | 6 | 1.5 | 1.0 | 0.26 | 2.0 | 0 | Predator, Swarm | .30 / .05 / .25 / .40 | 1.0 |
| Pebbleback | walk, melee | 1 | 2.5 | 70 | 10 | 0.6 | 1.5 | 0.80 | 3.3 | 15 | Stone body, Shell | 0 / .10 / .80 / .10 | 1.8 |
| Gloomwisp | fly, pulse | 1 | 4.5 | 20 | 3 | 0.6 | 3.5 | 0.35 | 1.5 | 0 | Winged | .50 / .05 / 0 / .45 | 1.0 |

**Expected decodes** (use these as unit tests; all nine come out of the numbers as written):

| Species | Hits apply | Payoff | Eat effect | You carry | Weak against (worst first) |
|---|---|---|---|---|---|
| Ember Mite | Burning | Charged attack | Haste | Burning | Matter, Soul |
| Spark Moth | Charged | Charged attack | Haste | Charged | Matter, Light |
| Puddle Slug | Wet | Grow | none | Wet | Soul, Null |
| Slick Beetle | Oiled | Grow | none | Oiled | Soul, Matter |
| Frost Snail | Frozen | Cloak | none | Frozen | Light |
| Glowworm | Glowing | Charged attack | none | Glowing | Matter |
| Gnasher Grub | Toxic | Multiply | none | Toxic | Null |
| Pebbleback | none (heavy impacts) | Grow | Shield | nothing | Soul |
| Gloomwisp | Fear | Cloak | none | Fear | Light, Null |

The Glowworm is the closest call: its Haste affinity is 0.30 against the 0.35 threshold.

### 6.3 Hostile species

| Species | Locomotion, attack | Swarm | Speed | Health | Damage | Rate /s | Range | Size | Weight | Innate traits | Composition N/L/M/S | Intensity | Drops | Role |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Bristleback | walk, melee | 1 | 2.8 | 90 | 8 | 0.5 | 1.8 | 1.00 | 5.0 | Flammable fur | .10 / .20 / .60 / .10 | 2.0 | 2 Bristle plate | Slow bruiser; rewards Burning and Soul-heavy attackers |
| Puddler | crawl, melee | 1 | 3.0 | 55 | 6 | 0.8 | 1.3 | 0.60 | 3.0 | Always wet | .35 / 0 / .50 / .15 | 1.5 | 2 Puddler jelly | Leaves puddles; sets up Shock chains and Steam |
| Nibbler swarm | walk, melee | 8 | 4.5 | 40 | 8 | 1.5 | 1.0 | 0.24 | 2.0 | Predator, Swarm | .30 / .25 / .15 / .30 | 1.0 | 2 Nibbler teeth | Eats small thrown creatures; pressures the player to scoop |

Decodes: Bristleback applies nothing, payoff Grow, weak against Soul. Puddler applies Wet,
payoff Grow, weak against Null then Soul. Nibbler swarm applies nothing, payoff Cloak (its
Null and Soul shares tie, and ties resolve to Null), weak against Light.

Hostile species use exactly the same model. Captured ones (section 10.5) become ordinary
creatures of the player's: they can be thrown, stored, planted and evolved.

Body sizes were set so the food chain works: Nibblers eat Ember Mites and Spark Moths;
Gnasher Grubs eat those and Nibblers.

## 7. Movement, combat and energy

### 7.1 Drives

Every 0.2 s each creature scores four drives; the highest wins. Switch only if a new score
beats the current one by 15% (hysteresis). If nothing scores above 0.02 it idles.

| Drive | Score | Notes |
|---|---|---|
| Attack | aggression × falloff(nearest hostile, 12 m) | Range ×1.5 against Glowing targets |
| Follow / Guard | loyalty × leash(distance) | To the player for the player's creatures; to a patrol point for hostile and neutral ones |
| Attract | pull × source strength × falloff(source, 10 m) | Sources: things it feeds on, prey if predator (strength 1), Lure carriers (strength × 3) |
| Repel | fear × threat strength × falloff(threat, 8 m) | Threats: hostiles whose hits would do ≥ 1.25× to it (strength = that multiplier), Fear carriers (strength × 3) |

`falloff(d, range) = clamp(1 − d / range, 0, 1)`. Leash is 0 within 4 m, rises linearly to
1.5 at 15 m and to 3.0 at 20 m and beyond.

Rules that matter:

- **Like feeds like never counts a creature's own species.** It is not drawn to, or fed by, its own kind's innate statuses or the zones its own kind leaves. Without this, Puddlers sit in their own puddles and Ember Mite swarms charge each other forever.
- **Three sides:** player, wild (hostile), neutral. Hostility is only between player and wild. Neutral creatures (wild creatures of player species) attack no one and are targeted by no one, but area effects still hurt them.
- Ranged attacks are homing projectiles at 14 m/s. Pulses hit every hostile within range. Creatures push each other apart so they do not stack.
- Flat ground and direct steering only: there is no pathfinding in the prototype.

### 7.2 A hit and how it resolves

Every attack, projectile, pulse, thrown impact, zone touch and contact is a **hit** carrying:
damage, the attacker's composition, a **hit aspect** (the attacker's hit-status anchor if it
has one, otherwise its composition), a **hit strength** = min(1.5, 0.6 × attacker
intensity), and the statuses it applies.

Resolve in this order:

1. **Evasion** roll against the target's evasion chance (zone and contact touches, and held targets, cannot dodge).
2. **Type multiplier** (7.3).
3. **Innate modifiers** (Stone body and so on).
4. **Shield** absorbs first, then health.
5. **Status application:** each status gains +0.4 × (1 − target status resistance), capped at 1.0, and its duration refreshes.
6. **Reaction check** (7.4), against the statuses the target carried *before* this hit.

A thrown creature's impact uses its damage × throw charge (0.5 to 1.0). Touching a status
zone is a hit with no damage that uses the zone's status and strength.

### 7.3 Type cycle

Each fundamental is strong against the next: **Light → Null → Soul → Matter → Light.**

Matrix C, rows attack, columns defend (order N, L, M, S):

| | Null | Light | Matter | Soul |
|---|---|---|---|---|
| **Null** | 0 | −1 | 0 | +1 |
| **Light** | +1 | 0 | −1 | 0 |
| **Matter** | 0 | +1 | 0 | −1 |
| **Soul** | −1 | 0 | +1 | 0 |

`multiplier = clamp(1 + 0.75 × aᵀ C d, 0.5, 2.0)` with attacker composition a and defender
composition d. Pure fundamentals hit each other for ×1.75 or ×0.5. Real creatures are
blends, so real matchups are much milder (finding F1 in section 15).

### 7.4 Reactions

On every hit, if the target carried at least one status before the hit:

```
R = hit aspect × hit strength + Σ (status anchor × status strength)
```

Innate statuses count at strength 1.0. Normalize R to a composition and take its sum as
intensity. Among reactions whose radius contains that composition and whose minimum
intensity is met, the closest fires, and the statuses it lists are removed.

- A target with no statuses never reacts.
- A target can react at most once every 2.5 s.
- An innate status removed by a reaction is suppressed for 4 s, then returns.
- Reaction damage is flat: no type multiplier, no status, cannot trigger another reaction. It hits both sides. Friendly fire is deliberate, at a quarter strength for the side that set it off (7.5).
- A zone that sets off a reaction is used up if that reaction removes its status.
- Mist hides anything inside it from anything more than 2 m away.

**These must fire from the math alone** (they are tests):

| Hit | On a target that is | Fires |
|---|---|---|
| Charged | Wet | Shock chain |
| Burning | Wet | Steam |
| Burning | Oiled | Explosion |
| Heavy, no status (Pebbleback impact) | Frozen (near full strength) | Shatter |
| Burning | Toxic | Toxic cloud |

**These must not fire:** any single status alone, Wet + heavy hit, Frozen + Wet hit, Frozen +
Charged hit. Test with realistic unequal strengths. The math also produces reactions nobody
listed (finding F4).

### 7.5 Beats: nothing big is instant

- **Wind-up:** an ordinary attack takes 0.25 + 0.35 × size seconds to land, and misses if the target is out of reach by then. A stun or a freeze breaks it off.
- **Fuse:** a reaction holds its target for 0.6 s, and then goes off. A chain travels 0.16 s for each link, and its damage arrives with it.
- **Prepare, then set off:** ordinary attacks do half damage, apply their status and **never** set off a reaction. Landings, signature moves, Charged attacks, zones, contact and the player's flavoured shots do. Reaction damage is multiplied by (strength of the target's strongest status) ^ 1.5, so a well prepared target pays out more.
- A target reacts at most once every 2.5 s. The side that set a reaction off, and neutral bystanders, take a quarter of its damage.

### 7.6 Signature moves

Each species has one, used when it lands and again when its cooldown (7 to 10 s) is over. The
move decides the shape; damage, status and type still come from the card.

| Shape | What happens | Who |
|---|---|---|
| Burst | A ring around itself, which can leave a patch of its status | Puddle Slug, Frost Snail, Glowworm, Gloomwisp, Puddler |
| Dash | A straight run through whatever is in the way, which can leave a trail | Ember Mite, Slick Beetle, Bristleback |
| Hop | A leap that lands hard | Pebbleback |
| Flit | Darts from target to target | Spark Moth |
| Latch | Hangs on and keeps biting | Gnasher Grub, Nibbler swarm |

Every move has a wind-up of 0.4 to 1 s, aims when the wind-up starts, and shows where it will
hit on the ground, so there is time to step aside. A move gives 0.6 status where an attack
gives 0.4. Numbers are in the species data.

### 7.7 Energy and payoffs

- **Like feeds like:** a creature gains energy from a source whose vector has cosine similarity ≥ 0.8 with its composition. Sources: status zones, creatures carrying statuses (never its own species), terrain, light sources.
- **Rate:** 2 per second × similarity × source strength × proximity (1 when touching, falling linearly to 0 at 3 m). Only the single best source counts. Energy never drains.
- **Predation:** when a predator's melee hit or thrown impact finishes off units of a smaller creature, it gains 5 × the prey's intensity × the share of the swarm eaten.
- **Capacity:** 10 × intensity. When full, the payoff fires and energy resets to 0.
- Hostile creatures collect energy and get payoffs by the same rules.

Payoffs are in the effects table (6.1). A multiplied creature is a full member of its strain
and comes home if scooped; a multiplied swarm counts one member per full base-size group.

## 8. The player in the field

- **Third person**, over the shoulder, aim along the camera. Walk 6 m/s, sprint 9.5 m/s, jump.
- **Throw** (section 9): hold to charge from 0.5 to 1.0 over 0.8 s; launch speed 9 to 19 m/s along the aim with a little lift. A thrown creature hits the first hostile it touches in flight, or the nearest within 1 m of where it lands, then does its signature move (7.6) and holds the spot where it landed until it tires (9).
- **Scoop:** take back your creatures within 1.5 m, if they fit.
- **Own attack:** a straight shot with a little aim assist (snaps to the hostile nearest the aim within 0.15 rad and 18 m), 32 m/s. Plain, it does 3 damage twice a second, has no type multiplier, applies no status and sets off no reactions. It is weak on purpose: creatures stay the main weapon.
- **Eat the chosen creature of the hand.** The creature is consumed and the player takes on its **nature for 20 s**:
  - its eat effect, if it has one;
  - its eat status, carried as if innate: no harm from it, it joins reactions, and it returns after a reaction uses it;
  - shots that carry it: damage ×1.5, the status applied on hit, the eaten creature's composition for the type multiplier, and reactions enabled.
- **Any status on the player flavours their shots**, not only an eaten one: walk through fire and the next shots burn. Eating simply makes it last and makes it safe. For a flavoured shot: aspect = the normalized sum of carried anchors × strength; strength = min(1.5, 0.6 × player intensity × strongest status); status gain = 0.4 × strongest status.
- **Net:** catches the nearest neutral creature within 2.5 m into the sack if it fits; also a dazed hostile one (10.5). 0.6 s between swings.
- **Lantern:** set down at your feet, picked up from within 3 m. A Glowing-like light source of strength 1: it feeds and draws creatures that feed on Glowing-like things, reveals cloaked and burrowed creatures within 5 m, and counts as a light for spawn rules. It does not apply Glowing.
- **Gather:** take a material node, or a drop, within 2 m.

## 9. The sack

**The pack is a deck.** What the player chooses at home, how many of each kind and in what
order, is the plan for the fight. An ordered list, not a physics container: the creatures in
the hand, then the pile, top first. Everything in it uses the same rules as the world.

- **Weight:** creature weight = body weight × intensity. Capacity 24 (about 12 light creatures or 4 heavy). Materials take weight too. Nothing fits over capacity. The player slows linearly to −25% at a full sack.
- **Kinds:** the sack has pockets for **4 kinds** (species). A strain of a species shares its pocket. A kind that is out in the world keeps its pocket. A patch adds a fifth.
- **Hand:** three fixed slots. The player throws **one creature at a time**, from a slot of their choice, with 0.9 s between throws. An empty slot refills from the top of the pile, one slot at a time: 1.6 s + 0.5 s × weight. Swapping (stow) puts a creature from the hand under the pile.
- **Cycle:** creatures that come back go **under** the pile, so a small pack comes round fast and a big one has more answers.
- **Out in the world:** a thrown creature holds the spot where it landed. After **16 s**, or below 45% health, it is tired: it runs back and hops in by itself. A whistle calls everyone back now. Scooping by hand still works. At the gate, creatures within 20 m come along.
- **Fuel:** each creature that climbs into the hand burns fuel equal to its weight. The sack starts a run with 24 of 30. Feeding it one portion of any gathered material gives +8 fuel, 20% health to everyone inside, and energy to creatures that are like the material (up to 5 × likeness).
- **Fed or hungry:** while there is fuel the sack is calm and its creatures heal 4% a second. At 0 fuel, refills take 2.5 times as long, nobody heals, and neighbours get restless:
  - each creature has one agitation meter with one cause at a time, the strongest of: its statuses would react with a neighbour's > it is a predator next to something smaller > its neighbour spreads Fear. The meter fills in 30 s and drains over 60 s.
  - **reaction:** it fires in the sack using the reaction's own data at a third of the damage. **Predator:** it eats its neighbour. **Fear:** the neighbour escapes and appears next to the player as a normal ally.
- **Hits:** each hit the player takes makes 2 neighbour swaps in the pile. The hand never shuffles. A jump is only a jump.
- **Charging in the sack:** a creature next to something it feeds on gains energy at the touching rate and gets its payoff in the sack. Multiply grows a swarm or packs a copy if it fits; a copy that does not fit tumbles out.
- **Containment:** 1.6. A creature whose intensity is above it fills an escape meter at (excess / 20) per second, then gets out.
- **Patches** change the sack's stats and are permanent once sewn (11.4).

## 10. The wild area

### 10.1 Layout

A flat 120 m square with five round terrains that do not overlap. The gate is at the south
edge. Positions are x, z in metres.

| Terrain | Centre | Radius | Vector N/L/M/S | Strength | Notes |
|---|---|---|---|---|---|
| Sunlit clearing | 0, −24 | 13 | .05 / .75 / .05 / .15 | 0.6 | Active by day only |
| Tall grass | −30, 2 | 16 | .10 / .20 / .15 / .55 | 0.4 | |
| Marsh | 28, 4 | 17 | .35 / 0 / .50 / .15 | 0.5 | Wet-like |
| Ash field | −20, 38 | 15 | 0 / .55 / .35 / .10 | 0.4 | Burning-like |
| Shaded rocks | 24, 40 | 14 | .55 / 0 / .40 / .05 | 0.5 | |

Player start 0, −50; gate 0, −57. A terrain is an energy source for any creature at least
0.8 similar to it, at full rate inside it. Creatures outside are drawn toward it; creatures
inside are content. Enemies are tougher on home ground by this rule alone.

**Solid things.** `solids` in `world.json` (and in `home.json`) lists everything nobody can walk through: a place, a radius or two half sizes with a turn, and a height. A body is pushed out along the shortest way and loses its speed into the surface; creatures are also turned along it, which is all the pathfinding there is. Anything lower than the feet can be stood on. Shots stop at solids, a throw drops in front of them, and a charge with `crash` in its data leaves the creature dazed.

### 10.2 Day and night

Chosen at the home gate and fixed for the run. It changes which spawn rules and material
nodes are active, and the lighting.

### 10.3 Spawn rules (data)

Each rule: species, side, terrain, time, optional condition, starting count, cap, refill
seconds. Plain rules top the population up at least 14 m from the player.

| Species | Side | Where | When | Condition | Start | Cap | Every |
|---|---|---|---|---|---|---|---|
| Puddle Slug | neutral | Marsh | any | | 2 | 3 | 40 s |
| Puddler | hostile | Marsh | any | | 3 | 3 | 60 s |
| Slick Beetle | neutral | Ash field | day | | 2 | 2 | 45 s |
| Ember Mite | neutral | Ash field | any | something there is Burning (not an Ember Mite) | 0 | 2 | 8 s |
| Nibbler swarm | hostile | Ash field | night | | 1 | 1 | 90 s |
| Frost Snail | neutral | Shaded rocks | any | | 1 | 2 | 50 s |
| Pebbleback | neutral | Shaded rocks | day | | 1 | 1 | 90 s |
| Bristleback | hostile | Shaded rocks | any | | 2 | 2 | 90 s |
| Glowworm | neutral | Tall grass | night | | 2 | 3 | 40 s |
| Gnasher Grub | neutral | Tall grass | day | | 1 | 2 | 50 s |
| Nibbler swarm | hostile | Tall grass | any | | 1 | 2 | 70 s |
| Spark Moth | neutral | anywhere | night | a light (the lantern, or a Glowing player) | 0 | 2 | 10 s |
| Gloomwisp | neutral | anywhere | night | where a hostile creature died | 0 | 2 | on death |

Three species can only be found by doing something. Keep at least one such rule.

### 10.4 Materials

Nodes give one portion each. Materials take sack weight and are used for evolution and patches.

| Material | Vector N/L/M/S | Like | Weight | Found |
|---|---|---|---|---|
| Ash | 0 / .55 / .35 / .10 | Burning | 0.5 | Ash field, 4 nodes |
| Marsh water | .35 / 0 / .50 / .15 | Wet | 0.5 | Marsh, 4 nodes |
| Bitterroot | .40 / 0 / .30 / .30 | Toxic | 0.4 | Marsh edge, 3 nodes |
| Stone dust | 0 / .05 / .90 / .05 | | 0.8 | Shaded rocks, 3 nodes |
| Shade moss | .85 / 0 / .05 / .10 | | 0.3 | Shaded rocks, 3 nodes |
| Glow resin | 0 / .70 / 0 / .30 | Glowing | 0.4 | Tall grass at night, 3 nodes |
| Bristle plate | .10 / .15 / .70 / .05 | | 0.6 | Dropped by Bristlebacks |
| Puddler jelly | .45 / 0 / .40 / .15 | Wet | 0.4 | Dropped by Puddlers |
| Nibbler teeth | .30 / .25 / .10 / .35 | | 0.3 | Dropped by Nibbler swarms |

### 10.5 The reason to fight: capture or loot

When a hostile creature is defeated it leaves a body that lies **dazed for 12 s**.

- **Net it** within that time and it is yours: it goes into the sack at half health, as a base-strain creature of its species. It needs room in the sack, and containment still applies (a Bristleback, intensity 2.0, breaks out of an unpatched sack in under a minute).
- **Or gather its drop** (two portions, as many as fit). Taking the drop uses up the body, so it is one or the other.
- After the daze only the drop is left.

Neutral and player creatures leave nothing behind.

### 10.6 Returning and dying

- **Return:** after going at least 12 m from the gate, walking back within 3 m of it ends the run. Everything in the sack goes to storage: creatures, multiplied copies, materials. Creatures left out in the world are left behind.
- **Death:** the run ends, the sack drops where the player fell, the screen fades to a short scene of tiny creatures carrying the player home. The sack and everything in it is lost, materials included. Storage and the journal are untouched. Dropped sacks do not persist.
- Either way, **plots yield** (a death counts as a completed run).

## 11. Home

### 11.1 The yard

Home is a fenced round yard (radius 17 m) that the player walks around with the same
controller. It runs in the same sim in a **peaceful mode**: the player walks, creatures
amble, and nothing fights, feeds, reacts or is hurt. The layout is data.

| Place | Position x, z | What it is |
|---|---|---|
| Cottage | 0, −12.5 | Last run's summary, the journal, what the journal has unlocked, start over |
| Garden plots | 6, −3 · 10.5, −3 · 6, 2 · 10.5, 2 · 6, 7 · 10.5, 7 | One raised bed per plot the player owns |
| Meadow | centre −7, 3, radius 5 | Where stored creatures roam; a pond and flowers |
| Fire pit | 0, 1 | Log seats around a fire. Dressing only |
| Packing bench | −4.5, 11 | Storage, the sack's order, materials, patches |
| Evolution station | −12, −5.5 | Section 12 |
| Gate | 0, 16.4 | Go out by day or by night |

Player starts at 0, −3.5 facing the gate. The prototype's mood: late-afternoon light, lit
cottage windows, string lights, a flickering fire, trees beyond the fence.

- **What you own is out in the yard.** Up to two of each stored strain (twelve in all) roam the meadow; each planted plot shows three of its crop among sprouts tinted with the strain's colour. They are a view of storage and plots, kept in step after every change.
- **Use by walking up:** an interact press at a station or plot opens its panel over the scene. The run summary greets the player as a card on arrival, not a results screen.
- **Packing by hand:** interact next to a roaming creature to pick it up into the sack (the same as packing at the bench, weight limit included); a throw press lets the top one out again. The sack on the HUD at home is the packed loadout.
- **Petting:** the nearest creature hops and follows the player for 10 s, then wanders back. Creatures at rest turn to look at the player when they are close. No game effect.

### 11.2 Storage and plots

- **Storage** holds creatures as counts per strain, and materials as counts. A swarm is one member.
- **Plots:** planting takes one member from storage. Each planted plot adds members to storage after every run: 3 for a garden plot, 5 for a deep bed. Replanting clears what was there. A plot's crop is 10 individuals, which is what evolution exposes.
- **Starter set:** 4 Ember Mites, 3 Puddle Slugs, 2 Spark Moths; three garden plots, with Ember Mites and Puddle Slugs already growing and one empty.

### 11.3 Packing

The bench lists storage and the packed sack. Packing puts a creature on top; arrows reorder.
A fifth kind is refused. The list shows the **same neighbour warnings a hungry sack will act on** (reaction building,
predator, Fear), computed with the sack's own check. This is what makes sack events feel
fair. Materials can be packed too.

### 11.4 Sack patches

Sewn at the bench from drops. Permanent.

| Patch | Cost | Gives |
|---|---|---|
| Chitin | 4 Bristle plate | +0.4 containment, +6 capacity |
| Jelly | 4 Puddler jelly | +8 capacity |
| Pocket | 4 Nibbler teeth | +1 kind |

### 11.5 Unlocks and saving

- **From the journal:** 1 Understood reaction gives a fourth garden plot and creature exposures; 2 give a deep bed; 3 give stronger exposures.
- **Save:** one local save holding home (storage, strains, plots, loadout, patches, unlocks, run count, pending strain) and the journal, written on every change at home and at the end of a run.

## 12. Evolution

Only at home. The player exposes a planted crop of one strain to something; survivors breed
a new strain whose vector has shifted. Body plan and innate traits never change.

1. **Crop:** a planted plot (10 individuals).
2. **Exposure:** a material, or a living creature (after its unlock), plus a strength: Light 0.5, Normal 1.0, Strong 1.5, Overwhelming 2.0 (the last two need an unlock). A material costs 2 portions per point of strength; a creature costs one member.
3. **Harm** = the exposure's type multiplier against the strain's composition (exposure as attacker), times innate modifiers: a trait's `harmFrom` for exposures like a named status (Flammable fur: Burning-like ×1.5), and ×0.5 if the creature always carries the status the exposure is like. Above 1.0 is harmful.
4. **Survival:** each individual survives with p = clamp(1.1 − 0.5 × harm × strength, 0.02, 0.95).
5. **Shift** (if anyone survived): composition moves by magnitude × normalize(bias + 0.5 × random), where random is a random unit direction that keeps the shares adding up to 1.
   - Harmful exposure: bias points at the pure fundamental that beats the exposure's dominant one.
   - Benign exposure: bias points at the exposure's composition.
   - Magnitude: 80% small (0.03 to 0.08), 17% medium (0.08 to 0.20), 3% large (0.20 to 0.40), scaled by √strength.
   - Intensity is multiplied by 1 ± 5% (± 15% on a large draw).
6. **Constrain:** clamp to the innate constraints and renormalize. The stored offset is rewritten as (clamped vector − species base), so whatever the clamp removes is lost.
7. **Acquired traits ("pockets"):** if the new composition has affinity ≥ 0.6 for a Status, Control or Self effect it had below 0.35 before, that effect is acquired. Two at most, kept for good.
8. **Result:** a new strain, generation + 1, named with a prefix for the fundamental it gained most (Light: Bright, Matter: Stout, Null: Hollow, Soul: Wild) plus the species name, numbered if taken. Parent and child cards are shown side by side with the changes listed in words. The survivors become members of the new strain. The player keeps or discards it, and may rename it.

Also:

- Evolving uses up the plot's crop whether or not anything survives.
- The station tells the player in words what to expect: whether the exposure is harmful, roughly how much of the crop will live, and which way survivors lean. No numbers.
- One new strain waits at a time, and it is saved, so a reload cannot reroll.

**Invariants to test** over 10,000 seeded draws: body plan and innate traits never change;
the effective vector always satisfies the constraints; nothing in the field changes an
offset; shift sizes match the configured distribution.

**Worked example:** a Spark Moth (Light ≥ 0.40) is weak to Matter. Exposed to stone dust,
about half the crop dies and the survivors lean toward Soul. Over six generations its
Matter multiplier went 1.30, 1.23, 1.19, 1.13, 1.09, 1.04, 1.01 while Light fell toward its
floor. Along the way it stopped applying Charged with its hits and lost its Haste eat
effect. It is still always Charged and still a flyer.

## 13. Journal

Cards are always visible, so the journal is about what cards do not show.

- **Reactions reveal in tiers:** Glimpse at 1 sighting (vague text), Observed at 3 (names the statuses and the result), Understood at 3 sightings across 2 or more different pairings (states the rule in plain words). A pairing is the two species involved, or a species and "a patch of X". A reaction counts if it happens within 30 m of the player or inside the sack.
- **Field notes:** where each species and material was found, with time of day and condition. Written when a wild creature is within 12 m, or a material is gathered.
- **Latent map:** a view of the composition tetrahedron, fogged at first. Reactions at Observed or better appear as named regions; acquired-trait pockets appear when found; owned strains are dots.
- Journal text is authored per reaction per tier and contains **no numbers** (a test checks this).
- The world pauses while the journal is open.

## 14. Card, HUD and controls

**Card fields:** name, species, strain name and generation; a four-colour composition bar
whose length shows intensity; body (locomotion, attack style, swarm size); pips for speed,
health, shield, damage, range; hits apply; feeds on → when full; drawn to / flees from;
strong against / weak against; eat effect and "you get"; innate and acquired traits as tags.

**HUD in the field:** place and time of day; a context prompt (gather, net, dazed countdown,
gate); reticle, throw charge and the reach of the chosen creature's move at the landing spot;
the hand as three cards with pictures, with the next creature climbing up into an empty slot;
who comes next; fuel; kinds and weight; who is out and how long they will last; the health and
statuses of whatever is under the reticle; health, statuses and the nature timer. Statuses fill
a ring as they build up. **A card says which reaction it would set off on the target, but only
once the player has observed that reaction**: knowledge turns into a tool. Warnings on the
ground show where a move will hit. The world slows for a moment for a big reaction close by.

**Menus** share one set of parts: a deep green panel, ivory cards with a picture of the creature
on its own colour, and amber for the one main action. The **packing bench is the deck builder**:
storage on the left, the deck in order on the right (the first hand apart from the rest), pockets
for the kinds, weight, food, and the pairs whose reaction the player has already observed. Click
to pack or take out, drag or use the arrow keys to change the order. A red edge marks neighbours
who will not get along once the sack is hungry. The gate shows day and night as two pictures with
the creatures met there. The evolution station is three steps with the forecast next to them. The
journal is a book: reactions on the left page, field notes or the map on the right.

**Prototype controls** (desktop; gamepad is not designed yet):

| Input | In the wild | At home |
|---|---|---|
| WASD, Shift, Space | Move, sprint, jump | Move, sprint, jump |
| Mouse | Look and aim | Look |
| 1, 2, 3 (hold to aim) | Throw that creature | |
| Left click or F (hold to aim) | Throw the chosen one | Let the top creature out |
| Mouse wheel | Choose | |
| X | Swap the chosen one for the next | |
| Right click or V | Own attack | |
| G | Eat the chosen creature | |
| E | Scoop, gather, take a drop | Use a station or plot; pick a creature up |
| R | Net | |
| L | Lantern | |
| Q | Whistle everyone back | |
| T | Feed the sack | Pet |
| H | Show or hide the keys | Show or hide the keys |
| J | Journal | Journal |
| C | Show or hide the card | Show or hide the card |
| Backquote | Debug panel | Debug panel |

## 15. What the prototype taught us

Read these before tuning anything. The F numbers match the repo's `DECISIONS.md`.

- **F1 / F18. The type cycle is mild for blends.** Against a pure attacker of its worst type, a Frost Snail takes ×1.11, a Glowworm ×1.15, a Puddle Slug ×1.19; only Pebbleback (×1.60) and Bristleback (×1.38) are clearly weak to something. All nine matchups between the starter strains and the enemies fall between 0.83 and 1.17, so "which creature" rarely matters, and Repel (flee anything ≥ 1.25×) rarely triggers. Raising type strength to 1.5 helped only a little.
- **F4. The math produces unlisted reactions.** Natural mirrors (Wet on Burning → Steam; Toxic on Burning → Toxic cloud) and odd ones because reaction regions crowd the middle of the tetrahedron: Burning on Frozen → Shock chain; Charged on Sticky → Toxic cloud; Oiled on Sticky → Steam; Glowing on Wet → Toxic cloud; Glowing on Frozen → Shock chain; Fear on Oiled → Shock chain.
- **F5. Defensive creatures will not fight far from you.** Follow beats Attack once the player is farther than: Ember Mite 12.2 m, Glowworm 10.3, Slick Beetle 10.1, Pebbleback 9.1, Gnasher Grub 9.0, Spark Moth 8.4, Frost Snail 8.2, Gloomwisp 7.8, Puddle Slug 6.7. A full throw lands about 12 m out.
- **F6 / F11. "Drawn to what feeds it" causes accidents.** Ember Mites drift to Slick Beetles, light them and both explode. The ash field's own beetles put fires out by exploding.
- **F8 / F16 / F17. Payoffs go to whoever feeds on what is around.** Puddle Slugs Grow in most marsh fights; Ember Mites and Spark Moths rarely charge unless the player sets it up. Creatures on home ground are nearly always charged. The energy rate was doubled to 2 per second on this evidence.
- **F9. The sack is the best place to charge up,** because neighbours touch. That makes packing order a real decision, and means timed payoffs are often spent inside the sack.
- **F12 to F15. Evolution works and is slow.** Removing a weakness takes four or more generations and costs the creature some of its signature. Four steps in five change one line on the card or none. Acquired traits came from 2.4% of about 80,000 simulated steps. Strong exposures of anything harmful kill the crop.
- **F19. The wild is safe for a careful player.** The scripted player took about 10 of 100 health per run and never fell. The risk in a run is to the creatures, not the sack.
- **F20. The home economy only grows.** Two planted plots give 6 creatures a run and a run costs about 3.
- **F21. The starter set cannot all be packed safely.** Puddle Slugs agitate next to Ember Mites (Steam) and Spark Moths (Shock chain); packed carelessly the first sack reaction comes at 30 s.
- **F22. Steam is most of what happens** with the starter set. The other reactions need caught creatures.

**After the playtest changes** (scripted, 36 runs, not yet played by a person): about 5.5
volleys and 15 creatures thrown per run, nearly all scooped back; the player's own shots do
about a third of the damage to enemies; 0.7 defeated creatures netted and 0.6 drops taken
per run; fights last about 20 s of a four-minute run.

## 16. Open design questions (the designer's calls)

Defaults are in place for all of these. Do not resolve them yourself; ask, or keep the default.

1. Keep the unlisted reactions (F4) as discoveries, or move anchors so only the five listed ones fire?
2. Is the short fight radius for defensive creatures (F5) intended?
3. Should Charged zap the thing touched (current) or the carrier?
4. Should the type cycle be stronger for blended creatures (F1)?
5. Should payoffs land within a single fight?
6. Is charging in the sack meant to be this quick, and should a creature holding an unspent payoff keep re-triggering it?
7. Should wild creatures of player species be passive (current), or defend themselves and need weakening before the net works?
8. Which creatures should the player start with, and should the starter set be one that can be packed together safely?
9. Should a successful exposure use up the plot's crop (current), or leave the plot growing?
10. Is 2 portions of material per point of exposure strength the right cost?
11. Is "several generations to remove a weakness, losing some abilities on the way" the intended feel?
12. Should the evolution station forecast the outcome in words (current), or leave it to be learned?
13. Should a run be more dangerous, and the home economy tighter?
14. Is "defeat it, then choose the creature or its drop" the right reason to fight, or should capture need more (weakening, bait, a better net)?
15. Is a hand of three with 4 kinds the right size, and is 16 s out in the world the right stay?
16. Is the player's own attack the right strength against the creatures?
17. What should "social" mean for home: visiting a friend's yard, sharing strains by code, or creatures and a visitor character that respond to you?
18. Does throwing ever become a plan rather than a spam? The designer's view: "I'm not sure we need one necessarily, and maybe that would change later with more game knowledge."

## 17. Future goals

**Stated by the designer**

- The Unity build is the real game; the web prototype exists to prove the systems first.
- Home should feel like "a cozy home + farm, personal social space". The farm and the cozy yard exist in prototype form; the social part is undefined (question 17).
- The player character should have mechanics of their own, with "attacks that get modified by our current effects". A first version exists (section 8); expect it to grow.
- Keep the consume-versus-deploy choice.

**Deferred by the original brief** (out of scope for the prototype, expected later)

- Multiplayer, co-op, PvP.
- Final art, audio, story.
- More sack patches (two exist).
- Persistent world state, such as dropped sacks that can be recovered.
- Creature "casts" (explode, confuse and so on). They slot into the payoff override on a species or an acquired trait, with no new system.
- Gamepad support after keyboard and mouse.
- A possible separate pouch so materials survive a death (currently they are lost with the sack).

**Suggested by the prototype** (proposals, not decisions)

- More than three starter-reachable reactions early, so the first hour is not all Steam.
- A stronger reason for the type cycle to matter, or a decision to let it stay subtle.
- Pathfinding and uneven terrain, which the flat prototype never needed.
- Sharing a strain as a short code is the cheapest first social feature: a strain is already a small piece of data.

## 18. Milestones for the Unity build

Engine assumed by the original brief: **Unity 6, C#, URP, third person, desktop first.**
Confirm with the designer before starting.

Order of work: port the core with its tests first, because the tests are the specification
and they run without a scene. Then put a body on it one system at a time.

### U0: Foundation

- Unity project; a core assembly with no engine references; an EditMode test assembly; tests run from the command line or in CI.
- Data assets for species, innate traits, effects, materials, patches, the wild area, home and tuning, loaded into the core. Bring the JSON across unchanged first; convert to ScriptableObjects later if wanted.
- Seeded RNG. An empty debug panel shell. `DECISIONS.md`.

**Accept when:** tests run headless; all 12 species, 13 traits, 22 effects, 9 materials and 2 patches exist as data; a test proves the core assembly references nothing from the engine.

### U1: Model, decoder and cards

- Vector maths, constraints, `Decode()`, type multiplier, matchups, pips.
- Card UI. A lab that edits a strain's composition and intensity with sliders and shows the card update live. The latent-space viewer.

**Accept when:** tests confirm every expected decode in 6.2; constraints are never violated for random offsets; the type multipliers quoted in F1 reproduce; moving a slider visibly changes the card.

### U2: Combat rules, statuses, reactions, energy

- Hits, evasion, innate modifiers, shields, status application and timing, the reaction check, reaction effects as data, contact rules, zones.
- Energy, predation, the four payoffs.

**Accept when:** each of the five listed combos fires and each listed non-combo does not, with unequal strengths; the cooldown and innate-suppression rules hold; no species or reaction is named in core code (a test); payoff tests pass (an Ember Mite swarm charges on a burning Bristleback and delivers a ×3 attack; Gnasher Grubs multiply after eating and the copy can be scooped).

### U3: The world sim, headless

- `Sim.Step`: player movement, agents with the four drives, throwing, projectiles, zones, separation, three sides, events.
- The debug panel's spawn, status, payoff and time-scale tools. A first scripted player.

**Accept when:** in tests, thrown creatures fight where they land and then return to the player; Lure and Fear override drives on both sides; a Spark Moth thrown at a Puddler chains Shock through nearby puddles; the fight-radius figures in F5 reproduce within a metre.

### U4: Player, camera and presentation

- Third-person controller and camera driving the sim's input. Placeholder creatures, status icons and particles, projectiles, zones, reaction effects. HUD: reticle, charge, name tags, floating text, target card.
- The player's own attack.

**Accept when:** a person can walk, throw from a temporary hotbar, shoot, and read what happened from the screen; every reaction has a distinct placeholder effect.

### U5: The sack, eating and nature

- The sack as specified in section 9: hand, pile, kinds, fuel, tiring and the whistle; eating and nature; containment; patches as data.

**Accept when:** tests show a slot refills from the top of the pile and returned creatures go under it; a fifth kind is refused; Ember Mites next to Slick Beetles explode inside a hungry sack and stay calm in a fed one; eating a Frost Snail makes the player's shots freeze a target; eating a Glowworm makes the player Glowing and draws Spark Moths at night; a Pebbleback escapes an unpatched sack in about 100 s.

### U6: The wild area

- Terrains with vectors, day and night, spawn rules, material nodes, the net, the lantern, dazed bodies with capture and drops, the gate, return and death with the carried-home scene.
- The journal: tiers, field notes, the fogged latent map.

**Accept when:** at least one species can only be found by doing something specific; a reaction witnessed three times reaches Observed and reveals its region; a defeated Puddler can be netted and then fights for the player; taking a drop removes the body; a full sack refuses a capture.

### U7: Home as a place

- The yard: cottage, plots, meadow, fire pit, bench, station, gate; peaceful mode; residents that mirror storage and plots; pick up, let out, pet.
- Storage, plots and yields, packing with neighbour warnings, patch sewing, unlocks, the save.

**Accept when:** three full runs in a row work end to end from the yard; multiplied copies come home after a return and everything in the sack is lost after a death; a minute in the yard produces no hits, reactions, feeding or deaths; planting changes what a plot shows; the save survives a restart. **And a person says it feels like a place, not a menu.**

### U8: Evolution

- The station: crop and exposure selection, forecast in words, survival, shift, constraints, pockets, naming, side-by-side cards with changes listed, keep or discard.

**Accept when:** tests over 10,000 seeded draws show body plans and innate traits never change, constraints always hold and shift sizes match the distribution; exposing Spark Moths to stone dust produces a strain that is less weak to Matter and keeps Light ≥ 0.40; a reload cannot reroll a result.

### U9: Parity, tuning and a real playtest

- Every tuning value editable in play, with export. The scripted playtest ported and its numbers compared with section 15.
- A playtest with the designer against the questions below, and their answers to section 16 folded in.

**Accept when:** the designer has played the Unity build through several runs, and the findings and any changed values are written up in `DECISIONS.md`.

**Playtest questions**

1. Did a reaction happen that you did not set up on purpose?
2. Could you predict a creature's movement from its card?
3. Did what was on top of the sack ever change your plan? Did you jumble on purpose?
4. Did a sack event feel fair, with warning?
5. Did you scoop creatures back, or ignore them?
6. Did you eat a creature on purpose, for its nature?
7. Did you fight something because you wanted it or its drop?
8. Did any evolved strain feel meaningfully different from its parent?
9. Did you choose an exposure to chase a specific result?
10. Did you spend time at home that was not a task?
11. After falling, did you want to go back out right away?

### Beyond parity (order to be set by the designer)

- U10: the social side of home, once question 17 is answered.
- U11: content and feel: more species, effects and patches; casts through the payoff override; a second wild area; pathfinding and real terrain.
- U12: art, audio and gamepad.

## 19. Reference implementation

If you have access to `github.com/ventiduke/tinies`:

| Path | What it is |
|---|---|
| `data/*.json` | All data. Port these first, unchanged. |
| `src/core/` | The sim core, about 2,900 lines of plain JavaScript with no browser references. |
| `src/game/`, `src/ui/` | three.js rendering, input, HUD, cards, panels, debug tools. Useful for behaviour, not for structure. |
| `tests/` | 149 tests: foundation 5, decoder 10, drives 5, combat 18, energy 11, sim 18, sack 25, wild 24, home 10, evolution 13, tuning 2, yard 8. Each is an acceptance check you can translate. |
| `tools/playtest.js` | The scripted headless player. |
| `DECISIONS.md` | Every choice made where the brief was silent (S, D, W, C, E, K, A, H, V, T, P numbers), findings F1 to F22, and the open questions. |
| `README.md` | Controls and layout. |

Run it: `npm test`, `npm run playtest`, `npm run serve`. There is no build step.

## 20. Appendix: the tuning asset

Every constant, as shipped. Ranges are `[low, high]`.

```json
{
  "decoder": { "affinityThreshold": 0.35, "intensitySmoothWidth": 0.2, "speedPerLight": 0.6, "speedPerMatter": -0.4, "healthPerMatter": 0.8, "damagePerLight": 0.6, "damagePerSoul": 0.2, "shieldPerMatter": 1.0, "evasionPerNull": 0.4, "statusResistPerNull": 0.5, "aggressionPerLight": 0.6, "aggressionPerNull": -0.5, "loyaltyPerMatter": 0.6, "loyaltyPerSoul": 0.3, "basePull": 0.3, "pullPerSoul": 1.5, "baseFear": 0.3, "fearPerSoul": 1.5, "cardMatchupThreshold": 1.1, "feedSimilarity": 0.8 },
  "pips": { "speed": [2.0, 7.0], "health": [15, 110], "shield": [0, 30], "damage": [3, 16], "range": [1.0, 8.0] },
  "combat": {"typeStrength": 0.75, "typeMin": 0.5, "typeMax": 2.0, "statusGainPerHit": 0.4, "statusDuration": 6, "hitStrengthPerIntensity": 0.6, "hitStrengthMax": 1.5, "throwChargeMin": 0.5, "throwChargeMax": 1.0, "reactionCooldown": 2.5, "primedPower": 1.5, "innateSuppressSeconds": 4, "shieldRegenDelay": 8, "zoneHitInterval": 0.5, "contactRange": 0.4, "contactInterval": 0.5, "frozenThawStrength": 0.5, "oiledBurnGainMult": 2.0, "projectileSpeed": 14, "mistSightRange": 2.0, "glowRevealRange": 5.0, "puddleInterval": 1.5, "puddleRadius": 1.3, "puddleLife": 12, "puddleStrength": 1.0, "moveStatusGain": 0.6, "plainDamage": 0.5, "windupBase": 0.25, "windupPerSize": 0.35, "windupSpeed": 0.25, "reachSlack": 0.7, "reactionFuse": 0.6, "chainStep": 0.16, "ownReaction": 0.25, "knockStun": 0.35},
  "drives": { "tick": 0.2, "hysteresis": 0.15, "attackRange": 12, "attractRange": 10, "repelRange": 8, "leashInner": 4, "leashMid": 15, "leashFar": 20, "leashMidScore": 1.5, "leashFarScore": 3.0, "controlBoost": 3, "controlRange": 10, "threatMultiplier": 1.25, "idleScore": 0.02, "repelFleeDistance": 6 },
  "energy": { "ratePerSecond": 2, "capacityPerIntensity": 10, "nearRange": 3, "predationPerIntensity": 5 },
  "player": { "composition": [0.25, 0.25, 0.25, 0.25], "intensity": 1.5, "health": 100, "walkSpeed": 6, "sprintSpeed": 9.5, "jumpSpeed": 7, "gravity": 20, "radius": 0.4, "scoopRange": 1.5, "throwSpeedMin": 9, "throwSpeedMax": 19, "throwChargeTime": 0.8, "throwLift": 0.25, "impactRadius": 1.0, "respawnSeconds": 2,
    "attack": { "damage": 3, "rate": 2, "range": 18, "speed": 32, "cone": 0.15, "natureDamageMult": 1.5 } },
  "world": { "arenaHalfSize": 60, "agentAccel": 10, "oiledAccel": 1.5, "separation": 0.6, "flyHeight": 1.6 },
  "sack": {"capacity": 24, "kinds": 4, "containment": 1.6, "handSize": 3, "slowAtFull": 0.25, "deployCooldown": 0.9, "drawBase": 1.6, "drawPerWeight": 0.5, "hungryDraw": 2.5, "fuelStart": 24, "fuelMax": 30, "fuelPerWeight": 1, "fuelPerPortion": 8, "feedHeal": 0.2, "feedEnergy": 5, "restHeal": 0.04, "outSeconds": 16, "hurtHome": 0.45, "returnSpeed": 8, "returnRange": 1.1, "returnGiveUp": 9, "hitShuffles": 2, "agitationSeconds": 30, "agitationDecaySeconds": 60, "escapeSeconds": 20, "blastReach": 2, "reactionScale": 0.33, "eatSeconds": 20},
  "wild": { "spawnClearance": 14, "sightRange": 12, "sightInterval": 0.5, "graveDelay": 2, "fireSpawnMin": 2, "fireSpawnMax": 4, "lightSpawnMin": 8, "lightSpawnMax": 12, "edgeInner": 0.8, "gateRadius": 3, "gateLeaveDistance": 12, "dazedSeconds": 12, "captureHealth": 0.5 },
  "tools": { "netRange": 2.5, "netCooldown": 0.6, "lanternEffect": "glowing", "lanternStrength": 1, "lanternRadius": 1.2, "lanternPickupRange": 3, "gatherRange": 2 },
  "journal": { "observedSightings": 3, "understoodPairings": 2, "witnessRange": 30 },
  "evolution": { "survivalBase": 1.1, "survivalSlope": 0.5, "survivalMin": 0.02, "survivalMax": 0.95, "randomWeight": 0.5,
    "sizes": [ { "id": "small", "chance": 0.8, "min": 0.03, "max": 0.08 }, { "id": "medium", "chance": 0.17, "min": 0.08, "max": 0.2 }, { "id": "large", "chance": 0.03, "min": 0.2, "max": 0.4 } ],
    "intensityJitter": 0.05, "intensityJitterLarge": 0.15, "pocketAffinity": 0.6, "maxAcquired": 2, "intensityMin": 0.5, "intensityMax": 2.0, "intensityStep": 0.5, "intensityMaxLocked": 1.0, "materialPerIntensity": 2, "innateLikeHarmMult": 0.5,
    "prefixes": { "L": "Bright", "M": "Stout", "N": "Hollow", "S": "Wild" } }
}
```

Yard values (`home.json`, `yard`): radius 17; interact range 1.6 m, pick-up range 1.3 m, pet
range 2.4 m; 2 roamers per strain, 12 at most, 3 shown per crop; amble speed 1.5 m/s; rest
1.2 to 5 s between walks; follow 10 s after petting; creatures notice the player within 3.5 m.

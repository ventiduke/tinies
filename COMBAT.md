# One creature, one staff: where combat and builds are going

**Status, 2026-12-24: built.** The designer gave the go. Steps 1 to 5 are in the game, nine creatures and eight staffs. The designer has not played it yet: `data/builds.json` has the lists and numbers, `TRIP.md` ("One creature, one staff") says what there is.
Evolution is back since 2026-12-25 (`DECISIONS.md`, B161 to B167). Abilities that must be drawn as cards (section 11) are still for later, and only after asking the designer. This page keeps what was decided and why. Section 3 describes the game **before** the change.

It replaces "friends do most of the damage" (`DECISIONS.md`, B95). How evolution fits in: `TRIP.md`, "Evolution".

## 1. What the designer decided

These are settled. Do not design around them.

1. **The core of combat is one creature and one staff.** It is the simplest and most iconic part of the game: understanding the creature, what it needs and how it works, and how to support it. You work *with* it, you do not *control* it.
2. **A single creature is enough for a real build.**
3. **A second and third friend stay possible, with the right staff, as a tradeoff.** Not simply a better choice.
4. **Six roles** (section 2). A creature has a main role and often a second one: a tank that heals, a collector that can take a hit. It is a frame, not a cage.
5. **Several creatures may share a role** if they do it differently.
6. **More variety in staffs and abilities,** so that creatures find good partners.
7. **A staff's two abilities may be fixed at first. Making staffs better over time is something the player plays for.**
8. **Things must mix.** What a creature puts on foes should pair with the staff and with what is thrown. The designer's example: throw water, then strike with a lightning staff, and it shocks.
9. **A state is neutral.** Burning, wet or frozen has no built-in bonus such as "burning foes take more damage". Whoever uses a state brings the link: a foe, a creature, the player, a place, a build, an action or an ability.
10. **The five reactions stay for now:** shock, steam, explosion, poison cloud, shatter.
11. ~~Evolution waits, and there is no deck.~~ **Evolution is back** (2026-12-25, "I liked this system, so keep it"). A creature still learns its abilities by itself, at levels 1, 3 and 5. At 2, 4 and 6 you may change it. It keeps its role, abilities and special thing.

They like **simple** frameworks and plain lists. Two earlier ideas were turned down as too procedural.

## 2. The six roles

| Role | The creature | The player's part |
|---|---|---|
| **Damage** | Deals the harm: near, far, one foe or many. Alone it gets overrun or killed | When and whom, call it back, hide it, strengthen it, mend it, hold foes off |
| **Tank** | Draws attacks and takes them, gives some back, heals itself. Little damage | Do most of the damage |
| **Crowd control** | Holds, slows, freezes, dazes, throws. Makes room and safety. Little damage | Do most of the damage, throw things into the heap, or take on the one it has singled out |
| **Support** | Heals, speeds up, strengthens, blinds foes. With one creature, this is for *the player* | Go in and fight |
| **Collector** | Finds, digs, takes apart, shows what is near, helps the drone. Good at hiding and fleeing | Sneak into danger, take things, get out without a fight |
| **Summoner** | Brings others in, turns foes, wakes things | Choose whom they go for, protect it from stuns and harm |

## 3. What the game does now

Checked in the code and by playing scripts on 2026-12-24.

**All seven creatures do the same job.** One creature at level 3 with each staff against the "They hunt you" raid, 8 fights for each pair, 224 in all:

| Creature | Won, of 32 | Its share of the harm |
|---|---|---|
| Spark Moth | 32 | 84% |
| Pebbleback | 29 | 85% |
| Puddle Slug | 29 | 83% |
| Ember Mite | 25 | 70% |
| Frost Snail | 24 | 83% |
| Gnasher Grub | 23 | 76% |
| Slick Beetle | 23 | 84% |

- One creature is already enough: 185 of 224 won. Without any creature the player never beat the whole raid.
- By staff, of 56: sickle 51, oak 49, rod 45, horn 40. The staff changes how often you win, not your part in it. You do 2 to 35% of the harm.
- Eight fights are few. The same pairs won 179 earlier that day, and single pairs moved by up to four. Trust the pattern, not one pair.

**Mixing works, but only for half of the staffs.**

- One bolt of the storm rod does 20 harm to three dry foes standing together. If they are wet it does 110, jumps on and stuns.
- The tide horn won 15 of 16 with the two creatures it mixes with (Ember Mite, Spark Moth), and 25 of 40 with the others.
- **The oak and the sickle put nothing on foes,** so they mix with nothing. **No staff has fire,** which three of the five reactions need.

**What is missing for the roles.** Foes can be slowed, pushed and, by a shock, stunned. Nothing of ours freezes them solid, holds, pulls, lures, scares or blinds them. There is no shield,
no harm given back, no healing over time, no cleansing, no hiding, nothing summoned on trips. In a fight, only one evolution trick (mend) heals the player. Safe towns do as well.

**One built-in link breaks rule 9:** every frozen foe takes 10% more harm, whoever strikes (`F.hurtFoe` in `src/core/modes/field.js`). Take it out in step 2, or give it to somebody.

**What is there to build on:** `f.stun` and `f.held` for foes and `F.addPatch` for areas (`src/core/modes/field.js`), the evolution tricks blast, chain, trail, last blow, mend and guard (`src/core/trip/friends.js`), a shield the player's body already knows (`rt.shield` in `src/core/combat.js`, nothing gives one on trips), more states from the older game (`data/effects.json`: sticky, lure, fear, cloak, haste), foes that
lose the trail (`chase` in `data/modes.json`), and 38 finished bodies (`CREATURES.md`) and 125 effects (`EFFECTS.md`).

## 4. Proposed: the creatures

*A proposal. The designer said the roles "mostly" fit, and that the grub is not a summoner. The Bee is a suggestion they have not answered.* Abilities unlock by level, by themselves.

| Creature | Role | At once | Level 3 | Level 5 | What it needs from you | Good with |
|---|---|---|---|---|---|---|
| **Ember Mite** | Damage, near | Runs in and sets foes on fire | Its fire jumps to the foe beside | Every foe that falls makes it faster | It gets in too deep: call it back, shield it, mend it | Horn, Oak, Bell |
| **Spark Moth** | Damage, far | Zaps one foe from afar | The bolt jumps on to charged foes | A big bolt if not hit for a while | It breaks easily: stand between, or hide it | Horn, Veil, Bell |
| **Gnasher Grub** | Damage, slow | Many small bites, all poison | When a poisoned foe falls, the poison jumps on | Bites harder the more poison is in a foe | Time: keep foes busy while it works | Oak, Veil, Torch |
| **Pebbleback** | Tank, some control | Foes go for it first | Takes less harm and gives part of it back | Heals a little with every foe around it | You do the damage | Rod, Sickle, Sling |
| **Frost Snail** | Control, some tank | Slows all around it | Freezes one foe solid | A ring of ice that keeps them out | Break the ice | Oak, Rod, Sling |
| **Slick Beetle** | Control, some damage | Leaves oil: foes slide and miss | Rams a foe far away | Drags a crowd into its slick | Set the heap alight | Torch, Sling |
| **Puddle Slug** | Support, some control | Mends you | In its water you strike faster | A bubble round you takes the next big blow | Go in, and keep foes off it | Rod, Sickle, Torch |
| **Bee** (new, `bee`) | Summoner | Two small bees fly with it and come back when they fall | A hive that sends out more | A foe stung often enough fights for you a while | Peace: one stun and the swarm stops | Bell, Oak |
| **Fox** (new, `fox`) | Collector | Fetches what lies around you, and one more | Digs up food while nobody is after you | Empties a sleeping nest bit by bit | Sneak, take, leave | Veil, Sickle |

Same role, another way, for later: a **Treant** (`treant`) as a summoner of a few big stumps, a **Bear** (`bear`) as a tank that gets stronger the more it is hurt.

## 5. Proposed: the staffs

*A proposal.* A staff is the player's half of the build: a strike, a move (built already), what it puts on foes, and two abilities.

| Staff | Strike | Puts on foes | First ability | Second ability |
|---|---|---|---|---|
| **Oak** | Wide sweep, throws them back | A heavy blow *(new)*: breaks ice | Stand here: foes near you are pushed off for a few seconds | None: a second friend, later a third |
| **Tide horn** | A splash that mends | Wet | Big wave: mends a lot at once | Wash: takes fire, poison and ice off you both |
| **Storm rod** | One sharp bolt from afar | Charged | Mark: the next blows on one foe count for more | Thunder: hits everybody who cannot move |
| **Harvest sickle** | Quick cuts | Passes on what the foe has to those beside it *(new)* | From behind: three hard cuts on a foe that looks away | Breath of wind (an order today) |
| **Sling** *(new)* | A stone from afar | Whatever you threw last | Double throw: the next throw counts twice | Bait: foes walk to it |
| **Torch** *(new)* | A short burst of flame | Burning | A line of fire on the ground | Stoke: what burns, burns hotter |
| **Bell** *(new)* | A ring that nudges them | More of what your creature puts on | Shield on your creature, and nothing stuns it | No fear (an order today) |
| **Veil** *(new)* | A short stab, hard on a foe that is slowed or frozen | Nothing | Hide, both of you, until somebody strikes | Smoke: they lose your trail |

**A staff grows** at the workbench, for heartstones and finds. Level 1: strike, move, first ability. Level 2: second ability. Level 3: the player picks one of two ways, such as bolts that jump further or one bolt that hits much harder.

**Only the oak leads more than one friend:** a second at level 2, a third at level 3. The price: one ability instead of two, a weaker strike than the rod or sickle, and food is shared, so everybody levels more slowly.
In return two creatures can mix with each other. *Which staff leads more is a suggestion.* Today the oak can lead three and the others two, so this takes a place from the others.

**Some pairs should be bad.** Finding that out is part of the game, as long as every creature has at least two good partners.

## 6. Proposed: mixing

The reactions are the ones in `data/trip.json`. **In the game no screen ever explains one.** They are for players to find.

| Creature | Puts on | With the staff | With a throw |
|---|---|---|---|
| Puddle Slug | Wet | Rod: shock. Torch: steam | Glow resin: shock. Ash: steam |
| Spark Moth | Charged | Horn: shock | Marsh water: shock |
| Ember Mite | Burning | Horn: steam | Marsh water: steam. Bitterroot: poison cloud |
| Gnasher Grub | Poison | Torch: poison cloud | Ash: poison cloud |
| Slick Beetle | Oil | Torch: explosion | Ash: explosion |
| Frost Snail | Frozen | Oak: shatter | Stone dust: shatter |
| Pebbleback | A heavy blow | Sling, after shade moss: shatter | Shade moss: shatter |
| Bee, Fox | Nothing | The player mixes alone | Marsh water, then the rod: shock |

All throws, and the rod and horn, work like this today. The oak's heavy blow, the sickle, Torch and Sling are new.

## 7. Proposed: orders

Three instead of five, to work with it and not steer it: **To me**, **Get it**, and **Your turn** (it does its special thing, when and how it thinks best).
"Spread out" means little with one creature. "No fear" and "Breath of wind" are really abilities, so they move to staffs.

## 8. The steps

One pull request each, or more. A merge is a release, so every step must leave a whole game.

**1. One creature, and no cards** *(small)*
- Trips are built and balanced for one creature that levels up by itself. A second and third friend only with the oak.
- The changing stones and the pack are put away. Keep the code, its tests and `data/mountain.json`: evolution comes back.
- **Saves lose nothing:** what is discovered (`known`) and packed (`pack`) stays in the save, unused.
- *Where:* `camp.staffs[id]` is the staff's strength *and* the number of friends today (`power()` in `src/core/trip/camp.js`, `staffs[].most` in `data/trip.json`). Split the two. Leave the strength in old saves as it is: in step 2 it becomes the staff's level. Until then, do not sell a level that gives nothing.
- *Where:* cards are dealt from the pack in `src/core/trip/friends.js`, and with an empty pack nobody is asked. The menus are `src/ui/campView.js` and `mountainView.js`, the hints at home `ideas()` in `camp.js`. `tools/page.js` plays through the stones and the pack, so it has to change too.
- *Add* a check that plays every creature with every staff (section 9).

**2. Abilities, and three pairs that feel different** *(large)*
- The frame first: a creature's three abilities by level, a staff's two abilities and its levels, the three orders.
- Then Pebbleback (tank), Frost Snail (control) and Ember Mite (damage), with the four staffs there are. All four staffs can mix.
- The player's own strikes get much stronger. With a tank, control or support creature the player should do well over half of the harm.
- **Stop here. The designer plays it and says whether this is the game.**

**3. The other four creatures** *(medium)*: Spark Moth, Slick Beetle, Puddle Slug, Gnasher Grub, the Torch, the Sling, and the third level of the staffs.

**4. The summoner** *(medium)*: the Bee and the Bell.

**5. Sneaking** *(medium)*: hiding, stealing from a sleeping nest, the Fox and the Veil.

**6. Evolution (done)**, as it was, with what section 11 says about it. **Later:** abilities as cards. Ask the designer first.

## 9. How to check it

- `npm test`, `node tools/balance.js`, `node tools/raids.js` before and after. `tools/raids.js` takes `team=pebbleback` for one creature, but not a staff.
- The numbers in section 3 came from a script that is **not in the repo**. It was `skirmish()` from `tools/raids.js` with a chosen staff and one creature. Step 1 should add it as a tool. For each pair: how many fights were won, who did the harm (wrap `F.hurtFoe`: `who` is the staff's or the creature's name, the rest is reactions and burning), and the time.
- **Count a fight as won only if the foes were beaten** (`hp` at 0). Foes that lose the trail leave and are marked `dead` too, and that made the player look strong without a creature.
- What to aim for: every creature has at least two staffs that work alone. The share of harm fits the role. No pair is best at everything.

## 10. What to watch out for

- **The player will be hit more.** In the scripts they ended nearly unhurt. If that stays, a support has nothing to mend.
- **Training** at the stables lets a creature start at up to level 5. With abilities at levels 3 and 5 that would unlock all of them at once.
- **Guards, heavy blows and orders** were balanced for friends who do the damage (B97 to B104). `tools/big.js` and `tools/raids.js` have to be looked at again in step 2.
- **Friend from foe** must stay clear when a foe changes sides, by day and at night.

## 11. Kept for later: abilities as cards

*Evolution itself is back in the game, and each one changes how a creature does its role. The rest of this section is not built. Ask the designer first.*

The designer's idea, so that it is not lost:

- You bring **one version** of a creature, for example one you discovered as an evolution. It has abilities, effects and numbers that are locked at first.
- Before the trip you build a **deck**. At each level you draw 2 or 3 cards and use one.
- An ability only unlocks if you **packed** its card and then **drew** it.
- An evolution can change *how* a creature does its role, or change its main role. Examples (ours): a Frost Snail that grows a wall of ice becomes a tank, a Gnasher Grub whose victims leave a small grub on your side becomes a summoner.

The steps above fit this: abilities that unlock by level would become cards.

## 12. Still open, for the designer

| Question | Suggestion |
|---|---|
| Is the oak the staff that leads more friends? | Yes, it leads the most today |
| Is the Bee the summoner? | Yes. The Treant would be the slower, heavier choice |
| Does the Fox fit as collector? | Yes, but it is the least tested idea here |
| Do two of the five orders go to staffs? | Yes |

## 13. Combat mode: what the player does in a fight

**There are four staffs now, one for each type, with two paths each** (the designer, 2026-12-29: staffs of one type felt alike, so they are one staff with upgrade paths). Oak and Sickle, Sling and Torch, Rod and Veil,
Horn and Bell below are the paths. Level 1 has no path: there Shift does nothing with the bow and wind staff, and spells have no song. `TRIP.md` has the table, B206 the reasons.

Combat mode has to be earned with the plain way to fight, and it runs out (B209, `src/core/trip/combat/spirit.js`). On trips the bar begins empty: it is usually full after about a minute, and used twice before going home (B212). The caster floats and throws caught mana with a short click (B210).

From the designer (2026-12-29): the commands are good, but the attack is only clicking. So **B** switches combat mode on, and the staff decides what it is. Rules in
`src/core/trip/combat/`, numbers in `data/combat.json`, drawing in `src/game/trip/combatView.js`, on screen `src/ui/combatHud.js`. Friends, orders and the sack
go on as before. It works on trips and in the **training ground** (`src/core/trip/training.js`, `src/ui/trainView.js`); `onTrips` is the switch for trips.

| Type | Staffs | In short |
|---|---|---|
| **Melee** (built) | Oak, Sickle | Three blows in a row, the third is heavy. Standing: all around. Out of a jump: from above. With Shift: right through them. C guards; at the last moment it stuns, and the next blow is the heavy one |
| **Ranged** (built) | Sling, Torch | Over the shoulder. The staff bends into a bow. Every foe has a weak spot, ringed in gold, that counts more than double and charges what Shift does. C rolls |
| **Movement** (built) | Rod, Veil | Fighting is moving: always at a run, three dashes that go through them, a landing on a head that bounces off again, C rolls. Shift: a path of lightning to close, or the phase |
| **Casting** (built) | Horn, Bell | Coloured mana floats about: draw it in with the staff, out of foes as well. Holding Shift opens the wheel of spells and nearly stops time, a short press casts the last one again. C rolls |

- **Getting ready is a moment of its own** (`turn` in `data/combat.json`, `src/game/modes/turnPose.js`): 2.4 seconds in, 2.1 out. The camera goes once round the player, the left hand throws the hood
  back (the robot on the wheel lifts its upper tyre), the staff shows what it is, and at the end a wave of air pushes the small foes back. Nobody can hurt the player on the way in, but on the way out they can.
  The hood stays off for as long as combat mode is on. A new type gets its own few lines in `SHOW`.
- **Two staffs of one type must not feel alike.** The oak is slow, throws them back, and its dive mends you and your friends. The sickle is quick and all about harm.
  The sling draws slowly and hits hard, and its Shift is a look through your own eyes with four shots that go through everybody. The torch shoots for as long as one holds,
  but only close by (`reach`) and wide on the move (`sway`, the ring round the reticle), and its Shift is a short stream of flame at everybody just ahead. The rod is about where one runs: whoever is inside the loop is struck, the more inside the harder.
  The veil is about whom one runs through: the meter fills by moving into them, then nothing touches the player and every pass is a tag.
  The horn wants another spell each time (a song that grows), the bell counts to three and rings the third one twice.
- **Spells** are in `spells`, what each staff can learn in its `book`, how many come along in `slots` and how much of each colour it holds in `hold`, both by the level of the staff.
  Which ones come along is picked before going out: so far in the menu of the training ground. `moods` says which colour is in which foe.
- **Weak spots** are in `spots` (`data/combat.json`) for each kind of foe, measured on the drawn body. A brute, a spider and the old guardian have theirs on the back.
- **A new type** is one file next to `melee.js` that gives `step` (what happens, and what the walk still gets of the keys), `leave`, and `harm` if it can stop a blow;
  then a line in `MAKE` (`combat.js`), its numbers, and what it looks like.
- **To judge it:** the training ground shows harm in each second. Is it more fun than clicking? Is each of the three third blows used?

# Decisions and findings

Choices made where the brief ("Critter Sack: prototype brief") was silent or ambiguous, and
things the prototype has shown so far. Rules stated in the brief have not been changed;
anything that looks like it wants a rule change is listed under **Open questions** instead.

## Setup

| # | Decision | Why |
|---|----------|-----|
| S1 | **Web prototype instead of Unity.** Plain ES modules, three.js for 3D, no build step, served by GitHub Pages from `main`. | Asked for by the designer: prove the systems in a browser first, then hand the design to Unity. Overrides the brief's "Unity 6, C#, URP". |
| S2 | **Sim core is `src/core/`**: plain JavaScript with no DOM, three.js or browser references. A test enforces this. It holds the decoder, combat, statuses, reactions, drives and the world simulation. `src/game/` and `src/ui/` are thin adapters that read and write core state. | Mirrors the brief's "pure C# core, MonoBehaviours as thin adapters", so the port is a translation, not a redesign. |
| S3 | **Data is JSON in `data/`** (species, traits, effects, materials, tuning). The core is handed the parsed data; it never loads files. | The brief allows "ScriptableObjects or JSON". JSON carries straight over to Unity. |
| S4 | **Tests use Node's built-in runner** (`npm test`), also run by GitHub Actions on every push. No dependencies to install. | Stands in for EditMode tests. |
| S5 | **One merge into `main` per milestone**, made from the working branch once that milestone's tests pass. | The brief asks for a branch per milestone; the session works on one assigned branch, so each milestone is a separate merge commit instead. |
| S6 | **Working title is "Tinies"** (the repo name). The brief's "Critter Sack" is also a working title. | |
| S7 | **The whole world simulation is headless and seeded**, not only the rules. Positions, drives, throws, projectiles and zones all step in the core, so acceptance criteria such as "thrown creatures fight where they land, then return" are checked by tests, not by eye. | Makes every milestone testable from the command line, and gives Unity a reference implementation to compare against. |

## Model and decoder (M0, M1)

| # | Decision | Why |
|---|----------|-----|
| D1 | **Body plan numbers are authored** in `data/species.json` (speed in m/s, health, damage per attack, attacks per second, range in metres, size, weight). | The brief lists the stats but gives no values. All are starting points. |
| D2 | **A swarm is one creature with a unit count.** Its stats describe the whole group at full size; damage scales with the units still alive. | "Acts as a group of small units sharing one card." Keeps a swarm a single item in the sack. |
| D3 | **Card "strong against / weak against"** lists every fundamental whose multiplier is 1.1 or more, strongest first, and always lists the single best one if it is above 1 at all. | With blended compositions most matchups are mild (see finding F1), so a fixed 1.25 cut-off left several species with no weakness shown, contradicting the roster's expected decodes. |
| D4 | **Ties for dominant fundamental** resolve in the order Null, Light, Matter, Soul. | Only matters for the Nibbler swarm (Null .30 = Soul .30), which therefore gets Cloak, not Multiply. |
| D5 | **Clamping to innate constraints** pins each violated share to its bound and rescales the remaining shares proportionally, repeating until nothing is violated. Intensity is unchanged. | The brief says "clamped ... and renormalized" without a method. |
| D6 | **Eat status** (what the player carries after eating) is the first hit status, else the first innate status. | "Carry its hit status or innate status." |
| D7 | **The player is not decoded.** The player has the brief's composition, intensity 1.5 and a flat 100 health, with status resistance from its Null share and no evasion roll. | The brief gives 100 health directly; running the player through the stat formulas would give 147. |
| D8 | **Material vectors**: ash, marsh water, glow resin and bitterroot sit exactly on the Burning, Wet, Glowing and Toxic anchors. Stone dust is 0/.05/.90/.05 and shade moss is .85/0/.05/.10. | "Burning-like", "Matter", "Null" in the brief. |
| D9 | **Pips** map each stat linearly onto 1 to 5 between a low and high value held in tuning. A shield of zero shows no pips. | Not specified. |

## World, drives and throwing (M2)

| # | Decision | Why |
|---|----------|-----|
| W1 | **Throwing**: hold to charge from 0.5 to 1.0 over 0.8 s; launch speed runs from 9 to 19 m/s along the aim with a little added lift. A thrown creature deals its impact hit on the first hostile it touches in flight, or the nearest one within 1 m of where it lands. | The brief gives the charge range only. |
| W2 | **The hotbar is unlimited and scooping just removes the creature** until the sack replaces it in M5. | "A temporary hotbar to throw any species." |
| W3 | **Enemy Guard** scores as loyalty x leash(distance to its patrol point), the same curve as Follow. | "Follow replaced by Guard (return to a patrol point)." |
| W4 | **"Like feeds like" never counts a creature's own species**: it is not drawn to (or, in M4, fed by) its own kind's innate statuses or the zones its own kind leaves. | Otherwise Puddlers sit in their own puddles and ignore the player until about 6 m, and two Ember Mite swarms would charge each other forever. |
| W5 | **Threat strength for Repel is the type multiplier itself** (1.25 and up). Lure and Fear sources use status strength x 3. | The brief says "threat strength" without defining it. |
| W6 | **Ranged attacks are homing projectiles** at 14 m/s; area pulses hit every hostile within range of the attacker. | Not specified. |
| W7 | **Burrowers** are buried, and cannot be targeted, except for 1.2 s after each attack or while another Glowing thing is within 5 m. **Flyers** ignore ground zones but can still be hit by melee. | "Can hide underground between attacks"; keeps melee enemies able to fight flyers. |
| W8 | **Player death is a placeholder**: you respawn at the start after 2 s. The real death and return arrive in M7. | |
| W9 | **Creatures push each other apart** so they do not stack, and everything stays inside a 120 m square arena. | |

## Combat, statuses and reactions (M3)

M3's rules were written before M2's world, because a thrown creature cannot "fight where it
lands" without hits. Both milestones were verified separately and merged together.

| # | Decision | Why |
|---|----------|-----|
| C1 | **The reaction check sums the statuses the target had before the hit**, plus the hit's aspect x strength. The hit's own status is applied first so that a firing reaction can remove it. | The brief lists "status application" before "reaction check" but also says "a target with no statuses never reacts"; counting the just-applied status would double-count the hit and make that rule meaningless. |
| C2 | **A target can react at most once every 1.5 s**, and **an innate status removed by a reaction is suppressed for 4 s**, then returns. | Without these, a Spark Moth stun-locks a Puddler, and Steam could never "remove Wet" from something that is always wet. |
| C3 | **Statuses keep their strength until they expire.** Frozen at full strength holds the target for 2 s, then drops to 0.5. | "Builds up; at full strength the target can't move for 2 s." This gives a clear 2 s window to Shatter something. |
| C4 | **A creature's innate statuses do not hurt or slow it.** Ember Mites do not burn down; Puddlers are not slowed by being Wet. | Otherwise Always burning is a death sentence. |
| C5 | **Charged: the carrier zaps whatever it next touches in melee**, in either direction (3 damage x strength, counted as a Charged hit for reactions). A temporary charge is used up; an innate one recharges after 1 s. | "Next contact zaps for small damage" does not say who is zapped. The other reading is that the carrier takes the zap, which would make Charged a pure debuff. Easy to flip. |
| C6 | **Contact rules**: Burning spreads to Oiled things and Flammable fur it touches; Sticky spreads to creatures under 70% of the carrier's size; Cold body drains Light-heavy statuses (and energy of Light-dominant creatures) from what it touches. Checked twice a second. | The brief's one-line descriptions, made concrete. |
| C7 | **Shock chain conducts through zones** that carry Wet or Charged, and hits anything standing in a conducting zone. The creature that caused the chain is skipped. | "Chains Shock through nearby puddles." Skipping the source stops a thrown Spark Moth (always Charged) from shocking itself. |
| C8 | **Reaction damage is flat**: no type multiplier, no status, and it cannot trigger another reaction. It hits both sides. | Keeps reactions from cascading without limit. Friendly fire is deliberate: packing choices should matter. |
| C9 | **Mist** hides anything inside it from anything more than 2 m away. **Glowing** things are seen from 1.5x the usual range and reveal buried things within 5 m. | "Blocks vision"; "visible from far away". |
| C10 | **Shell shields refill after 8 s without taking damage.** | "Starts each fight with a shield." |
| C11 | **A zone that sets off a reaction is used up** if that reaction removes its status (a puddle that makes Steam is gone). | |
| C12 | **Reaction effects are data**: each reaction's parameters say whether it chains, blasts, adds bonus damage, or leaves a mist or a status cloud. The core never names a species or a reaction; a test enforces this. | "No per-species special-case code." |

## Energy and payoffs (M4)

| # | Decision | Why |
|---|----------|-----|
| E1 | **Energy comes from the single best source at a time**: 1 per second x similarity x the source's status strength x proximity (1 when touching, falling in a straight line to 0 at 3 m). Energy never drains on its own. | "Full rate when touching and partial within 3 m." Summing every source would let a crowd charge something instantly. |
| E2 | **Predation**: when a predator's melee hit or thrown impact finishes off units of a smaller creature, it gains 5 x the prey's intensity x the share of the swarm eaten. "Smaller" compares body size (x1.25 while grown). | "Predators gain energy from eating a smaller creature: 5 x the prey's intensity." |
| E3 | **Body sizes were set so the food chain works**: Ember Mite 0.14, Spark Moth 0.20, Nibbler 0.24, Gnasher Grub 0.26. Nibblers eat Ember Mites and Spark Moths; Gnasher Grubs eat those and Nibblers. Predators are drawn to hostile prey (Attract strength 1). | The brief says Nibblers "eat small thrown creatures" and Gnashers "multiply after eating", so each needs something smaller. |
| E4 | **Multiply**: a single creature splits into two with the same share of health. A swarm adds half its base size in units, up to twice its base size; when scooped, it counts as one member per full base-size group. | "Splits into two (swarms add units up to a cap)." |
| E5 | **Grow** adds 30% maximum health (and heals that amount), a shield worth 30% of base health, x1.3 damage, x0.85 speed and x1.25 size for 20 s. Filling up again while grown refreshes the timer. | |
| E6 | **Cloak** hides a creature from the other side only, ends when it attacks, and is seen through if something Glowing is within 5 m. | |
| E7 | **Enemies collect energy and get payoffs by the same rules.** | "Enemies use the same model." |
| E8 | **Bristleback toned down** to 8 damage at 0.5 attacks per second (was 10 at 0.6). | See F7. Still a placeholder. |

## The sack and eating (M5)

| # | Decision | Why |
|---|----------|-----|
| K1 | **Starting numbers**: capacity 24 weight (about 12 light creatures or 4 heavy), containment 1.6, hand of 3, reach 0.4 s, full sack slows the player by 25% (in a straight line from empty). | The brief gives hand size and reach time; the rest are starting points, all in `tuning.json` under `sack`. |
| K2 | **Layering is one swap at a time**: every 2 s the topmost creature sitting on a lighter one trades places with it. A jump makes 2 random neighbour swaps, each hit taken 2, sprinting 1 per 1.5 s; a shuffle delays the next settling step. | "Lighter drift to the top, heavier sink; sprinting, jumping and hits shuffle." Sprinting out-paces settling, so a long sprint scrambles the sack; standing still sorts it. |
| K3 | **The hand tracks the creature, not the slot.** Picking 1–3 starts the reach; if a shuffle carries that creature out of the top three, the hand closes on nothing. After a throw or eat, the same slot is reached for again (another 0.4 s). | Simplest reading of "picking one starts a short reach". |
| K4 | **Agitation**: each creature has one meter with one cause at a time, the strongest of: its statuses would react with a neighbour's (run the reaction check both ways) > it is a predator next to something smaller > its neighbour spreads Fear. The meter fills in 30 s while the cause lasts and drains over 60 s otherwise. | The brief lists the triggers but no timing. |
| K5 | **A reaction in the sack** uses the reaction's own data: blast and cloud reach creatures within 2 places of it, chain damage reaches every creature carrying Wet or Charged, Shatter's bonus hits the target. Both creatures' reacting statuses are removed (innate ones come back after 4 s, as in the world), and the sack is shuffled 4 times. The player is not hurt. Steam has no damage, so in the sack it only shuffles and resets the pair. | "The reaction fires inside the sack and damages contents." |
| K6 | **Fear makes the neighbour escape**, not the Fear creature itself. An escaped creature appears next to the player as a normal ally and can be scooped again. | "A Fear-status creature next to anything … or the creature escapes." |
| K7 | **Charging in the sack is feeding, not agitation**: a creature next to something it feeds on gains energy at the touching rate and gets its payoff in the sack. Multiply grows a swarm (which gets heavier) or packs a copy if it fits; a copy that does not fit tumbles out. | "It charges inside the sack." See F9. |
| K8 | **Containment**: a creature whose intensity is above the sack's containment fills an escape meter at (excess / 20) per second, so a Pebbleback (1.8 against 1.6) is out in 100 s. | "Slowly gain escape chance." A meter is easier to read and test than a hidden roll. |
| K9 | **Chitin patch**: +0.4 containment, +6 capacity, toggled from the debug panel. Patches are data (`data/patches.json`). | The brief asks for one test patch. |
| K10 | **Runtime state persists through the sack**: health, statuses, energy and buffs travel with a creature when scooped and thrown again. Statuses keep ticking while packed. | "Everything in it uses the same rules as the world." |
| K11 | **Eating** applies the eat effect to the player through the same code path as payoffs, and sets the creature's first hit status (or innate status) on the player at 0.5 strength for 10 s. Eating something Burning or Toxic costs health while it lasts. | "Carry its hit status or innate status at 0.5 strength for 10 s." |
| K12 | **Scooping needs room**: a creature that does not fit stays in the world. Until the packing station exists (M7) the game starts with a default loadout, and the debug panel can pack any species. | |

## Findings

**F1. The type cycle is mild for blended creatures.** Pure fundamentals hit each other for
x1.75 or x0.5, but real creatures are blends, so real matchups sit much closer to 1. Against a
pure attacker of its worst type, a Frost Snail takes only x1.11, a Glowworm x1.15 and a Puddle
Slug x1.19; only Pebbleback (x1.60 from Soul) and Bristleback (x1.38 from Soul) are clearly
weak to something. Between actual roster creatures, which are blends on both sides, the spread
is narrower still. Two consequences worth a design look: the type cycle may not be "learnable"
at strength 0.75, and the Repel rule (flee anything that would deal 1.25x or more) will rarely
trigger. Both are tuning values (`combat.typeStrength`, `drives.threatMultiplier`), left at
the brief's defaults for now.

**F2. All nine expected decodes come out of the numbers as written.** No anchor, radius or
roster composition needed changing. The closest call is the Glowworm, whose Haste affinity is
0.30 against the 0.35 threshold; a small radius or threshold change would give it an eat effect
the brief says it should not have.

**F3. The five listed combos and all the listed non-combos behave as the brief says**, across
unequal strengths. Reactions also need enough total intensity, so a single weak status does
not react: one Puddle Slug spit (Wet 0.4) is not enough for a Shock chain, and a target must be
nearly frozen solid to Shatter.

**F4. The math also produces reactions the brief does not list.** Some are natural, some are
thematically odd because the reaction regions crowd the middle of the tetrahedron:

| Hit | On a target with | Fires |
|-----|------------------|-------|
| Wet (Puddle Slug, Puddler) | Burning | Steam (natural mirror of the listed combo) |
| Wet | Charged | Shock chain (a Puddler biting a Spark Moth shocks the moth) |
| Toxic (Gnasher Grub) | Burning | Toxic cloud (mirror) |
| Burning (Ember Mite) | Frozen | **Shock chain** |
| Charged (Spark Moth) | Sticky | **Toxic cloud** |
| Oiled (Slick Beetle) | Sticky, or weak Toxic | **Steam** |
| Glowing (Glowworm) | Wet | **Toxic cloud** |
| Glowing | Frozen | **Shock chain** |
| Fear (Gloomwisp) | Oiled | **Shock chain** |

The bold rows are the ones to decide on: keep them as discoveries, or move anchors and radii
so they stop. The latent viewer shows the crowding; reaction checks are plotted there live.

**F5. Slow and defensive creatures will not fight far from you.** Null lowers aggression and
Matter raises loyalty, so with the default leash the Follow drive beats Attack once you are
this far from the fight, even with an enemy in reach:

| Species | Keeps fighting while you are within |
|---------|-------------------------------------|
| Ember Mite | 12.2 m |
| Glowworm | 10.3 m |
| Slick Beetle | 10.1 m |
| Pebbleback | 9.1 m |
| Gnasher Grub | 9.0 m |
| Spark Moth | 8.4 m |
| Frost Snail | 8.2 m |
| Gloomwisp | 7.8 m |
| Puddle Slug | 6.7 m |

A full-charge throw lands about 12 m out, so most species turn round and walk back unless you
follow the throw in. That may be the intended pressure to stay close, or it may read as
creatures ignoring orders. The values are `drives.leash*` and the aggression and loyalty
coefficients.

**F6. "Drawn to what feeds it" causes friendly accidents.** Ember Mites feed on Oiled, so an
idle swarm drifts over to a Slick Beetle, sets it alight on contact and both explode, every few
seconds. Bristlebacks feed on Wet, so they wander over to Puddlers. This is the unscripted
behaviour the brief asks for, but it will need a playtest to see whether it reads as funny or
as a bug.

**F7. Placeholder body numbers make the Bristleback very strong**: it kills most small
creatures in two hits. Body plan stats are the least-considered numbers in the build and are
the first thing to tune in M9.

**F8. Payoffs take about 10 seconds of contact, and most fights are shorter.** Any creature
with a hit status charges itself by fighting what it has marked: Ember Mites feed on the Burning
they apply, Gnasher Grubs on their own Toxic, Spark Moths on Charged. That loop works. But at
1 energy per second against a capacity of 10 x intensity, a payoff needs about 10 s next to the
source (18 s for a Pebbleback), and the test fights end in 4 to 9 s. Energy does carry over
between fights, so payoffs arrive every second or third fight. If payoffs are meant to be a
regular beat within a fight, `energy.ratePerSecond` or `capacityPerIntensity` needs to move.

**F9. The sack is the best place to charge up.** Neighbours touch, so like-feeds-like runs
at full rate: with the default loadout a Glowworm next to a Spark Moth is fully charged in
9 s, an Ember Mite next to a Slick Beetle in 11 s, and they keep re-triggering every 10 s or so.
In the field the same payoff takes two or three fights (F8). This makes packing order a real
decision (pack an Ember Mite on a Slick Beetle for a x3 opening throw, but throw it within 30 s
or the pair explodes), which seems in the spirit of the brief. It also means timed payoffs
(Cloak 6 s, Grow 20 s) are mostly spent inside the sack, and Gnasher Grubs multiply for free
next to anything Wet or Toxic.

**F10. Statuses the player gets from eating rarely react.** At 0.5 strength, with an ordinary
hit (strength 0.6), the combined intensity is 1.1, below every reaction's minimum except Steam
(1.0). So a Wet player hit by fire makes Steam, but a Wet player hit by a Spark Moth does not
Shock chain, and no eaten status leads to Explosion or Shatter unless the hit comes from a
creature of intensity 1.8 or more. "Statuses on the player join reactions like anyone else's"
holds by rule, but in practice eating is safe.

## Open questions

None block work; defaults are in place and each is cheap to change.

1. **F4**: keep the unlisted reactions, or re-place anchors so only the five listed ones fire?
2. **F5**: is the short fight radius for defensive creatures intended?
3. **C5**: should Charged zap the thing touched (current) or the carrier?
4. **F1**: should the type cycle be stronger for blended creatures?
5. **F8**: should payoffs land within a single fight?
6. **F9**: is charging in the sack meant to be this quick, and should a creature holding an unspent payoff keep re-triggering it?
7. **F10**: should eaten statuses be strong enough to set off reactions on the player?

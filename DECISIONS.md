# Decisions and findings

Choices made where the brief ("Critter Sack: prototype brief") was silent or ambiguous, and
things the prototype has shown so far. Rules stated in the brief were left alone through M9.
After the designer's first playtest some were changed at their direction; those are listed
under **Playtest round 1** and marked as replacing the brief. Anything else that looks like
it wants a rule change is listed under **Open questions**.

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

## Wild area, foraging and journal (M6)

| # | Decision | Why |
|---|----------|-----|
| A1 | **The wild area is five round terrains on a 120 m square**, with the gate at the south edge. Layout, terrain vectors, spawn rules and material nodes are all in `data/world.json`. Terrains do not overlap. | Simplest shape that gives "where it lives" a clear answer. |
| A2 | **Terrain vectors feed creatures**: marsh is Wet-like, the ash field Burning-like, shaded rocks Null and Matter, tall grass mostly Soul, the sunlit clearing Light (by day only). A terrain is an energy source of strength 0.4 to 0.6 for any creature whose composition is at least 0.8 similar, at full rate inside it. Creatures outside are drawn toward it; creatures inside are content. | "Terrain zones carry vectors"; "sources include terrain zones, such as a sunlit clearing by day." |
| A3 | **Day or night is fixed for a whole run.** Until the gate exists (M7) it is picked from the debug panel or `?time=night`. Night changes which spawn rules and material nodes are active, and the lighting. | "Day or night (chosen at the gate)." |
| A4 | **Wild creatures of player species are a third, neutral side**: they attack no one, no one targets them, and they keep to their spawn point by the same leash enemies use. Area effects still hurt them. | The brief needs them to exist in the world to be netted, but says nothing about them fighting. |
| A5 | **Spawn rules** are data: species, side, terrain, time of day, an optional condition, a cap, and a refill time. Plain rules place a starting population and top it up out of sight (14 m or more from the player). | "Wild spawns by rule: terrain, day or night, conditions, lures." |
| A6 | **Three species can only be found by doing something**: Ember Mites appear in the ash field while something there is Burning (a fire patch, or any Burning creature that is not an Ember Mite) for 8 s; Spark Moths come at night to a light (the lantern, or a Glowing player) after 10 s; Gloomwisps rise at night where an enemy died. | Acceptance: "at least one species can only be found by doing something specific." |
| A7 | **Where the rest live**: Puddle Slugs in the marsh; Slick Beetles in the ash field by day; Frost Snails in the shaded rocks; Pebblebacks there by day; Glowworms in the tall grass at night; Gnasher Grubs there by day. Puddlers guard the marsh, Bristlebacks the rocks, Nibbler swarms the tall grass (and the ash field at night). | Placed so each terrain feeds what lives in it. |
| A8 | **Net** (R): catches the nearest neutral creature within 2.5 m into the sack, if it fits; 0.6 s between swings. It does not work on enemies. | The brief names the tool only. |
| A9 | **Lantern** (L): set down at your feet, picked up again from within 3 m. It is a Glowing-like light source of strength 1: it feeds and draws creatures that feed on Glowing-like things, reveals cloaked and burrowed creatures within 5 m, and counts as a light for spawn rules. It does not apply the Glowing status. | "Light sources" are listed as energy sources; lures are listed as a spawn condition. |
| A10 | **Materials** sit in nodes (E to gather, one portion each, within 2 m) and take sack weight. Glow resin nodes exist only at night; bitterroot grows along the marsh edge. | "Materials to gather"; `foundIn` in the materials data. |
| A11 | **Journal tiers**: Glimpse at 1 sighting, Observed at 3, Understood at 3 sightings across 2 or more different pairings (a pairing is the two species involved, or a species and "a patch of X"). A reaction counts if it happens within 30 m of the player or inside the sack. | The brief gives the three thresholds; this fixes how they combine. |
| A12 | **Field notes** are written when a wild creature is within 12 m of the player, or a material is gathered: place, time of day and condition. Burrowed or cloaked creatures still count as seen. | "Where each species and material was found, and under what conditions." |
| A13 | **Latent map**: the tetrahedron starts fogged and unlabelled. Reactions at Observed or better appear as named regions; owned creatures appear as dots. Acquired-trait pockets will appear the same way once evolution exists (M8). The world pauses while the journal is open. | |
| A14 | **Journal text is authored per reaction per tier** in `effects.json` and contains no numbers (a test checks this). | "No raw numbers anywhere in the journal." |

## Home base and the loop (M7)

| # | Decision | Why |
|---|----------|-----|
| H1 | *(Replaced by P9 after the first playtest.)* **Home is a screen, not a place to walk around.** Storage, plots, the packing station and the gate are four columns of one screen. | The systems are what needs proving; a walkable home adds art and navigation but no rules. Worth revisiting in the Unity build. |
| H2 | **Creatures at home are counted as members of a strain.** A strain (variant) has an id: the species id for the base strain, a generated id for one bred later. A swarm is one member. | "Storage: every creature the player owns." Runtime state resets at home, so a count is all that is kept. |
| H3 | **Starter set**: 4 Ember Mites, 3 Puddle Slugs, 2 Spark Moths, and three garden plots with Ember Mites and Puddle Slugs already growing. | The brief names no starters. These give Steam and Shock chain from the first run, and Ember Mites are needed to make the fire that finds more of them (A6). |
| H4 | **Plots**: planting takes one member from storage; each planted plot adds 3 members (a deep bed 5) after every run. Replanting clears what was there. | "Each holds a crop of one variant and yields 3 new members per completed run." |
| H5 | **A death counts as a completed run for plot yields.** | The brief's stated default. |
| H6 | **Packing station**: Pack puts a creature on top of the sack; arrows reorder; the list shows the same neighbour warnings the sack will act on (reaction building, predator, Fear), computed with the sack's own check. Materials can be packed too. | "Packing order sets the starting layers." The warnings are there because the sack's events need to feel fair. |
| H7 | **Return**: after going at least 12 m from the gate, walking back within 3 m of it ends the run. Everything in the sack goes to storage; a multiplied swarm counts one member per full group; creatures left out in the world are left behind. | "Walking back through the gate: everything in the sack goes to storage." |
| H8 | **Death**: the run ends, a sack is left where the player fell, the screen fades to a short scene of the player being carried, then home. Everything in the sack is lost, materials included. Journal and storage are untouched. | The brief's rule and its default for materials. |
| H9 | **Unlocks from the journal**: 1 Understood reaction gives a fourth garden plot and creature exposures; 2 give a deep bed; 3 give stronger exposures. Data in `data/home.json`. | "Understood entries unlock new plot types and exposure options." |
| H10 | **Saving**: one local save (browser storage) holding home and the journal, written on every change at home and at the end of a run. `?fresh` in the URL erases it; so does a button on the home screen. | The brief's default. |
| H11 | **Free runs** (debug panel, or `?time=day` / `?time=night`): a default sack, no effect on storage, the gate closed, and a fall restarts the run. | For testing systems without spending creatures. |

## Evolution (M8)

| # | Decision | Why |
|---|----------|-----|
| V1 | **Innate modifiers on harm** are data on traits: `harmFrom` multiplies harm from exposures like a named status (flammable fur: Burning-like ×1.5), and a creature that always carries a status takes half harm from exposures like that status (an Ember Mite in ash). | The brief says "with innate modifiers" without listing any. This reuses each material's `like` field and needs no per-species code. |
| V2 | **The shift**: composition moves by magnitude × normalize(bias + 0.5 × random), where the random part is a random unit direction that keeps the shares adding up to 1. The bias for a harmful exposure points at the pure fundamental that beats the exposure's dominant one; for a benign exposure it points at the exposure's composition. | The brief's formula, with "random direction" read as a direction inside composition space. |
| V3 | **Intensity** is multiplied by 1 ± 5% (± 15% on a large draw), uniformly. | "Intensity also moves ±5% (±15% on a large draw)." |
| V4 | **The stored offset is the clamped result.** After adding the shift, the effective vector is clamped and renormalized, and the offset is rewritten as (clamped vector − species base). | "Whatever the clamp removes is lost." Otherwise a strain pinned at a floor would silently bank shift that later exposures could cash in. |
| V5 | **Pockets** are checked against every Status, Control and Self effect, using the same affinity the decoder uses and its 0.35 threshold as "below before". Two at most; kept for good. Finding one reveals its region on the journal's map. | The brief's rule. |
| V6 | **Evolving uses up the plot's crop**: the plot is emptied whether or not anything survives. Storage is not touched; the crop is the 10 individuals growing in the plot. | "With zero survivors the crop is lost." Losing it on success too makes each exposure a real spend (a member to replant, and a run's yield from that plot). |
| V7 | **Exposure cost**: 2 portions of a material per point of intensity (1, 2, 3, 4 for the four strengths). A living creature as the exposure uses one member whatever the strength. | An open decision in the brief. Material nodes give 1 to 3 portions, so a normal exposure is roughly one node. Tuning: `evolution.materialPerIntensity`. |
| V8 | **Strengths** are Light 0.5, Normal 1.0, Strong 1.5, Overwhelming 2.0. The last two need the "stronger exposures" unlock. | Four steps cover the brief's 0.5 to 2.0 range; H9 already gated strong exposures. |
| V9 | **A creature exposure** uses the creature's own composition, and counts as "like" the status its hits apply (or one it always carries). | "A living creature can also be the exposure." |
| V10 | **The station tells the player, in words, what to expect**: whether the exposure is harmful, roughly how much of the crop will live, and which way survivors lean. No numbers. | One of the playtest questions is whether players choose an exposure to chase a result; they cannot if the rule is hidden. |
| V11 | **One strain waits at a time.** The new strain is held (and saved) until the player keeps or discards it; the station makes no new exposure until then. | Keeps the decision in front of the player, and a reload cannot be used to reroll: the dice are seeded from the game seed and the number of exposures made so far. |
| V12 | **Names**: prefix for the fundamental gained most plus the species name ("Wild Spark Moth"), with a number added if that name is taken. The player can rename before keeping. | The brief's naming rule; numbers keep generations apart. |
| V13 | **"What changed"** lists differences between the two cards in words: more or less of each fundamental, pips up or down, statuses, feeding, matchups, payoff and eat effect gained or lost. | "Show parent and child cards side by side with changes highlighted", and cards show no numbers. |

## Tuning pass (M9)

The brief asks for values "adjusted from real play". No person has played this build yet, so
this pass was done with a scripted player and is provisional: it measures what a careful
player would meet, and cannot say what feels good. The questions that need a person are
listed at the end of this section.

| # | Decision | Why |
|---|----------|-----|
| T1 | **Every tuning value is editable in play.** The Tuning tab lists all 163 values, including nested ones (the evolution size buckets, name prefixes). Changes apply at once, are kept in the browser until reset, and can be copied out as JSON. The debug button shows how many values differ from the shipped data. | M9. Kept between sessions so a tuned build survives a reload; the count on the button is there so a tuned build is never mistaken for the shipped one. |
| T2 | **A headless playtest**, `npm run playtest`: a scripted player packs the starter creatures, walks a route through two or three terrains, throws the best matchup in its hand at anything hostile within 16 m while keeping 6 to 11 m away, scoops its creatures back, gathers, and walks home. Twelve campaigns of six runs (72 runs) per pass; any tuning value can be overridden on the command line. | Repeatable, so a change can be compared before and after. It does not net, eat, use the lantern or evolve. |
| T3 | **Energy rate 1 → 2 per second** (`energy.ratePerSecond`). | The stated rate only applies when touching the source; a metre or two away it is a third to a half of that, so filling a bar took 20 to 30 s while a fight lasts about 9 s. Payoffs by the player's own creatures went from 2.1 to 8.3 per run. See F16. |

**What the scripted player saw** (72 runs, shipped values after T3, careful packing unless noted):

| Playtest question | Evidence so far | Needs a person? |
|---|---|---|
| Did a reaction happen that you didn't set up? | A reaction in 36% of runs, nearly all Steam (Ember Mite hits on always-Wet Puddlers); Shock chain 0.4 per run; the other three never, because the starter set cannot make them. | Yes: whether it reads as a surprise or as noise. |
| Could you predict a creature's movement from its card? | Not measurable by a script. | Yes. |
| Did you change plans because of what was in your hand? | Never for matchups (F18). A shuffle took the creature out of the hand mid-fight 1.5 times per run. | Yes. |
| Did a sack event feel fair, with warning? | With careless packing the first sack reaction comes at 30 s in 93% of runs, 3.75 per run; with the packing station's warnings heeded, none (F21). | Yes: whether 30 s of warning is noticed. |
| Did you scoop creatures back, or ignore them? | Of 11.7 thrown per run, 8.7 were scooped back and 3.0 died. The sack was never too full to take one back. | Yes: whether it is worth the walk. |
| Did any evolved strain feel meaningfully different? | See F12 to F15. | Yes. |
| Did you choose an exposure to chase a result? | The station says in words what to expect (V10), so it is possible. | Yes. |
| After dying, did you want to go back out? | The scripted player fell in none of 72 runs (F19). | Yes. |

**Worth trying in play, not changed** (each is one value in the Tuning tab or `data/`):
`combat.typeStrength` 1.5 (F18); twice the hostile spawns in `data/world.json` (F19); plot
yield 2 instead of 3 in `data/home.json` (F20); `evolution.sizes` with more medium draws (F13).

## Playtest round 1

The designer played the M9 build and asked for four changes. These **replace rules in the
brief** (and the decisions noted), at the designer's direction.

| # | Decision | Why |
|---|----------|-----|
| P1 | **No hand of three and no reach.** A throw (click or F, hold to charge) sends out the top three creatures of the sack as a fanned volley, with 0.5 s between volleys. 1–3 still throw just one of the top three. Replaces the brief's "pick one, short reach, throw" and K3. | Playtest: "I pretty much just hit 1, then spam click to throw everything… I could also see a simpler deploy 3 at a time based on sack order, no 3 in hand pre prep." |
| P2 | **A jump jumbles the whole sack** (a full shuffle), instead of 2 neighbour swaps. Sprinting and hits still make small swaps, and the sack still settles by weight when left alone (K2). | Playtest: "You could jump to jumble if you wanted to mix things up before deploying." Sack order now matters only through what is on top, so the one deliberate control over it has to be big enough to change the top three. |
| P3 | **The player has an attack**: right click or V, a straight shot with a little aim assist. Plain, it does 4 damage twice a second out to 18 m, has no type, applies no status and sets off no reactions. Numbers are in `tuning.json` under `player.attack`. | Playtest: "My character itself can't attack or anything, so I just bump into something." Kept weak on its own so creatures stay the main weapon: in the scripted playtest the player's shots do about a third of the damage. |
| P4 | **Eating gives the player the creature's nature for 20 s** (G eats the top creature). The player gets its eat effect as before, carries its status as if innate (no harm from it, it joins reactions, and it comes back after a reaction uses it), and their shots carry it: 1.5 times the damage, the status applied on hit, the eaten creature's type matchup, and reactions enabled. Replaces the brief's "0.5 strength for 10 s" and K11; answers open question 7 with yes. | Playtest: "I could eat and gain an effect. But it wasn't really clear why that was useful… attacks that get modified by our current effects." Consume or deploy is now a real choice: one creature fewer in the fight, against a stronger attack of that kind for the player. |
| P5 | **Any status on the player flavours their shots**, not only an eaten one: walk through fire and the next shots burn. An eaten nature simply makes it last and makes it safe. | One rule instead of a special case for eating, and it follows the brief's "everything uses the same rules". |
| P6 | **A defeated hostile creature lies dazed for 12 s.** Net it (R) in that time and it is yours: it goes into the sack at half health, as a creature of its species like any other (it can be thrown, stored, planted and evolved). Dazed bodies show a ring of stars; the prompt counts down. | Playtest: "It wasn't clear why I would attack something… Do they drop materials, or turn into a creature I can collect?" Both. Capture after a win was chosen over "weaken it, then net it alive" because the player's creatures cannot be told to stop short of a kill. |
| P7 | **It also drops a material** (E), listed per species in `species.json` under `drops`: Bristle plate, Puddler jelly, Nibbler teeth, two portions each. Taking the drop uses up the body, so it is a choice between the creature and the material. Once the daze ends only the drop is left. Drops are ordinary materials, so they also work as exposures at the evolution station. | A heavy creature often does not fit the sack, and the drop is the consolation; the choice costs sack weight either way. |
| P8 | **Sack patches are sewn at home from drops**: Chitin (4 Bristle plate: +0.4 containment, +6 weight) and Jelly (4 Puddler jelly: +8 weight). Costs are in `patches.json`; a patch is permanent. Replaces the debug-only toggle of K9 as the way to get one. | Gives drops a use the player can plan for. With the Chitin patch the sack holds a Bristleback (intensity 2.0 against containment 1.6 + 0.4), which without it breaks out in under a minute, so the first captured Bristleback teaches why the patch is worth sewing. |
| P9 | **Home is a yard you walk around**, not a screen. It is the same sim in a peaceful mode: the player walks, creatures amble, and nothing fights, feeds, reacts or is hurt. The layout is data (`home.json`, `yard`): a cottage, garden plots, a meadow with a pond, a fire pit, a packing bench by the gate, the evolution station, and the gate. Replaces H1; answers open question 9. | Playtest: "we need that to feel like a Space, not a menu. It should be a cozy home + farm, personal social space kinda." |
| P10 | **What is in storage is out in the yard.** Up to two of each stored strain (twelve in all) roam the meadow, and each planted plot shows three of its crop among the sprouts. They are a view of storage and plots, kept in step after every change; the counts stay in the save as before. | The farm should look like what you own. A cap keeps a big store from crowding the yard. |
| P11 | **Packing can be done by hand.** E next to a roaming creature picks it up into the sack (the same as Pack at the bench, weight limit included); click or F lets the top one out again. The sack on the HUD at home is the packed loadout. The bench still gives the full list, the order, materials and patches. | Makes the sack a thing you fill in the world. The bench stays because ordering and neighbour warnings need a list. |
| P12 | **Stations open as panels over the yard** when you walk up and press E: a plot (plant, clear, take the crop to the evolution station), the bench, the cottage (last run, journal, what the journal has unlocked, start over) and the gate (day or night). The evolution station keeps its own screen. Coming home shows the run summary as a card in the yard instead of a results screen. | The existing panels already worked; they are now reached by walking to a place, one at a time. |
| P13 | **T pets a creature**: it hops, and follows you for 10 s before wandering back. Creatures at rest turn to look at you when you are close. No game effect. | "Cozy" needs something to do that is not a task. Costs nothing in the rules. |
| P14 | **Not built: the social side** (visitors, showing the yard to someone, trading strains). The yard is laid out with room for it, and a strain is already a small piece of data that could be shared. | "Personal social space kinda" was read as the mood to aim for, and anything with other players is a design decision of its own. See open question 18. |

## Models

| # | Decision | Why |
|---|----------|-----|
| G1 | **Creature models are optional, one species at a time.** `data/models.json` lists them; a species without a model, or whose file fails to load, keeps its placeholder shapes. | Art can be tried on one creature without holding up the rest. |
| G2 | **The model list is not part of the core's data.** Only `src/game/` reads it, so models cannot change a rule. Hit areas still come from `species.json`. | Keeps S2: the core knows nothing about drawing. |
| G3 | **A model has its own colours, with a light wash of its dominant fundamental** (`tint`, 0.15), and frozen, stunned and cloaked creatures change as the placeholders do. | Playtest: a pale model with a strong wash looked uncoloured by day. The card, not the body, is where the type is read. |
| G4 | **Models are compressed with Meshopt and WebP only.** | One small decoder, no build step. |
| G5 | **A model's wings flap in code.** Any part whose name starts with `wing` turns around its own origin; models play no animation clips. | A flyer with still wings looks broken, and one line of movement needs no skeleton. |

## The look

The guide is `LOOK.md`. The plan and its stages are in `art/look/plan.md`.

| # | Decision | Why |
|---|----------|-----|
| L1 | **Target pictures come first.** One each for home, day and night, made with Gemini from fixed "before" screenshots and the four finished creatures. | Something to judge every screenshot against. |
| L2 | **`tools/shots.js` takes the same pictures every time,** and measures frame cost with the processor at full speed and at a quarter of it. `playwright-core` stays outside the repo. | A fair before and after. One fast computer says little about others. |
| L3 | **Gemini goes through `tools/art/gemini.py`,** which counts pictures and cost in `art/gemini/ledger.json` and stops at the limit: 40 pictures, $2, 3 tries each. | The limit holds in every session. |
| L4 | **A creature modelled in code is one mesh with rigid joints** (`src/game/sculpt.js`): each corner follows one joint. | One draw call however many parts move, and facets stay flat. |
| L5 | **Movement is worked out from the game's state** (`src/game/creatures/motion.js`): feet follow distance covered, and an attack's furthest point is the moment the rules say it lands. | Feet do not slide, hits look true, and the rules need no new events. |
| L6 | **The other eight creatures are modelled in code,** like the Slick Beetle, and are on for everyone. The designer approved the beetle on 2026-12-22. | One file each, about 0 KB to load as pictures, joints that move, and no credits spent. |
| L7 | **All scenery comes from one kit** (`src/game/scenery/kit.js`): matt materials with flat colours per facet, seeded shapes, one shared wind. | Everything looks made by the same hand, and a view always gives the same picture. |
| L8 | **Three moods set the light** (`scenery/atmosphere.js`): home, day and night, each with one sun or moon that casts shadows. Four lamps are reused everywhere. | Adding or removing a lamp would make the graphics driver prepare every material again. |
| L9 | **Whatever hides the player turns see-through there,** and tall grass gives way around creatures, materials and the landing spot. | The camera is close behind the player, and small creatures stand in tall grass. |
| L10 | **The four models from files are bent in the shader** (`creatures/living.js`) to breathe, step and blink. | Better movement without touching their designs or adding skeletons. |
| L11 | **Friend and foe differ three ways:** ring colour, ring shape, and a coloured edge on the body in the wild. | At play distance a ring is seen almost edge-on, and grass covers part of it. |
| L12 | **Effects ask for their pieces again every frame** (`effects/pieces.js`): one draw call per shape, nothing created in play. Areas are drawn with the ground. | A busy fight costs little more than a quiet one, and an area never hides a creature or a ring. |
| L13 | **Reactions leave their middle open.** | The creature it happened to stays in sight. |
| L14 | **A charged throw shows a ring that grows with distance and a marker floating over it.** | A ring 12 m away is only a thin line from behind the player. |
| L15 | **A defeated enemy is its own body,** dulled, tipped over, with a pale edge, and stars while it can be netted. | It shows what can be caught without a word on screen. |
| L16 | **The view shakes a little** for an explosion, shatter or shock chain close by. It is off when the system asks for less motion, and has a switch in the debug panel (World). | The HUD and menus were to stay as they are. A place in a normal menu is the designer's call. |
| L17 | **Slower computers step down by themselves** (`src/game/quality.js`): fewer pixels, and shadows redrawn less often. If that does not help, full quality comes back. | Keeps play smooth without a settings screen. |
| L18 | **Scenery comes from a library** (`NATURE.md`): shapes from Blender scripts, colour in the corners, no textures. | Many sessions can draw on the same pieces, in one style. A script can be changed and run again, and 171 pieces are 2.4 MB. |
| L19 | **Snow, rain, wind, night and season are done by one material,** not by extra models. | One pine is a pine in every season and weather. |
| L20 | **The library's moon is broken, with an arc of pieces beside it.** The game still has the whole one (B67). | It would make this sky its own. Never explain it on screen. |
| L21 | **The library stays out of the game until the designer says so.** The designer said so for the big wild (B71). Home and the hand-made middle are as they were. | Trips and home look as they did, and the first load is no bigger. |
| L22 | **One file moves every library creature,** by the names of its joints (`beasts/pose.js`), instead of animations for each. | A new creature needs shapes only. It walks, strikes and sleeps at once, and its strike lands when the rules say so. |
| L23 | **Monsters look dangerous, never gory.** Heavier, darker, spiky, with brows or glowing eyes. Gentle ones have big dark eyes. | You can tell them apart before any ring is drawn, and the world stays friendly. |
| L24 | **A library effect is a function of its own time,** with nothing kept between frames (`fx/`). The game's effects stay as they are until the designer has looked. | It can be stopped, slowed, tested and looked at moment by moment. |

## Combat as a deck (playtest round 2)

The second playtest found that a fight was one key: throw everyone and watch. These rows
replace K2, K3, P1, P2 and P4, and the parts of T1 to T3 that depend on them.

| # | Decision | Why |
|---|---|---|
| B1 | **A hand of three fixed slots, one throw at a time.** 0.9 s between throws; an empty slot refills from the pile in 1.6 s + 0.5 s per weight. | Which creature, where and when has to be a choice. |
| B2 | **At most 4 kinds in the sack**, 5 with the new Pocket patch. A kind that is out keeps its pocket. | A pack is a plan. With every kind in it, any answer was always there. |
| B3 | **Creatures return under the pile.** No settling by weight, no shuffling by jumping or sprinting. A hit on the player still mixes the pile, never the hand. | The order you pack is the order you play. |
| B4 | **Thrown creatures hold their spot, tire after 16 s or below 45% health, and run home.** Q calls them. The auto-scoop switch is gone. | Fewer chores, and a natural rhythm of out and back. |
| B5 | **Materials fuel the sack.** Each creature drawn burns fuel. A fed sack is calm and heals; a hungry one is slow and restless, and only then do neighbours react, eat or frighten each other. | Gathering during a run matters, and trouble in the sack has a cause you can fix. |
| B6 | **Every species has one signature move**, from five shapes, used on landing and every 7 to 10 s. | Throwing one should look and feel different from throwing another. |
| B7 | **Wind-ups, fuses and travelling chains.** Attacks, moves and reactions are announced on the ground and on the target before they happen. | "Everything is instant, so it's hard to see what's really happening." |
| B8 | **Ordinary attacks prepare a target, and landings, moves and shots with a status set the reaction off.** The better prepared, the bigger the payoff. | Otherwise two creatures left alone set everything off by themselves. |
| B9 | **Your side takes a quarter of the reactions it sets off.** Neutral bystanders too. | In scripted fights most lost creatures were lost to their own side's explosions. |
| B10 | **A card names the reaction it would set off, only once that reaction is Observed in the journal.** | Reactions stay discoveries, and discovering one makes you better at the game. |
| B11 | **Big reactions close by slow the clock for under a second.** It can be turned off in the debug panel. Only the drawing loop knows about it; the rules do not. | Time to see it. |
| B12 | **Rocks, trunks, walls and garden beds are solid.** They are round or square posts with a height, listed in the data (`world.json`, `home.json`), and the drawing takes its rocks and trunks from the same list. Low ones can be jumped on. Creatures turn along the surface; at home they may live in the beds. | The player went through everything. One list means what looks solid is solid. |
| B13 | **A Bristleback that charges into something solid is dazed for 2 seconds.** Only a move with `crash` in its data does this. Shots stop at rocks, and a throw drops in front of them. | Rocks become something to fight with, not only something to walk around. |
| B14 | **The camera comes closer when something solid is behind the player.** | Before, it went inside the house and would now go inside rocks. |
| B15 | **New menus, built from one set of parts** (`src/ui/parts.js`, `styles/menus.css`): ivory cards on deep green, amber for the main action, pictures taken by the game itself, drawn icons instead of emoji. The journal is a book of pale pages. | The menus were dark lists of text. The cards in the hand and in the menus are now the same thing. |
| B16 | **The bench shows the pairs that work together, but only those the player has observed.** | It rewards what the journal has learned and gives nothing away. |
| B17 | **Effects look realistic, the world stays low-poly.** Flames, smoke, water, ice, honey, oil and lightning are worked out per pixel from one shared noise picture and the light of the place. | Playtest: the old effects looked like a cartoon. The contrast also makes a fight easier to read. |
| B18 | **One extra lamp follows the brightest fire or bolt.** Weak by day, strong at night. | Effects should touch the world they are in. One lamp keeps the cost fixed. |
| B19 | **Five ways to fight, side by side, as test modes** (M at home): One card, Swarm, One friend, The line, Stop and go. Each has its own rules, controls and goal. None touches the save, and the ordinary run is unchanged. | Playtest: "you basically wait to throw and still just throw when you can." Playing different answers says more than tuning one. The designer picks what survives. |
| B20 | **The line and Stop and go are the two extra ideas.** In the line, units trail behind the player, and closing a loop makes everyone strike what is inside. In Stop and go, time waits while the player plans, and every foe shows what it will do. | One makes *where you walk* the weapon, the other makes *order and place* the whole game. Neither can be won by throwing when ready. |
| B21 | **Small units are half shape, half creature**, made in code: one simple solid each, two big eyes, feet or none. Foes are dark splinters with something red inside. | Hundreds fit in a few draw calls, and friend and foe differ in shape, brightness and edge colour. |
| B22 | **The staff has a twirl for each command**, on 1 to 5 or on a ring while the right button is held. "Get it" also makes everyone hit the target harder. | Commands must be seen on the character and be worth giving. In scripted play, commanding wins in about half to two thirds of the time. |
| B23 | **The camera sits higher** (2.8 m instead of 2.1, a little further back; higher still in the test modes, where a throw lands under the reticle). | From low down every effect was a thin strip at the horizon, behind the player. |
| B24 | **Less text over a fight.** One adding-up number for each target, a reaction is named once and above the scene, no move names, no marks over your own creatures. | The words covered the effects they were describing. |

`node tools/duel.js` plays scripted fights: "spam" has a shuffled pack and throws whatever is
ready, "plan" prepares a target first. With a fire pack against a mixed group, spam wins 87% in
48 s and the plan 93% in 29 s. With an ice pack against Puddlers it is 17 s against 6 s.

**F23. The starter pack does not reward planning yet.** Against one Bristleback and against a
mixed group the plan and the spam come out about the same (21 s against 18 s, and 70% against
67% won). Its creatures react with each other in many ways, so anything it does sets something
off. It needs people playing it before more tuning.

## One friend becomes the game (playtest round 3)

"One friend was the best, hands down." These rows replace the sack of cards, the garden and breeding as
the main game. `TRIP.md` has the whole frame in plain words.

| # | Decision | Why |
|---|---|---|
| B25 | **A trip with one to three friends is the main game.** The four other modes, the first One friend and the sack of cards are in the debug panel under "Test area". None touches the save. | The designer's choice, and a request to keep the others playable. |
| B26 | **Friend slots belong to the staff.** Each starts with one. The oak can lead three, the others two. | The designer's idea. A cap of three kinds keeps food and levels easy to follow. |
| B27 | **Growing or splitting happens by itself at each level**, and which of the two belongs to the creature. | The designer's idea. A question in the middle of a fight was in the way. |
| B28 | **Reactions come from finds thrown out of the sack**, not from ability slots with cooldowns. | Both were on the table. A find can be thrown *or* brought home, so every throw costs something, and it ties fighting to extraction. A cooldown would only ask to be pressed. |
| B29 | **Heartstones cannot be thrown and do not stack.** Creatures take two places. | The best things fill the sack fastest, so a good trip ends in a choice. |
| B30 | **A fall loses the sack, never a friend.** Who came along is tired for the next trip. | Something must be at stake, but not what people grow fond of. |
| B31 | **Danger rises with time and with each broken nest**, and foes come looking for you. | Without it, staying longer is always right. |
| B32 | **Two ways home:** the gate, and a ring far out that the hearth wakes. The ring takes twelve loud seconds. | A second way out makes going deep a plan and not only a dare. |
| B33 | **Evolution is a set of forms**: two for each creature, permanent, bought at the changing stones after reaching level 3 with it. The stables can hold several forms of one creature. | The designer asked for stables with different evolutions. Breeding strains made sense for a sack of many, not for two friends. |
| B34 | **The garden is gone from the yard; the hearth is the long goal.** | Home needs a reason to want things. |
| B35 | **The old save is read once and left alone.** One of each creature owned moves into the stables, with the journal. | Nobody loses what they had, and going back stays possible. |
| B36 | **The old home, breeding and their tests stay in `src/core/`** (`home.js`, `evolution.js`, `tools/playtest.js`), without a screen. | The Unity handoff still describes them, until the designer decides. |

### After the first playtest of trips

| # | Decision | Why |
|---|---|---|
| B37 | **Level and health are one thing** (see `TRIP.md`). No friend comes back by itself, and none heals by waiting. | Playtest: a level 7 friend kept returning at level 7, so running away and coming back was free. |
| B38 | **Food heals first, then counts towards a level.** A full heal costs about a third of a level. Friends are a third sturdier than before, because nothing is given back. | The designer's idea. One resource for both makes every morsel matter after a hard fight. |
| B39 | **Out cold is not gone.** Food wakes a friend, at level 1. | Losing your only friend early would otherwise end the trip. |
| B40 | **Creatures roam the yard; the stables are how many can live there.** Bought in six steps. Guests without room leave with the next trip, and any creature can be let go. | Playtest: they should not be stuck in a stall. It also gives stone dust and heartstones another use. |
| B41 | **The sack starts with 8 places instead of 6**, 12 at most. | Playtest: a little too small. |
| B42 | **A free camera at home and on trips.** The mouse swings it around the player, and the body turns to where it walks. A sweep hits the foe the body faces; bolts, throws and commands go where the camera looks. Holding Q brings the camera over the shoulder. | Playtest: the front of the character was never seen. The test modes keep the old camera. |
| B43 | **"Get it" ends by itself** when it is quiet there for 3 seconds or the player is 24 m away. | Friends sent to an empty spot stayed there for good. |

| B44 | **Home holds kinds, not a stock.** One entry for each kind, with the forms it knows and a starting level. Replaces B30's tiredness, the two of one kind in B33, and the guests of B40. | The designer: "creatures roaming around simply represent those that we've unlocked". |
| B45 | **One stall, one kind; a holding pen for the rest.** From the pen a kind can go on one trip, and it stays there until it gets a stall. It never leaves. | The designer's idea. Losing a kind for good would only punish finding things. |
| B46 | **Training raises the starting level, up to 5 of 7.** The hearth no longer does. | The designer's idea, and one place for one thing. |
| B47 | **A second one of a known kind leaves 2 heartstones.** Nests hold unknown kinds first. | It takes two places in the sack, so it must be worth two. |
| B48 | **What is drawn lies between the last two steps** (`src/game/between.js`). | The jitter: the world moves 60 times a second and the screen draws at other moments. The player shook 2 to 2.5 pixels a frame while running; now 0.01. |
| B49 | **The camera swings behind after 2 seconds of walking another way** (`src/game/follow.js`). The run stays straight while it turns. Moving the mouse, aiming or fighting stops it, and standing still leaves it alone. | The designer's idea. Without the straight run, holding S would lead in circles. |

| B50 | **The balance and page checks are in the repo** (`tools/balance.js`, `tools/page.js`), and GitHub runs the page check on every pull request. | Cloud sessions can work on the game now (`CLOUD.md`), and only have what is in the repo. The page check found the camera starting 46 m away when the page loads slowly. |
| B51 | **Cloud sessions may change the look and release it,** with before-and-after pictures in the pull request. | The designer: "we're prototyping, so merging to main and the live game is fine. We can always revert." |

| B52 | **The drone** (`src/core/trip/drone.js`): R sends it up for 12 seconds, up to 40 m from the player, and it charges for 45. Called back early it charges faster, but never in less than a quarter of that. A click or F tags what is in the middle. | The designer's step 1. The short charge makes a quick look worth it, the minimum keeps it from being free. |
| B53 | **Looking is not tagging.** On foot, a nest within 26 m and in view gets its marker by itself. From the air it takes a tag. | Otherwise flying once in a circle would mark everything, and there would be nothing to choose in 12 seconds. |
| B54 | **Only a trip's own knowledge has markers:** nests seen or tagged, tagged finds, big foes and the woken ring. The gate always has one. Small foes cannot be tagged. | Tags would otherwise be spent on the shards around a nest. |
| B55 | **The very first trip knows the way to the nearest nest**, and a line at the top left points to the drone. Later, that line only shows when no nest is marked. | A first trip must be clear without giving the rest away. |
| B56 | **The drone uses no chance**, so scripted trips are exactly what they were. | The balance did not need to be measured again: `tools/trip.js` prints the same lines before and after. |
| B57 | **The player is a robot on one ball,** built in code from the designer's picture (`art/reference/robot.jpg`). No Tripo credits. | In code, the ball, rod, arms, head, eyes, pack and cape each move by themselves, still in one draw call. |
| B58 | **The robot may have about 9,000 triangles,** three times a creature. | There is only ever one, it is in view all the time, and the frame time did not change. |
| B59 | **The robot stands on the same spot, at the same size, with the same shoulders** as the traveller before it. | Throwing, the staff, the net and every rule go on working, and nothing in `src/core/` changed. |
| B60 | **A tag is seen in three places:** a stamp with its picture on the drone's screen, its marker popping up, and a beam of light over the thing itself. | The designer, after flying it: tagging "could be a little more obvious when we do it". |
| B61 | **Five pieces of land around the yard, cleared in any order.** The price goes by how many are cleared, not by which. Each has three lots. | The first one is cheap (stone dust and marsh water), so a new player can start building after a trip or two. |
| B62 | **Buildings stand on lots, small things anywhere inside the fence.** Moving is free, and on a taken lot two buildings change places. Lamps, flowers and stepping stones are carried out by hand: E puts one down, the wheel turns it, X stops. | From the plan. Seeing the thing in front of you beats a map in a menu. |
| B63 | **Creatures get a small lasting help from what they love,** each building counted once, at most 12% health and 10% faster learning. Who loves what is on the cards. Kinds not met yet show as a question mark. | The help is a thank-you, not a must. The marks are a reason to find them. |
| B64 | **A field grows 2 baskets with every trip, home safe or not, up to 6.** A basket is packed like any other throw and feeds everyone at once where it lands. | It takes a place in the small sack, so it is a choice. Feeding all at once saves aiming at a friend in a fight. |
| B65 | **Rested friends hit 20% harder for the first 2 minutes.** The map room marks the nearest nest. | An extra that wears off, so nobody is ever tired without it. The map room does not replace the drone, which finds the rest. |
| B66 | **Creatures walk to what they love and use it:** in the pond, on top of the rock (one at a time), rolling in the sand. A heart shows when they get there. Friends waiting at the gate go too, a little less often. | With one creature at home, the yard would otherwise look unused. |
| B67 | **The land goes up and down in the rules, not only in the picture.** Every height in the rules counts from the ground below. | Walking uphill is slow, cliffs stop you, hills hide foes and nests. The home and the test modes stay flat and did not change. |
| B68 | **Hills, bare ridges and winding rivers come from the seed.** Every place that matters can be walked to: a test checks it. | The designer: "the world feels flat". A river or a ridge is something to follow. |
| B69 | **Lookouts on high hills** show 150 metres of the map and mark the nests in sight. | A climb needs a reward, and it helps to choose the next goal. |
| B70 | **The land is the same on every trip, who is about is not:** nobody, a patrol, hunters, a sleeper, singers, an old one, or a feast. Rare and bad ones mostly far out. | Predictable places, unpredictable company. |
| B71 | **Growing takes about twice as long.** Only what comes out of a nest leaves food behind. Friends start sturdier. | A friend reached level 5 in 90 seconds, and then nothing was a danger. Now it is level 2 to 3. |
| B72 | **Danger grows with time and with distance.** The last stage starts after 350 seconds near the gate, sooner farther out. | "Danger grows the longer we're out and the deeper we go." |
| B73 | **Each foe hardly stands two kinds of hits and shrugs off one or two.** x1.5 and x0.6. | Before, nothing explained why a fight went well or badly. |
| B74 | **The screen says why:** a word over each friend, an arrow over the foe, gold, white or grey numbers, red for what hurts a friend. Reactions are named as before and never explained. | Asked for by the designer. |
| B75 | **Throws hit friends and the player too,** friends at 60%, the player at 50%. What friends leave behind themselves does not. | A throw needs a look first. Tricks nobody aims must not punish the player. |
| B76 | **Friends step out of fire, poison and ice by themselves,** and one that carries the same thing is safe in it. | Otherwise one careless throw would lose the whole trip. |
| B77 | **A choice of evolution with every level** instead of every second, and always one real card in it. | Levels come slower now, so the choices would have become rare. |
| B78 | **The higher floors of the mountain are easier to reach, and luck matters less** (peak 8% to 20%, luck x0.94 to x1.12). | The top floors cost up to 75 heartstones for 8% more strength. |
| B79 | **An evolution shows its mix in its coat,** and its floor in gems, rings and a star. | They could not be told apart. |
| B80 | **Trips use the big effects library** for what is rare or important. It loads after the first picture. | The first load stays small, and the older effects stand in if it fails. |
| B81 | **All menus share one frame:** icon, title, purpose, stores. Setting out has three steps, and the cottage lists what to do next. | Half empty panels and small text. |
| B82 | **Snow, rock and sand get their own colours by night,** steep rock lies in layers, and foes on a trip have red rings. | A separate reviewer found snow glowing blue, rock nearly black, bare walls, and foes hard to pick out. |
| B84 | **Walking has weight.** Speed builds up in 0.2 seconds and runs out in 0.13, a walk bends to a new side, turning right back brakes first. Uphill is slow and too steep slides. | The designer: "still a little clunky". Full speed after four frames looked like sliding. |
| B85 | **Jumps forgive.** Pressed 0.14 seconds too early or 0.12 too late still counts, a short press is a low jump, and falling is faster than rising. Holding Space no longer bounces. | What good third-person games do. |
| B86 | **The camera is calm.** It drifts when you walk sideways, comes round behind when you run towards it, stands back a little at speed, hardly moves in a jump and leans with the slope. A trunk in between turns see-through instead of pushing it closer. | It used to wait two seconds and then swing. |
| B87 | **Everyone can dodge** (Shift): 3.5 metres, and nothing hits for a quarter of a second. Held on, it runs. | Bigger foes need an answer. Holding Shift to run stays as it was. |
| B88 | **Each staff has one move of its own** (V, or Space again in the air): oak rushes, the horn jumps on water, the rod blinks, the sickle sails under a leaf. None of them does damage. | The designer: one or two movement things, not the main part of combat. It makes choosing a staff more than choosing its status. |
| B89 | **Z keeps one foe in view.** It never aims for the player and never holds on by itself. | Dodging and looking at the same time is hard, most of all with thumbs. |
| B90 | **It plays with two thumbs.** The stick stands where the left thumb lands, the rest of the screen turns the camera, buttons lie around the right thumb. Orders and the sack are tapped. | The designer wants it to work on phones. One page for both: the first touch switches over. |
| B91 | **Foes have moves: a warning, a strike, a rest.** The warning is on the ground and in the body, the rest is the time to hit back. | A fight one can read and learn, not a matter of numbers alone. |
| B92 | **Seven new small foes, each with one thing to watch.** Wolves take turns, oozes split, burrowers come up under somebody. In raids they replace some shards, they do not come on top. | Different company needs different answers. More foes at once would only be more noise. |
| B93 | **Three big foes, each asleep in a lair of its own.** The first lair is on the map from the start, and nobody has to fight. No raids come while one fights. | A goal to plan a trip around. The fight should be with one thing. |
| B94 | **Shaken enough, a big foe falls over.** For a few seconds it cannot fight and takes half as much damage again. | The reward for patience, and the moment to send everybody in. |
| B95 | **Friends do most of the damage, the player dodges and calls.** Careful play wins about eight in ten, doing nothing never (`tools/big.js`, with teams of one to three). | The game is about friends. The player's moves are for staying alive. |
| B96 | **The big ones are back on every trip.** Home only counts how often each was beaten. | Whoever liked the fight can have it again, and the hoard stays worth the walk. |
| B97 | **A big foe is on guard until it has struck.** On guard its hide turns about two thirds of a hit away, open it takes all of it, lying down 60% more. | The designer's own team beat all three without trying. When to strike has to matter. Numbers: `big` in `data/modes.json`. |
| B98 | **Friends no longer save themselves from a big foe's blows.** They do when called back or told to spread out. | The scripted player who did nothing at all won most fights: the friends dodged by themselves. |
| B99 | **Blows send creatures flying,** heavy ones half as far, and too many around it are shaken off. | A giant should feel like one. |
| B100 | **Clouds do not pile up, and reactions shake a big foe more than they hurt it.** Clouds also count what it minds and does not mind. | Embers and grubs together made endless poison: two fifths of all the damage. Reactions are still worth it, as the way to knock it over. |
| B101 | **A clean dodge, staff move or jump keeps it open for a second longer.** Food falls when it is knocked down. More friends, and friends past level 3, make it tougher. | The player's own moves should help the friends, not replace them. |
| B102 | **Tough ordinary foes guard themselves too, on trips.** Half to two thirds of a hit is lost until they rest after a blow, stumble or are dodged. Shards and flitters stay quick and easy. | The user liked the big fights and wanted the player to matter everywhere. Before, two level 2 friends won every raid while the player stood still. |
| B103 | **Friends do not step out of heavy blows by themselves.** The order that saves them lights up. Light blows they still dodge. | One clear job for the player, and a clear moment for it. |
| B104 | **Foes work together.** Raids come from two sides, wolves go for whoever is alone, spitters aim at the thickest crowd, a howler makes the small ones around it bold. | Four reasons to give four different orders. Checked with `tools/raids.js`: leading wins 5 of 6 or more where standing still wins 2 or less. |
| B105 | **Foes give up.** Those who live somewhere turn back 27 m from home, hunters lose the trail 20 m away after a few seconds. They mend at home. | Retreat has to be a real choice, and it must not be free. |
| B106 | **A way home wakes by itself once touched, and stays open.** About 26 seconds, faster beside it, as long as the player is within 62 m. Three waves go for the gate, not for the player: small foes on it slow it, a wolf or brute holds it. | The user liked the guarded exit, but not having to stand still. Now one can fight around it, kite, or clear it, and choose the moment to leave. |
| B107 | **The drone flies 80 seconds, 240 m out, faster with Shift,** and charges for 25. Danger grows half as fast meanwhile. The land it flies over fills and is drawn around it. | It was too short to explore with. Standing still while it is up is still the price. |
| B108 | **The land lies in big regions,** each about 380 m wide and one kind of country: meadow, forest, autumn wood, pine highlands, snow, coast, desert, marsh, ash. They run into each other over 100 m or more. The sea is always on one side and the snow on the other, so the rivers have somewhere to go. The five special lands suit the country they lie in. | The old land was a mix of small patches. A region has to feel big before another one feels new. `src/core/trip/regions.js`, how each looks: `src/game/wild/country.js`. |
| B109 | **Every region has a heart:** a village, harbour, market, camp or stilt village where you are safe, or a ruin where somebody waits. Roads join most of them, footpaths some of the landmarks. Not all: some things must be found. | A road is a promise. It goes the easy way around hills and through fords. `roads.js`, `data/towns.json`, `tools/towns.js`. |
| B110 | **Safe towns and quiet country.** Nobody hunts in a town, its fire mends everybody, and time runs four times slower. Some country is quiet: hardly any nests, small finds instead. | Room to retreat, and to look around. |
| B111 | **Nests are rarer and small finds common.** One square in five has a nest, half of the empty ones a small find: a wreck, a statue, an old resting place. | There is always something within about 110 m, but it is not always a fight. |
| B112 | **Each country has air of its own:** haze, falling snow, leaves, ash, dust, mist. The sea can be waded at its rim only. Saves from before keep their woken gates: each counts for the closest one of the new land. | One should know where one is without reading it. |
| B113 | **Pressing against a foe does not stop it.** A foe with a friend right up against it used to pick no attack at all. It does now. The giant has 2100 health instead of 2300, the wyvern 1600 instead of 1850 and hits for 19 instead of 22. | A bug that made friends who cling too safe. The smaller numbers keep careful play winning about as often as before (`tools/big.js`). |
| B114 | **The map is painted land with names,** not squares: country, hills, roads, towns, landmarks. What was never seen is blank paper with a torn rim. It fills the screen. | One should want to fill the white. `src/ui/mapLand.js`. |
| B115 | **Four kinds of pins instead of one flag:** go here, danger, something good, look later, up to 16. G or a double click sets "go here". That one goes away on arrival, the others are notes and stay. Old flags become pins. | To plan a way, and to remember. |
| B116 | **A compass shows what lies off the screen:** pins, the way home, known nests, gates and the closest known town. Their signs no longer stick to the edges of the screen. | One place to look instead of a rim full of signs. Freed creatures and tagged foes still show at the edge, they matter at once. |
| B117 | **Where combat goes next: one creature, one staff** (the designer's direction, not built yet). Six roles, staffs that grow, things that mix. More friends stay possible as a tradeoff. Evolution and its cards wait. `COMBAT.md`. | The pair of creature and staff should be the simplest and most iconic part of the game. Today all seven creatures do the same job. When it is built, it replaces B95. |
| B118 | **The day goes by during a trip.** A day trip runs from dawn to dusk in about 14 minutes, a night trip from nightfall to first light. Each trip starts at an hour of its own, always with daylight left. Drawing only: the rules still know just day and night | The example places look better mostly because each has its own light |
| B119 | **Weather drifts, and each country has its own:** rain and storms, snow and blizzards, dust, ash, mist. A new front about every 85 seconds, never a jump. Wet land gets darker and dries slowly, then there may be a rainbow. It changes nothing in a fight yet | Asked for: slowly changing, dynamic weather and light. Ideas for effects on play are in `NEXT.md` |
| B120 | **The wild takes clouds, mountains, the broken moon, northern lights and grass from the nature library.** What stands on the horizon shows which country lies that way. Short grass is drawn in quarters of a square and thins out far away | The same look as the examples, for fewer triangles than the old grass |
| B121 | **A few animals live in the wild that belong to nobody:** they run away, have no ring and cannot be caught. Foxes and bees are left out, those become friends | Life in the land, without mistaking them for friend or foe |
| B122 | **One creature and one staff are the core of combat** (`COMBAT.md`). Each creature has a role, three abilities learned at level 1, 3 and 5, and one special thing. Each staff has a strike, a move of its own and up to two abilities. All of it is a list in `data/builds.json`, played by `abilities.js` | The designer's direction. You work with the creature, you do not steer it |
| B123 | **Evolution waits, and there are no cards.** One switch: `evolution` in `data/trip.json`. The changing stones sleep. What was discovered and packed stays in the save | The designer's decision. It comes back later, so the code and its tests stay |
| B124 | **Only the oak leads more than one friend:** a second at level 2, a third at level 3. It pays with one ability instead of two | A second friend is a trade, not simply better |
| B125 | **Staffs have three levels, and at the last one the player picks one of two ways.** The way can be changed at the bench for nothing | Something to play for, and trying things should not cost |
| B126 | **Three calls instead of five:** To me, Get it, Your turn. 4 and 5 are what the staff can do | Fewer things to steer. No fear and Breath of wind belong to staffs |
| B127 | **A state on a foe is worth nothing by itself.** On trips a frozen foe takes no extra harm any more. Whoever makes use of a state says so in the data | Decided by the designer |
| B128 | **The player strikes for real.** A protector, holder or helper leaves more than half of the harm to you. The staff grows with the friend. This replaces B95 | Otherwise only fighters would be worth taking |
| B129 | **Big foes are tougher again and fall over less often:** two to three minutes, and a real chance to lose | With the new abilities they fell in one to two |
| B130 | **The Hum Bee is the caller:** two small bees fly with it, a hive sends more, and a foe stung often enough fights for you a while. Its small ones do about half as much to big foes | A sixth way to play. Without that limit it beat a giant in 80 seconds |
| B131 | **Three more staffs: Torch, Sling and Bell.** Each has the move of another staff with other numbers. The bell is good with fighters and the caller, poor with helpers | Every creature should have good partners, and some pairs should be bad |
| B132 | **Species that only live on trips** (`tripOnly` in `data/species.json`) have no move and no evolutions. Their bodies come from the creature library (`creatures/guests.js`) | The older game needs neither, and evolution waits |
| B133 | **C sneaks.** Half as fast. Foes that have not noticed anybody see a quarter as far, less than half of that behind their back, less in tall grass, and nothing past something solid. A line on the ground shows how far. Friends walk close behind and only give themselves away right beside a foe. The guards of a nest leave one side open: a test looks for the way in, and walks it. Running, jumping or striking ends it | A second way to get what a nest holds. The rules must be visible to be fair |
| B134 | **Nests sleep until somebody notices you.** Awake they hatch, as before. From one that sleeps you can take one thing with E: whoever it holds, or a heartstone. Then it wakes | Less than breaking it gives, and far less dangerous |
| B135 | **The Fleet Fox is the finder, the Veil the staff for hiding.** The fox shows finds, digs one more (never of heartstones), steals from sleeping nests, and snatches from foes. The veil hides both of you until one strikes, and stabs deep in whoever is slowed, held or has not seen you | The last of the six roles |
| B136 | **The ground shows how far your staff reaches** while there is somebody to hit, and whoever a strike would hit now has a gold ring. The rules say who (`F.wouldHit`), and the strike itself asks the same question, so the picture cannot be wrong | "It's hard to assess the range my staff attack has" |
| B137 | **Every hit says who did it** (`by` in the event `hit`). Yours are large and white on the right, a friend's smaller, in its colour, on the left. The end of a trip says who did how much. A small foe shows its health for a moment after a hit | "Whether I'm doing damage vs my creature" |
| B138 | **Being hurt is hard to miss:** a red number over you, a red flash of the body, a red rim, an arc that points to where it came from, a light jolt, and the health bar shows what was just lost. Below 30% the rim beats. "Missed you" when a dodge worked | The only sign was a bar getting shorter |
| B139 | **Food without killing.** Berry bushes everywhere (4 food each), 4 for every new place seen on a trip, 8 for taking something from a nest. A nest that was emptied goes out quietly and counts as done; one that falls asleep again can be robbed again | Killing was the only real source of food, so a quiet trip starved the friend |
| B140 | **Unnoticed, danger grows at 0.4 of the speed**, and hunters who come look for you and leave again. A scripted player who never fights came home at level 1 and fell in 7 of 12 trips of six minutes. Now it reaches level 3 to 5 and falls in 2 | Sneaking cost time, and time was what brought the hunters |
| B141 | **The fox fetches.** Level 1: runs to what lies within 14 m, brings it, and one more. Look at a find farther off and 2 sends it there, with the words on screen. Level 3: digs up food while nobody is after you. Level 5: empties a nest that sleeps, one thing at a time. "Your turn" digs when there is no foe | "It wasn't clear how to actually do that" |
| B142 | **Sound is made in code**, on the player's computer, in a worker (`SOUND.md`). No files, no download, no new tool | It fits the rest of the game, costs nothing, loads nothing, and every sound can have versions. Recorded sounds can replace any of them later |
| B143 | **No music, only short tunes** for a level, a treasure, a new place, home and a fall. The land itself is the background: wind, water, weather, birds and animals by country and hour | The designer asked for sound effects and ambience. A made-up melody that goes on for ever gets on one's nerves |
| B144 | **An error in a sound can never stop the game:** the sound stops, the game goes on | Found on the real page |
| B145 | **Woods are three times as thick, with clearings.** Tall trees that are bare for the first six metres stand in the forest, some very old ones and fallen giants among them, ferns and saplings below, and shade on the ground | "Walking through an entire forest." One sees between the trunks, so it stays readable, and a tall tree needs fewer facets than a wide one |
| B146 | **The lost city is a kind of country of its own**, next to home on the warm side: streets along the squares of the land, up to eight buildings around each yard, tall in the middle and low at the rim. What a square holds (a nest, a landmark) lies in its yard | "A large scale ruins of a city." Yards behind buildings suit both a fight and going quietly. Nothing new to learn: the rules of the land stay the same |
| B147 | **Walls hide you.** Hunters lose the trail behind a building, and friends that are cut off follow the player's own path | Without this, friends would push against a wall and foes would see through it |
| B148 | Every leaf and window is only drawn close by (18 m in woods, 42 m in the city), by quarters of a square. Beyond 78 m thick woods are simple shapes | The forest has three times the trees and costs about 4 ms more a frame on a laptop with Intel graphics at 1920 x 1080 |
| B149 | The nature library may be 5.8 MB in all (was 5.5), and a tower over 40 m may have 6,100 triangles (was 4,000) | The city is 1 MB. It loads after the game has started |
| B150 | **What we are out there to find: 23 treasures**, each once in a save, two in every kind of country and one with each of the big foes. Each has an effect that lasts, and no two do the same. They lie in golden chests at landmarks and in ruins, in places that depend on the save's seed | "Outside of collecting consumables, what are we out trying to find?" A treasure is a reason to see every kind of country, and it changes how one plays instead of filling a store |
| B151 | **Two treasures come along on a trip, three once eight were found.** They stand on a shelf beside the cottage; the empty places show what is missing and in which country it is | With all of them at once there would be nothing to choose, and later trips would be easy |
| B152 | **A treasure takes no room in the sack, and is lost after a fall.** Then it lies where it was | Finding one is the easy half: "now get it home" should be exciting, and never be a loss for good |
| B153 | **Three things to set out for at the gate**, the closest treasure first; the others change with every trip (a big foe, falling stars, thieving, chests, the Gloom). A sign shows the way, and a reward waits at home | A player who knows what they want sees the way there as an adventure. Nobody has to pick: the first is chosen already, and on the very first trip it is to break two nests |
| B154 | **What guards a landmark is a chest now.** Opening takes 2 to 4 seconds beside it, and whoever is near hears it, unless one sneaks unseen | Before, two heartstones lay in the grass. Now it is a moment: clear the place first, or be quiet |
| B155 | **Staying out pays:** at every step of danger each nest, chest and star holds more: 1, 2 and then 4 heartstones. It stands beside the bar of danger | "Higher rewards for staying longer on the run." The bar was only a threat, now it is also a promise |
| B156 | **Stars fall once something stirs**, 40 to 90 metres away. They glow for a minute and a half, foes come for them as well, and late ones may hold a treasure | Something that happens out there by itself, makes a player change the plan, and is best when it is most dangerous |
| B157 | **Every sound has a loudness, measured the way an ear hears it**, and recipes are brought to it by themselves. Your hits -20 dB, steps -34, the wind of a calm day -67. Before: -14, -42 and -34. A test adds up all that goes on: a calm day stays 20 dB below a step, and the worst storm stays below it too | "Too loud, above all the ambience." Nobody can listen here, so it has to be something one can measure |
| B158 | **Sounds follow what really makes them:** a short press, the ring of the material, then what falls off; water is ringing bubbles; fire laps, hisses and snaps; a throat opens unevenly. No slides, wobbles or chimes in what is real. Magic keeps soft tones without a stroke. What a foe is made of is heard under your blow, and the ground under your ball | "Too cartoony" |
| B159 | **Wind only when there is wind.** It comes in gusts of several seconds. What goes on for long is played twice at two speeds, now more of the one and now of the other, so it never comes round the same | A sound that never stops is the first to annoy |
| B160 | **The sounds from before stay in the repo for a while**, only for `sounds.html` | The designer judges there, old next to new |
| B161 | **Evolution is on again**, as it was: seven floors, showing finds, the pack, the map at the stones (undoes B123). What was discovered before is still there | The designer: "I liked this system, so keep it" |
| B162 | **C sneaks, T changes a friend.** A waiting card no longer blocks anything. On a phone only the key behind the "Change" button is another one | One key meant two things |
| B163 | **Levels take turns:** an ability at 1, 3 and 5, a choice of cards at 2, 4 and 6 (undoes the later B77; `pack.every` in `data/mountain.json`). A row of the seven levels shows it on the cards, in the pack and at the stables | One new thing at a time is easy to follow |
| B164 | **An evolution keeps role, abilities and special thing, and changes one of them** (`twist`): from a third of a pure halfway, from two thirds fully | It should play differently without becoming somebody else |
| B165 | **The bee and the fox have evolutions of their own:** Honey Queen and Dusk Bee, Shade Fox and Burrow Fox | Nobody is left out at the stones |
| B166 | **Showing a find comes first in "What next"** until something was learned, and the gate has the pack in the head of "Who comes along" | A new player should find it by themselves, on every size of screen |
| B167 | **The floors give less strength than before:** x1.04 to x1.42 instead of x1.1 to x1.8, and borrowed mending is shared by all bodies of a friend | Friends have abilities now. With the old numbers a rare evolution made trips near the gate safe: 24 of 24 home, at nearly full health |
| B168 | **The player's ball whirs, quietly, and never knocks.** The "steps" every 2.6 m are gone. The ground is only a breath under the whir | The designer heard thumping, too loud. It is the one sound that never stops |
| B169 | **A friend's energy is a thin bar under its health**, on its picture and above its body, with one piece for each thing that has to recharge: blue goes off by itself, gold is its special thing and waits for the player. It shows the timers that were there already; nothing costs energy. Things that are always on, or back within two seconds, have no piece | The designer wanted to see when an ability comes. One bar for several timers would jump about and tell nothing |
| B170 | **Berries mend the player: 5 health a bush, 8 with the Harvest sickle.** Every foe the Torch fells, by flame or by burning, mends 2, a large one 4. What a nest keeps hatching mends nothing | The designer's wish: something in the wild that heals you, a little, and staffs that make more of it. The sickle doubles food already. The torch fights close and has nothing to protect itself. Without the rule for nests one could stand beside one and never fall |
| B171 | **The land's far shapes stay until better ones are ready.** They used to go all at once when the plants had loaded, and up to 25 squares showed the sky for half a second or more. | There must always be ground under what stands on it, however slow the connection. |
| B172 | **The first gate has one nest, two sorts of finds and five berry bushes.** On trips the marsh, the ash field and the shaded rocks are gone from the hand-made middle (`opening` in `data/trip.json`); the older game keeps them. The food for friends stays. | The designer: nobody should be able to farm the small opening area, "you need to explore". Food is eaten on the spot, and the first friend needs it to win at the first nest. |
| B173 | **Until the player has a second friend, the nest by the gate holds one,** and the first trip is about bringing it home. | The first trip still shows the whole loop, near home, though the other nests now lie 100 to 200 metres out. |
| B174 | **Foes and finds go by the distance from home, in four steps** (120, 240, 420 metres), no longer by the distance from the closest old gate. Replaces that part of B73. Danger hurries less than before out there. | Around a far old gate it was as easy, and as poor, as at home. Now the way out pays more the longer it gets. Walking there takes time already, so time need not run so much faster too. |
| B175 | **The map room marks the closest nest out in the wild,** not the one by the gate. Going farther out than ever on a trip says so on screen. | Everybody sees the first nest anyway. |
| B176 | **An old gate that is awake is a way home, not yet a place to start. A start there is built, for a price that grows with the distance from home** (`start` in the `tiers` of `data/lands.json`): 6, 9 or 14 heartstones and what the land gives. It is built from the gate screen or the map. Replaces that part of B74. | The designer: starting somewhere else should be something they build towards. Finding and waking a gate is the first half, paying for it the second. |
| B177 | **Gates woken in older saves stay places to start.** | Nobody loses what they had. |
| B178 | **Recipes: three finds make a drink or a big throw, nothing else** (`data/recipes.json`). No coats for the staff. | The designer: keep it simple. A drink is for a moment, a throw is for once, and both are spent, so there is always a reason to gather more. |
| B179 | **Pages are kept after a fall, and take no place in the sack.** | A trip that went wrong still brought something. It also draws people to chests and ruins. |
| B180 | **Mixing is only possible when nobody is after the player.** The research station can find any recipe by trying, and says when two of the three belong together. | Out there it is a moment of planning, not something to do in the middle of a blow. At home, trying things out is its own way to find them. |
| B181 | **The last step of every staff needs its own page and one rare find from a big foe.** Steps already made stay. | The designer: an upgrade on a staff has a unique recipe. It gives the big foes a reason to be looked for more than once. |
| B182 | **Combat mode is switched on by the player (B)** and is a different one for each type of staff: melee, ranged, movement, casting. Friends, orders and the sack work on as before. | The designer: clicking alone is dull. A switch keeps walking and leading simple, and a fight can have its own camera and keys. |
| B183 | **It lives in the training ground first**, and `onTrips` in `data/combat.json` lets it into trips. | It has to prove that it is fun before nests, hunters and prizes are balanced around it. |
| B184 | **The training ground is a trip without prizes, danger or a way home,** in the same wild, and never touches the save. Settings are kept apart, in the browser. | So everything there behaves as it does out there, and anything can be tried without a cost. |
| B185 | **Melee: the third blow is chosen by what the player does** (stand, jump, Shift), not by another key. The oak throws back and mends, the sickle does the harm. | One button stays enough, and each blow has a moment: many around me, land among them, get through them. |
| B186 | **A guard at the last moment stuns the striker and makes the next blow the heavy one.** An ordinary guard wears out. | Holding C must not be the answer to everything. Watching the warning and answering in time is worth the risk. |
| B187 | **Ranged: an arrow takes its time, and lands under the reticle.** Weak spots have no armour, and some are on the back. | Aiming is the skill, so it must be exact and fair. Something on the back is a reason to move, or to let a friend hold it. |
| B188 | **Shift has to be charged by hitting,** weak spots three times as fast. | A strong mode is a prize for good aim, not something to wait for. |
| B189 | **Movement: three dashes that come back, and a landing gives one back.** | It should never stop. Standing still must be the worst thing to do, and jumping on heads the way to keep going. |
| B190 | **An open path does next to nothing, a tag pays twice:** for its own foe and a little for everybody tagged. | The reward is for the closed loop and for the last pass before time runs out, so there is something to aim for in how one runs. |
| B191 | **Casting: mana is around you and in the foes, and it is drawn in by looking at it.** | So gathering is a choice of where to look and stand, not a wait. Who falls lets go of some, so a fight feeds itself. |
| B192 | **The wheel nearly stops time, and a short press casts the last spell again.** | One can think in the middle of a fight, and who knows what they want does not have to open it. |
| B193 | **Horn and bell share a few spells but not how they are used:** the horn is stronger with another spell each time, the bell rings every third one twice. | Two staffs of one type must not feel alike (B185), and both make the order of spells matter. |
| B194 | **The player picks one of three robots: on a ball, on tracks, on a wheel. It is looks only:** same size to the rules, same speed, same hand for every staff. | The designer made two more. A robot that is better would soon be the only one seen. |
| B195 | **Two highlight colours for every robot, nine to choose from.** The main one is the eyes, wires and lining, the second one the patches and treads. Drawn in pink and purple, and found by their hue, so a new robot can wear all of them without extra work. | The designer: options for highlighting colours, for all player characters. |
| B196 | **"Your robot" is at the cottage and in the pause.** The choice is kept in the browser, apart from the save, so starting over does not undo it. | Trying one on should be possible at any moment and cost nothing. |
| B197 | **The two new ones have no sack on their back** (the pictures have none). Their gauges show how full it is and tremble when it is upset. On tracks a jump comes with a burst of air from the canister. | What a part looks like it does, it should do. |
| B198 | **The torch is the bow for close by:** its arrows burn out after 12 m and do a third less, moving shoots wide (a ring shows how wide), and Shift is a short flamethrower. | The designer found it too strong: fast, strong and far at once. Now the sling is for far off and the torch for close by, and standing still near a foe is the price. |
| B199 | **Going into combat mode takes 2.4 seconds, and out of it 2.1.** The camera circles the player, the hood comes off, the staff does its own thing and ends with a blow that pushes small foes away. The player stands still meanwhile, cannot be hurt on the way in, and can on the way out. | The designer wanted to feel the change. Without protection nobody would dare to look at it; with protection both ways it would be a way to dodge. The rest of the world does not slow down, because later several people will share it. |
| B200 | **Playing together: the game of whoever invites runs the shared world,** on a thread of its own, and the browsers talk straight to each other. The others come with a code of five letters or a link. No account, no server of ours, no Firebase. | The page is only files on GitHub Pages, so nothing can run there. Firebase could pass messages on, but it cannot run a world, and it needs an account, keys and a limit on costs. This works today and costs nothing. The world does not know who runs it, so it can move to a server later (`PARTY.md`). |
| B201 | **Each player's game decides about its own player and friends, the world about foes and what lies around.** A dodge counts if it worked on your own screen. | Everything you do yourself feels as fast as alone. Cheating would be easy, but a party is for friends. |
| B202 | **Whoever sets out takes everybody along who is at home,** by day or night as they chose, in the land of whoever made the party. Whoever fell or came late can go to them. | Nobody has to wait for a leader, and nobody is left out. |
| B203 | **What is found belongs to whoever takes it,** creatures and chests too. In somebody else's land your own map, pins and gates stay as they were. | The simplest rule that works. Sharing is a question of balance, for later. |
| B204 | **With others in it the wild never stops:** no pause in menus, no slow motion. If the party breaks off, everybody comes home safe with their sack. | One cannot stop the clock of the others, and nobody should lose a trip to a bad connection. |
| B205 | **An error costs one picture, not the game.** The next picture is asked for before anything else happens in it, and the error still shows in the console, so the page check finds it. | One wrong word in the message "Not charged yet" stopped the whole game: Shift too early with the veil, the sling or the torch. |
| B206 | **Four staffs instead of eight, one for each way to fight, with two paths each.** Both paths are open from level 2, changing is free, and level 3 splits each once more. Level 1 is the first path without what Shift does. | The designer: some staffs feel alike, such as the two that dash through foes, and only Shift is different. One staff and a choice says that better than two staffs. Inside, a path keeps the name of the old staff, so nothing of the balance moved. |
| B207 | **Saves with eight staffs lose nothing:** both of a kind become one at the better level, and whoever had made the second one gets both paths. A page for either counts. | What was paid for stays. |
| B208 | **Your robot has a key (P) and a button at home,** and is at the gate, in the training ground, the cottage and the pause. | The designer did not find it: it was only in the cottage and the pause. |
| B209 | **Combat mode is earned, and it runs out** | Built. A meter fills while fighting the plain way: harm, healing, what the staff and the friend can do (a friend's own harm counts a quarter). It is counted in seconds of steady striking, so quick and slow staffs earn it alike: about half a minute. In combat mode it lasts 22 to 26 seconds, enough for two uses of Shift or a little more; felling foes, perfect guards, weak spots, stomps, closed loops and varied spells give some back, less each time and never more than 70 percent of it. What Shift began may end first. Leaving early keeps half of the rest. Why: the designer found combat mode very powerful. The training ground has a rule to switch this off. Numbers: `spirit` in `data/combat.json`; `node tools/spirit.js` measures it |
| B210 | **The caster floats, and throws what was caught** | Built. Casting felt too much like the plain way to fight. Now the player hangs over the ground, glides instead of stopping dead and hangs in the air while Space is held; caught mana circles them, and a short click throws the one caught last (blue wets, green poisons and mends a little, white hits hardest, black throws back). Holding still draws mana in, Shift is still the wheel of spells: the designer said that part is fine |
| B211 | **Drawing the slow bow shows** | Built. A ring round the reticle closes, light runs into the arrow, the look comes closer, and at full draw there is a flash, a sound and a white arrow |
| B212 | **Combat mode works on real trips** | Built, because the designer asked for it. The bar begins empty on every trip. With scripted players it is full after about a minute and used twice a trip. Half as long a fight when it is ready; trips come home about as often as without it (oak 82 of 147 against 88, horn 88 of 147 against 92), and the big foes still take one and a half to three minutes. Melee now takes half the harm in combat mode (`bears`): it stands in the middle of them and took six times what it takes the plain way. The tools play with it by `combat=1` (`tools/fighter.js`) |
| B67 | **The sky moves:** clouds of heaped lumps at three heights, each at its own pace, bright at the edge near the sun. A sun disc, a moon with dark seas, a band of small stars, and now and then a falling star. | From the plan, 4a: it should feel alive while you stand still. All clouds are still one draw call. |
| B68 | **Cloud shadows are wide and soft, strongest by day** (`shade` in `scenery/atmosphere.js`). | They must never look like a mark on the ground or hide a foe at night. |
| B69 | **The hand-made land is the middle of an endless one.** Around it, a seed lays out squares of 60 m: a land, a landmark, woods or an old gate in each. | A first trip is as clear as before. Every place is made by hand and only put down by rules, so none is empty or broken. |
| B70 | **The land stays the same for a save. Nests, finds and foes are new on every trip,** and a square far behind sleeps just as it was left. | One can learn a world and still be surprised. However wide it is, only the squares close by cost anything. |
| B71 | **The big wild is drawn with the nature library.** Each land has its own trees, and there are five kinds of woods: pine, oak, birch, red maple, blossom. It loads after the rest of the game. | They are places to remember: "left at the red wood". The game starts as fast as before. |
| B72 | **Old gates sleep, about one for every 360 m.** Waking one takes as long as the ring, calls foes, and brings you home. From then on it is a way home and a place to start. | Going far is worth it even without a nest, and the far wild comes within reach. |
| B73 | **Farther from any gate is harder and pays more,** in three steps (`tiers` in `data/lands.json`): from 120 m, and from 185 m. All gates count, also those that sleep. | Scripted trips for two nests come home nearly always from close by, mostly from farther out, and about half the time from the far wild. |
| B74 | **The map fills in where the player walks and where the drone flies, and keeps it after a fall.** Tab opens it out there, and the world waits. | A trip that goes wrong still gave something. Scouting counts twice. |
| B75 | **At home the map hangs in the map room.** One can choose a gate there to start from. | A reason to build it. Without one, the gate still lists the old gates that are awake. |
| B76 | **One flag, put on the map, with a marker out there.** It goes away once the player reaches it. It can also stand on blank paper. Nests are only on the map during a trip. | One goal is easy to follow, many markers are not. Nests are new on every trip, so an old one would be a lie. |
| B77 | **Evolution is a map to discover, not a shop** (the designer's idea, option F). Three pures stand on the corners. Two of them are still bought. The 81 fields between them are only found by showing finds. | A find worth telling, and one that others can repeat: the map is the same for everybody. |
| B78 | **Every floor is harder to reach and stronger** (the designer's rule). Heartstones: 1 to 6 a time. A try works 72% of the time on the first floor and 8% at the peak, and there are three. Strength: 1.1 to 1.8 times. | Scripted players need about 1, 3, 6, 12, 20 and 48 heartstones in all to reach floors 1 to 6. The same fight takes 77 seconds with three cards from the ground, 66 from floor 4, 47 from the peak. |
| B79 | **Nobody loses anything by trying.** A creature learns or it does not. It keeps all it knew, until the player lets something go. | The designer: change or learn, never survive. |
| B80 | **The best of all three lies on every floor, in the same place for everybody, and the fields beside it glimmer.** | Something to look for on each floor, not only at the top. The glimmer turns luck into a search. |
| B81 | **Everyone sets out plain. A pack of ten decides what they can become:** at levels 2, 4 and 6 three cards, take one. At most three the same, plain ones fill up. | Building the pack is a choice at home, playing it is a choice out there. Few cards for one friend come up more often, many for three less. |
| B82 | **Choosing waits for the player.** The friend shows C, the world stops while the cards are open, and nothing is lost by waiting. | Level-ups come in the middle of a fight. |
| B83 | **From floor 2, an evolution borrows a trick from another kind.** | What is higher should be different as well as stronger. |

The numbers below are from before these changes. After them, with 12 trips each: two nests, home every time;
all five, home 9 times by day and 4 by night, often with every friend back at level 1.

`node tools/trip.js` plays scripted trips, 20 of each here. Turning back after two nests: home every time, in
about 55 seconds. Going for all five: home 13 times by day and 8 by night, in about 100 to 270 seconds. A player who
throws nothing and gives no commands is slower, brings home about half as much, and also falls now and then
on longer trips (home 16 times when going for four). People have not played it yet.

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
*Update, M9:* the rate is now 2 per second (T3), so the times in F8 and F9 are halved.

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

**F11. The ash field's own Slick Beetles put fires out by exploding.** They feed on Burning,
so a fire patch in the ash field by day draws them in, they catch fire, explode, and the
explosion uses the fire up, usually within a second or two. Since Ember Mites only appear
near fire in the ash field (A6), the practical recipe is: net the beetles first, go at night
when they are not there, or bring a Burning creature rather than a fire patch. Nobody scripted
this; whether it is a good puzzle or an annoyance needs a playtest.

**F12. Breeding out a weakness works, and costs the creature its signature.** Spark Moths
exposed to stone dust at normal strength lose about half the crop each time and lean toward
Soul. In a played sequence of six generations the Matter multiplier went 1.30, 1.23, 1.19,
1.13, 1.09, 1.04, 1.01 while Light fell from 0.60 toward its 0.40 floor, and "weak against
Matter" left the card at generation 4. Along the way the moth stopped applying Charged with
its hits (generation 2) and lost its Haste eat effect (generation 3), because both regions sit
near where it started. It is still always Charged and still a flyer. So a strain can feel
meaningfully different from its parent, though mostly through what it loses.

**F13. Most single steps are small.** With the 80 / 17 / 3 split, four exposures in five move
the composition by 0.03 to 0.08, which usually changes one line on the card or none. A
visible change in matchups takes three or four generations, and each generation costs a run
(to regrow the crop) plus about one material node. Whether that pace feels like patient
breeding or like grinding is a playtest question; `evolution.sizes` and the crop yield are the
levers.

**F14. Acquired traits are rare, and almost never come from a small step.** A pocket needs
affinity to go from under 0.35 to 0.6 or more in one step, and effect regions are narrow, so
it takes a medium or large draw. Over about 80,000 seeded steps (each player species, each
material, four generations, normal strength) 2.4% gave an acquired trait: 1,216 on medium
draws, 687 on large, 38 on small. The common ones were Frost Snail or Gloomwisp with
bitterroot (Toxic), Slick Beetle with ash (Burning), Gnasher Grub with marsh water (Wet) and
Ember Mite with glow resin (Glowing). A player might breed for an evening and see one.

**F15. Strong exposures of anything harmful kill the crop.** At strength 2.0, harm above
about 1.1 gives the 2% floor: the crop is almost always lost. Strong exposures are only
useful with benign materials, where they make bigger steps. That may be the intent ("more
intensity uses more material" for a bigger shift), but the station's forecast is the only
thing warning the player.

**F16. In the field, payoffs go to whoever feeds on the enemy.** Puddle Slugs feed on Wet and
most enemies near the marsh are always Wet, so slugs Grow in most fights. Ember Mites and
Spark Moths feed on Burning, Charged and Glowing, which no enemy carries, so they only charge
from each other and from terrain: 0.35 Charged attacks per run even after T3. A player who
wants those payoffs has to set them up (throw mites together, fight in the ash field, set the
lantern down), which may be exactly the intent.

**F17. Creatures on home ground are nearly always charged.** The marsh feeds Puddlers and wild
Puddle Slugs; the shaded rocks feed Frost Snails. After T3 a marsh Puddler Grows about every
ten seconds and the buff lasts twenty, so it is in effect always Grown there (more health and
damage, slower). Frost Snails keep Cloaking. Enemies are tougher where they live, by the
energy rule alone.

**F18. Type matchups do not drive choices with the starter set.** The nine matchups between
the three starter strains and the three enemies all fall between 0.83 and 1.17, so "which of
my three" rarely matters and the script never once wished for a creature buried below its
hand. At `typeStrength` 1.5 the slowest tenth of kills got faster (30 s to 23 s) and little
else moved. This is F1 seen from play: blends blunt the cycle.

**F19. The wild is safe for a player who keeps their distance.** The scripted player took 10
to 16 damage per run out of 100 health and never fell; with three times the enemies it fell
once in 72 runs. Enemies go for the thrown creatures. There are six or seven hostile
creatures in the whole area at the start of a run and a run meets about three. A person will
be less careful, but as it stands the risk in a run is to the creatures, not the sack.

**F20. The home economy only grows.** Starting with 9 creatures, the scripted player owned 27
after six runs with careful packing and 21 with careless. Two planted plots give 6 a run and
a run costs about 3. Nothing yet forces a choice between using a crop for evolution and
letting it yield.

**F21. Packing matters, and the starter set cannot all be packed safely.** Puddle Slugs
agitate next to Ember Mites (Steam) and next to Spark Moths (Shock chain). Packed together,
the first sack reaction comes at 30 s in 93% of runs and costs about one creature a run. The
packing station warns about it, and the safe choices are slugs alone or mites with moths.
That is a real decision on run one, though perhaps a harsh one for a first sack.

**F22. Steam is most of what happens.** An always-Burning creature hitting an always-Wet one
reacts on every hit the cooldown allows, so one fight with a Puddler can make twenty Steam
clouds, and Steam reaches Understood within about two runs. The other reactions need caught
creatures (Slick Beetle, Frost Snail), so the journal's pace after Steam depends on the net.

## Open questions

**About the trip, waiting for the designer.** Do not settle these without them:

- Are the creatures too big?
- Does it feel fair that levels are health, and that only food brings them back?
- Is 2 seconds the right wait before the camera swings behind, and is the swing the right speed?
- Is one trip from the holding pen a good reason to build a stall?
- Which way should evolution work? Six ways and a suggestion (F, the designer's: a map between three pures, and a pack of ten) are in `EVOLUTION.md`.
- The land is open and flat, so the nearer nests can be made out from the gate with the bare eye. Is the drone worth sending up before the big wild (step 3) hides more?
- By night, going for all five nests comes home about one time in four (6 of 24). Too hard, or right for a gamble?

**From the older game:**

None block work; defaults are in place and each is cheap to change.

1. **F4**: keep the unlisted reactions, or re-place anchors so only the five listed ones fire?
2. **F5**: is the short fight radius for defensive creatures intended?
3. **C5**: should Charged zap the thing touched (current) or the carrier?
4. **F1**: should the type cycle be stronger for blended creatures?
5. **F8**: should payoffs land within a single fight?
6. **F9**: is charging in the sack meant to be this quick, and should a creature holding an unspent payoff keep re-triggering it?
7. ~~F10: should eaten statuses set off reactions on the player?~~ Yes, see P4.
8. **A4**: should wild creatures of player species be passive (current), or defend themselves and need weakening before the net works?
9. ~~H1: should home be walkable before handoff?~~ Yes, see P9.
10. **H3**: which creatures should the player start with?
11. **V6**: should a successful exposure use up the plot's crop (current), or leave the plot growing?
12. **V7**: is 2 portions of material per point of exposure intensity the right cost?
13. **F12 / F13**: is "several generations to remove a weakness, losing some abilities on the way" the intended feel?
14. **V10**: should the station forecast the outcome in words (current), or leave it to be learned?
15. **T3**: energy rate was doubled on scripted evidence. Does it feel right in play, or should the stated rate apply across the whole feeding range instead?
16. **F19 / F20**: should a run be more dangerous, and the home economy tighter, before handoff?
17. **F21**: should the starter set be one that can be packed together safely?
18. **P14**: what should "social" mean for home: visiting a friend's yard, sharing strains by code, or creatures and a visitor character that respond to you?
19. **P6 / P7**: is "defeat it, then choose the creature or its drop" the right reason to fight, or should capture need more (weakening, bait, a better net)?
20. **P4**: G eats only the top creature. Is the jumble enough control over what gets eaten, or should eating pick from the top three?
21. **P3**: the player's own attack is weak without a nature (about a third of the damage in scripted play). Right balance against the creatures?

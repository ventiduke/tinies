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

## Open questions

None yet that block work. See the brief's own open decisions; defaults are in place.

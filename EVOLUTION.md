# Evolution as discovery: five ways to do it

Step 6a of `NEXT.md`. **Nothing here is built. The designer picks one, or a mix.** The suggestion is **E**, which
came out of the designer's answer to D: a thing to discover that others can repeat, and a pack to build from it.

**Today:** each of the seven friends has two fixed forms. You see both, reach level 3 once, pay at the changing
stones, and can switch back and forth. It is clear, but there is nothing to find out: it is a shop.

![Each friend, plain and with its two forms](art/look/forms-now.jpg)

*Left to right in each picture: plain, first form, second form. Made in code, seen by day.*

## A look at both systems (2026-12-24)

Measured with scripted players. They play worse and more evenly than a person, so trust the direction, not the decimals.

**Today's forms: a clear shop, with nothing to find out**

- In 12 scripted games of 8 trips, the first form was usually bought after trip 2. Both forms can be read in full before paying.
- **A form is bolder, not better.** Each friend went out alone for all five nests, 644 trips in all. In a form they broke more nests
  (3.5, plain 3.1) and were knocked out less often, but the player came home less often: 63%, plain 75%. The harder
  hitters go deeper into danger. Weakest: Bulwark (6 of 18 home) and Ram Beetle (8 of 18). Best: Flicker Moth (31 of 32).
- That is good news for chance: no form is simply the wrong one to get.

**The older system: good dice, wrong board** (`src/core/evolution.js`, `HANDOFF.md` 12)

Ten creatures of a strain were exposed to a find. Some died, and the rest came out with a slightly different mix of Light, Matter, Null and Soul.

| Worth keeping | Why |
|---|---|
| **The dice:** mostly small steps, some medium, now and then a large one | Every step can be the big one |
| **A push, not a purchase:** the find sets the direction, chance does the rest | You take part, but do not order |
| **Rare new traits** from outside the kind | The best surprise it had, only far too rare: 1 or 2 in 100 steps |
| **The result is saved before it is shown** | Loading again does not roll again |

| Better left behind | Why |
|---|---|
| **The mix of four** | Trips never look at it. A creature changed this way would fight exactly as before |
| **Ten that go in, some that die** | Home holds one of each kind now, and nobody should lose a friend by trying |
| **Paying with what it was** | In 45 of 100 steps something on its card was lost. In a long test, a Spark Moth's hits stopped shocking anyone |
| **Steps that show nothing** | 34 of 100 changed nothing on the card but tiny shifts in the mix |

## What stays the same, whichever you pick

- Forms that were bought are kept, always. A creature can still go back to any form it knows, for free.
- Losing something is never the price of trying.
- Nothing on screen says what will come out, or why. The journal notes what *did* happen.
- What is random is decided and saved at once, so loading the page again does not roll again.

## D. It drifts, and you steer

The old dice on today's forms. Each creature stands somewhere **between its two forms**. After every trip it drifts a step, and you see it
at once. When it reaches an end, it becomes that form.

![A creature drifting, and strays](art/look/forms-drift.jpg)

*A mock-up from today's pieces. Top: an Ember Mite on its way to Furnace Mite. Middle: the same one, on its way to Cinder Brood. Bottom: four
strays, each wearing the sign of an ability from another kind.*

> **Example.** Your Ember Mite comes home a little larger and redder than it left. You lay ash and stone dust on the stones, because you liked that. After
> the next trip it is redder still. Then a rough trip pulls it back, and it is small and dark again. Two trips later you step out of the cottage and
> there is a Cinder Brood. You did not plan it. Your Spark Moth, meanwhile, came home wearing plates, and now foes go for it first.

1. **Every trip is a step.** Mostly small, about one in five medium, one in 25 so large that it changes on the spot.
2. **Two things push it:** how the trip went for it (beaten down or whole, how many reactions, compared with what is *usual for its kind*), and, if you like, a find on the
   changing stones. Chance does the rest, and can pull it back.
3. **Every step shows and counts.** Colour and size move with it, and so do its numbers, up to about a third of the form's. The ability comes only with the form.
4. **Reaching an end** gives the form for good. The creature can wear it, or go back to plain, for free. Then it drifts on, and the other form is still out there.
5. **Now and then, a stray:** an ability from another kind, at half strength, with its sign on the creature's back. Keep it or let it go. One at a time.
   A new one asks before it replaces the old.

**How it would feel** (worked out from the dice, 20,000 creatures each)

| How you play | First form, typically | By trip 6 | It is the one you pushed for |
|---|---|---|---|
| A find each time, and trips that fit | Trip 4 | 85% | 98% |
| A find each time, mixed trips | Trip 5 | 62% | 85% |
| A find each time, but trips that pull the other way | Trip 6 | 50% | 54% |
| Never steering, mixed trips | Trip 7 | 49% | You did not choose one |

About two creatures in three meet a stray within ten trips.

**Are strays fair?** Tried on the seven friends with six abilities at half strength, 574 trips. By ability, 75 to 83% came home (78% without one)
and they broke 3.2 to 3.8 nests (3.0 without). So none is a trap, and all help a little. Each single pair only had 14 trips, too few to judge one by one. One pair (Pebbleback with the jumping bolt) needs a small fix in the rules first.

- **The 14 forms:** all stay as they are, at the two ends. Forms already bought are kept.
- **New to draw:** almost nothing. Colour, size and all ten signs exist. A first, faint sign (a few sparks, a few drops) would help, since the first small step is hard to see.
- **Weak side:** more rules than today, and a creature one likes just as it is may change. So the stones can also **hold it still**, for free.

## E. Recipes and a pack (suggested)

The designer's idea, worked out: **at home you discover evolutions, and on the trip you grow into the ones you packed.**

![From a line between two pures to a pack](art/look/evolution-lines.png)

> **Example.** You lay ash on the stones and choose the line from Light to Null. Bold, bold: it stirs, you rolled past something. Next time you go
> careful there, and you have it: a bolt that jumps. The journal writes down how you got there. You tell a friend "Light to Null, two bold, then careful",
> and after a few tries they have it as well. You pack it with seven others. On the trip your Spark Moth starts plain. At level 2 you are offered the bolt
> or a mending song, and take the bolt. At level 4 comes a second card with Light in it, and now both are at full strength.

**At home: find it**

1. **Four pures:** Light, Matter, Null and Soul. Between each two runs a line, so there are six lines.
2. **One find is one walk of five rolls.** Each roll is *careful* (a short step) or *bold* (a long one), and chance decides how long exactly. One in 25 goes twice as far.
3. **Things are hidden along each line, in the same places for every player.** A wide one, a narrow one, and one only a hair wide. Land on it and the evolution is yours for good.
4. **Roll past one and it stirs.** You know something is there, not what.
5. **The journal notes the way you took.** That is the recipe, and it can be told to others. The dice still have a say, so it is a good chance and never a sure thing.

| Finds needed (half of all players need no more) | Looking for it yourself | With a recipe |
|---|---|---|
| The first thing on a line | 1 | |
| The wide one | 2 | 1 |
| The narrow one | 3 | 1 |
| The hair | **16** | **3** |

*Worked out for 700 lines, with a player who aims after a stir. Without the stir, the hair takes 25. A recipe told in words, like the one above, is enough: about one try in four hits the hair.* The last row is what you asked for: hard to find first, easy to repeat.
A trip near the gate brings home one or two finds today, so a hair is about ten trips of looking.

**Before the trip: pack eight**

6. Every evolution is **one card**. It can go on any friend, and shows on its body. It carries the colours of the two pures it lies between.
7. The 14 forms of today become the **big cards**, one kind of friend each. Forms already bought are kept, as cards.
8. A new player starts with simple cards: hits harder, holds out longer, is quicker.

**On the trip: grow into them**

9. **Everyone starts plain.** At every second level, two cards from the pack are offered to that friend, and you pick one. It stays until you are home.
10. **Two cards that share a colour, on the same friend, work at full strength.** One alone works at about half. This is what makes it a pack and not a pile.

**Does the pack matter?** Tried in a rough copy of the rules, outside the game, with two friends.

| The same 144 fights, at level 5 | Three nests broken in |
|---|---|
| No cards | 99 s |
| Three cards, no shared colour | 85 s |
| Two of the three share | 79 s |
| All three share | 75 s |

- So **what fits together counts**: the same three cards are worth two thirds more when their colours match.
- A trip near the gate for three nests offers about 4 cards, one for all five nests about 6. A pack of 8 leaves some out each time, which is good.
- **Not proven: that a good pack brings you home more often.** Over 96 trips in the far wild, cards broke more nests (2.0 to 2.2, plain 1.8), but no pack clearly came home more often.
  The scripted player picks blindly and never holds back, so only people can answer this.

**What to watch for**

- **"Nobody else has found this" cannot be known by the game.** It has no server, so it cannot see other players. It can say "you found this yourself" or "you followed a recipe",
  and players tell each other the rest. A shared list of first finders would need a server, later, if ever.
- **This repo is public,** so somebody can read the hidden places in the code. They can be made hard to read, not impossible.
- **Eighteen hidden things is not endless.** When all are found, that is it, until a new line or a corner between three pures is added.
- **With two friends, each gets about two cards near the gate.** If that feels thin, offer one at every level.
- **Picking must not get you killed.** The offer should wait until you want it.

## A. It becomes what it lives through

A creature remembers its trips. Certain things make it lean one way or the other. When it leans far enough, it changes by
itself on a night at home.

> **Example.** Your Ember Mite comes home from three trips where it was hurt badly and lost most of its brood.
> In the yard, small sparks begin to jump from it. Two trips later you walk out of the cottage and it is a Cinder Brood, the kind
> that goes up in flames when it falls. Another player's stayed whole and ate well, and became a Furnace Mite.

- **What counts:** what it ate, how it fought, reactions it took part in, where it spent its time, whether it went down. The game knows nearly all of this already.
- **Luck:** the lean decides about four times in five. Sometimes the other form comes.
- **Home shows** that something is happening (sparks, drops, a shimmer), never what.
- **The 14 forms:** all stay, as the two ends of each creature's lean. Nothing new to draw but the signs.
- **The changing stones** let you hold a change back, or wake a form it knows.
- **Weak side:** it is slow, and players may feel it happens *to* them. The signs have to be good.

## B. Feed the stones, see what comes

You lay two finds on the changing stones, and a creature steps in. What comes out depends on the pair, the creature, and some
luck. Every pair does *something*.

> **Example.** You give the Frost Snail shade moss and stone dust, and it grows a crown of ice: the Glacier Snail.
> You try shade moss and ash, just to see. It comes out steaming, slower, with a warm glow that lasts one trip. The journal keeps a page for it, and
> one page next to it is still empty.

- **What counts:** six materials make 21 pairs, for seven creatures. Two pairs of each lead to its lasting forms. The others give a small change for one trip.
- **Luck:** the right pair works about three times in four. Otherwise you get one of the small changes.
- **The 14 forms:** all stay, as the best results. The rest needs a list of perhaps eight small changes, each a colour and one number.
- **Weak side:** the answers can be looked up, and then it is a shop with a longer price list.

## C. Every creature is a mix of parts

A form stops being a fixed thing. It is a **body** (grows or splits), a **knack** (six exist: a last burst, every third
blow a blast, a jump to the next foe, a trail, mending, drawing foes) and **something it wears** (ten exist). A change swaps one of the three, by chance.

> **Example.** Your Spark Moth changes and now draws foes to itself. An odd thing for something so frail. Then it changes again: it grows instead of
> splitting, and wears plates. Nobody else has this moth, and it is the best guard you own.

- **What counts:** one change costs a heartstone and a find, and the find makes some knacks likelier.
- **Luck:** most of it. You keep up to three mixes for each creature and choose which one to wear.
- **The 14 forms:** become 14 mixes with a name. Whoever lands on one gets the name and a page in the journal.
- **Weak side:** by far the most work. 84 mixes of creature, body and knack to balance, and every item must look right on every creature. A foe or friend is harder to read at a glance.

## Side by side

| | A. Lives through | B. Feed the stones | C. Mix of parts | D. Drifts | E. Recipes and a pack |
|---|---|---|---|---|---|
| Feels like | Raising it | Trying things out | Collecting | Raising it, with luck | **Exploring, then building** |
| What the player does | Plays, and notices | Chooses two finds | Rolls, and keeps the best | Plays, notices, nudges | Rolls, notes, packs, picks |
| Surprises | Few, but personal | Many small ones | The most | One small one each trip, a rare big one | Rare, big, and worth telling |
| Gives finds a new use | No | **Yes** | A little | Yes | **Yes** |
| Two players' creatures differ | Somewhat | Little | **A lot** | **A lot**, once there are strays | **A lot**, on every trip |
| New things to draw | Signs of change | About eight small changes | 10 items on 7 bodies | A faint first sign | About 8 more signs, and the cards |
| Balance work | Small: the 14 exist | Small to medium | Large | Small: the 14 exist, strays at half strength | Medium to large: every card on every friend |
| Size | Medium | Medium | Large | Medium, in three steps | Large, in four steps |

## Suggestion: E, with the pack first

E is the only one that gives both a find worth telling and a choice before every trip. It is also the largest. So build the part that is least
sure first, with cards that are nearly there already:

1. **The pack, small.** Everyone starts plain, a pack of eight, one of two at every second level, colours that match. About ten simple cards, all known from the start. **Play it. If picking is not fun, stop here.**
2. **The lines,** with the wide and narrow things, and the stir.
3. **The hairs and the recipes** in the journal.
4. **The 14 forms as big cards,** and their place on the lines.

What becomes of D: its dice and strays live on in E. The slow drift after each trip does not, since everyone starts plain.

## To decide

1. **Build step 1, the small pack?**
2. **Does a card last one trip, or for good?** Suggestion: one trip. You own the card for good, but grow into it anew each time.
3. **One pack for the whole team, or one for each friend?** Suggestion: one for the team. It is less to manage, and who gets the card is a choice.
4. **The same hidden places for everyone, for good?** Suggestion: yes. That is what makes a recipe worth sharing.
5. **Where do the pures come from?** Suggestion: you start with one, and find the other three in the wild, one in each far land.

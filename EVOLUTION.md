# Evolution as discovery: four ways to do it

Step 6a of `NEXT.md`. **Nothing here is built. The designer picks one, or a mix.** The suggestion is **D**, the one in between:
it takes the dice of the older, chance-based system and leaves out what did not work.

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

## D. It drifts, and you steer (suggested)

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

| | A. Lives through | B. Feed the stones | C. Mix of parts | D. Drifts |
|---|---|---|---|---|
| Feels like | Raising it | Trying things out | Collecting | Raising it, with luck |
| What the player does | Plays, and notices | Chooses two finds | Rolls, and keeps the best | Plays, notices, nudges |
| Surprises | Few, but personal | Many small ones | The most | One small one each trip, a rare big one |
| Gives finds a new use | No | **Yes** | A little | Yes |
| Two players' creatures differ | Somewhat | Little | **A lot** | **A lot**, once there are strays |
| New things to draw | Signs of change | About eight small changes | 10 items on 7 bodies | A faint first sign |
| Balance work | Small: the 14 exist | Small to medium | Large | Small: the 14 exist, strays at half strength |
| Size | Medium | Medium | Large | Medium, in three steps |

## Suggestion: D

A was the suggestion before, with a push from B. **D is that idea with the old dice in it**: it keeps "it became this because of what we did together", gives
you something to do, and brings back real chance without its cruelty. The strays are the small, safe part of C.

It can be built in three steps, each playable: **1.** drifting and the forms, **2.** the push at the stones and holding still, **3.** strays.

## To decide

1. **D, or another one?**
2. **How strong is the push?** Suggestion: as in the table. With a find each time you get the one you want about 85 times in 100. More luck is one number.
3. **Strays: yes or no?** Suggestion: yes, as the last step.
4. **Should a form be stronger, or only different?** Today it is bolder, and a little riskier. Suggestion: leave it so, since chance is only fair if
   no result is the bad one. But help the Bulwark and the Ram Beetle.
5. Reaching level 3 is needed today. Suggestion: drop it, since the trips themselves count.

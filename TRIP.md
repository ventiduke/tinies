# The trip: why go out, what to bring back, what can go wrong

This is the frame of the game since "One friend" was chosen. It says what each part is *for*, so that new
content has a place to go. The numbers are in `data/trip.json`, the rules in `src/core/trip/`.

## The loop in one breath

Go out with one to three friends, break nests, free the creatures they hold, and **decide when to turn back**.
What reaches the gate in your sack makes the next trip go further.

```
 home: choose friends, staff, what to pack
   -> out by day or night -> fight, gather, free -> the danger grows -> go deeper, or go home?
   -> home safe: everything in the sack is yours     -> fell: the sack is gone, come home with nothing
   -> better staff, a stall for a new friend, brighter hearth   -> out again
```

## What we collect, and why

Every find has **a use out there and a use at home**. That is the heart of it: throwing something is spending it.

| Find | Out there | At home | Where |
|---|---|---|---|
| **Heartstone** | Nothing. It only takes up a place | Everything important: staff slots, pure forms, the way up the mountain, the hearth | Inside nests. One more by night in nests that hold someone |
| **Six materials** (marsh water, ash, glow resin, bitterroot, shade moss, stone dust) | Thrown: soak, burn, jolt, poison, freeze, or a heavy blow | The rest of every price | On the ground, each in its own land. Glow resin only by night |
| **Captive creatures** | Nothing. One takes two places | A new kind, unlocked for good. One you know already leaves 2 heartstones as thanks | Held above nests, new kinds first |
| **Morsels** | Eaten on the spot: food heals friends first, and what is left over levels them up | Nothing, levels last one trip | The ground, and what falls |
| **Berries** | Eaten on the spot: they feed your friends and mend you 5, or 8 with the Harvest sickle | Nothing | On bushes, everywhere |
| **Basket of food** | Thrown: everyone eats, near or far | Grown by a food field, 2 with every trip | At home |
| **Treasures**, 23 of them, each once | An effect that lasts, for the two or three that come along | They stand on the shelf beside the cottage | In golden chests, two in every kind of country, and one with each of the big foes |

| **Rare finds** (giant's moss, wyvern scale, old cog) | Nothing | One for the last step of each staff | Two with each big foe. Now and then in chests of the far wild |
| **Pages** | A recipe, known for good, also after a fall. Take no place | The same | See "Recipes" |

**The sack is small on purpose** (8 places, 12 at most). A full sack is a question: throw it, drop it (X), or go home.

## Recipes

Three finds make one stronger thing. `data/recipes.json` has all of them, `src/core/trip/brews.js` the rules.

- **Two kinds, and no more.** A *drink* works for 10 to 30 seconds, one at a time (Q drinks it at once). A *big throw* works once.
- **Pages** teach a recipe: about every second chest has one, golden ones and the hoards of big foes always. The first chest of all has one too. Farther out lie the
  stronger ones. A page is known for good, even after a fall: that trip was not for nothing.
- **Mixing** with Y, out of the sack, when nobody is after you. Three finds become one, so the sack gets emptier, and what it holds gets better.
- **The research station** at home mixes from the stores. It also tries any three finds together: they are used up, and maybe a recipe comes of it without its page.
- **The last step of each staff** needs its own page and one rare find. Golden chests out of the near country and big foes give the page of the staff you carry first.
- No recipe tells which statuses react with each other. That stays a discovery.

## What we are looking for

Treasures (`data/treasures.json`, `src/core/trip/treasures.js`). At the gate there are three things to set out for, the closest treasure first.
Each names a place, a sign shows the way, and most leave heartstones at home as a reward. Three things make staying out worth it:

- **Everything holds more** with every step of danger: 1, 2, then 4 heartstones more in each nest, chest and star.
- **Stars fall** once something stirs. They can be seen from far away, foes want them too, and they go out after a while. Late ones may hold a treasure.
- **Chests** stand at every landmark and in every ruin. Opening one takes a moment and is heard, unless you sneak.

A treasure takes no room, but it has to come home. After a fall it lies where it was.

## What is at risk

| | Home safe | Fell |
|---|---|---|
| What is in the sack, packed things and freed creatures too | Yours | **Lost** |
| Your friends | Safe | Safe |
| Staffs, evolutions, the hearth | Safe | Safe |
| The levels of this trip | Gone | Gone |

You lose the trip, never the collection. The creatures are what people grow fond of, so they are not at stake.

## What pushes you home

**Danger** rises with time, and jumps with every nest you break: *Quiet, Something stirs, They hunt you, The Gloom*.
Each stage sends more and tougher foes after you, and the sky shows it. Greed and safety pull against each other:
the best nests are the farthest from the gate. The land is the same on every trip, what lives there is not.

**The start is small, on purpose.** Around the gate at home there is one nest, a few berries, some food for your friends and two sorts of finds.
Nobody gets rich there: everything else has to be found. Until you have a second friend, that nest holds one.

**Farther is richer, and wilder.** What counts is how far you are from home, whichever gate you came out of (`tiers` in `data/lands.json`):

| How far out | | Foes | A nest holds | Danger grows |
|---|---|---|---|---|
| to 120 m | Near the gate | plain | 1 to 2 heartstones | as it does |
| from 120 m | Farther out | tougher | 1 more | a little faster |
| from 240 m | The far wild | twice as tough | 2 more | a third faster |
| from 420 m | The deep wild | three times | 3 more | much faster |

The finds of the first country are bitterroot and glow resin. Stone dust and shade moss come from woods, highlands and snow, marsh water from the rivers,
ash from burnt land far away. New friends wait farther out as well.

**Not knowing.** A trip starts without markers. A nest gets one when you come near enough to see it, or when you tag it
from **the drone** (R): eighty seconds of flying ahead, up to 240 metres out and faster with Shift, while you stand still, and foes do not wait. It also shows who a
nest holds, so you can choose the walk that is worth it.

**The map** (Tab) fills in where you walk and where the drone flies, and keeps it even if you fall: the country and its names, roads, towns,
landmarks, gates. What you have not seen is blank paper. Put **pins** on it: go here, danger, something good, look later. Out there a pin is a thin
light over the hills and a sign on the **compass** at the top. G sets one where you look, also from the drone. A place to go to is done with once
you are there, the other pins stay. At home the map hangs in the map room.

![The map after a long journey, a pin, and pins at night and on the compass](art/look/map.jpg)

**The land** lies in big regions: meadow, forest, autumn wood, highlands, snow, coast, desert, marsh, ash and the lost city, each a few hundred metres wide,
and each running slowly into the next. In most of them stands a town or an old ruin, and roads lead from one to another. In a **town you are safe**:
nobody hunts there, the fire mends you and your friends, and time runs slower. Some country is quiet, with small finds instead of nests.
The **lost city** lies next to home, on the warm side: streets, a raised road, buildings around yards, a square with a clock tower. Walls hide you there, so hunters lose you round a corner. The woods are thick, with clearings where the nests are.

![Eight of the regions, with towns, ruins and roads](art/look/land.jpg)

It goes up and down: hills, bare ridges, a river to follow. Uphill is slow, steep rock stops everyone, deep water slows you down.
On top of a high hill is a **lookout**: you see 150 metres around, and the nests in sight get their markers. Each kind of land has its own ground, trees and
finds, so you learn what to expect there. *Who* is about is new on every trip: a patrol, hunters, a sleeping brute, howlers, or a feast nobody guards.

![A river, the view from a peak, the river by night, and a throw that would hit two friends](art/look/hills.jpg)

**Lairs.** Here and there in the wild sleeps one of three big foes, and the first lair is on the map from the start. It is always at the same place and
back on every trip, and its hoard is the best one there is. Nobody has to fight it: walk past and it sleeps on, run far enough and it goes home.

![The three big foes](art/look/bigfoes.jpg)

**Getting about.** Everyone can jump and dodge. The staff adds one move, so choosing it is about more than its status:
oak rushes, the tide horn jumps a second time on water, the rod blinks past what is in the way, the sickle sails under a big leaf.
None of them hurts anything. Numbers: `walk` and `staffs` in `data/trip.json`.

**Three ways out.** The gate, always open and a long walk. An old gate, if you find one and hold your ground while it wakes:
from then on it is a way home. Or the far ring, deep in the wild, once the hearth has
woken it: twelve seconds of holding your ground, and everything nearby hears it.

**Starting gates.** At an old gate that is awake the player can build a start, at home from the gate screen or the map. From then on trips can begin there, in richer
and more dangerous country, with new land in reach. It costs heartstones and finds, more the farther out the gate is: something to save up for.

**Waking a way home.** Touch it, and it wakes by itself in about half a minute, faster beside it, as long as you stay about. But they hear it, and come in three waves to stand on it:
small ones slow it down, a wolf or a brute holds it until it is gone. You do not have to stand in the circle: fight around it, lead them off, or clear it. Once it is open it stays open, and you step in when you like.

## Day or night

| | Day | Night |
|---|---|---|
| Danger | Starts at nothing | Starts well on its way |
| Heartstones | As they come | One more in every nest that holds someone |
| Captives | Six kinds. Gnasher Grubs, Slick Beetles and Pebblebacks only now | Four kinds. Spark Moths only now |
| Finds | Everything but glow resin | Everything, and glow resin |

## Friends

- **One creature and one staff** is the usual way to go. Only the battle staff on its heavy path (the oak) leads more: a second friend at level 2, a third at level 3. They share the food, so everybody grows more slowly.
- **What it can do** comes by itself at level 1, 3 and 5. See "One creature, one staff" below.
- **Every creature has its own path.** It grows *or* splits, by itself, at each level. You never choose in a fight.
- **The level is the health.** One that grows shrinks a level when it is beaten down. One that splits loses a body. Nothing comes back by itself, so running away mends nothing: only food does, or a staff or friend that heals.
- **Out cold:** with no level left, a friend lies down until it has eaten enough, and starts again at level 1.
- **Two friends are for reactions.** One soaks, the other burns. What the pair cannot do, a throw can: that is why finds are thrown.
- **Everybody is good against somebody and bad against somebody else** (`matchups` in `data/trip.json`): half as much again, or not much more than half. The screen says
  so, over the foe, over the friend's picture and in the colour of the numbers. It also says who hurts a friend. What a *reaction* does stays a discovery.
- **Throws hit everybody:** foes, friends and you. A friend that carries the same thing itself does not mind it. The ring turns red and says who it would hit. Friends walk out of what burns.
- **Starting level:** training at the stables raises the level a creature begins a trip with, from 1 to 5. It costs heartstones and what that kind likes to eat.

## One creature, one staff

`data/builds.json` holds all names and numbers, `src/core/trip/abilities.js` plays them, `src/game/trip/buildsView.js` draws them. Why it is so: `COMBAT.md`.

| Creature | Role | Level 1 | Level 3 | Level 5 | Your turn |
|---|---|---|---|---|---|
| Ember Mite | Fighter, close | Sets foes on fire | Its fire jumps to the foe beside | Every foe that falls makes it faster | Leaps into the middle of them |
| Spark Moth | Fighter, far | Strikes from afar | The bolt jumps on | A huge bolt when left alone | A bolt for everybody near |
| Gnasher Grub | Fighter, slow | Many bites, all poison | The poison jumps on when one falls | Bites harder the more poison is in a foe | A pool of poison |
| Pebbleback | Protector | Foes go for it first | Takes less, gives part back | Heals with every foe around it | Everybody turns on it |
| Frost Snail | Holder | Slows all around it | Freezes one foe solid | A ring of ice around you | Freezes a whole group |
| Slick Beetle | Holder | Leaves oil, foes slide | Rams one far away | Drags a crowd into its oil | Pulls them into one puddle |
| Puddle Slug | Helper | Mends you | In its water you strike faster | A bubble takes the next hard blow | A wave that mends and throws back |
| Hum Bee | Caller | Two small bees, and they come back | A hive that sends out more | A foe stung often fights for you a while | A whole swarm for one foe |
| Fleet Fox | Finder | Shows finds, the drone flies longer | One more of what you pick up | Brings something from a nest that sleeps | Takes something off a foe |

**Four staffs, one for each way to fight** (`kinds` in `data/builds.json`). Each has two paths, open from level 2 on; at level 1 it is its first path. Changing the path is free, at the workbench or at the gate.
Level 3 splits each path once more. A step makes the whole staff better, so both paths. A save keeps `staffs` by path (both of a kind at the same level); saves with eight staffs are turned into this (`toKinds` in `camp.js`).

| Staff | First path | Second path |
|---|---|---|
| Battle staff (melee) | Heavy: the oak | Quick: the sickle |
| Bow staff (ranged) | Long shot: the sling | Fire: the torch |
| Wind staff (movement) | Lightning: the rod | Shadow: the veil |
| Spell staff (casting) | Tide: the horn | Echo: the bell |

What each path does out there:

| Path | Strike | At once | Level 2 | Level 3: one of two |
|---|---|---|---|---|
| Oak | Wide and heavy | Stand here | A second friend | A third friend, no choice |
| Tide horn | A splash that mends | Big wave | Wash | Wider, or the wave comes back sooner |
| Storm rod | One bolt from afar | Mark | Thunder | Bolts that jump, or one that hits much harder |
| Harvest sickle | Quick cuts that pass on what is on a foe. Berries mend you more | From behind | Breath of wind | Longer blade, or From behind is ready again |
| Torch | A burst of flame, close. What it fells mends you a little | Line of fire | Stoke: what burns, burns hotter | A longer flame, or fire that stays |
| Sling | A stone that carries what you threw last | Double throw | Bait | A big stone, or both abilities sooner |
| Bell | A ring that leaves on them what your friend does | Shield for your friend | No fear | A wider ring, or Your turn comes back sooner |
| Veil | A short stab, deep in prey | Hide | Smoke | Hidden longer, or wider smoke |

**Energy:** the thin bar under a friend's health has one piece for each ability that has to recharge. Blue goes off by itself, gold is Your turn. It shows time, nothing costs anything.

**Keys:** 1 To me, 2 Get it, 3 Your turn, 4 and 5 the staff. `node tools/pairs.js` plays every creature with every staff.

## Combat mode

Press **B** once the bar is full, and the staff fights in a way of its own for about 25 seconds (`COMBAT.md`, section 13). The bar begins empty on every trip. It fills
with harm, healing and what the staff and the friend can do, so it is usually ready after about a minute, and twice on a trip. It stays full for as long as you like: save
it for a nest, the hunters or a big foe. The sack, the friend and its orders go on as before.

## Going quietly

C sneaks (`sneak` in `data/trip.json`, rules in `src/core/trip/sneak.js`). Foes notice you much later, later still from behind and in tall grass. The lines on the ground show how far each one sees. Friends do as you do.
A nest sleeps until somebody notices you. Up close, E takes one thing from it without a fight: whoever it holds, or a heartstone. A moment later everybody around it is after you.
Going unnoticed slows the danger down, and hunters who come look around and leave. Berries, new places and robbed nests feed your friends, so a trip without a fight works. The fox (`fetch`, `dig`, `thief` in `abilities.js`) does the collecting.

## Seeing what happens in a fight

The ground shows the reach of the staff, gold rings show whom a strike would hit (`F.wouldHit`). Large white numbers are yours, small coloured ones a friend's (`by` in the event `hit`). `meHurt` tells the screen that the player was hurt, how much and from where (`ui/hurtView.js`).

## Evolution

**In short:** bring finds home, show them to a friend at the changing stones, pack what it learned, and out on the trip it changes into it.

![The map at the changing stones](art/look/mountain-map.jpg)

**The map.** Every kind has 84 evolutions, on a mountain of seven floors. The three corners on the ground are its **pures**: the plain creature
and two bought with heartstones, once it has reached level 3. All the others have to be discovered. They are the same for every player, so a find can be told and repeated.

- **Show it a find:** three tries. It learns nothing, or it lands on a field nearby, mostly towards what the find is made of. It keeps everything it knew.
- **A field mixes the pures:** health, strength and speed, and their tricks. From a third of a pure the trick is there, but weaker. From two thirds it is whole.
- **It stays who it is.** Role, abilities and special thing are kept. But each bought pure changes one of them, and so does everything with a third of it: a Furnace Mite's Fire leap
  leaves the ground burning, a Honey Queen calls four little bees instead of three. The cards say which one, in green.
- **Luck of its own:** some fields are a bit worse than expected, some far better, and **one on each floor is the best of all three**. A field beside that one glimmers.
- **Every floor is harder to reach and stronger.** The way up is a heartstone, or a very lucky try:

| Floor | Heartstones a time | A try works | Strength | More |
|---|---|---|---|---|
| Ground | finds only | 70% | x1.04 | 28 fields |
| 1 | 1 | 72% | x1.08 | 21 |
| 2 | 2 | 55% | x1.13 | 15. A trick borrowed from another kind, weaker |
| 3 | 3 | 40% | x1.18 | 10 |
| 4 | 4 | 36% | x1.24 | 6. The borrowed trick is whole |
| 5 | 5 | 30% | x1.31 | 3 |
| Peak | 6 | 20% | x1.42 | 1: the best there is |

![Seven shapes of each of the nine friends](art/look/mountain-looks.jpg)

*Left to right: the three pures, then the ground, floor 2, floor 4 and the peak. The coat shows the mix of pures, and gems, rings and a star show how high it is. The last row is the fox again, by night.*

**The pack.** Ten cards, at most three of the same. Plain ones fill the rest, and only heal. **Levels take turns:** at 1, 3 and 5 a friend learns an ability by itself, at 2, 4 and 6 it draws three cards, at least one of them an evolution that suits it, and you take one with **T**.
It becomes that evolution. The same again makes it a little stronger, a different one changes it. At home everybody is plain again. The row of seven levels on the cards, in the pack and at the stables shows what comes when.

**Finding it:** the stones glow, an arrow stands over them when there is something to show, and after a trip "Show Ember Mite the stone dust" comes first until something was learned. The gate shows the pack beside who comes along.

![Three cards, out on a trip](art/look/mountain-choose.jpg)

Numbers: `data/mountain.json`. Rules: `src/core/trip/mountain.js` (the map), `camp.js` (what is known, the pack), `friends.js` (the cards out there), what each pure changes: `twist` in `data/trip.json`. One switch turns it all off: `evolution` in `data/trip.json`.

## Home

| Place | For |
|---|---|
| The yard | The kinds you have unlocked roam it, one of each. There is no stock: any of them can go on any trip |
| Stables | One stall for each kind, 2 at first and 7 in the end. Training is here too |
| Holding pen | Where a new kind waits without a stall. It can go on one trip, and again once it has a stall |
| Changing stones | Show a creature what you found, and pack the cards for the next trip |
| Workbench | Staffs, friend slots, a wider sack |
| Hearth | The long goal: five levels, each a lasting help |
| Gate | Pack, choose day or night, go |
| The land around | Five pieces, cleared with materials in any order. Each has three lots |
| Buildings | Useful: food field, map room, research station, resting place. For creatures: lily pond, climbing rock, sand bath. Pretty, anywhere: lamps, flowers, stepping stones |

**The hearth helps you, buildings help your friends.** Each kind loves some of them, goes there, and gets a little health or faster learning from it, with a limit (`data/buildings.json`).

**Why it all matters, in a sentence:** the hearth keeps the Gloom off the yard, and it burns what only the wild has.

## Ideas for later (not built)

- **Requests:** a creature in the stables asks for something from one land. A reason to go somewhere particular.
- **Weather and omens:** the gate shows what is unusual today, such as a marsh in flood or a nest with two captives.
- **A deep nest** that only opens in the Gloom, for those who stay too long on purpose.
- **Lost sacks:** the one you dropped lies where you fell, for one trip.

## Foes with moves

Every attack has three parts: a **warning** on the ground, the **strike**, and a **rest** in which the foe is open. Getting out of the way is the player's part,
striking is mostly the friends' part. So: call them back or away while it winds up, send them in while it rests.

| Small | What to watch |
|---|---|
| Dusk wolf | Circles you with its pack, and they leap in turns |
| Ooze | Flops onto its mark, and splits in two |
| Flitter | Swoops along a line, at night, several at once |
| Web spinner | Throws webs that slow you and your friends |
| Burrower | Goes under, comes up beneath somebody |
| Snap chest | Looks like a chest. Its prize is real |
| Watcher | Stands still and shoots a ray along a line |

**Some guard themselves** (brute, ooze, burrower, watcher): a shield by the name, and little gets through. After a blow, or when you dodge it cleanly, the name turns gold: now send them in.
**Heavy blows** throw friends about, and they do not see them coming. *To me* lights up when one is on its way.

**They work together:** hunters come from two sides, wolves pick whoever is alone, spitters aim at a crowd, and a howler makes the small ones in its circle bold. Who falls first is your choice.

**You can get away.** Whoever lives somewhere turns back a good way from home, and hunters lose your trail if you keep your distance for a few seconds. They mend meanwhile, but so can your friends.

| Big | Its attacks |
|---|---|
| Stone giant | Slam, sweep, a wave to jump over, thrown rocks, a charge |
| Ash wyvern | Bite, tail, a cone of fire, a dive from the air, a rain of fire |
| Old guardian | Fist, stomp to jump over, a ray that turns, a volley, a charge |

**Its hide** turns most of every hit away while it is on guard. It is open while it rests after a blow, and when it is down. The bar at the top says which.
Get out of the way at the last moment, with a dodge, a move of the staff or a jump, and it stays open longer.

**Friends do not see its blows coming.** Whoever is hit goes flying. So the calls matter: *To me* takes them out of a blow, *Spread out* suits what comes from
afar, *Get it* is for when it is open. Those who fight from a distance need calling back less. If too many crowd around it, it shakes them all off.

A big foe has a second bar: how shaken it is. Hits fill it, and so does a dodge at the last moment, or a charge into something solid. When it is full, the foe **falls over** for a few seconds and
takes a good deal more damage. Food falls off it too: that is the time to patch everybody up. The more friends come along, and the more grown they are, the tougher it is. At half its health it gets angry, faster, and adds something new.

Kinds of move: `circle`, `ring`, `cone`, `lane`, `beam`, `dash`, `leap`, `lobs`, `burrow`, `summon`, `roar`. Try the big ones in the debug panel, "Test area".

## Adding things

- **A foe with moves:** one entry in `foes` in `data/modes.json`, see `CREATURES.md`. `node tools/page.js only=attacks` plays every attack of every foe.

- **A find:** one line in `materials.json` and one in `throws`. Give it both uses, or it does not belong.
- **A pure:** one line in `forms`, a `wears` from `src/game/creatures/forms.js`, one of the knacks in `src/core/trip/friends.js`, and its corner in `kinds` in `data/mountain.json`. Everything between the corners follows by itself.
- **A site:** one line in `sites`: where, how tough, who guards, who is held by day and by night.
- **A landmark, a town or a small find:** one entry in `marks`, `towns` or `nooks` in `data/towns.json`: pieces of the nature library, the kinds of country it stands `in`, who guards it. Then `node tools/towns.js` works out what blocks the way.
- **A kind of country:** one entry in `biomes` and its place in `regions.table` in `data/lands.json`, how high it is in `relief.js`, how it looks in `src/game/wild/country.js`.
- Check with `node tools/trip.js games=4 trips=4 nests=3`. Two nests should be safe, four a gamble, and careless play worse than careful.

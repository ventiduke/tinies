# Playing together

Up to four players share one wild, each at their own screen. It is the same trip as alone: the same land, foes, nests, finds and clock, only with others in it.

## How to play

1. At the gate or in the cottage: **Play together**, then **Make a party**. You get a code of five letters, and a link to send.
2. The others open the link, or type the code under **Come to a party**.
3. Whoever sets out through the gate takes everybody along who is at home. Who comes later, or fell, can go to the others while they are out.

**Shared:** the land of whoever made the party, foes, nests, what lies about, chests, gates that wake, the clock and the danger.
**Your own:** your robot, staff, friends, sack, treasures, map and home. What you bring home is yours. In somebody else's land your own map stays as it was.

- What one picks up is gone for the others. A freed creature goes with whoever takes it. A chest is for whoever opens it.
- A menu does not stop the wild, and nothing slows down for a big moment.
- When one falls or goes home, the others stay out. When all of them have left, that wild is over.
- If whoever made the party closes the page, the others come home safe with everything in the sack.

## How it works

There is **no server of ours and no account**. The game of whoever made the party also runs the shared world, on a thread of its own
(`src/net/worldWorker.js`), so it goes on when their tab is behind another. The browsers talk straight to each other (WebRTC). To find each other they need a small public
meeting point, the one of PeerJS (`0.peerjs.com`). It sees the code and the network addresses, and nothing of the game. Where two networks do not let browsers talk
straight to each other, the relay of PeerJS passes the (encrypted) messages on.
Nothing of this is loaded or contacted until somebody makes or enters a party. As with any such connection, the computers of a party learn each other's network address: give the code to people you know.

| Part | What it does |
|---|---|
| `src/core/party/shared.js` | The world: a trip without a player of its own. Foes, nests, finds, chests, clock. It knows nothing of who runs it, so a server could |
| `src/core/party/guest.js` | One player's side. Player, friends, sack, staff and drone are played here as always, the rest is mirrored |
| `src/net/party.js` | Who is in the party, and who is out |
| `src/net/world.js`, `worldWorker.js` | Runs the world, on a thread or in the page |
| `src/net/lines.js` | The three ways to talk: browser to browser, two tabs, inside a test |
| `src/ui/partyView.js`, `src/game/trip/matesView.js` | The panel, and how the others are drawn |
| `data/party.json` | Every number: how many players, how often something is sent, colours, how long somebody may be silent |

**Who decides what.** The world decides about foes: their health, where they are, whom they go for. Each player's game decides about that player and their friends: whether a dodge
worked, who is hurt, what is in the sack. So your own play never waits for the net. A foe you hit shows it at once, and falls when the world says so.

**What is sent.** 15 times a second, about 10 to 25 KB a second for each player.

- From the world: `{ t: 'snap' }` with what changed in each list (`foes`, `finds`, `food`, `zones`, `sites`, `gates`, `chests`: `set` and `gone`), the clock, the others (`mates`), what happened
  (`ev`), and what hits this player (`harm`, `own`).
- From a player: `s` where they and their friends are, `do` what they did to the world (`hurt`, `touch`, `nudge`, `patch`, `take`, `open`, `wake` and so on, see `DO` in `shared.js`), `ev`
  what the others should see.

**A new rule on trips** works for a party by itself if it changes foes through the functions of the field (`hurtFoe`, `touch`, `addPatch` ...) or directly (`stun`, `status`, `vel`, `taunt`: `compare`
in `guest.js` finds that). Something new that lies in the world needs a list in `shared.js` and in `guest.js`. If the messages change, raise `version` in `data/party.json`: then an old page
and a new one tell the players to load again instead of going wrong.

## Another meeting point, or a server

`broker` in `data/party.json` is empty: the public PeerJS one. It is free and promises nothing. An own one is the npm package `peer`, a tiny program on any small server:
`{ "host": "meet.example.org", "port": 443, "path": "/", "secure": true }`. Relays of one's own go in `"config": { "iceServers": [...] }`.

Firebase would do as a meeting point too: a new kind of line in `lines.js` with the same two functions, `room` and `enter`. It would not run the world. Worlds that go on while
nobody of the party is there, parties with strangers, or protection against cheating need a server that runs `shared.js`. Nothing in it would have to change.

## Trying it

- Alone: open https://ventiduke.github.io/tinies/?party=tabs in two tabs of the same browser, side by side. They talk without the net. Both use the same save.
- `node tools/party.js games=3 players=2 nests=2 delay=0.08`: scripted players on a shared trip, with a delay like over the net.
- `node tools/page.js only=party`: two real pages. `tests/party.test.js`: the rules of all this.

## Not there yet

- Balance: foes grow a little with the number of friends that are out, as they do alone. No more than that.
- Reviving somebody who fell, trading, pointing at things, talking, visiting each other's home.
- If the player who made the party leaves, nobody takes over.
- Nothing keeps a player from cheating: a party is for friends.

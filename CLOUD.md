# Working on Tinies from a cloud session

For an agent in a cloud session (claude.ai/code, the phone app, or "Cloud" in the desktop app): a fresh
Linux computer with a copy of this repo and nothing else. `CLAUDE.md` holds the rules and says where things
are. This page only says what is different here. `CLAUDE_CODE_REMOTE` is `true` in a cloud session.

## What fits here

| Task | Here? | How to check it |
|---|---|---|
| Balance: numbers in `data/*.json` | **Yes** | `npm test`, `node tools/balance.js` before and after |
| Rules and frameworks in `src/core/` | **Yes** | The same, with new tests |
| Menus, HUD, controls, saving | **Yes** | `node tools/page.js shots/`, and look at the pictures |
| Tests, tools, documents | **Yes** | `npm test` |
| Fixing errors | **Yes** | First a test that fails, then the fix |
| How things look: creatures, forms, scenery, light, effects, icons | **Yes**, if made in code | Before-and-after pictures: "Changing how it looks" below |
| Movement and quick effects | With care | Several pictures in a row. Ask the designer to look at it moving |
| Speed (frame time) | No | There is no graphics card. Count draw calls and triangles instead: `node tools/shots.js shots/ cost` |
| Blender, Tripo, Gemini: new models and painted textures | No | The programs, accounts and key are on the designer's computer. Never ask for a key in chat. A finished `.glb` that is already in the repo can be put in the game: `ASSETS.md` |
| "Does it feel good?" | No | Say what to try, and ask |

If half of a task does not fit, do the half that does and say plainly what is left.

## Start

Nothing to install for the rules and the numbers. Node 22 is there.

```
git switch -c short-name-of-the-change origin/main
npm test
```

If the session already gave you a branch of its own, stay on it.

For anything on the page, once in a session (it goes outside the repo, and the Chrome is already there):

```
npm install --prefix ~/.tinies-tools playwright-core@1.66.1
node tools/page.js shots/
```

`page.js` starts its own server, plays through home, a trip, saving and the test area, and ends with exit
code 1 if something broke. It takes 2 to 4 minutes without a graphics card, longer than a command normally may:
give it a 10 minute limit, or run one part at a time: `only=trips`, `area`, `home`, `camera` or `saves`.
Never commit `shots/`.

## Changing the balance

1. Run `node tools/balance.js games=8` **before** you change anything, and keep the table.
   That takes about 3 minutes on a cloud computer, so give it a longer limit too.
2. Change one thing, in `data/`. Numbers do not belong in the code.
3. Run it again. Few games are noisy: a trip or two out of 24 means nothing. Use `games=16` for a close call.
4. A `?` in front of a line means it is not what the game is meant to be. Explain it or fix it.
5. Put both tables in the pull request, and a line in `DECISIONS.md`.

The scripted player shows whether something is possible and what it costs. It does not show whether it is fun.
`node tools/trip.js log=1 games=1` prints one trip after another, `tools/modes.js` does the test modes.

## Changing how it looks

Read `LOOK.md` first: its numbered checks are what a picture is judged by. Nearly everything is made in code:

| To change | Look in |
|---|---|
| A creature | `src/game/creatures/`, one file each, built from `parts.js`. The four with a model are in `assets/models/` |
| What an evolution wears | `src/game/creatures/forms.js`. In between the pures it is mixed by itself |
| Plants, ground, sky and light | `src/game/scenery/`. More to choose from in the nature library: `NATURE.md` |
| Buildings, creatures, monsters, robots | Ready ones: `NATURE.md` and `CREATURES.md` |
| The wild and its landmarks | `src/game/wild/` |
| Home | `src/game/yardScene.js`, `src/game/yard/` |
| Effects | `src/game/effects/`. Realistic, not low-poly. 125 ready ones: `EFFECTS.md` |
| Icons and menus | `src/ui/icons.js`, `styles/menus.css` |

1. **Take the "before" pictures first,** from `main`:

   ```
   git worktree add ../before origin/main
   node tools/serve.js 8090 ../before &
   node tools/serve.js 8080 &
   node tools/shots.js shots/before url=http://localhost:8090/ only=home,day,night
   ```

   Groups: `home`, `day`, `night`, `fight`, `effects`, `player`, `creatures`, `forms` (evolutions), `drone`. Take the ones your change can touch.
   Always `day` **and** `night` for anything in the wild, and `home` too for creatures.
2. **Make the change.** Drawing only: sizes, positions and hit areas come from the data. Seeded randomness,
   never `Math.random()`. Something that is not in any fixed picture needs a line of its own in `tools/shots.js`.
3. **Take the "after" pictures:** `node tools/shots.js shots/after against=shots/before only=home,day,night`.
   `compare-day.jpg` and the others show both side by side. **Open them and look.** Then fix the worst thing, and look
   again. After about five rounds, or two without progress, stop or try another way.
4. **Check that it can still be read:** friend from foe, each status, the five terrains, the landing ring.
5. **Count the cost:** `node tools/shots.js shots/ cost`, for `main` too (`url=http://localhost:8090/`).

| Limit | |
|---|---|
| Draw calls in one view | 200 |
| Triangles | No more than a tenth above `main` without a good reason |
| One creature | 3,000 triangles, and close to one draw call |
| First load | 8 MB, about 3 now |

Repeated things are instanced, particles are pooled, and there is one light with shadows. For a new kind of
effect, or anything see-through that fills much of the screen, say in the pull request that the speed was not
measured: counting does not show that cost.

**Show the pictures** in your answer, and in the pull request. GitHub cannot take a picture through `gh api`, so they go on
a branch of their own that is never merged:

```
mkdir ../pics && cp shots/after/compare-*.jpg ../pics/ && cd ../pics
git init -q -b pictures/NAME && git add . && git commit -qm "Pictures for NAME"
git push -q "$(git -C "$OLDPWD" remote get-url origin)" HEAD && cd "$OLDPWD"
```

In the pull request: `![day](https://raw.githubusercontent.com/ventiduke/tinies/pictures/NAME/compare-day.jpg)`

## Sending it

**A merge into `main` is a release.** Players see it a minute later. Never push to `main` directly, and nothing
here would stop you.

`gh pr` and `gh issue` do not work in a cloud session. `gh api` does:

```
git push -u origin HEAD
gh api repos/ventiduke/tinies/pulls -f title="..." -f head="$(git branch --show-current)" -f base=main -F body=@body.md --jq '.number, .html_url'
gh api repos/ventiduke/tinies/commits/$(git rev-parse HEAD)/check-runs --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'
```

Keep `body.md` out of the commit. If that is refused too, push the branch and say so: the designer can press
"Create PR" in the session.

**Merge it yourself** when all of this is true. The game is a prototype: the designer does not want to be waited
for, and looks at the live game instead. Otherwise leave it open and say what you need.

- The designer asked for this change. An idea of your own is a suggestion, not a release.
- On the last commit, `test` and the four `page (...)` checks say `success`. (One more `page` that says `skipped` is normal.)
- If it changes how something looks, you have looked at the before-and-after pictures yourself, and they are in the pull request.
- Saves still load, if you touched `camp.js` or what is saved (`node tools/page.js only=saves`).

```
gh api -X PUT repos/ventiduke/tinies/pulls/NUMBER/merge -f merge_method=merge --jq .merged
gh api "repos/ventiduke/tinies/actions/runs?branch=main&per_page=4" --jq '.workflow_runs[] | [.name, .head_sha[0:7], .status, .conclusion] | @tsv'
```

The second line shows whether `pages build and deployment` is done. The live page itself, `ventiduke.github.io`, is
usually out of reach from here: then say that it was published but not looked at.

**Undoing a release.** Take back the whole merge, on a branch, and send it like any other change:

```
git fetch && git switch -c undo-NUMBER origin/main
git revert -m 1 --no-edit MERGE_COMMIT
```

Never move `main` back or push over it by force: other sessions build on it. Saves stay in the players' browsers, so an
older version must still be able to read them.

## How the designer likes it

- Plain, short words, and a picture when something can be seen. Lead with what changed in the game.
- Decide small things yourself and say what you chose. Ask only what changes the direction.
- Give the plain link, https://ventiduke.github.io/tinies/, never one with `cam`, `look` or `freeze`.
- End with one or two things to try while playing.
- What to build next is in `NEXT.md`, cut into steps. Take one step, not a whole chapter.
- What waits for the designer is in `DECISIONS.md`, "Open questions". Do not decide those.

## Do not lose work

The computer pauses when nothing happens and can be thrown away. **Push what you have before you stop**, even
half done, on your branch. What the next session must know goes into the repo (`DECISIONS.md`, `TRIP.md`) or the
pull request: notes kept outside the repo do not reach it.

Other sessions may work at the same time, here or on the designer's computer. Before you begin, and again before
you merge, run `git fetch` and look at the open pull requests:
`gh api repos/ventiduke/tinies/pulls --jq '.[] | [.number, .title] | @tsv'`

## For the designer: starting one

1. Open https://claude.ai/code (or the Claude app on a phone, or the desktop app with "Cloud") and choose `ventiduke/tinies`.
2. Say what you want, for example: "Read CLOUD.md. Night trips are too hard: aim for coming home from all five nests about half the time."
3. Optional, so that it can look at the live page too: open the environment's settings, "Network access", and add
   `ventiduke.github.io` under "Allowed domains".

**To undo a release without a session:** open the merged pull request on GitHub, press "Revert", and merge the pull
request it makes. The live game is back a minute or two later.

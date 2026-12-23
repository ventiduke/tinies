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
| Small changes to how things look | With care | Pictures are right here, but slow. Leave the pull request open, with pictures |
| Speed (frame time) | No | There is no graphics card. Ask for it to be measured on the designer's computer |
| Blender, Tripo, Gemini, new models or textures | No | The programs, accounts and key are on the designer's computer. Never ask for a key in chat |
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
`node tools/shots.js shots/ only=day,night` makes the fixed pictures. Never commit `shots/`.

## Changing the balance

1. Run `node tools/balance.js games=8` **before** you change anything, and keep the table.
   That takes about 3 minutes on a cloud computer, so give it a longer limit too.
2. Change one thing, in `data/`. Numbers do not belong in the code.
3. Run it again. Few games are noisy: a trip or two out of 24 means nothing. Use `games=16` for a close call.
4. A `?` in front of a line means it is not what the game is meant to be. Explain it or fix it.
5. Put both tables in the pull request, and a line in `DECISIONS.md`.

The scripted player shows whether something is possible and what it costs. It does not show whether it is fun.
`node tools/trip.js log=1 games=1` prints one trip after another, `tools/modes.js` does the test modes.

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

**Merge it yourself** when all of this is true. Otherwise leave it open and say what you need.

- The designer asked for this change. An idea of your own is a suggestion, not a release.
- On the last commit, `test` and the four `page (...)` checks say `success`. (One more `page` that says `skipped` is normal.)
- It is numbers, rules, tools, tests, documents or a fix, not a new look.
- Saves still load, if you touched `camp.js` or what is saved (`node tools/page.js only=saves`).

```
gh api -X PUT repos/ventiduke/tinies/pulls/NUMBER/merge -f merge_method=merge --jq .merged
gh api "repos/ventiduke/tinies/actions/runs?branch=main&per_page=4" --jq '.workflow_runs[] | [.name, .head_sha[0:7], .status, .conclusion] | @tsv'
```

The second line shows whether `pages build and deployment` is done. The live page itself, `ventiduke.github.io`, is
usually out of reach from here: then say that it was published but not looked at.

## How the designer likes it

- Plain, short words, and a picture when something can be seen. Lead with what changed in the game.
- Decide small things yourself and say what you chose. Ask only what changes the direction.
- Give the plain link, https://ventiduke.github.io/tinies/, never one with `cam`, `look` or `freeze`.
- End with one or two things to try while playing.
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

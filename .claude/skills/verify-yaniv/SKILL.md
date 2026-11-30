---
name: verify-yaniv
description: Drive the real Yaniv browser client against an isolated in-memory server, the way a player does, and capture proof (screenshots, page text, server log). Use after changing anything a player sees or does (main menu, lobby, table, turns, Yaniv/Assaf, scorecard, reconnect, leaving), or when asked to show a change working in the app, not only in tests.
---

# verify-yaniv

Proves a change in the real app: the built React client, served by the real server on
its own port, driven through headless Chrome, one Chrome per player. Tests cover the engine
and the session core. This skill covers what the player sees.

All commands run from the checkout this skill lives in (a worktree serves its own code).
`S=.claude/skills/verify-yaniv/scripts` below.

## Launch

```sh
$S/launch.sh            # port 3100; or: $S/launch.sh 3200
```

It runs `npm run build` (the client into `client/dist`), then starts
`node server/src/index.ts --memory` with `PORT` set. That is `npm run serve:memory`, run
directly so the recorded pid is the server's own. The one server serves the client and the
socket on one origin, as production does (`docs/adr/0003`). No database and no Vite.
**Ready** means `ready: http://localhost:3100` is printed: the log said
`Yaniv server listening` and the process is still up. A fresh server is empty: no rooms, no
accounts.

It refuses a port that something else holds. **Never use 3000**, the developer's own
`serve:memory`. For a second instance, use another port and export `YANIV_VERIFY_PORT` to
match before using `browser.mjs`.

Needs: `npm install` done in this checkout, Google Chrome at
`/Applications/Google Chrome.app` (or `CHROME=/path/to/chrome`), Node 24.

## Doctor

```sh
$S/doctor.sh            # read-only
```

It checks that the pid is alive, the port is held by that pid, the memory store is in use,
`GET /` serves the built client, the socket.io handshake answers, and the client was built
from HEAD with no source edits since. Run it first, and again whenever anything looks off.
`FAIL client is stale` means: cleanup, then launch again. A stale build proves nothing about
your change.

## Drive

`$S/browser.mjs` drives one headless Chrome per **player name**. Each has its own
throwaway profile, so each has its own `localStorage` and so its own seat and session token.
That makes two players in two contexts two real players. The window is phone-sized
(430×932), because the app is built for phones. The usual loop is: act, `snapshot`, decide.

```sh
B=$S/browser.mjs
$B open ada                          # Chrome for 'ada' on http://localhost:3100
$B snapshot ada                      # dialogs, h1/h2, status/alert lines, groups, labelled lists, every button (+disabled/pressed) and field
$B fill ada "Your name" Ada
$B click ada "Create a room"
$B wait ada Start                    # case-insensitive, over visible text and control names
$B wait ada "Ada is playing" --or "called Yaniv"   # whichever comes first; prints which
$B click ada 1 --in Bots             # chips repeat across groups: scope them
$B click ada Start
$B click ada "9 of spades"           # a card in hand: select it
$B click-prefix ada "Draw from the deck"   # the deck's name carries the count
$B wait-enabled ada "Deal next round" 15000
$B text ada                          # visible text; CSS upper-cases some labels
$B eval ada 'document.querySelector(".code__value").textContent'   # the room code
$B screenshot ada "$EVIDENCE/after-turn.png"
$B reload ada
$B close ada
```

The handles are accessible names, taken from the client's own markup:

| Screen | Handles |
|---|---|
| Main menu | fields `Your name`, `Room code`; buttons `Create a room`, `Join`; `Sign in with Google` is an iframe and not drivable here |
| Lobby | `Start` (host only), `Leave`, `Remove <name>` (host, others' rows); groups `Hand size` (5/6/7), `Yaniv at` (3/5/7/11), `Bots` (0..free seats); field `Match ends at` (commit with `fill ... --commit`); guest sees the text `The host sets these.`; the code is `.code__value` |
| Table, playing | status line (`<name> is playing`, a bot's name ending `(bot)`); hand cards `<rank> of <suit>` with `pressed` when selected (`ace`/`jack`/`queen`/`king` spelled out, `joker`); `Draw from the deck, N cards left`; `Take the <card>`; `Slap down the card you just drew`; `Yaniv!`; `Scorecard`; `Show the round's moves`; `Room settings`; `Leave the match` → dialog `Leave the match?` with `Stay`/`Leave` |
| Table, scored | status `<name> called Yaniv` (and the Assaf); `Deal next round` (briefly held disabled after scoring) or `Waiting for the next round.` |
| Match over | h1 headline, `Final standings`, `Play again`, `Leave` |
| Refusals | an `alert` toast, `Dismiss` closes it |

A second human: `$B open bob`, then join with the code. A bot is a lobby setting. Use bots
for anything a second human does not change.

For a terminal player, the CLI harness is a real socket client too:
`npm run play --workspace=@yaniv/server -- --name Cy --url http://localhost:3100 --join <code>`.
It is interactive, so run it in tmux if you need it.

## Evidence

Put proof under `EVIDENCE=${TMPDIR:-/tmp}/yaniv-verify/evidence/<run-id>/`, which launch prints
and cleanup never touches. For each claim keep:

- a `snapshot` (or `text`) **before and after** the action, saved with `> file.txt`, and a
  `screenshot` of the after state. One final screen is not proof of the action.
- the second view of the effect: the other player's page shows it (Bob sees Ada's discard,
  the lobby roster changes on both), or a reload still shows it (the seat resumed).
- the server log (`$TMPDIR/yaniv-verify/run-<port>/server.log`, copied out before cleanup)
  when the claim is about the server: it should be free of stack traces.

Standards: drive the user path only, through clicks and fields. No `eval` that changes state,
no socket emits by hand, no test-only hooks. `eval` is for reading (the room code, the hand
list). Name the feature and entry point each artifact proves, from `features/`.

## Cleanup

```sh
$S/cleanup.sh           # same port argument as launch
```

It stops every Chrome `browser.mjs` started on that port (by recorded pid, each its own
process group), then the server (by recorded pid), and removes the run dir. It never kills by
name and never removes the evidence dir. Run it after every attempt, failed ones included.
Rebuilt `client/dist` stays: it is ignored build output.

## Feature map

`features/README.md` is the index. Each feature file pairs a user action with a command
and an observable result. A proof covers the feature's entry points as listed. If a journey
can't be done from the seed state, it fails and the reason goes in that file's Gotchas.
Never weaken the journey. Keep the map honest as the app changes (`/pstack:maintain-verification-skill`).

## Gotchas that waste a run

- **The shared `chrome-devtools` MCP is not used here.** It is configured without
  `--isolated`, so a headless Chrome left from another session holds its profile and every
  `new_page` fails ("The browser is already running"). `browser.mjs` gives each player a
  fresh profile and avoids that.
- **Google sign-in only works on origins Google lists** (`localhost:5173`, `localhost:3000`,
  production). On 3100 the button refuses, so this skill proves the **guest** path.
  Proving account features needs the developer's own server on 3000 and a human to sign in.
- **Shuffles are not seeded over the socket.** Hands differ every run, so read the hand with
  `snapshot` and decide. Never script fixed card names.
- `wait ... "Room code"` matches the main menu's field label too. Wait for `Start` (host) or
  `The host sets these` (guest) to know you are in the lobby.
- Leaving to the menu clears `Your name`, and `Create a room` with no name gives the toast
  `Enter a name of 1-20 letters, digits and single spaces...`. Fill it again.

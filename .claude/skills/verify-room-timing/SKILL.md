---
name: verify-room-timing
description: TLA+ model check of one Yaniv room over time. It covers the bot-turn, auto-deal and sweep timers racing players' moves, leaves, disconnects and resumes, in every order. Run it after changing server/src/rooms.ts, botTurns.ts, autoDeal.ts, roomSweep.ts, roomTimers.ts, or the attendance and leave handlers in socketServer.ts.
---

# verify-room-timing

**The promise:** however players' socket events and the room's timers interleave, the
following all hold:

- A bot whose turn it is always gets to play.
- A round only bots are left playing, watched by somebody, always gets dealt on.
- A room nobody is connected to is always on its way out.
- A room somebody is connected to is never swept.
- Nothing scheduled outlives its room.

**The harm if broken:** a table freezes with no way to unstick it, a watcher's match never
continues, a room with nobody in it runs bots forever, or a player's game is deleted from
under them. Each of these needs a particular order of events that tests rarely produce.
`rooms.test.ts` drives the orders someone thought of. This check tries every order.

## Run it

```sh
.claude/skills/verify-room-timing/check.sh                 # every *.cfg here, ~10 s
.claude/skills/verify-room-timing/check.sh ThreeHumans.cfg # one seating
```

It needs Java 11+ and TLA+'s `tla2tools.jar` 1.7.4. The script uses a `java` on `PATH` if it
is new enough. Otherwise, the first run downloads a pinned Temurin 21 JRE (Intel macOS build)
and the jar into `~/.cache/yaniv-verify/`, checks their sha256 and reuses them afterwards.
Nothing is installed system-wide. On another platform, put a Java 11+ on `PATH`.
Homebrew's `openjdk@21` does not install on this Intel Mac on macOS 26, which is why the JRE
is a cached tarball instead.

A pass prints `Model checking completed. No error has been found.` for each config. A failure
prints `Error: Invariant <Name> is violated.` and the trace: numbered states, each named by
the action that produced it.

**Read every result, pass or fail, with the `/pstack:statechart` skill.** A violation then
comes back as its shortest path in plain words, and a pass as a chart of how a room moves
between states.

## The model, and what each part stands for

`RoomTiming.tla` is one room. Node runs one handler or one timer callback at a time, to
completion, so each action below is atomic exactly as the code is.

| Action | Code it mirrors |
|---|---|
| `Start`, `HumanMove`, `HumanDeal`, `PlayAgain`, `Kick` | a socket handler → `Rooms.apply`/`kick` → the transition → `afterNewPosition` (publish, then `runBotTurns`) |
| `Leave` | `Rooms.leave`: `removePlayer`, seat cleared before anything publishes, then `destroy` if `abandoned`, else `afterNewPosition` |
| `Disconnect`, `Resume` | the `disconnect` handler and `resumeSeat`: `attendanceChanged` = publish only. Socket.io has already left the room when `disconnect` fires, so the dropped seat is not counted |
| `BotTimer` | `botTurns.ts`: `playBotTurn`, publish, `schedule` again. It does nothing if no bot is to play |
| `AutoDealTimer` | `autoDeal.ts`: `startNextRound` as the captured seat. It does nothing if that is refused |
| `SweepTimer` | `rooms.ts sweep()`: `destroy` only if `unattended` over the live connections |
| `Recreate` | a destroyed room's code given to a new room, so a timer that outlived the old room would act on the new one |
| `PublishTimers`, `PublishDealSeat`, `RunBots` | `publish()` → `autoDeal.consider`, `roomSweep.consider`; `botTurns.run` |

The cards are abstracted. A turn either hands the turn on (`NextTurn` = `nextPlayerId`) or
scores the round, knocking out any players but one who scored 0. Timer delays (1.5 s, 10 s,
60 s) are ignored: any pending timer may fire at any time. That allows more orders than real
time does, so a pass covers every real order. A violation that depends on, say, the 60 s sweep
firing before a 1.5 s bot turn set at the same moment may be impossible in practice. Check that
before calling it a bug.

| Invariant | Says |
|---|---|
| `NoStaleTimers` | a destroyed room has no timers pending |
| `NoAbandonedRoom` | a room whose humans have all left is destroyed |
| `TurnInMatch` | while playing, the turn is a seat still in the match |
| `BotsNeverStall` | while playing, if it is a bot's turn, a `botTurn` timer is pending |
| `AutoDealPending` | when `autoDealSeat` says to deal, an `autoDeal` timer is pending, for a bot still in the match |
| `SweepPending` | when the room is `unattended`, a `roomSweep` timer is pending |
| `NeverSweepsAttended` | a sweep never destroyed the room while a human was connected |

Configs: `RoomTiming.cfg` (4 seats, bots at 2 and 4), `BotsAdjacent.cfg` (bots at 3 and 4, so
bot turns chain), `ThreeHumans.cfg` (5 seats, bots at 2 and 5). Together: 2,977 distinct
states, all checked.

## Scope: what a pass does not cover

- **Abstracted:** card play (that is `verify-cards`), slapdowns (they never move the turn, and
  their window has no timer), which seat opens a round (any seat in the match), and the host
  (any connected human may start or kick).
- **Left out:** a *new* human joining after the start (it publishes on binding, the same as
  `Resume`), newer-wins eviction between two sockets for one seat (modeled as one connected
  bit per seat), the stats observer (`statsEarned`, which is an engine property), account
  events, and settings.
- **Bounded:** at most 5 seats and 3 humans. More seats only add more of the same orders, but
  that is an argument, not something checked.
- **It checks a model, not the code.** Each action points to the code it stands for, above.
  If the code changes and the model does not, the check still passes and proves nothing.

## Coverage record

| Model part | Code |
|---|---|
| `Leave`, `Kick`, `Destroy`, `SweepTimer`, `PublishTimers`, `AfterNewPosition`, `PublishOnly` | `server/src/rooms.ts`: `apply`, `leave`, `kick`, `attendanceChanged`, `publish`, `afterNewPosition`, `destroy`, `sweep`, `abandoned` |
| `BotTimer`, `RunBots` | `server/src/botTurns.ts`: `createBotTurnRunner`, `playBotTurn`, `botSeatToPlay` |
| `AutoDealTimer`, `AutoDealSeat`, `PublishDealSeat` | `server/src/autoDeal.ts`: `autoDealSeat`, `createAutoDealer` |
| `Unattended`, `SweepPending` | `server/src/roomSweep.ts`: `unattended`, `createRoomSweeper` |
| `timers` (one per purpose, forgotten before it fires) | `server/src/roomTimers.ts` |
| `Disconnect`, `Resume`, `connected` | `server/src/socketServer.ts`: the `disconnect` handler, `resumeSeat`, `connected()` |
| `Move`, `NextTurn`, the `Leave` turn hand-off, `PlayAgain` | `server/src/game.ts`: `takeTurn`/`callYaniv` outcomes, `nextPlayerId`, `withdrawFromRound`, `removePlayer`, `playAgain`; `server/src/state.ts`: `inMatch`, `spectating` |

**Sync commit: `bbf55f2`.** That is the last commit at which the model was confirmed to describe the code
above. To see whether a change needs another look:

```sh
git diff bbf55f2 -- server/src/rooms.ts server/src/botTurns.ts server/src/autoDeal.ts \
  server/src/roomSweep.ts server/src/roomTimers.ts server/src/socketServer.ts \
  server/src/game.ts server/src/state.ts
```

Read that diff against the table. For each change, edit the matching action so the model says
what the code now does, then run `check.sh`. Move the sync commit forward only after that.
**A change to the code with no change to the model is not verified**, however green the run.

## When it fails

1. **Read the trace with `/pstack:statechart`.** Map each step to its handler or timer using
   the action table.
2. **Decide whether it is a bug or a modeling error.** It is the model if a step is impossible
   in the code, for example an action whose guard is looser than the handler's checks. Tighten
   that guard, citing the code line. It is the timing abstraction if the violation needs one
   timer to beat another that was set earlier with a shorter delay. Check the durations in
   `server/src/config.ts`. Otherwise, it is the code: report the trace in the code's terms.
   Never weaken an invariant until it passes.
3. **Intended changes:**
   - A new timer purpose: add it to `Purposes`, with its consider and fire actions.
   - A new socket event that changes a position or attendance: add an action that ends in
     `AfterNewPosition` or `PublishOnly`, matching what the handler calls.

## Proven able to fail

On 2026-11-29, at `bbf55f2`, each bug below was planted in a scratch copy of the model,
mirroring a one-line change to the code. Each was caught on `ThreeHumans.cfg`:

| Planted bug (the code change it mirrors) | Caught as |
|---|---|
| `Rooms.leave` publishes but skips `runBotTurns` | `BotsNeverStall`, 3 states: start, then a human leaves on their turn and hands it to a bot |
| `destroy` skips `timers.cancelRoom` | `NoStaleTimers`, 5 states |
| the `disconnect` handler skips `attendanceChanged` | `SweepPending`, 4 states |
| `resumeSeat` skips `attendanceChanged` | `AutoDealPending`, 7 states: a knocked-out human reconnects to a scored round only bots are playing |
| `leave` never treats an abandoned room as ended | `NoAbandonedRoom`, 4 states |
| `withdrawFromRound` leaves the turn with the leaver | `TurnInMatch`, 3 states |
| the bot runner never schedules the next bot turn | `BotsNeverStall`, 4 states |
| `autoDeal.consider` never cancels a pending deal | `AutoDealPending`, 7 states |
| `sweep()` skips its `unattended` re-check **and** `resumeSeat` skips `attendanceChanged` | `NeverSweepsAttended`, 6 states |

One result is worth knowing. `sweep()` re-checking `unattended` before destroying is a
second line of defense. Removing it alone breaks nothing, because every way a human becomes
connected publishes first, and that publish cancels the pending sweep. It matters only if a
publish is missed, as in the last row. Keep it.

---
name: verify-cards
description: Bounded-exhaustive check that the Yaniv engine never loses, duplicates or leaks a card. It tries every legal move sequence, on the real transitions and serializer, from 21 start positions. Run it after any change to server/src/game.ts, server/src/serialize.ts, server/src/deck.ts, server/src/state.ts or the rulebook in shared/src/rules.ts.
---

# verify-cards

**The promise:** however a round is played, each of the 54 cards is in exactly one place, and
no player is ever sent a card they have not been shown.

**The harm if broken:** a card vanishes or appears twice, which corrupts the round and its
scoring. Or an opponent's hidden card, or a resume token, reaches a client, and anyone with
dev tools open can read it.

Tests sample games (`server/test/integration.test.ts` plays five seeded matches with one
fixed strategy). This check covers **every** move sequence up to a depth, so the rare paths
are included: slapdowns, reshuffles, leaving mid-round, Assafs and eliminations.

## Run it

```sh
node .claude/skills/verify-cards/check.ts            # depth 3, 21 starts: ~100k positions, 30-60 s
node .claude/skills/verify-cards/check.ts --depth 4  # deeper: ~1.4M positions, ~6.5 min
```

It runs on Node 24 alone, with no install. It exits 0 on a pass and prints coverage: how many
times each kind of move was accepted. **Read the coverage on every run.** If a kind your change
touches shows 0, the run proved nothing about it. Add a start variant that reaches it (see
`makeStarts`), and check that the kind now appears.

It exits 1 on a violation and prints the moves from the named start that lead to it:

```
VIOLATION from start #0 fresh, 2 players:
  1. p2 leaves
  => CONSERVATION: card diamonds-10 is nowhere: it was lost
```

The run is deterministic, so the same code always gives the same counterexample.

## What it checks

For every position reached:

| Property | Holds when |
|---|---|
| CONSERVATION | While a round exists, in any phase, each card of `createDeck()` is in exactly one of: a hand, `drawPile`, `lastDiscard`, `buried`. Nothing else is there. |
| SHAPE | While `playing`: `turnOrder` is exactly the players with `outInRound === null`, in roster order. `hands` are held by exactly those players. `currentTurnPlayerId` is one of them. `lastDiscard` is non-empty. |
| SECRECY | `serializeStateForPlayer`, for every seat, departed and out seats included, names no card id the viewer has not been shown, and carries no resume token. "Shown" means: in their own hand now or before, face up on the discard, slapped down, the card they drew themselves, or revealed when a round was scored. |
| LIVENESS | While `playing`, the player whose turn it is has at least one move the engine accepts, leaving aside leaving. |
| THROW | No transition throws on a move a client can send. `result.ts` says a throw is a defect. |

The moves tried at each position: every `legalDiscards` set (runs with a joker in both
submitted orders) × draw from the deck or take each `pickupCandidates` card. Also a Yaniv call
when it is legal, a slapdown when a window is open, and leaving for every seat not yet
departed. At `roundEnd`, the next round is dealt. At `gameEnd`, play again. Refused moves are
skipped.

## Scope: what a pass does not cover

- **Bounded.** Depth 3 (or `--depth`) from 21 starts. The starts are 7 variants × 2, 3 and 4
  players, built in `makeStarts`: a fresh deal; one or zero cards left in the draw pile, which
  forces a reshuffle; a hand low enough to call; everyone at 95, so a call eliminates; the top
  of the deck matching a card in hand, for a slapdown; and an Assaf set up. Start positions are
  built by rearranging a real deal, and the earlier discards are taken to be public. Paths
  longer than the depth from these starts, 5 or 6 players, and hand sizes other than 5 are not
  covered.
- **Not covered at all:** the lobby transitions (`updateSettings`, `kickPlayer`, joining) and
  `RoomManager`, rooms, timers, sockets and bots. Room timing is `verify-room-timing`'s.
- **SECRECY is about card ids and resume tokens only.** It does not check, for example, that
  `handSize` matches, or that session tokens stay off the wire (`socketServer.test.ts` covers
  those).

## Coverage record

| Check | Code it describes |
|---|---|
| CONSERVATION, SHAPE, LIVENESS, THROW | `server/src/game.ts`: `startGame`, `dealRound`, `takeTurn`, `slapDown`, `callYaniv`, `removePlayer`, `withdrawFromRound`, `startNextRound`, `playAgain`; `server/src/deck.ts`; `shared/src/rules.ts`: `legalDiscards`, `pickupCandidates`, `opensSlapdown`, `canCallYaniv` |
| SECRECY | `server/src/serialize.ts`: `serializeStateForPlayer`, `drawnCardFor`, and the per-phase hand reveal |

**Sync commit: `bbf55f2`.** That is the last commit at which the check was confirmed to describe the code
above. To see whether a change needs another look:

```sh
git diff bbf55f2 -- server/src/game.ts server/src/serialize.ts server/src/deck.ts server/src/state.ts shared/src/rules.ts
```

Move the sync commit forward only after you have read that diff and confirmed three things:
`actionsAt` still offers every move a client can make, `withReveals` still matches what the
rules make public, and `check` still states the promise.

## When it fails

1. **Replay the path.** `--start <#>` reruns only the start the violation names, and gives the
   same counterexample: randomness is seeded from each position, not from the search order.
   Every step is a real call, so a `node:test` case can rebuild the path too.
2. **Decide whether it is a bug or a modeling error.**
   - The fault is in the check if a SECRECY failure names a card the rules do make public and
     `withReveals` misses it, or if a start variant built a position no game can reach.
   - Otherwise it is the engine. Fix the check only for a reason the rules or an ADR state.
     Never weaken a property until it passes.
3. **Intended changes:**
   - A new move kind (a new transition a client can send): add it to `actionsAt`, with what it
     reveals.
   - A new place a card can be: add it to the CONSERVATION list.
   - A change to what is public: change `withReveals`, citing `docs/rules.md` or the ADR.

## Proven able to fail

Each of these was planted in the real code on 2026-11-29 at `bbf55f2`, caught by the
default run, then reverted:

| Planted bug | Caught as |
|---|---|
| `takeTurn` drops the pickup leftovers instead of burying them | CONSERVATION: `joker-1` lost, 3 moves |
| `withdrawFromRound` does not bury the leaver's hand | CONSERVATION: `diamonds-10` lost, 1 move |
| A reshuffle does not empty `buried` | CONSERVATION: `clubs-10` in the draw pile and the buried pile, 3 moves |
| `drawnCardFor` reveals every deck draw to everyone | SECRECY: `p1` sees `clubs-9`, 3 moves |
| `withdrawFromRound` leaves the leaver in `turnOrder` | SHAPE, 1 move |
| `takeTurn` refuses every discard | LIVENESS, 0 moves |

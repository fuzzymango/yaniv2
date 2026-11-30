# Round end

A player whose hand is at or under the threshold presses `Yaniv!`, which ends the round. The
table stays in place: hands turn face up where they are, the status line says who called and
who Assafed them, if anyone, and the Yaniv slot becomes `Deal next round`. The scorecard
records each round. When only one player is left, the standings appear over the table with
`Play again` and `Leave`.

## Sub-features

- `end-yaniv-gated` keeps `Yaniv!` disabled until the hand is low enough.
- `end-call` lets the player call Yaniv, and scores the round.
- `end-bot-call` scores a round that a bot called.
- `end-deal-next` lets any player still in the match deal the next round.
- `end-scorecard` shows the match with a row per round and a column per seat.
- `end-match` shows the standings, `Play again` and `Leave`.

## How to get to it (user POV)

- The table: `Yaniv!` above the hand.
- The scored table: `Deal next round`, and `Scorecard` in your name bar.
- The end of the match: the standings panel.

## Driving it with browser.mjs

Preconditions:

- Baseline. Ada is host with `Yaniv at` 11, `Bots` 1 and a low `Match ends at`, say 30, so a match ends within a few rounds. The match has started.

- **Gated.** During play, the snapshot shows `button "Yaniv!" [disabled]` while the hand is worth more than 11.
- **Play down.** On each of Ada's turns, discard the highest card or the largest legal set, then draw from the deck. Before each turn, check `$B wait-enabled ada "Yaniv!" 1`.
- **Call.** Once `Yaniv!` is enabled, run `$B click ada "Yaniv!"`. The status reads `You called Yaniv`, or `You called Yaniv — Assafed by <bot>.`. Every hand is face up, and `Deal next round` appears.
- **Bot call.** If the bot gets there first, the status reads `<bot> called Yaniv`. That proves `end-bot-call`, not `end-call`, so report which one happened.
- **Scorecard.** Run `$B click ada Scorecard`. A `Scorecard` dialog opens with one row for the round.
- **Deal next.** Run `$B wait-enabled ada "Deal next round"`, `$B click ada "Deal next round"` and `$B wait ada "Draw from the deck"`.
- **Match end.** Repeat until a total passes `Match ends at`. `Final standings`, `Play again` and `Leave` appear, and `Scorecard` is gone.
- **Proof.** Save snapshots and screenshots of the scored table and of the standings, and a snapshot of the scorecard dialog showing the totals.

## Gotchas

- Shuffles are not seeded, so reaching your own Yaniv is not guaranteed. Discarding one card at a time keeps the hand at full size, so play sets where you can. On 2026-11-27, eleven single-card turns at threshold 11 ended with the bot calling first.
- A bot calls Yaniv the moment it is allowed to.
- `Deal next round` stays disabled for a moment after scoring. Use `wait-enabled` rather than clicking straight away.
- The YANIV and ASSAF banners are animated. Take one screenshot once the status line changes, and another about 2 s later.

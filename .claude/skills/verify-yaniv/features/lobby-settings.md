# Lobby settings

The host sets hand size, the Yaniv threshold, the score that ends the match and the bot count,
then starts the match. Everyone else sees the same values, read-only. A host who is alone with
no bots cannot start.

## Sub-features

- `settings-chips` sets `Hand size`, `Yaniv at` and `Bots` with chips.
- `settings-max-score` sets `Match ends at` by typing a number and leaving the field.
- `settings-guest-view` shows a guest the same values read-only, updating as the host changes them.
- `settings-start-refused` refuses to start for a lone host with 0 bots.
- `settings-start` deals with the chosen settings, then locks them behind `Room settings`.

## How to get to it (user POV)

- The lobby: the host gets the controls, and a guest sees `The host sets these.`
- During a match: the `Room settings` icon opens the values read-only.

## Driving it with browser.mjs

Preconditions:

- Baseline. Ada created a room (see rooms.md) and is its host. Bob has joined, for the guest view.

- **Chips.** Run `$B click ada 6 --in "Hand size"` and `$B click ada 11 --in "Yaniv at"`. Ada's snapshot shows `button "6" in "Hand size" [pressed]` and `button "11" in "Yaniv at" [pressed]`. Bob's `text` shows `6` and `11` among the values.
- **Max score.** Run `$B fill ada "Match ends at" 150 --commit`. The field reads `150`, and Bob's `text` shows `150`.
- **Refused start.** With Ada alone and `Bots` at 0, run `$B click ada Start`. The snapshot shows `alert "Need at least 2 players to start"`, and the lobby stays up.
- **Start.** Run `$B click ada 1 --in Bots`, `$B click ada Start` and `$B wait ada "Draw from the deck"`. Ada's snapshot shows 6 cards in her hand, and a bot seat is on the table.
- **Locked.** During the match, run `$B click ada "Room settings"`. A `Room settings` dialog lists the values with no chips.
- **Proof.** Save the host's and the guest's snapshots after each change, and a screenshot of the dealt table.

## Gotchas

- The `Bots` options shrink as humans join. A host who asked for more bots than there are free seats gets as many as fit.
- `Match ends at` is only sent when the field loses focus. Without `--commit`, nothing is sent.
- The editor shows the value it sent until the room echoes it back. Use `wait` before you snapshot, not an immediate read.
- A guest has no `Start` button at all.

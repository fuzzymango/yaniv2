# Reconnect and leaving

Reloading costs a player nothing: the page takes the seat back using what it stored in
`localStorage`, and lands on the same lobby, hand or scored table. Leaving is a deliberate
choice. From the lobby it takes one tap, and mid-match it asks `Leave the match?` first. The
rest of the table plays on without whoever left.

## Sub-features

- `resume-lobby` returns a player who reloads in the lobby to the same lobby.
- `resume-table` returns a player who reloads mid-round to the same hand.
- `away-badge` shows the other players `away` on the seat of anyone disconnected.
- `leave-confirm` asks before leaving mid-match, and `Stay` cancels.
- `leave-match` frees the seat mid-match, and the table plays on.

## How to get to it (user POV)

- Reload the tab.
- At the table, press the `Leave the match` icon in the top corner, then `Leave` in the dialog.

## Driving it with browser.mjs

Preconditions:

- Baseline. Ada and Bob are in a room, with Bob as a guest. For the table cases, Ada set `Bots` to 1 and started the match.

- **Resume in the lobby.** Run `$B reload bob` and `$B wait bob "The host sets these"`. Ada's page still lists Bob, and `$B eval bob 'Object.keys(localStorage)'` includes `yaniv.seat`.
- **Resume at the table.** Note Bob's hand from `snapshot`, run `$B reload bob`, then run `$B wait-enabled bob Scorecard`. Bob's hand holds the same cards.
- **Away.** Run `$B close bob`. Ada's `text` shows `away` on Bob's seat. Because `close` deletes Bob's profile, Bob cannot be reopened into the seat, so prove resuming with `reload`, not `close`.
- **Stay.** Run `$B click ada "Leave the match"`, which opens the `Leave the match?` dialog, then `$B click ada Stay`. The dialog closes, and the hand is unchanged.
- **Leave.** Run `$B click ada "Leave the match"`, `$B click ada Leave` and `$B wait ada "Create a room"`. Ada is at the menu. Bob's `text` shows Ada as `left`, and play goes on. If Ada's leaving leaves only one player, Bob sees the standings.
- **Proof.** Save snapshots before and after each reload, a snapshot of the leaver's menu, and a screenshot of the other player's table.

## Gotchas

- `close` deletes that player's profile and with it the seat credential. It stands in for a lost device, not a reload.
- A room with no connected human is removed after 60 s. Keep one human's page open through long pauses.
- Leaving mid-match is final: there is no way back into that match.

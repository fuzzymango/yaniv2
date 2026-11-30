# Taking a turn

A turn is two taps and no button. The player selects cards from their hand, then taps the deck
or a takeable face-up card. That one move discards the selection and draws one card. The draw
targets stay disabled until the selection is a legal discard. Afterwards the bots move one at a
time, about 1.5 s apart.

## Sub-features

- `turn-select` toggles cards in and out of the selection (`pressed`).
- `turn-inert` keeps the draw targets disabled until the selection is legal.
- `turn-draw-deck` discards the selection and draws from the deck.
- `turn-take-faceup` discards the selection and takes an end card of the last discard.
- `turn-bots` delivers each bot's move as its own update.
- `turn-history` lists the round's moves.

## How to get to it (user POV)

- The table, on your own turn: the status line reads `<your name> is playing`.

## Driving it with browser.mjs

Preconditions:

- Baseline. Ada created a room, set `Bots` to 1 and started, and `$B wait ada "Draw from the deck"` passed.

- **Inert.** On Ada's turn with nothing selected, the snapshot shows `Draw from the deck, N cards left [disabled]` and `Take the <card> [disabled]`.
- **Select.** Pick a card from the snapshot (say the highest) and run `$B click ada "<card>"`. That card shows `[pressed]`, and the deck and face-up buttons are enabled, since any single card is a legal discard.
- **Draw from the deck.** Run `$B click-prefix ada "Draw from the deck"`. The status line names the bot (`<bot> is playing`). The chosen card has left the hand, the hand holds the same number of cards, and the deck count has dropped.
- **Bots move.** Run `$B wait ada "(bot) is playing"` first, then `$B wait ada "Ada is playing" --or "called Yaniv"`. Waiting for Ada's line alone can match the old line before the bot has moved. If it saw `Ada is playing`, the deck count has dropped again and the face-up cards are the bot's discard. If it saw `called Yaniv`, the bot ended the round and you are in round-end.md.
- **Take face-up.** Select a card, then run `$B click-prefix ada "Take the"`. Add `--nth 1` to take the other end of a run. The taken card is now in the hand.
- **Illegal set.** Select two cards of different ranks that do not form a run. The draw targets stay `[disabled]`.
- **History.** Run `$B click ada "Show the round's moves"`, then `snapshot`. Under `list "The round's moves, newest first"`, one item per move reads `<name> <cards discarded> ▹ <card drawn>`. A face-down draw shows only `▹`, and `★` is a joker.
- **Proof.** Save snapshots before selecting, after selecting and after the bot replies, plus a screenshot after the bot replies. Proven on 2026-11-27: Ada discarded Q♠ and drew 5♠, `Grace (bot)` played 8♦ ★ 10♦ J♦, and the deck went from 43 to 41.

## Gotchas

- Hand cards can be tapped on other players' turns too, so a selection can be built early. Only the status line says whose turn it is.
- A bot calls Yaniv as soon as it can, so a round can end before your next turn. Check for `Deal next round` before you assume it is your turn.
- An open slapdown window replaces the pile with one `Slap down the card you just drew` button, and the draw targets disappear for a moment. Take another snapshot.
- Screenshots from the headless viewport come out 500 px wide, though the window is 430.

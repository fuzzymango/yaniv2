# Rooms

A player names themselves and either creates a room, getting a four-letter code, or joins one
by its code. A bad name or an unknown code is refused with a toast. Anyone can leave a lobby,
and the host can remove anyone else from it.

## Sub-features

- `rooms-create` creates a room with the creator as host.
- `rooms-join` joins by code, in any letter case.
- `rooms-bad-name` refuses an empty or invalid name with a toast.
- `rooms-bad-code` refuses an unknown code with a toast.
- `rooms-leave-lobby` sends a player back to the menu and drops them from everyone's roster.
- `rooms-kick` lets the host remove another player, who is told so at the menu.

## How to get to it (user POV)

- Main menu: type a name, then press `Create a room`.
- Main menu: type a name and a code, then press `Join`.
- Lobby: `Leave` for anyone. The host also has `Remove <name>` on each other player's row.

## Driving it with browser.mjs

Preconditions:

- Baseline. Players `ada` and `bob` are open at the main menu.

- **Create.** Run `$B fill ada "Your name" Ada`, `$B click ada "Create a room"` and `$B wait ada Start`. The lobby shows `ROOM CODE` with four letters, and Ada marked `YOU` and `HOST`.
- **Read the code.** Run `CODE=$($B eval ada 'document.querySelector(".code__value").textContent' | tr -d '"')`.
- **Join in lower case.** Run `$B fill bob "Your name" Bob`, `$B fill bob "Room code" "$(echo $CODE | tr A-Z a-z)"`, `$B click bob Join` and `$B wait bob "The host sets these"`. Bob is in the lobby read-only, and `$B wait ada Bob` passes on Ada's page.
- **Kick.** Run `$B click ada "Remove Bob"`, then `$B wait bob "Create a room"`. Bob's snapshot shows `alert "Host removed you from the room."`, and Ada's `text` no longer contains `Bob`.
- **Leave the lobby.** With Bob joined again, run `$B click bob Leave`. Bob is back at the menu, and Ada's roster no longer lists him.
- **Bad code.** Run `$B fill bob "Your name" Bob`, `$B fill bob "Room code" ZZZZ` and `$B click bob Join`. The snapshot shows `alert "No room with code ZZZZ"`.
- **Bad name.** Run `$B fill bob "Your name" ""`, then `$B click bob "Create a room"`. The snapshot shows `alert "Enter a name of 1-20 letters, digits and single spaces to create or join a room"`.
- **Proof.** Save snapshots of both pages before and after the join and the kick, and a screenshot of each lobby.

## Gotchas

- `Join` stays disabled until a code is typed.
- `Room code` is also a label on the main menu. Wait for `Start` or `The host sets these` to know you are in a lobby.
- A toast stays until it is dismissed (`$B click <player> Dismiss`), so an old one can satisfy a later `wait`.
- Going back to the menu clears the name field.

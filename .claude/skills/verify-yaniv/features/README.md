# Yaniv verification map

This directory holds the recipes for verifying what a Yaniv player sees and does in the
browser. Read this index before driving, then use the feature file as the recipe. The
harness is `browser.mjs` from `../SKILL.md`. Below,
`B=.claude/skills/verify-yaniv/scripts/browser.mjs`.

## Baseline preconditions

- `scripts/launch.sh` printed `ready: http://localhost:3100` and `scripts/doctor.sh` says
  `healthy`. The server is fresh: no rooms, no accounts, nobody signed in.
- Players are opened with `$B open <name>`, one Chrome each with an empty profile.
- Never drive an instance this run did not launch. Never port 3000.

## Driving conventions

- Start each recipe from the main menu of freshly opened players, unless its preconditions
  say otherwise.
- Use accessible names exactly as `snapshot` prints them. Scope repeated chips with
  `--in <group>`. Use `click-prefix` for names that carry a count.
- Hands are random. Read them from `snapshot` before choosing a card, and never hard-code
  a card name.
- Wait on what proves the state (`wait`, `wait-enabled`), not on a fixed sleep. The exception
  is pacing bot turns, which are 1.5 s apart by design.
- `eval` reads (the room code, the hand). It never changes state.

## Proof and skip reporting

- Save `snapshot` output before and after each action, plus a `screenshot` after, under
  `$EVIDENCE/<feature-id>/`.
- Prove a mutation from a second view: the other player's page, or the same page after
  `reload`.
- Record the feature ID and entry point with each artifact.
- Report an unreachable path with the command tried and the unmet precondition. Do not
  report it as verified through another path.

## Feature entry contract

Each feature file has an H1 and one paragraph on the user-visible behavior. Then come exactly
these H2s, in order:

1. `Sub-features`
2. `How to get to it (user POV)`
3. `Driving it with browser.mjs`: starts with `Preconditions:`, then labeled bullets that each
   pair an action, a command and an observable result
4. `Gotchas`

Keep implementation detail out. Name user paths, handles, required state, commands and proof.

## Features

- [Rooms](./rooms.md): create, join by code, refusals, leaving the lobby, the host's kick.
- [Lobby settings](./lobby-settings.md): the host's four settings, guests read-only, starting.
- [Taking a turn](./turn.md): select cards, draw from the deck or take a face-up card, watch bots move.
- [Round end](./round-end.md): Yaniv, the scored table, dealing on, the scorecard, the match end.
- [Reconnect and leaving](./reconnect-and-leave.md): a reload resumes the seat, leaving mid-match.

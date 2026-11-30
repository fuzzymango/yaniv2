# The client's look is named by role

Until now one yellow, `--accent`, did every job yellow was given. It marked whose turn it was, the
main button, a chosen chip, a chosen card and every keyboard focus ring. Twenty-odd font sizes and a
handful of corner radii were written where they were used, and a few colours (the cards' suits and
back, the call banner's stroke, the milestone comet) sat as hex literals in the rules that drew them.
Changing what yellow meant in one place meant changing it everywhere, and a reader could not tell
from `var(--accent)` which meaning a rule had in mind.

The redesign in #292 gives every colour one meaning. Spec #302 lays the base it builds on.

Decided: **every colour, surface, type size and radius the client draws is a token on `:root`,
named for the job it does, and a new rule reads a token, never a literal.** Spec #302 migrated
part of the stylesheet, and `client/test/styles.test.ts` enforces that part: no hex colour
outside `:root`, every radius one of four tokens, every focus ring ink, and each element with a
type role set in it and restyled by no other rule. The rest is not there yet — about two dozen
`rgb()` colours and the per-screen font sizes are still literals, and each screen's module
migrates its own.

- **One meaning per colour.** Yellow is the turn (`--turn`), the main button (`--main`) and the
  chosen option (`--chosen`). It is never focus: the keyboard ring is ink (`--focus`), 2px with a
  2px offset, set once on `:focus-visible` for every control. Red is a
  refusal or a knock-out (`--danger`), green good news (`--news`), orange a dropped connection
  (`--away`), blue a milestone (`--milestone`). Grey ink (`--ink-dim`) is every neutral label,
  hint, badge and icon.
- **Tokens by role, even where the values match.** `--turn`, `--main` and `--chosen` are all the
  same yellow today. `--muted` and `--info` share a grey, and `--main-ink` and `--suit-black` share a
  near-black. Each is still its own token, so one can be tuned without moving the others, and a
  rule says which job it means. A token's name says its role (`--main`), never its value
  (`--yellow`).
- **Four radii, six type roles, three surfaces.** Corners are `--radius-card`, `--radius-control`,
  `--radius-dialog` or `--radius-round`. A corner inside a padded parent is the parent's token less
  the padding, written as `calc()`, so the two curves stay concentric: a segmented control's chosen
  option is `--radius-control` less its 3px. Text is Display, Code, Title, Body, Small or Label. Panels
  are Slate, Raised or Well. A screen picks from these and does not invent a value.
- **Rubik, self-hosted.** Display, Code and Title are set in Rubik, from
  `@fontsource-variable/rubik`, bundled by Vite and served from our own origin. No font or
  stylesheet loads from a third party. Body, Small and Label stay in system type.
- **No tap-target rule.** The sizes come from the designs: `--control-h` (48px) for buttons and
  fields, `--segment-h` (40px) for a segmented control's track. No minimum is enforced
  separately, because the design already sets one size per control.
- **Heights, from spec #303.** Every control with words in it stands at `--control-h`: a
  button, a text field, the hint in a button's place, and the rows the menu and profile line up
  with them. `--tap` is 44px, a square button's side (an icon button, and a lobby seat's row).
  The 60px `--tap` and the lobby's 44px `--tap-compact` are gone, so one number no longer has
  two sizes depending on the screen.
- **`--surface` is gone.** It was a fourth surface, 25% black, behind panels that were none of
  the three. A text field became a Well with its inset shadow, and the eight other panels it
  sat behind (the notice, the dropped panel, the lobby's seats and settings, the table's own
  row, the scorecard's zebra rows, the history tab and the standings) took the Well's colour
  without the shadow, until each one's screen module picks its surface.
  `client/test/styles.test.ts` checks the heights, the field and that neither token returns.

## What it costs

- **More names than values.** Three tokens hold one yellow. A reader looking for "the yellow"
  finds three, and has to pick the one whose job matches. That choice is the point.
- **The guard parses CSS by hand.** One stylesheet, written by us, with no nesting, needs only
  comments stripped and braces walked. A construct the parser does not know (a brace or `;`
  inside a string or `url()`, nesting, `@property`) would be misread, so each rule's failure
  names the selectors it found, and the suite runs each rule over a small sheet that breaks it.
- **A dependency for a font.** `@fontsource-variable/rubik` is about 280 kB unpacked. The build
  ships six subsets (Latin, Latin-ext, Cyrillic, Cyrillic-ext, Hebrew and Arabic), each behind a
  `unicode-range`, so a page downloads only the ones its text draws — Latin alone, unless a
  player's name needs another.

## Considered options

- **Keep `--accent` and add focus as its own token** — rejected. It fixes the focus ring and
  leaves every other yellow ambiguous, so the next change hits the same wall.
- **Name tokens by value (`--yellow`, `--grey-300`)** — rejected. A value name says nothing about
  when to use it, and retuning one meaning renames every rule that reads it.
- **Load Rubik from Google Fonts** — rejected. It is a request to a third party on every page
  load, and the client is otherwise served entirely from its own origin (ADR-0003).
- **A 44px minimum tap target, checked** — rejected. The designs set each control's size, and a
  separate rule would only be a second place for that number to drift.

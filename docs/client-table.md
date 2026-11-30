# The seated table

How the browser client arranges a table on a phone: opponents round the felt during play, the
same seats read back once the round is scored, and the same again under the standings once the
match is. Extracted from `CLAUDE.md` when it
reached its length cap; the decisions are unchanged, and `docs/architecture.md` points here.

## The table is seated, and part of every seat is off the screen

Opponents are drawn round three sides of the felt (`seatZones`), each a fan of face-down
backs — one per card they are actually holding — under an upright nameplate, in place of a row
of text. The fan is the point: a hand shrinking is something to watch rather than a number
to notice. Six decisions hold it up, in `fan.ts` and `styles.css` — five the prototype's
variant D verdict (issue #56) rather than a re-derivation, and a sixth about what the felt
had to give up to make room for the lot:

- **The fan turns and the label never does.** Rotating the cards says whose side of the
  table they are on; a name turned with them is read sideways by the only person looking.
- **A seat reserves the box its arc needs** (`fanFootprint`, off the angles the cards are
  drawn at), because a transform costs no layout space and the tips would otherwise be
  drawn across the label below — the rough edge the prototype left behind.
- **About 37% of every fan is pushed off its own edge** (`FAN_HIDDEN`, `fanOverhang`): five
  full fans do not fit round a phone's felt, shrinking them to fit read as cramped, and
  cutting each back to its tips left too little of a hand to watch (issue #58). Enough hidden
  to fit six on a phone and no more, flat at every hand size and viewport rather than scaled
  per count or width. The band is out of the column's flow and pinned to the screen, or "off
  the edge" would mean off the edge of the padding; the cards scale by height as well as
  width, since a doubled zone stacks up an edge.
- **A side's seats are centred on that side** (#243): the band runs from the top of the
  screen to the top of the viewer's hand (`--viewer-rows`, worked out from the hand row's own
  size rather than measured, so it holds whatever the row shows), and the left and right
  zones are centred in it — a lone seat on the middle of the edge, a pair either side of it,
  so a lone seat opposite a pair sits level with the gap between them. It used to stop at 56%
  of the screen, which drew a lone side seat where the upper of two would sit.
- **Only the nameplate is ringed on turn**, not the seat's box — which is mostly the space
  reserved for an arc turned inside it and hung off the edge, so a ring there reads as a box
  near a player rather than round them. A 2px `--turn` ring with a soft glow (spec #293).
- **The table's top bar is pinned out of flow too** (`.table > .topbar`), since the band
  covers the top of the screen the column's first row would sit in: it belongs to the table's
  corner, above the band. It holds two icon buttons (`shared/IconButton.tsx`, round Slate in
  grey ink, half a rem apart): leave (`LeaveTable`) and the room settings (`SettingsDialog`).
  That is the corner in both phases (issue #78) — the lobby and `GameEnd` have no band and keep
  theirs in the flow of their own column. At `gameEnd` the table has no top bar at all (issue
  #130): the panel over it carries its own settings button, so the corner never holds the same
  control twice.
- **The felt gave way to the seats** (issue #59, `.felt`): the deck stacks above the discard
  and the pair is pinned against the hand, not centred in a height the seats are out of the
  flow of and float up into — and side by side at the card size the ticket keeps, the two of
  them are wider than a 320px phone. `.turn` reserves two lines for the same reason: the pair
  sits on it, and a message that wraps on one turn and not the next would walk it up and down
  between moves. The one crossing left — a wide discard against a doubled zone's label, six
  on a short screen — goes to the cards, the felt being lifted over the band, since a label
  over a tap target reads as one out of play. The table's old desktop rule went the same way:
  centring its column carries the hand and the felt up, the seats do not.

## The scored round is the same table, read rather than watched

**Literally the same table** (issue #78): `Table.tsx` renders `playing` and `roundEnd` both,
and a round ending changes what is *in* three slots rather than which screen is up. There is
no round-end screen to jump to, so the seats do not reflow, the corner icons do not snap down
the page, and nobody has to be re-found. What changes is what changed:

- **Every hand turns face up where it already is.** An in-place content swap and no
  repositioning — instantaneous, since a player reaching a scored round is reading it, not
  waiting on it. Animating the flip is deferred.
- **Each label swaps a running score for `scoreLabel`** — the round as an equation the reader
  can check, `195 + 5 = 200 pts`: where they started, what the round was actually worth once
  any milestone reduction is folded in, and where it left them, with the operator carrying the
  sign so nothing reads as `+ -12`. One function for every seat and for the viewer's own
  footer, which drops its hand value: the cards are face up by then, and adding them up is
  what they are for. **A seat a milestone cut is watched getting there**, once, by a viewer
  who saw the round scored: the round unfolded, `195 + 55 = 250 pts`, the total draining in
  blue to 200, then that same `scoreLabel` sentence in one frame (spec #280, below).
- **The turn line says how the round ended**, in place. A heading above the seats would push
  every one of them down the page at the one moment they must not move.
- **The Yaniv call becomes the deal** — offered to any viewer still in the match, or the line
  saying what is being waited for, in the slot the call was in (docs/adr/0012).
- **Anybody the round took out of the match wears a red ring and the Out badge** (issue #142,
  spec #293): the same 2px ring and glow that whose-turn-it-is wears, in the colour the news
  actually is — the two can never be on together — and the badge that says what it means. The
  red `OUT` text chip that used to sit beside the score is gone. It is *all* that is added: no
  prose, and the eliminated player's hand and round score are still shown, so a round that
  ended somebody's match and one that did not are the same screen in two states. Whose round it
  was is the seat's own `outInRound` against the round being drawn, not the viewer's
  `roundNumber` — the record is what the rest of the screen is reading. On a seat whose
  milestone is still counting, the ring and the badge wait for it to land, together
  (`outShownFor`, below). A seat out from an *earlier* round keeps its Out badge too, which is
  why the scored seat asks `isOut || outShown`: `outShown` alone is false for it.
- **On the plate the total stays large and the sum is drawn small** (spec #293): the total at
  the running score's 19px with its `pts`, and `a + b =` before it at 10px and dim. A 120px
  plate has no room for all of a three-digit line, so the sum is what gives — cut short from
  the **left**, with "…" at its start (laid out right to left, its text isolated left to
  right), keeping the step to the total and losing where they started. The total is never cut.
  The viewer's own footer has room, and draws the line whole.

Seats are placed by the live roster sorted by `byRelativeSeat` in **both** phases, and the
round's own record is looked up by id against whoever is already in a zone. Two placements
could disagree; one cannot — which matters more since a player can leave mid-round (#147) and
the round's recorded order can therefore differ from the roster the table is drawn off. The
record is asked what a seat *scored*, never where it sits; a seat with no record in the round
being drawn is simply one the round has nothing to say about. A `roundEnd` with a null
`roundResult` — a wire state the server does not produce — still falls through to `Room.tsx`.

`byRelativeSeat` sorts the **roster** relative to the viewer's own seat rather than absolutely,
so the sweep round the felt starts from the seat next along from theirs — `bySeat` reads the
same way round on every screen only starting from the same seat on every screen, which the
table has no use for since the viewer's own seat is never one of the zones. The anchor is
their own seat and not the next player to act, for a reason that belongs with the wire's two
lists below. The lobby's roster listing (`Lobby.tsx`) is a different case — every seat, the viewer's own included, is
listed in one place — and keeps the absolute `bySeat`.

`seatZones` then fills the zones in **contiguous runs**, not round-robin (issue #116): the
first opponents go to the left column, the next to the top, the last to the right, so a
doubled zone holds two players who act one after the other. A round-robin fed a
viewer-relative order seated the 1st and 4th opponents side by side, which is turn order in
neither direction.

How many each zone holds is a separate question (issue #242): **the top fills first and never
holds two**, then the left, then the right, then the left doubles, then the right — for 1–5
opponents, left/top/right, `[0,1,0]` `[1,1,0]` `[1,1,1]` `[2,1,1]` `[2,1,2]`. Heads-up, the one
opponent sits across the table; at six the top seat has the top edge to itself and the sides
sit symmetrical about it. The issue behind it asked for the next player to act always to sit
opposite, which zigzags play across the felt — five crossings a lap at six — so the runs above
decide who sits where, and play goes round the table.

The list being dealt round is roster order, which is turn order with the seats that are out
still standing in their places: neighbours on the felt still act one after the other, with
whoever is out passed over rather than moved. `seatZones` is told none of that — it reads the
order it is handed and nothing else, which is why one function seats a live round, a scored
one and a finished match alike.

The **left column alone is reversed**. The DOM draws a column top-down and the viewer's own
hand sits at the bottom of the screen, so the earliest of the two has to be the lower for the
path to stay continuous: viewer → bottom of the left column → up it → left-to-right across the
top → down the right → back to the viewer. `top` and `right` already run that way round, so
neither is touched.

Three things still separate the revealed hand from the played one (issues #56, #60):

- **The arc becomes a straight cascade** (`cascadeOffset`, `cascadeFootprint`), along the
  zone's own axis (`ZONE_CASCADE`) so a doubled zone does not collide with itself: an arc
  overlaps faces at an angle, which is what makes checking a call against five hands hard.
  Nothing rotates either — a rotation says whose hand it is by making it unreadable, a fair
  trade for a fan of backs and none at all for a hand being added up.
- **A cascaded card wears its index on the edge the next card leaves showing**
  (`.cascade--*`, `CARD_INDEX_STRIP`, which `CASCADE_STEP` is chosen to clear). A face carries its
  rank in the middle, which under another card is blank card — why real cards have corners.
- **The seat reserves one box for both shapes** (`seatFootprint`): the larger of the arc's
  footprint and the cascade's, so the seat's own size never changes across the phase boundary
  and the reveal cannot nudge its neighbours by reflow — and the larger of the two rather than
  a fixed maximum, so a small hand still sits in a small seat. The overhang counts on the
  cascade's side of that max and along its axis alone: the seat hangs off its edge of the
  screen in both shapes, which is right for a fan of backs, so what is left on screen has to
  hold the whole of a hand somebody must read. `GameEnd` reuses none of this and needs to:
  since issue #130 it is a panel floating over the same seated table, which reveals the final
  round through the codepath above while the standings sit in front of it.

## Watching it, once the match has gone on without you

**The same table again** (issue #143). A player whose total crosses the room's max score is out
of the match and stays in the room as a **spectator**: no dialog to answer, no screen to be
moved to, and everything above the bottom of the screen exactly as it was a moment before —
the felt, the seats, the turn line and the move-history drawer all keep working. Watching is
the full experience minus the acting.

- **The wire says which of the two they are, not the screen.** `SelfView` is a tagged union,
  and `Table.tsx` narrows it once at the top (`yours`) beside the phase branch it already
  makes. A spectator's variant has no `hand` and no `slapdownEligible` at all, so this screen
  cannot draw a hand for somebody who is not holding one — the same guarantee `OpponentView`
  has always given about everybody else's cards.
- **The hand slot becomes a bar of about the same height** (`.spectating`), saying they are out
  and carrying nothing else — and nothing at all at `gameEnd`, where the panel
  over the table carries its own and the bottom of the screen is given up as the topbar is. The size is the whole point: a bar the hand's
  height leaves every seat, the felt and the pile where they were, which is what makes
  spectating read as staying rather than as being moved somewhere. Its `min-height` is derived
  from `--hand-card-w`, the one place the hand's card size is named, so the two cannot drift.
- **No control in it, since issue #147.** The bar carried a `WayOut` until anybody could leave
  at any time; now the corner beside the settings carries one leave for everybody looking at
  the table, watcher and player alike, and a second button saying the same thing lower down the
  same screen would be two answers to one tap. That one asks before it acts
  (`LeaveTable.tsx`) — nobody's exit costs anyone else their match (docs/adr/0012), but this is
  the one taken from inside a match that then goes on without them. Nothing in the bar should
  read as a move, so the Yaniv slot renders empty for a spectator too. The scored-round branch of that slot is
  deliberately untouched *as a slot* — it now offers the deal to any viewer still in the match
  and the line to whoever is only watching, which is the server's rule (`NOT_IN_MATCH`) drawn
  rather than a rule of this screen's.
- **The round that took them out still reveals their hand**, in the row the bar otherwise
  fills. That round was scored with them in it, so its own record holds the cards they played,
  and they are read off `roundResult` exactly as every other seat's are — being dimmed out of
  the next round does not retract the last one. From the following deal on there is no record
  of theirs to find, and the bar is what the row says.
- **The footer keeps their name and their frozen total** and drops the hand value, since there
  is no hand to weigh — the same row in the same place, saying only what is still true.

## An out seat keeps its place, darkened

**The table does not close up around whoever is left** (issue #144). To everyone still playing,
an eliminated seat stays exactly where it has sat all match, drawn dim — so a seat means one
player for the life of the room, and a glance says who is still in.

- **Seating comes off the roster, not off turn order** (`seating.ts`, and "Turn order vs.
  seating" in `CONTEXT.md`). The two lists were equal until elimination separated them, and
  `turnOrder` now shrinks: a table sorted by it would slide every remaining player one seat
  along at the moment somebody went out — a rearrangement nobody made, mid-match. The roster is
  append-only from the first deal ([ADR-0016](adr/0016-seats-outlive-their-players.md)), so
  nobody moves — and a seat whose player has **left** holds its place exactly as an eliminated
  one does, dim and marked, rather than being spliced out from under whoever sat after it.
  With nobody out the two are the same list and the table is seated exactly as it always was.
- **The wire carries both lists.** A client cannot recover the roster's order from what it is
  sent — the viewer is lifted out of `opponents` into `you`, leaving a hole exactly where the
  seat a viewer-relative sweep anchors on would be. So `PlayerGameView.seating` is the roster in
  its own order, every seat included, beside the `turnOrder` that holds only the players still
  playing. The sweep anchors on the viewer's **own** seat rather than on the next player to act,
  which is what keeps it meaningful for a spectator: they are seated like everybody else and are
  not in turn order at all.
- **Dim is the seat, all but its badges, and it is opacity.** Cards, name and score recede
  together to 40%, because this is a standing fact about a seat rather than news about its
  plate — which is what the red ring on the plate is, and why they are two classes
  (`.table-seat--out` against `.table-seat--went-out`). The badges stay at full strength (spec
  #293): they say *why* the seat is dim, and opacity on a parent is a ceiling no child climbs
  back out of, so the fade is put on each part beside them rather than on the seat. Opacity
  moves nothing, so a card in flight needs to know nothing about it, and a seat drawn for a
  hand of five keeps the box it reserved.
- **Dim from the next deal on, not the round they went out in.** That round is scored with them
  in it: their hand and what it cost them are exactly what a scored table is for reading, and it
  wears the red ring and the Out badge (issue #142) instead. `Table.tsx` asks it as one question — out, and out
  before the round on the screen. At `gameEnd` that leaves the last player knocked out undimmed,
  deliberately: the round on the screen is the one that just ended the match, their hand in it is
  the reason it ended, and dimming the cards everybody has come to look at to say what the
  standings over them already say would be the wrong trade.
- **A bot's seat dims like anybody else's.** Who is behind a seat is not what being out looks
  like, and the table would read as two rules if it were.
- **The viewer's own row is never dimmed.** It is the row they are reading the table from, and
  the bar where their hand was already says they are out, in words (issue #143).

## The nameplate says who is behind a seat, in badges

**A table that has gone quiet explains itself** (issue #146), and since spec #293 it does so
on the **Slate nameplate**: a fixed 120×52 tile (`--slate`, `--edge`, `--slate-shadow`) under each opponent's cards, with the name top
left, the score under it in large tabular digits, and up to two icon badges top right. It has
to read at a glance on a phone at a full six-seat table: whose turn, who is out, who dropped,
who left and who is a bot.

- **One fixed size, whatever is in it** (`--plate-w`, `--plate-h`). A long name ends in "…"
  and is whole in the plate's `title`; badges coming and going take room from the name, never
  from the box; the line under the name is clipped rather than wrapped. A plate that grew with
  its content would move the seats round it, which is the one thing a seat must never do
  mid-round. The hand size is gone from it: the fan already says a hand is held. **120px
  wide, not the design's 128** (#297): at 375×667 with six seats a side seat with an empty
  hand shrinks and its column re-centres, and 128 overlapped the top seat's plate there.
- **Badges are a short ordered list, not one word** (`status.ts`, `seatBadges`): Out first,
  then one of Bot, Away or Watching — or Left alone, which beats everything. A seat can be
  several things at once, and two badges say "out, and still watching" or "out, and dropped",
  which one word could not. Out and Watching wait for `outShown` in the round that knocked the
  seat out, so a plate never gives away the end of a milestone count; during a round being
  played there is no count, so a live seat passes `true`.
- **Nothing at all is the ordinary case**: somebody playing and present. A **bot** wears the
  robot badge, read off `isBot` on the wire
  ([ADR-0029](adr/0029-a-client-is-told-which-seats-are-bots.md)) and never off its name — the
  plate is the one place in the browser a bot is marked.
- **The facts come off the wire, not off the screen.** `connected` and `spectating` are sent
  for every seat, derived by the server from the sockets in the room at the moment it
  publishes ([ADR-0013](adr/0013-connection-derived-from-the-live-sockets.md)).
- **Icons, each named in words** (`SeatBadge.tsx`, through the kit's `shared/Badge.tsx` and
  `shared/Icon.tsx`): a 12px icon in `currentColor` in an 18px chip, a crossed card for out,
  slashed wifi for away, a door for left, an eye for watching and a robot for a bot, each chip
  an `img` with the word as its accessible name and `title`. Only **away** is coloured
  (`--away`, orange), being the one that may yet change; a table with three watchers should
  not look like a table with three problems. Yellow is kept for "your turn" and selection.
- **Badges survive the fade.** An out seat's cards, name and score are drawn at 40%; its
  badges are not, being the reason it is dim (above).
- **The same badges in both phases.** A scored round draws them as a live one does: who is
  there is as true while the table waits on the deal as while it waits on a turn. The one
  difference is the round that knocked a seat out, whose Out (and Watching) wait for
  `outShown`, so they arrive with the red ring after any milestone count has landed.
- **The lobby's tiles wear badges too** (spec #305): `crown` for the host, `person` for
  "you", and the orange Away badge when `seatStatus` says away. Away is the only status that
  can come up there: nobody is out of a match that has not been dealt, and a player who
  leaves a lobby is spliced out of the roster.
- **The viewer's own row has no badges yet**, and needs few. They are connected by definition,
  they have not left, and if they are watching the bar where their hand was says so in words
  (issue #143).

## And the finished match is that table with the standings over it

**The same table once more** (issue #130). A match ending used to replace the felt with a bare
list of scores: the last hand ever played in it simply vanished, at the one moment everybody
wants to see what the other hands actually held. So `Table.tsx` renders `gameEnd` as well,
reading the same `roundResult` the serializer already populates there — no second reveal
codepath, and therefore no way for the final round to be revealed differently from every other
one. `GameEnd` is drawn over it.

- **The table gives up its controls, and only those.** The topbar (leave and the settings) and
  the bottom slot (the Yaniv call, or the deal) do not render at `gameEnd`: the panel carries a
  settings button and the way out itself, and two of each on one screen would be two answers to
  the same tap. The felt keeps rendering — the deck count, the
  last discard and the line saying how the final round ended are the context the panel floats
  over, and all three are inert already. The hand and the seats are the scored round's, which is
  untappable by the same branch that makes it untappable at `roundEnd`.
- **Siblings, not composition.** `App.tsx` returns `Table` and `GameEnd` next to each other, the
  shape `Table` already uses for `CardsInFlight`: the panel is fixed to the viewport, so putting
  it *inside* the table's column would place a thing that is deliberately floating above one.
  Neither draws an error: what the room refuses is a toast over both (`shared/Toasts.tsx`),
  part of no layout, so nothing on the felt or the panel moves when one comes or goes.
- **No scrim.** The panel is opaque, like the settings modal, because there are cards behind it;
  the layer holding it is not, because those cards are half of what there is to look at, and
  dimming them would dim the very thing the standings are about.
- **The standings became a grid** rather than a row per player laid out on its own width, so
  every score starts in the same place and the column is compared by looking down it. Rows are
  still `li`s, spanning both tracks with `subgrid`, so each keeps its background and the
  winner's ring. Playing again and leaving sit side by side: two answers to one question, where
  stacked made the second read as a consequence of the first.

## A move is watched crossing that table

A position arriving is a move having happened, and the cards it moved are drawn crossing the
table on their way to where the position already has them (issue #69). What moved is decided
in the session core and off the wire (`flight.ts`, "Card flight" in `CONTEXT.md`); which of it
the screen can actually draw is `ghosts.ts`; where on the screen it happens is
`CardsInFlight.tsx`, the one file in this client that measures a rendered element. Seven
decisions, none of them about the rules of anything:

- **It asks the screen, not the geometry.** Every card at the table names itself in the
  markup (`data-card-id`, on `PlayingCard` itself — its mini variant is the one card that
  does not, being a picture of one; see the drawer below), every card on screen is measured
  after each render, and a move is flown by putting the card that has landed back where it
  was a moment ago and letting go — FLIP, and `flip.ts` is the whole of the arithmetic.
  Nothing repeats what the CSS worked out, so an arc, a gap or a card size can change
  underneath it and a card still flies to where it actually lands. Only the destination boxes are trusted to
  outlive the animation, which is why the ghost is placed there and moved back rather than
  the other way round.
- **The deck and every seat are measured as places, being the ends that are not cards.** A
  card drawn off the deck was nowhere on the screen a moment ago — the draw pile reaches a
  client as a count — and a card in somebody else's hand is nowhere on it now, that hand
  being a count too, drawn as a fan of backs. So the deck's element and each seat's are
  measured alongside the cards (`data-flight-box`, `DECK_BOX`, `seatBox`), and stand in at
  whichever end of a journey the client was never told a card id for. One box per seat and
  not per card: a hand held there is one place however many cards are in it. The seat's box
  *is* the middle card of its fan, laid out like every other card in it, with the box that
  gets measured turned back level inside it — two elements, because the fan turns about its
  hinge and the levelling has to turn about the card's own centre, and an element has one
  `transform-origin`. The CSS still does all the trigonometry, and what is measured is
  card-shaped rather than the bounding box of a rotated card, which is wider at every angle
  but a right one.
- **A card off the deck flies face down and turns over nowhere.** It was face down where it
  started, and where it lands the hand underneath is already showing its face: a flip at the
  end would animate a fact the position had stated before the card set off. A card off the
  discard pile has been public all along and flies as itself, from the place on the pile it
  has just left. Which way up follows from where it came from, so there is one decision
  rather than two that could disagree — with one addition for somebody else's draw off the
  deck, which has no face at all for anyone but them (ADR-0007) and so flies as a back named
  by the seat it is going to. The client re-derives none of that: `ghosts.ts` passes the
  wire's redaction through, and a ghost with no face is drawn as a back.
- **The ghost flies and the real card waits.** A card in the air leaves its landing place
  empty (`.landing .card`, `visibility` so the row is already laid out as it will settle), or
  the same card would be drawn twice — once sitting at the end of the other's journey. The
  *face* waits and never the control around it: the slapdown window opens on the viewer's own
  discard, so a hidden button would be an untappable window for the length of every flight,
  and a card still arriving in hand can be tapped into a selection before it has landed. A
  landing place is a place and not a card (`Ghost.into`): one card can be drawn in two of them
  at once, since a slapdown inside a flight puts the card still arriving in the hand onto the
  pile, and the place it has genuinely reached has nothing to wait for. **A seat is the one
  landing nothing waits at**: the fan there stands for a count the position has already
  settled, so there is no card at the end of that journey to be drawn twice — and a back too
  few would misstate the count the fan is there to show.
- **`FLIGHT_MS` is bounded by bot think time, not by the client.** 300ms, against the
  seconds a bot pauses before its move: what keeps a flight from being replaced before it
  finishes is the server's think time, not a client-side beat (issue #135, which retired the
  one there was). A network that bunches two broadcasts can cut a flight short — cosmetic,
  accepted, and only on a connection that has already stuttered.
- **A slapdown is the same journey, played harder** (issue #95). One card, sharper than a
  discard, on an accelerating curve where a discard decelerates, landing with a pop past its own
  size and a jolt across the whole table. Nothing in it is a second animation: the pop is a
  keyframe on the ghost already flying, and the jolt is a class the flight's own settling puts
  on the element every control is already inside — a transform, so hit-testing goes with it
  and a tap during the jolt lands where it looks like it lands.
- **Every duration is a plain number of its own** (`timing.ts`, issue #241): `SLAP_MS` quicker
  than `FLIGHT_MS` and the jolt shorter than the slap, by judgement rather than by
  derivation. They were once a chain, each a fraction of the flight, so the table retuned from
  one number — and so none of them could be tuned without moving the rest. A slapdown being
  *sharper than a discard* is now the comment on its constant, kept true by eye in play.
- **The jolt is the table's, not the pile's.** What a slapdown is worth showing is the room
  reacting to it; a pile that wobbled on its own would be a card doing something the position
  does not say it did. The known cost is that a transformed table is briefly the containing
  block for the settings modal, the one `fixed` thing inside it — invisible on a phone, where
  the table is the viewport, and cheaper than a wrapper around everything but the modal.
- **It is decorative, and that is a constraint.** Nothing locks, delays or waits on a
  flight; a player tapping through one plays exactly as they would with none, and whatever
  is still in the air when the screen moves on is dropped mid-flight.
- **Reduced motion is asked in code, not in CSS.** The rest of the client answers
  `prefers-reduced-motion` with a stylesheet rule, but a measured animation cannot be turned
  off from one — so the preference is read as a flight that never starts, and the table is
  the one it was before any of this existed. One gate covers all three parts of a slapdown:
  the pop rides the flight and the jolt is triggered by its finishing, so a flight that never
  happens takes both with it, and neither needs a rule of its own to suppress.

Every move at the table flies, whoever took it: the viewer's own between their hand and the
felt (issues #72, #73), and everybody else's between their seat and it (issue #74) — which is
what answers the complaint this started from, since "did they draw from the deck or the pile?"
is a question about somebody else's turn. Whose move it is decides only which boxes are asked
for; nothing downstream of `ghosts.ts` knows the difference, and a chain of bot turns already
arrives a think time apart, so each move flies inside its own.

## And the round before that one is read, not watched

A flight shows the move that just happened and is gone; the felt shows one moment of the
round. A player who looked away, or who dropped and came back, had no way to see the rest of
it — so the round's log gets a **drawer on the left edge of the table** (issues #89, #91),
newest move first, in mini cards — its arrow at the foot of that edge, just above the hand,
and the list growing up from it: the middle of the edge is where a lone left seat's name is
(#243). Six on a short phone is the one table where the lower left label still comes down
to meet it. `MoveHistory.tsx`, and four decisions:

- **The drawer is a pass-through, and so has no module under it.** The log arrives whole on
  the view, chronological like every other array on it, and already redacted per entry
  (ADR-0010): a `drawnCard` of null is not a gap to fill in but the answer, and is drawn face
  down exactly as an opponent's deck draw flies as a back. Reversing it, and how much of it
  fits before it scrolls, are presentation — so there is no counterpart here to `flight.ts` or
  `seating.ts`, nothing at that layer to be got wrong, and correspondingly nothing to test.
- **Open or closed belongs to the component alone.** No server round trip, nothing else on the
  screen changing with it, and nothing written down: `useState`, closed on every fresh mount,
  so a new round, a reconnect and a reload all start with the felt uncovered. It is the one
  piece of state on this table besides the flight, and like the flight it decides nothing.
- **A mini card is a picture of a card, and gives up its name for it** (`PlayingCard`'s one
  variant). The drawer is inside the measured screen and lists cards very likely also sitting
  on the felt; two elements answering to one `data-card-id` would leave `measure` holding
  whichever it walked into last. So a mini card carries no id: never measured, never flown,
  never a place left empty for an arrival.
- **It is drawn while the round is played and not after it.** At `roundEnd` the same table
  turns every hand face up and says how the round ended, which is the round's story told at
  full size in the seats — a drawer of icons over it would be competing with the reveal. The
  phase is what the check asks, not the presence of a result: `moveHistory` still arrives at
  `roundEnd`, and this screen simply stops drawing it.

## And the call that ended the round is announced over the seat that made it

A flight shows a move crossing the table, and a **Yaniv call crosses nothing** — it is the one
broadcast that leaves both facts a flight is read from exactly where they were. So the loudest
moment in a round arrived on the quietest treatment on the screen: a small grey chip in a
seat's score row and one line of text above the felt, at the same size and weight as
everything else on a screen that has just filled with revealed hands. The **call
announcement** (issues #124, #156) is the Yaniv call's counterpart to a flight, and the
decisions behind it are in [ADR-0018](adr/0018-the-call-announcement.md). Five of them are
about this table in particular:

- **It is anchored to the person, not to the felt.** `YANIV` over the caller's seat, `ASSAF`
  over the assafer's — or that seat's custom call for the kind, in the same colour (#238) —
  and over the viewer's own hand row when it is the viewer. Position is
  what says who, which is the whole difference between this and a larger copy of the line
  above the felt — and it is why the banner carries no name and no number, so it is glanced at
  rather than read. *Where* over the seat is decided by the screen's edges, so that no banner
  is ever off them (#234): a side seat's banner grows inward from its own edge, and the top
  seat's hangs from the top of the screen and grows down into the felt, centred on the screen —
  the top holding one seat at most (#242), the pair of top seats #234 anchored outward is gone.
- **The viewer's own anchor is the hand actually shown, not the live hand.** The caller can be
  the player the round has just knocked out, and at that scored round their hand is still on
  the screen, read off the round's own record — being dimmed out of the *next* round does not
  retract the last one. Anchoring to the live hand would deny a banner to the one player most
  deserving of one.
- **It sits in a box the seat already sized, and nothing here measures the DOM.** A card
  genuinely travels between two distant boxes, which is why `CardsInFlight.tsx` measures; a
  banner does not travel. What the seat gives up for it is its bounds — the word is wider than
  the seat — and a stacking context, so it is never drawn under a neighbour's
  cards. That takes two: the announcing seat is raised, and every seat isolates its own cards
  (#234), whose inline z-indexes would otherwise be ranked against the raised seat beside them
  — a five-card cascade outranks it.
- **A long word shrinks, then wraps** (#234's measured numbers, applied by #238). The size
  steps down by the length of the text as drawn — upper-cased in the viewer's locale — as a
  share of the full shout: up to 5 characters 1 (so `YANIV`/`ASSAF` are unchanged), 6 → 0.8,
  7–8 → 0.65, 9 and over 0.5, which is the floor (32.4px on a 360px phone). From there it
  wraps: as wide as its words up to `min(90vw, 27rem)`, centred, balanced, breaking mid-word
  where it must (`overflow-wrap: anywhere`). The custom-call rule's cap of 24 is what keeps the
  worst case — 24 of the widest Latin letter — within three lines over the most cramped seat,
  so nothing clamps or cuts the text; long runs of the few scripts wider than `W`, and
  `W`-heavy text with hostile spacing, may go past three lines downward and stay on screen
  sideways, an accepted exception. The step is chosen in `CallAnnouncement.tsx` and handed to
  the stylesheet as `--announce-scale`; still sized off the viewport, never off `--card-w`.
- **An Assafed round is staged, and both banners leave together.** The call, a beat, then the
  answer to it, so the round reads in the order it happened rather than as two simultaneous
  claims; then both held and both faded out at once, so the two seats the round turned on can
  be seen side by side before either goes. The beat (`ANNOUNCE_LEAD_MS`) and the hold
  (`ANNOUNCE_HOLD_MS`) are numbers of their own, as the entrance and the exit are — ADR-0018
  says why they are not the flight's, and why they are no longer one another's.
- **The seat's badge row gives up the two marks this now carries.** `yaniv` and `assaf` are
  gone from it. What carries the round once the banner has faded is the line above the felt,
  which names both players in a sentence, and the scorecard — which now speaks the same two
  colours, yellow for the call and red for the Assaf. The grey `milestone` chip has since gone
  too (spec #280): the score beside it now says so itself, by counting (below), and the
  scorecard's blue cell is the record. The `out` chip went last (spec #293): the Out badge and
  the red ring say it, and on a seat still counting a milestone both wait for the count to land.

**And the deal waits until the round has been seen** (issues #204, #205). "Deal next round"
takes the Yaniv call's slot, so a second tap on Yaniv!, or a thumb already on its way there,
would deal the round away before anybody had read it. The button is drawn disabled —
exactly as it is while `busy` — for `DEAL_HOLD_MS` from when it first appears for a scored
round, then goes live on its own, with no countdown. A number of its own, derived from no
animation and bounded by both neighbours: longer than an Assafed round's banners take to
*arrive*, so nobody deals before an Assaf has landed, and shorter than the server's auto-deal
delay. Nothing holds it past the banners' exit (#241), so a deal as soon as it goes live may cut
them off, unmounting them; accepted, the banners being inert to a tap and never holding up
play. (Not only a deal: the announcement is a one-shot, so *any* publication while it is up —
a toast, another seat dropping or coming back — ends it early too.) Keyed on the scorecard's
length, so a republication of the same round restarts nothing and every new scored round, a
reload and a resumed seat each get a hold of their own — which is why it does not ask
`bannerAt`, silent where there was no position before. Component state and one timer in `Table.tsx`, the jolt's shape; the session core
gets no clock, and `busy` keeps its one meaning. It is presentation and **not a rule**: the
server deals at any moment of `roundEnd`, so a CLI player, another browser past its own
hold, or the auto-deal can deal inside this one.

## And a total a milestone cut is watched landing, then draining

A round that leaves a seat exactly on a multiple of 50 takes 50 off it (docs/rules.md §7),
and the folded label (`195 + 5 = 200 pts`) — plus a grey chip — was the whole of it: the
rule's one moment of luck, read as arithmetic. The **milestone countdown** (#275, prototyped in
#279, specified by #280) shows the total landing on the multiple and falling away from it:
`20 + 30 = 50 pts`, in milestone blue with a glow, drained **linearly** to `20 + 30 = 0 pts` over
`MILESTONE_COUNT_MS` (2000ms), then in one frame the folded `20 - 20 = 0 pts` back in ink. Every
milestone seat counts at once, the viewer's own footer included, and a spectator sees the seats
still playing count. What a line says at any moment is `countFrame` in `milestone.ts`, tested;
when it starts is the session's one-shot (`countdownFrom`, `docs/client-session.md`).

- **It outlives a republication, where the banners do not.** The session hands over the count's
  *start* as a one-shot, cleared by the next publication of anything — a peer dropping, a seat
  coming back. A banner cut off by that loses a little of a sequence that has already said its
  word; a total cut off halfway through draining snaps to a number the viewer never saw it
  reach, which reads as a glitch. So `Table.tsx` latches the count in component state, keyed on
  the scorecard's length (as the deal hold is) and on the phase the round was scored in. It is
  live while both still hold (`countLive`, tested). A deal and a departure that ends the match
  both end it by moving the phase. At `gameEnd` the same table stays mounted under the
  standings (`App.tsx`) and the scorecard does not grow, so the round alone would not end it. A
  dropped socket ends it by unmounting the table. None of them replays it, and a latch is dropped
  once it is not live, so it cannot match a later position by coincidence (`latchCount`, tested).
  One clock for the whole table drives every counting seat (`countClock.ts`, tested), stopping
  once the count lands and cancelled by its cleanup, so no frame callback outlives the table.
  **It is a store the counting lines subscribe to, not the table's state**: held there, every
  frame re-rendered the whole table, and every table render measures every card on it for the
  flights. So a frame re-renders the counting lines alone, and the table re-renders twice a
  count — at the latch, and at the landing, when the namecards may wear the red ring.
- **It starts with the call, not after it.** The count begins on the scored position's arrival,
  the same instant the first banner starts to arrive — so on an Assafed caller who hit a
  milestone it runs under the banner. Waiting for the banners would put it after the deal hold,
  where a prompt deal would cut it off before it began; starting together, the total has landed
  as the hold lifts, and the count holds nothing up.
- **Going out waits for it.** On a seat that hit a milestone and still went out, the red ring
  and the Out badge are withheld until the count lands (amended on review, #281): shown from the first
  frame, either would give away how the count ends. A seat that went out with no milestone
  shows both at once, as it always has, and one the milestone saved gets nothing extra.
- **The total throbs while it drains** (#284): a scale of 1 to 1.1 and back every
  `MILESTONE_PULSE_MS` (250ms, a steady 4Hz), on a raised cosine (`pulseScale`), read off the
  same clock as the count — the beat that says the number is still being acted on. Only the
  total throbs: `countFrame` hands the table the sentence before it (`lead`) so the number sits
  in a box of its own, and a transform, so nothing beside it moves. It rests at exactly 1 once
  landed. Under reduced motion there is no throb and everything else is unchanged — the drain,
  the flip and the Out badge waiting — the preference read once as the count is latched, as a flight
  reads it, a scale set from code being out of a stylesheet's reach.
- **A laser ring is traced round the namecard as it begins** (#285), and **it measures
  nothing.** `MilestoneRing.tsx`, drawn by `ScoredDetail` inside the namecard's own box — an
  opponent's label, the viewer's footer — sends a white-hot head once round it over
  `MILESTONE_RING_MS` (420ms, eased in and out), a blue trail falling off behind it over 80% of
  the lap, white for its first seventh; the whole ring then fades over `MILESTONE_RING_FADE_MS`
  (180ms) and is unmounted, all of it read off the count's one clock (`ringFrame`, tested).
  Every rect carries `pathLength="100"` and its dashes are unitless attributes in those units,
  so the browser does the perimeter's arithmetic and `CardsInFlight.tsx` stays the one file
  that reads a rect off the page. **The cost, accepted:** the head is a share of the perimeter,
  not variant A's 8px — tuned to read as A's on a seat label, and proportionally longer on the
  long footer. The geometry is attributes too (`width="100%"` on an SVG inset by half the
  stroke), the spec's fallback taken up front, since not every engine applies CSS to SVG
  geometry. It runs under a call banner (`z-index` 9, inside a seat's own stacking context).
  The footer is not a stacking context, so its ring is lowered to 4. That puts it under the
  finished match's standings (`.final`, 5) and the scorecard's backdrop (`.modal`, 10), which
  it would otherwise be traced across. Under reduced motion it is a blue glow
  rising and falling on the namecard instead — a keyframe of `MILESTONE_GLOW_MS` (700ms), no
  sweep and no scale — chosen on the same latched preference as the throb. Both are
  `aria-hidden`, and the draining number is not a live region: the line above the felt and the
  scorecard carry the fact, as they do for the banners.

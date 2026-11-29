/**
 * The match's running record, and the button in the bottom bar that holds it up.
 *
 * A player mid-match can see where everybody stands right now — the totals are on the felt
 * and the round just scored is spelled out as an equation — but not how anybody got there.
 * This is that: rows are rounds, oldest at the top, columns are the room's seats, and each
 * cell is the total that round left a player on. Three colours carry what happened (yellow
 * called, red Assafed, blue was cut by a milestone — the table's own colours for the two
 * that matter, issue #156), and nothing else is on the card: no
 * caption, no legend, no totals row. It is a sheet of paper, not a report.
 *
 * The control sits **in the viewer's own name bar**, to the left of their name, rather than
 * in the top shelf beside the settings and the way out — the card is about the match being
 * played, and it is opened from the row that says where this player stands in it. It is
 * offered while a round is being played and while one is being scored, to spectators as
 * well: the bottom bar is theirs too, and a player the match has gone on without has more
 * reason to want the history than anybody.
 *
 * **Not once the match is over.** The standings already answer the question the card is
 * opened for, and the panel they are drawn on covers this bar — so offering it there would
 * mean either moving the control for one phase or making that panel ignore taps.
 *
 * Whether it is open is this component's own state, as the settings dialog's is: nothing on
 * the wire knows or cares that somebody is looking at a panel. It is read as *open and the
 * match is not over*, so the final Yaniv closes the card as a function of the position
 * rather than through an effect chasing the phase — an effect would draw the card for one
 * frame and then take it away, which reads as an animation, and no animation was asked for.
 */

import { useState } from "react";
import type { PlayerGameView } from "@yaniv/shared";
// PROTOTYPE (#307): the variants replace the Modal below; `?open` opens the card on load.
import { PrototypeScorecard } from "./PrototypeScorecard.tsx";
import { PrototypeSwitcher } from "../shared/PrototypeSwitcher.tsx";

/** What the panel is called to a screen reader. It is never drawn — see below. */
const TITLE = "Scorecard";

/**
 * A grid of rows, which is what a scorecard looks like on paper — and an X once the card is
 * up, in the same place, because the way out of something should be where the way in was.
 * `aria-hidden`: the button around it says what it is in words.
 */
function CardIcon({ open }: { open: boolean }) {
  return (
    <svg
      className="topbar__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
    >
      {open ? (
        <>
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </>
      ) : (
        <>
          <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
          <line x1="3.5" y1="9.5" x2="20.5" y2="9.5" />
          <line x1="3.5" y1="14.5" x2="20.5" y2="14.5" />
          <line x1="9" y1="4.5" x2="9" y2="19.5" />
        </>
      )}
    </svg>
  );
}

export function Scorecard({ view }: { view: PlayerGameView }) {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).has("open"));

  // The one read of the phase here, and the reason the card needs no effect to close it.
  const over = view.phase === "gameEnd";
  const showing = open && !over;

  return (
    <>
      {!over && (
        <button
          className={`you__card ${showing ? "you__card--open" : ""}`}
          type="button"
          aria-label={showing ? `Close the ${TITLE.toLowerCase()}` : TITLE}
          aria-haspopup="dialog"
          aria-expanded={showing}
          onClick={() => setOpen(!showing)}
        >
          <CardIcon open={showing} />
        </button>
      )}

      <PrototypeSwitcher />
      {showing && <PrototypeScorecard view={view} onClose={() => setOpen(false)} />}
    </>
  );
}

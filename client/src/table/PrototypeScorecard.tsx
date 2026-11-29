/**
 * PROTOTYPE (#307) — throwaway. Four variants of the scorecard dialog, switchable with
 * `?variant=A|B|C|D` over the real table:
 *
 * - **A, sheet:** #303's bottom sheet as it lands, the grid restyled in place. Paper rule kept.
 * - **B, drawer:** anchored above the viewer's bar, no scrim; the table stays live. Cells are
 *   filled chips rather than coloured digits. Paper rule kept.
 * - **C, page:** takes the whole screen. Title, sticky mini-plates as column heads with the
 *   current total, a word under each marked cell, a legend. Paper rule broken on purpose.
 * - **D, seats down:** transposed. A row per seat with its name and total, rounds across,
 *   newest at the right. Names get room; rounds scroll sideways instead.
 *
 * `?fake=0` shows the real match's card instead of the fake one. Copy values, not code.
 * Lives on `prototype/scorecard` only; never merge.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PlayerGameView } from "@yaniv/shared";
import type { Badge } from "../status.ts";
import { SeatBadge } from "./SeatBadge.tsx";
import { scorecardGrid, type ScorecardCell } from "../scorecard.ts";
import { fakeGrid, type ProtoGrid } from "../prototypeScorecardData.ts";
import { param, usePrototypeVariant } from "../prototypeVariant.ts";

export function prototypeGrid(view: PlayerGameView): ProtoGrid {
  if (new URLSearchParams(location.search).get("fake") !== "0") {
    return fakeGrid(view.you.name, {
      seats: param("seats", 6),
      maxScore: param("max", 150),
      seed: param("seed", 31),
      rounds: param("rounds", 12),
    });
  }
  const { columns, rows } = scorecardGrid(view);
  const seats = [view.you, ...view.opponents];
  return {
    maxScore: view.settings.maxScore,
    rows,
    columns: columns.map((c) => {
      const seat = seats.find((s) => s.id === c.playerId)!;
      return {
        ...c,
        isYou: seat.id === view.you.id,
        isBot: "isBot" in seat ? seat.isBot : false,
        status: seat.departed ? "left" : seat.outInRound !== null ? "out" : "in",
        total: rows.length ? seat.score : null,
      };
    }),
  };
}

const useEscape = (onClose: () => void) =>
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onClose]);

const toBottom = (box: HTMLElement | null) => {
  if (box) box.scrollTop = box.scrollHeight;
};
const toRight = (box: HTMLElement | null) => {
  if (box) box.scrollLeft = box.scrollWidth;
};

const Cross = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);
const Person = () => (
  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor"
    strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
  </svg>
);
const Robot = () => (
  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor"
    strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="4" y="8" width="16" height="12" rx="3" />
    <path d="M12 8V4M9 14h.01M15 14h.01" />
  </svg>
);

const toneClass = (cell: ScorecardCell) =>
  cell.played && cell.tone ? `psc-tone--${cell.tone}` : "";

const TAG = { yaniv: "Yaniv", assaf: "Assaf", milestone: "−50" } as const;

/* ---------------------------------------------------------------- A: sheet */

function VariantA({ grid, onClose }: { grid: ProtoGrid; onClose: () => void }) {
  useEscape(onClose);
  return (
    <div className="psA" onClick={onClose}>
      <div className="psA__panel" role="dialog" aria-label="Scorecard" onClick={(e) => e.stopPropagation()}>
        <div className="psA__handle" aria-hidden="true" />
        <div className="psA__scroll" ref={toBottom}>
          <table className="psA__grid">
            <thead>
              <tr>
                <th scope="col"><span className="offscreen">Round</span></th>
                {grid.columns.map((c) => (
                  <th scope="col" key={c.playerId}
                    className={`${c.isYou ? "psA__you" : ""} ${c.status !== "in" ? "psA__gone" : ""}`}>
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.rows.map((r) => (
                <tr key={r.roundNumber}>
                  <th scope="row">{r.roundNumber}</th>
                  {r.cells.map((cell, i) => (
                    <td key={i} className={`${toneClass(cell)} ${grid.columns[i]!.isYou ? "psA__you" : ""}`}>
                      {cell.played ? cell.total : ""}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------------- B: drawer */

function VariantB({ grid, onClose }: { grid: ProtoGrid; onClose: () => void }) {
  useEscape(onClose);
  // Sits on top of the viewer's bar, wherever it is: measured, so it survives #306 moving it.
  const [bottom, setBottom] = useState(60);
  useLayoutEffect(() => {
    const bar = document.querySelector(".you");
    if (bar) setBottom(innerHeight - bar.getBoundingClientRect().top + 6);
  }, []);
  return (
    <div className="psB" role="dialog" aria-label="Scorecard" style={{ bottom }}>
      <div className="psB__scroll" ref={toBottom}>
        <table className="psB__grid">
          <thead>
            <tr>
              <th scope="col"><span className="offscreen">Round</span></th>
              {grid.columns.map((c) => (
                <th scope="col" key={c.playerId}
                  className={`${c.isYou ? "psB__you" : ""} ${c.status !== "in" ? "psB__gone" : ""}`}>
                  <span>{c.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((r) => (
              <tr key={r.roundNumber}>
                <th scope="row">{r.roundNumber}</th>
                {r.cells.map((cell, i) => (
                  <td key={i}>
                    {cell.played && <span className={`psB__chip ${toneClass(cell)}`}>{cell.total}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- C: page */

function VariantC({ grid, onClose }: { grid: ProtoGrid; onClose: () => void }) {
  useEscape(onClose);
  const round = grid.rows.at(-1)?.roundNumber ?? 0;
  return (
    <div className="psC" role="dialog" aria-label="Scorecard">
      <header className="psC__bar">
        <div>
          <h2 className="psC__title">Scorecard</h2>
          <p className="psC__sub">Round {round} · out past {grid.maxScore}</p>
        </div>
        <button type="button" className="psC__close" aria-label="Close the scorecard" onClick={onClose}>
          <Cross />
        </button>
      </header>
      <div className="psC__scroll" ref={toBottom}>
        <table className="psC__grid">
          <thead>
            <tr>
              <th scope="col"><span className="offscreen">Round</span></th>
              {grid.columns.map((c) => (
                <th scope="col" key={c.playerId}>
                  <div className={`psC__plate ${c.isYou ? "psC__plate--you" : ""} ${c.status !== "in" ? "psC__plate--gone" : ""}`}>
                    <span className="psC__badge">{c.isYou ? <Person /> : c.isBot ? <Robot /> : null}</span>
                    <span className="psC__name">{c.name}</span>
                    <span className="psC__total">
                      {c.status === "left" ? "left" : c.status === "out" ? "out" : c.total ?? "–"}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.rows.map((r) => (
              <tr key={r.roundNumber}>
                <th scope="row">{r.roundNumber}</th>
                {r.cells.map((cell, i) => (
                  <td key={i} className={toneClass(cell)}>
                    {cell.played ? (
                      <>
                        <span className="psC__num">{cell.total}</span>
                        {cell.tone && <span className="psC__tag">{TAG[cell.tone]}</span>}
                        {!cell.tone && cell.total > grid.maxScore && <span className="psC__tag psC__tag--out">out</span>}
                      </>
                    ) : (
                      <span className="psC__blank" aria-hidden="true">·</span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <footer className="psC__legend">
        <span><i className="psC__dot psC__dot--yaniv" />Called Yaniv</span>
        <span><i className="psC__dot psC__dot--assaf" />Assaf</span>
        <span><i className="psC__dot psC__dot--milestone" />Milestone −50</span>
      </footer>
    </div>
  );
}

/* ----------------------------------------------------------- D: seats down */

function VariantD({ grid, onClose }: { grid: ProtoGrid; onClose: () => void }) {
  useEscape(onClose);
  return (
    <div className="psA" onClick={onClose}>
      <div className="psA__panel psD" role="dialog" aria-label="Scorecard" onClick={(e) => e.stopPropagation()}>
        <div className="psA__handle" aria-hidden="true" />
        <div className="psD__scroll" ref={toRight}>
          <table className="psD__grid">
            <thead>
              <tr>
                <th scope="col"><span className="offscreen">Player</span></th>
                {grid.rows.map((r) => (
                  <th scope="col" key={r.roundNumber}>{r.roundNumber}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grid.columns.map((c, i) => (
                <tr key={c.playerId} className={c.status !== "in" ? "psD__gone" : ""}>
                  <th scope="row" className={c.isYou ? "psD__you" : ""}>
                    <span className="psD__name">{c.name}</span>
                    <span className="psD__total">
                      {c.status === "left" ? "left" : c.status === "out" ? "out" : c.total ?? "–"}
                    </span>
                  </th>
                  {grid.rows.map((r) => {
                    const cell = r.cells[i]!;
                    return (
                      <td key={r.roundNumber} className={toneClass(cell)}>
                        {cell.played ? cell.total : ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------- E: C's cells, D's layout */

/**
 * Pull the sheet down to close it: drag from the handle strip, and past a third of the way
 * (or a quick flick) it goes; short of that it springs back.
 */
function useSwipeDown(onClose: () => void) {
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ y: number; t: number } | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      start.current = { y: e.clientY, t: performance.now() };
      setDragging(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (start.current) setDy(Math.max(0, e.clientY - start.current.y));
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!start.current) return;
      const moved = Math.max(0, e.clientY - start.current.y);
      const speed = moved / Math.max(1, performance.now() - start.current.t);
      const height = panel.current?.offsetHeight ?? 400;
      start.current = null;
      setDragging(false);
      if (moved > height / 3 || speed > 0.6) onClose();
      else setDy(0);
    },
  };
  return { dy, dragging, panel, handlers: { ...handlers, onPointerCancel: handlers.onPointerUp } };
}

function VariantE({ grid, onClose }: { grid: ProtoGrid; onClose: () => void }) {
  useEscape(onClose);
  const { dy, dragging, panel, handlers } = useSwipeDown(onClose);
  return (
    <div className="psA" onClick={onClose} style={{ background: `rgb(0 0 0 / ${55 * (1 - Math.min(dy / 600, 0.5))}%)` }}>
      <div
        ref={panel}
        className="psA__panel psE"
        role="dialog"
        aria-label="Scorecard"
        onClick={(e) => e.stopPropagation()}
        style={{ transform: `translateY(${dy}px)`, transition: dragging ? "none" : "transform 160ms ease-out" }}
      >
        <div className="psE__grip" {...handlers}>
          <div className="psA__handle" aria-hidden="true" />
        </div>
        <div className="psE__body">
          {/* The seats: the table's own nameplates, so the card reads as the table's. */}
          <div className="psE__plates" {...handlers}>
            <div className="psE__corner" />
            {grid.columns.map((c) => {
              const badges: Badge[] =
                c.status === "left" ? ["left"] : [...(c.status === "out" ? (["out"] as const) : []), ...(c.isBot ? (["bot"] as const) : [])];
              return (
                <div key={c.playerId} className={`psE__seat ${c.status !== "in" ? "table-seat--out" : ""}`}>
                  <div className={`table-seat__label ${c.isYou ? "psE__plate--you" : ""}`}>
                    <div className="table-seat__top">
                      <span className="table-seat__name" title={c.name}>{c.name}</span>
                      {c.isYou && (
                        <span className="seat-badge" role="img" aria-label="you" title="you"><Person /></span>
                      )}
                      {badges.map((b) => <SeatBadge badge={b} key={b} />)}
                    </div>
                    <div className="table-seat__detail">
                      <span className="table-seat__score">
                        {c.total ?? "–"}
                        <span className="table-seat__pts">pts</span>
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {/* The rounds, newest at the right, scrolled there as the sheet opens. */}
          <div className="psE__rounds" ref={toRight}>
            <div className="psE__head" {...handlers}>
              {grid.rows.map((r) => <span key={r.roundNumber}>{r.roundNumber}</span>)}
            </div>
            {grid.columns.map((c, i) => (
              <div key={c.playerId} className={`psE__lane ${c.status !== "in" ? "psE__lane--gone" : ""}`}>
                {grid.rows.map((r) => {
                  const cell = r.cells[i]!;
                  return (
                    <span key={r.roundNumber} className={`psE__cell ${toneClass(cell)}`}>
                      {cell.played ? (
                        <>
                          <span className="psC__num">{cell.total}</span>
                          {cell.tone && <span className="psC__tag">{TAG[cell.tone]}</span>}
                          {!cell.tone && cell.total > grid.maxScore && <span className="psC__tag psC__tag--out">out</span>}
                        </>
                      ) : (
                        <span className="psC__blank" aria-hidden="true">·</span>
                      )}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PrototypeScorecard({ view, onClose }: { view: PlayerGameView; onClose: () => void }) {
  const variant = usePrototypeVariant();
  const close = useCallback(onClose, [onClose]);
  const grid = prototypeGrid(view);
  if (variant === "B") return <VariantB grid={grid} onClose={close} />;
  if (variant === "C") return <VariantC grid={grid} onClose={close} />;
  if (variant === "D") return <VariantD grid={grid} onClose={close} />;
  if (variant === "E") return <VariantE grid={grid} onClose={close} />;
  return <VariantA grid={grid} onClose={close} />;
}

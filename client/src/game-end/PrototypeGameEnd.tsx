/**
 * PROTOTYPE (#308) — throwaway. Variants B–D of the game-end standings, drawn over the real
 * finished table; A is today's `GameEnd`, as kit restyles it. Switch with `?variant=`, and
 * load a generated finished match with `?fake=win|lose|three|walkover`.
 * Lives on `prototype/game-end` only; never merge.
 *
 *   B  Results sheet      a short sheet, no scrim: ranked rows with how long each seat lasted
 *   C  On the table       no panel: each plate wears its place, the bar becomes the actions
 *   D  Last one standing  a page over the scrim: a survival chart, and a peek at the table
 *   E  A, revised         the pick: A's panel on Raised, nameplate rows, actions side by side,
 *                         and a scorecard button in the top bar
 */
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { PlayerGameView } from "@yaniv/shared";
import { standings } from "@yaniv/shared";
import { Badge } from "../shared/Badge.tsx";
import { Icon } from "../shared/Icon.tsx";
import { WayOut } from "../shared/WayOut.tsx";
import { SettingsDialog } from "../settings/SettingsDialog.tsx";
import { Scorecard } from "../table/Scorecard.tsx";

interface Props {
  view: PlayerGameView;
  busy: boolean;
  onPlayAgain: () => void;
  onExit: () => void;
}

interface Row {
  id: string;
  place: number;
  name: string;
  score: number;
  isYou: boolean;
  isBot: boolean;
  won: boolean;
  departed: boolean;
  /** The round this seat went out or left in; null for the winner. */
  lastRound: number | null;
}

function rowsOf(view: PlayerGameView): Row[] {
  const roster = [view.you, ...view.opponents];
  const winners = view.winnerIds ?? [];
  return standings(view).map((s, i) => {
    const seat = roster.find((p) => p.id === s.playerId)!;
    return {
      id: s.playerId,
      place: i + 1,
      name: s.name,
      score: s.score,
      isYou: s.playerId === view.you.id,
      isBot: "isBot" in seat ? seat.isBot : false,
      won: winners.includes(s.playerId),
      departed: s.departed,
      lastRound: seat.outInRound,
    };
  });
}

const ordinal = (n: number) => `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n] ?? "th"}`;

const fate = (r: Row) =>
  r.won ? "Last one in" : r.departed ? `Left in round ${r.lastRound}` : `Out in round ${r.lastRound}`;

function headline(rows: Row[]) {
  const w = rows.find((r) => r.won);
  if (!w) return "Match over";
  return w.isYou ? "You win" : `${w.name} wins`;
}

function Badges({ r }: { r: Row }) {
  return (
    <>
      {r.isYou && <Badge icon="person" label="You" />}
      {r.isBot && <Badge icon="robot" label="Bot" />}
      {r.departed && <Badge icon="left" label="Left" />}
    </>
  );
}

function Actions({ busy, onPlayAgain, onExit, className }: Props & { className: string }) {
  return (
    <div className={className}>
      <button className="button button--main" type="button" onClick={onPlayAgain} disabled={busy}>
        Play again
      </button>
      <WayOut busy={busy} onExit={onExit} />
    </div>
  );
}

function TopBar({ view }: { view: PlayerGameView }) {
  return (
    <div className="pge-top">
      <div className="topbar">
        <SettingsDialog settings={view.settings} />
      </div>
    </div>
  );
}

/* ── B: results sheet ─────────────────────────────────────────────────────── */

function VariantB(props: Props) {
  const rows = rowsOf(props.view);
  const winner = rows.find((r) => r.won);
  return (
    <div className="pge-b">
      <TopBar view={props.view} />
      <section className="pge-b__sheet" aria-labelledby="pge-b-head">
        <header className="pge-b__head">
          <span className="pge-b__crown">
            <Icon name="crown" size={20} />
          </span>
          <h1 id="pge-b-head" className="pge-b__title">
            {headline(rows)}
          </h1>
          <span className="pge-b__rounds">
            {props.view.roundNumber} rounds
          </span>
        </header>
        <ol className="pge-b__list">
          {rows.map((r) => (
            <li key={r.id} className={`pge-b__row${r.won ? " pge-b__row--won" : ""}${r.isYou ? " pge-b__row--you" : ""}`}>
              <span className="pge-b__place">{r.place}</span>
              <span className="pge-b__who">
                <span className="pge-b__name">{r.name}</span>
                <span className="pge-b__fate">{fate(r)}</span>
              </span>
              <span className="pge-b__badges">
                <Badges r={r} />
              </span>
              <span className="pge-b__score">
                {r.score}
                <span className="pge-b__pts"> pts</span>
              </span>
            </li>
          ))}
        </ol>
        {winner === undefined && <p className="pge-b__fate">No winner was named.</p>}
        <Actions {...props} className="pge-b__actions" />
      </section>
    </div>
  );
}

/* ── C: on the table ──────────────────────────────────────────────────────── */

/** Finds each seat's plate on the real table by its name, and pins a place chip to it. */
function usePlates(rows: Row[]) {
  const [plates, setPlates] = useState<{ el: Element; row: Row }[]>([]);
  const [felt, setFelt] = useState<Element | null>(null);
  useLayoutEffect(() => {
    const found: { el: Element; row: Row }[] = [];
    document.querySelectorAll(".table-seat__label").forEach((el) => {
      const name = el.querySelector(".table-seat__name")?.getAttribute("title");
      const row = rows.find((r) => r.name === name && !r.isYou);
      if (row) found.push({ el, row });
    });
    setPlates(found);
    setFelt(document.querySelector(".felt"));
    document.body.classList.add("pge-c-on");
    return () => document.body.classList.remove("pge-c-on");
  }, [rows.map((r) => r.id).join()]);
  return { plates, felt };
}

function VariantC(props: Props) {
  const rows = rowsOf(props.view);
  const { plates, felt } = usePlates(rows);
  const you = rows.find((r) => r.isYou)!;
  const winner = rows.find((r) => r.won);
  const others = rows.length - 1;
  return (
    <>
      <TopBar view={props.view} />
      {plates.map(({ el, row }) =>
        createPortal(
          <span className={`pge-c__chip${row.won ? " pge-c__chip--won" : ""}`} aria-label={`${ordinal(row.place)} place`}>
            {row.won ? <Icon name="crown" size={14} /> : ordinal(row.place)}
          </span>,
          el,
          row.id,
        ),
      )}
      {felt && createPortal(
      <section className="pge-c__banner" aria-labelledby="pge-c-head">
          <h1 id="pge-c-head" className="pge-c__title">
            {winner?.isYou && <Icon name="crown" size={22} />} {headline(rows)}
          </h1>
          <p className="pge-c__line">
            {winner?.isYou
              ? `Last of ${rows.length} standing, after ${props.view.roundNumber} rounds`
              : `You finished ${ordinal(you.place)} of ${others + 1} · ${fate(you).toLowerCase()}`}
          </p>
        </section>,
        felt,
      )}
      <div className="pge-c__bar">
        <div className={`pge-c__you${you.won ? " pge-c__you--won" : ""}`}>
          <span className="pge-c__you-place">{you.won ? <Icon name="crown" size={16} /> : ordinal(you.place)}</span>
          <span className="pge-c__you-name">{you.name}</span>
          <span className="pge-c__you-score">
            {you.score}
            <span className="pge-b__pts"> pts</span>
          </span>
        </div>
        <Actions {...props} className="pge-c__actions" />
      </div>
    </>
  );
}

/* ── D: last one standing ─────────────────────────────────────────────────── */

function VariantD(props: Props) {
  const rows = rowsOf(props.view);
  const winner = rows.find((r) => r.won);
  const rounds = props.view.roundNumber;
  const [peek, setPeek] = useState(false);

  if (peek)
    return (
      <>
        <TopBar view={props.view} />
        <button type="button" className="button pge-d__back" onClick={() => setPeek(false)}>
          <Icon name="crown" size={18} /> Back to the standings
        </button>
      </>
    );

  return (
    <div className="pge-d">
      <TopBar view={props.view} />
      <section className="pge-d__page" aria-labelledby="pge-d-head">
        <header className="pge-d__hero">
          <span className="pge-d__crown">
            <Icon name="crown" size={36} />
          </span>
          <p className="pge-d__label">{winner ? "Winner" : "Match over"}</p>
          <h1 id="pge-d-head" className="pge-d__winner">
            {winner ? (winner.isYou ? "You" : winner.name) : ""}
          </h1>
          <p className="pge-d__line">
            {winner
              ? `outlasted ${rows.length - 1} ${rows.length === 2 ? "player" : "players"} over ${rounds} ${rounds === 1 ? "round" : "rounds"}`
              : ""}
          </p>
        </header>

        <div className="pge-d__chart" role="list">
          {rows.map((r) => {
            const lasted = r.won ? rounds : (r.lastRound ?? rounds);
            return (
              <div
                role="listitem"
                key={r.id}
                className={`pge-d__row${r.won ? " pge-d__row--won" : ""}${r.departed ? " pge-d__row--left" : ""}${r.isYou ? " pge-d__row--you" : ""}`}
              >
                <span className="pge-d__name">
                  <span className="pge-d__name-text">{r.name}</span>
                  <Badges r={r} />
                </span>
                <span className="pge-d__track" aria-label={fate(r)}>
                  <span className="pge-d__bar" style={{ width: `${(lasted / rounds) * 100}%` }}>
                    <span className="pge-d__end">{r.won ? "" : r.departed ? "left" : `R${lasted}`}</span>
                  </span>
                </span>
                <span className="pge-d__score">{r.score}</span>
              </div>
            );
          })}
          <div className="pge-d__axis" aria-hidden="true">
            <span>Round 1</span>
            <span>Round {rounds}</span>
          </div>
        </div>

        <div className="pge-d__foot">
          <button type="button" className="button button--quiet" onClick={() => setPeek(true)}>
            See the table
          </button>
          <Actions {...props} className="pge-d__actions" />
        </div>
      </section>
    </div>
  );
}

/* ── E: A, revised (the pick, with review notes 1–6) ─────────────────────── */

function VariantE(props: Props) {
  const rows = rowsOf(props.view);
  return (
    <div className="final">
      <div className="topbar">
        <SettingsDialog settings={props.view.settings} />
      </div>
      <section className="final__panel pge-e__panel" aria-labelledby="final-headline">
        <h1 className="final__headline" id="final-headline">
          {headline(rows)}
        </h1>
        <ul className="pge-e__list">
          {rows.map((r) => (
            <li
              key={r.id}
              className={`pge-e__plate${r.won ? " pge-e__plate--won" : ""}${r.departed ? " pge-e__plate--left" : ""}`}
            >
              <span className="pge-e__name" title={r.name}>
                {r.name}
              </span>
              <span className="pge-e__badges">
                <Badges r={r} />
              </span>
              <span className="pge-e__score">
                {r.score}
                <span className="pge-e__pts">pts</span>
              </span>
            </li>
          ))}
        </ul>
        <div className="pge-e__actions">
          <Scorecard view={props.view} trigger="icon" />
          <button className="button button--main" type="button" onClick={props.onPlayAgain} disabled={props.busy}>
            Play again
          </button>
          <WayOut busy={props.busy} onExit={props.onExit} />
        </div>
      </section>
    </div>
  );
}

export function PrototypeGameEnd({ variant, ...props }: Props & { variant: "B" | "C" | "D" | "E" }) {
  if (variant === "E") return <VariantE {...props} />;
  if (variant === "B") return <VariantB {...props} />;
  if (variant === "C") return <VariantC {...props} />;
  return <VariantD {...props} />;
}

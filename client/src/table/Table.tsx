/**
 * The table: enough of the game to play a turn against, the turn itself, and the moment
 * after the last one.
 *
 * **One screen for `playing`, `roundEnd` and `gameEnd`** (issues #78, #130). A round being
 * scored is the next moment of the hand that was just played, not a different page: the
 * seats stay where they are, the corner icons stay in the corner, and the felt stays under
 * them. What changes is only what actually changed — every hand turns face up in the seat it
 * was already in, each label swaps a running score for what the round made of it, the line
 * above the felt says how the round ended instead of whose turn it is, and the Yaniv call
 * becomes the deal. Three slots change meaning with the phase; nothing on the screen moves.
 *
 * A match ending is the same table again, once more: the last round stays revealed exactly
 * as it was a moment before, and `GameEnd` is drawn over it as a panel (issue #130). What
 * this screen does there is *stop offering things* — the topbar and the bottom slot are the
 * controls a finished match has no use for, and every one of them the panel either carries
 * itself or has replaced. The felt keeps rendering: the deck count, the last discard and the
 * line saying how the final round ended are what the panel is floating over.
 *
 * The seats are placed by the same calculation in both phases — the roster in its own order,
 * sorted by `byRelativeSeat` so the sweep always starts one place along from the viewer's own
 * seat — and the round's own record is looked up against whoever is already sitting there.
 * Two placements could disagree; one cannot. The roster and never turn order (issue #144):
 * a seat holds its place as players go out, and a seat that is out is drawn dim in it.
 *
 * A turn is two taps and no button. Cards are tapped to build a selection, and the next
 * tap — on the deck, or on an end of the face-up discard — *is* the commit: the selection
 * is discarded and that card drawn, in one action, because the engine has no state in
 * between (see "Turn model" in `docs/architecture.md`, and "Selection" in CONTEXT.md).
 *
 * Draw targets are dead until the selection is a legal discard, so an illegal set is
 * never offered rather than being sent and refused. That is the only rule this screen
 * enforces, and it enforces it out of the same rulebook the server judges by (ADR-0002) —
 * a round trip to be told no is 50-200ms of nothing, which on a phone is indistinguishable
 * from a tap that did not register. Everything the server owns is left to the server:
 * playing out of turn is offered, sent, and answered with `NOT_YOUR_TURN`.
 *
 * Nothing about the *game* is stateful here. The selection lives in the session core,
 * because it has to survive views arriving underneath it. The state on this screen is the
 * flight (`useCardFlight`), which is a picture of a move already played and decides nothing
 * — see `CardsInFlight.tsx` — the deal hold, which is how long a scored round is presented
 * before its button goes live (issue #205), and the milestone count, a total draining from
 * the multiple of 50 it landed on (spec #280). None of them decides anything about the game.
 */

import type { CSSProperties } from "react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type {
  OpponentView,
  PlayerGameView,
  PlayerRoundResultView,
  SelfView,
} from "@yaniv/shared";
import { handValue } from "@yaniv/shared";
import { CardsInFlight, useCardFlight } from "./CardsInFlight.tsx";
import { MoveHistory } from "./MoveHistory.tsx";
import { PrototypeSwitcher } from "../shared/PrototypeSwitcher.tsx";
import { ProtoIcon, RoomMenu } from "./PrototypeControls.tsx";
import { forcedCall, usePrototypeVariant } from "../prototypeVariant.ts";
import { PlayingCard, cardLabel } from "../shared/PlayingCard.tsx";
import { CascadeReveal, OpponentSeat, Seat, SeatZone } from "./Seat.tsx";
import { SettingsDialog } from "../settings/SettingsDialog.tsx";
import { LeaveTable } from "./LeaveTable.tsx";
import { Scorecard } from "./Scorecard.tsx";
import type { Announcement } from "../announcement.ts";
import { bannerAt } from "../announcement.ts";
import { CallAnnouncement } from "./CallAnnouncement.tsx";
import { MilestoneRing } from "./MilestoneRing.tsx";
import type { Countdown, LatchedCount } from "../milestone.ts";
import { countFrame, isCounting, latchCount, outShownFor } from "../milestone.ts";
import type { CountClock, FrameSource } from "../countClock.ts";
import { countClock } from "../countClock.ts";
import type { CardFlight } from "../flight.ts";
import type { Landing } from "../ghosts.ts";
import { DECK_BOX } from "../ghosts.ts";
import { roundOutcome } from "../score.ts";
import type { Zone } from "../seating.ts";
import { ZONES, byRelativeSeat, seatZones } from "../seating.ts";
import { seatBadges } from "../status.ts";
import { DEAL_HOLD_MS, SHAKE_MS } from "../timing.ts";
import type { DrawSource } from "../turn.ts";
import { isLegalCall, isLegalSelection, isSlapdownTarget, takeableIds } from "../turn.ts";

interface TableProps {
  view: PlayerGameView;
  selection: readonly string[];
  busy: boolean;
  /**
   * The move this position was reached by, if it is one worth watching happen. A one-shot
   * off the session snapshot, handed straight to the flight layer and read nowhere else on
   * this screen — the table itself draws the position, not how it got here.
   */
  flight: CardFlight | null;
  /**
   * The call this position arrived on, when it is one this viewer was there to hear
   * (issue #156). Off the session snapshot, handed to the seats it belongs over and read
   * nowhere else on this screen: like the flight, it is a picture of something that has
   * already happened and decides nothing.
   */
  announcement: Announcement;
  /**
   * The milestone count this position arrived with, when this viewer watched the round scored
   * (spec #280). A one-shot off the session snapshot like the two above — but only its *start*:
   * the table latches it and outlives the publication that brought it, see `counting` below.
   */
  countdown: Countdown;
  onToggleCard: (cardId: string) => void;
  /** The tap that plays the turn — a draw target, because the draw *is* the commit. */
  onCommitTurn: (source: DrawSource) => void;
  /** End the round. Offered only on a hand the rules allow it on — see below. */
  onCallYaniv: () => void;
  /**
   * Deal the next one, where the Yaniv call sat a moment ago. Offered to anyone still in
   * the match, which is everybody who is not watching (docs/adr/0012).
   */
  onNextRound: () => void;
  /** The tap on the pile that sheds the just-drawn card, while a window is open. */
  onSlapDown: () => void;
  /**
   * Give the seat up, from any phase and whether or not there is still a hand to give up
   * with it (issue #147). Offered in the corner beside the settings, behind the one
   * question this screen asks before it acts — see `LeaveTable.tsx`.
   */
  onExit: () => void;
}

/** Whether the viewer has asked for reduced motion — read in code, as `CardsInFlight.tsx` does. */
const wantsStillness = (): boolean =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The browser's frames, for the count's clock to run on. */
const animationFrames: FrameSource = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/** What a seat that is not counting reads: a count long since landed, and nothing to hear. */
const noClock = { subscribe: () => () => {}, elapsed: () => Infinity };

/** How far into its count a seat is, re-rendering whoever asks on every frame of it. */
const useCountElapsed = (clock: CountClock | null): number => {
  const { subscribe, elapsed } = clock ?? noClock;
  return useSyncExternalStore(subscribe, elapsed);
};

/**
 * What a scored round says about one player, beside their own cards: whether they did
 * anything, and where the round leaves them.
 *
 * One component for the seats and for the viewer's own footer, so a player cannot be told
 * two different things about the same round depending on where they are sitting — the same
 * reason the lobby and the in-match modal share one settings listing.
 */
function ScoredDetail({
  player,
  clock = null,
  still = false,
}: {
  player: PlayerRoundResultView;
  /**
   * The clock of the milestone count this seat is in, where it is counting (spec #280); null
   * for every seat that is not, which reads exactly as a count long since landed. Subscribed
   * to here, so a frame of the count re-renders this line and nothing round it.
   */
  clock?: CountClock | null;
  /**
   * Whether the viewer asked for reduced motion when the count began: the total still drains,
   * and does not throb, and the namecard glows rather than being traced. Asked of the table
   * rather than of a stylesheet, the scale and the ring being drawn from code on every frame
   * where no media query can reach them.
   */
  still?: boolean | undefined;
}) {
  const elapsed = useCountElapsed(clock);
  // Whether the seat may wear going out is not this line's to draw: the plate's red ring and
  // its Out badge say it, and the table asks `outShownFor` when. So `outShown` goes unread here.
  const frame = countFrame(player, false, elapsed);
  const counting = frame.stage === "counting";
  return (
    <>
      {/*
        The line above the felt says who did what; this says it again where the numbers are,
        so a seat that gained 30 or nothing can be read without going back up to find out why.

        No marks sit beside it any more. The call and the Assaf went first (issue #156): the
        banner over the seat says both, far louder, the line above the felt names both players
        once it has faded, and the scorecard is the record. The grey `MILESTONE` chip went next
        (spec #280): the score now says so itself, landing on the multiple of 50 and draining
        from it. The red `OUT` chip went last (spec #293): the plate it sat in says it with a
        red ring and the Out badge, which wait, as the chip did, for a milestone count to land.
      */}
      {/*
        The burst the count begins with, round the namecard this line is drawn in — the seat's
        label or the viewer's footer, both positioned for it — or the glow standing in for it
        under reduced motion (spec #280). Only while counting: it is over well before the
        landing, and a seat that is not counting has nothing to trace.
      */}
      {counting && <MilestoneRing elapsedMs={elapsed} still={still} />}
      <span className={`player__score ${counting ? "player__score--counting" : ""}`}>
        {/*
          The sum before the total, in a box of its own so a plate can draw it small and cut it
          short from the left when it does not fit (spec #293) — the total is never the part
          cut. The inner span keeps it reading left to right inside a box laid out right to
          left, which is what puts the "…" at its start (`.table-seat__detail .player__lead`).
        */}
        <span className="player__lead">
          <span className="player__lead-text">{frame.lead}</span>
        </span>
        {/*
          The total in a box of its own, so it throbs and the sentence around it holds still
          (spec #280). A transform, so the size it beats to never moves a neighbour.
        */}
        <span
          className="player__total"
          style={still || frame.scale === 1 ? undefined : { transform: `scale(${frame.scale})` }}
        >
          {frame.total}
        </span>
        <span className="player__pts">pts</span>
      </span>
    </>
  );
}

export function Table({
  view,
  selection,
  busy,
  flight,
  announcement,
  countdown,
  onToggleCard,
  onCommitTurn,
  onCallYaniv,
  onNextRound,
  onSlapDown,
  onExit,
}: TableProps) {
  const yourTurn = view.currentTurnPlayerId === view.you.id;

  /**
   * The viewer's own seat, narrowed once and here (issue #143): the hand they are holding,
   * or `null` once the match has gone on without them and they are only watching.
   *
   * The narrowing is the phase branch's counterpart and sits beside it, so everything
   * below asks the same question of the same name. What the wire has already settled is
   * that there is nothing to narrow *to* for a spectator — their view carries no hand and
   * no eligibility field at all — so this cannot be the place a hand is invented for one.
   */
  const yours = view.you.spectating ? null : view.you;

  /**
   * Whether there is still a turn to build here, and whether the match this table belongs
   * to is over — the phase asked once each, since every branch below is one of the two.
   *
   * A card is tappable, a draw target is a control and the Yaniv call exists while `live`;
   * `over` is what `GameEnd` is floating on top of, and costs this screen its controls and
   * nothing else (issue #130). Asked of the phase rather than inferred from the round
   * result: the wire type allows a scored phase with no result behind it, and a table that
   * read that as "still playing" would go live again under the panel.
   */
  const live = view.phase === "playing";
  const over = view.phase === "gameEnd";

  /**
   * The round just scored, or null while one is still being played. Read off the view
   * rather than taken as a prop of its own: the phase and the result would then be two
   * claims about the same position, and this screen would have to decide which it believed.
   *
   * `gameEnd` reads the same field as `roundEnd` because it *is* the same field — the
   * serializer populates `roundResult` in both, and the last round of a match is revealed
   * the way every other one was rather than by a second codepath that could reveal it
   * differently (issue #130).
   */
  const result = live ? null : view.roundResult;

  /**
   * Whether a draw target does anything. The selection is the whole of it, once the round
   * itself is: a tap that would be refused for any *other* reason is still offered, because
   * those reasons are the server's and a second opinion here could only ever disagree.
   */
  const canDraw = live && !busy && yours !== null && isLegalSelection(selection, yours.hand);
  const takeable = takeableIds(view.lastDiscard);

  /**
   * Whether the Yaniv control does anything — the hand, and nothing but the hand
   * (docs/rules.md §6). Being off turn leaves it live and is answered by the server with
   * `NOT_YOUR_TURN`, the same way a draw target is: this screen enforces the rules of the
   * cards and none of the rules about whose go it is.
   */
  const canCall =
    live && !busy && yours !== null && isLegalCall(yours.hand, view.settings.yanivThreshold);

  /**
   * Whether the pile is a slapdown target rather than a row of draw targets
   * (docs/rules.md §9) — the two meanings a tap on it could have, and it may only have
   * one. While a window is open the turn is somebody else's, so a draw off this pile is
   * a move the server would refuse anyway, and the slap is the move actually there to
   * make. The deck is left alone: it is not this pile, and nothing about it changes.
   */
  const slapdownTarget = isSlapdownTarget(view.you);

  /*
   * The cards of the move this position was reached by, on their way to where the position
   * already has them — out of the hand onto the pile, and the drawn card back the other way.
   * Nothing else on this screen reads it: `landing` says which cards are still in the air so
   * their place can be left empty, and the layer draws them. See `CardsInFlight.tsx` — it is
   * decorative from end to end, and no control below waits on it.
   */
  const { rootRef, landing, flying, jolt, settle } = useCardFlight(flight, view.you.id);

  /**
   * A place whose card is still in the air. Said once here and worn by whatever encloses the
   * card: the control keeps its box, its ring and its flash, and only the face inside it
   * waits (`.landing .card` in `styles.css`).
   *
   * The place is asked about as well as the card, because a card can be drawn in two of them
   * at once — a slapdown inside a flight puts the card still arriving in the hand onto the
   * pile, where it has genuinely landed and has nothing to wait for.
   */
  const landingClass = (cardId: string, place: Landing): string =>
    landing.get(cardId) === place ? "landing" : "";

  /**
   * The pile as a whole, for the one control that is the whole pile. Everything on it is the
   * discard that has just been played, so a slapdown window — which opens on the viewer's own
   * move — opens over cards that have not arrived yet.
   */
  const pileLanding = view.lastDiscard.some((card) => landing.get(card.id) === "pile");

  /**
   * Whether the deal is still being held back — `DEAL_HOLD_MS` from the moment the button
   * first appears for a scored round, and then live on its own (issue #205). What it stops
   * is a second tap on Yaniv!, or a thumb already on its way to that slot, dealing the round
   * away before the table has seen it. The browser choosing how long to present a round, and
   * **not a rule**: the server takes a deal at any moment of `roundEnd`.
   *
   * Keyed on how many rounds have been scored, so a republication of the same round — a seat
   * dropping, leaving, resuming — changes none of the effect's inputs and restarts nothing,
   * while the next scored round is a count this screen has not held for yet. A reload or a
   * resumed seat mounts the table afresh (a dropped socket unmounts it, `App.tsx`), so the
   * first position it is handed is held too — which is why this is not `bannerAt`'s question,
   * that one staying silent with no earlier position on the screen to compare against.
   *
   * Component state and one timer, the jolt's shape: the session core's `busy` means an
   * emitted action has not settled, and a clock there would be a clock nothing else needs.
   */
  const dealOffered = !live && !over && yours !== null;
  const roundsScored = view.scorecard.length;
  const [heldThrough, setHeldThrough] = useState<number | null>(null);
  const dealHeld = dealOffered && heldThrough !== roundsScored;
  useEffect(() => {
    if (!dealHeld) return;
    const timer = window.setTimeout(() => setHeldThrough(roundsScored), DEAL_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [dealHeld, roundsScored]);

  /**
   * The milestone count on the screen, if there is one (spec #280): the round it counts, the
   * seats counting in it, and when it started.
   *
   * **Latched, not read off the snapshot.** The session hands over a count's *start* as a
   * one-shot, cleared by the next publication of anything — which is right for the banners,
   * whose sequence a peer reconnecting may cut off at no cost, and wrong for a total halfway
   * through draining, which would snap to its landing. So the count is held here, and what is
   * held is `latchCount`'s to say (tested): a new countdown is latched, a latch is kept while the
   * round it was latched for is on the screen in the phase it was scored in, and dropped the first
   * render it is not, so it cannot come back to life on a later position sharing its key. A deal
   * and a departure that ends the match both end it by moving the phase: the table stays mounted
   * under the standings at `gameEnd`, and the scorecard does not grow. A dropped socket ends it
   * by unmounting the table.
   *
   * Latched during render, React's pattern for state derived from a prop, so it is in place
   * before the frame that brought it is painted: an effect would paint one frame of the landed
   * line first — the red ring included, on a seat whose count is about to withhold it. `latchCount`
   * returns the latch it was given when nothing changed, so this converges in one pass.
   *
   * The reduced-motion preference is asked once, as the count is latched, as `CardsInFlight.tsx`
   * asks it of a flight: the throb is a scale set from code, which no stylesheet media query can
   * switch off.
   */
  const [latch, setLatch] = useState<LatchedCount | null>(null);
  const counting = latchCount(latch, countdown, view, () => ({
    startedAt: performance.now(),
    still: wantsStillness(),
  }));
  if (counting !== latch) setLatch(counting);

  /**
   * The one clock every counting seat is read by (`countClock.ts`), made fresh for each count and
   * run on the browser's frames until it lands, cancelled by the effect's cleanup so no frame
   * callback outlives the count or the table.
   *
   * **Read by the counting seats, not by this component.** Each `ScoredDetail` subscribes to it,
   * so a frame re-renders the lines that are counting and nothing else — not the table, whose
   * every render also measures every card on it for the flights. The table itself re-renders on
   * a count twice: when it is latched, and when it lands (`landedClock`), the moment the namecards
   * may wear the red ring of going out.
   */
  const clock = useMemo(() => (counting === null ? null : countClock(counting.startedAt)), [counting]);
  const [landedClock, setLandedClock] = useState<CountClock | null>(null);
  useEffect(() => {
    if (clock === null) return;
    return clock.run(animationFrames, () => setLandedClock(clock));
  }, [clock]);
  const landed = clock !== null && landedClock === clock;

  /** The clock a seat's line reads, or null where the seat is not counting. */
  const clockFor = (playerId: string): CountClock | null =>
    isCounting(counting, playerId) ? clock : null;

  const zones = seatZones([...view.opponents].sort(byRelativeSeat(view)));

  const seated = [view.you, ...view.opponents];

  /**
   * Who a player id belongs to, off the live roster. Used by the line above the felt and by
   * the move history, which names movers and is sent ids — and said once, so a seat nobody
   * on this screen can account for is called the same thing in both places.
   */
  const nameOf = (id: string | null): string =>
    seated.find((player) => player.id === id)?.name ?? "Somebody";

  /** The round's own record for a player, or null while the round is still being played. */
  const scored = (id: string): PlayerRoundResultView | null =>
    result?.players.find((player) => player.playerId === id) ?? null;

  /**
   * Whether the round on the screen is the one that took this seat out of the match
   * (docs/rules.md §7). Read off the seat's own standing against the round being *shown*
   * rather than against `view.roundNumber`: they are the same number at `roundEnd`, and
   * the record is what the rest of this screen is drawing.
   */
  const wentOut = (player: SelfView | OpponentView): boolean =>
    result !== null && player.outInRound === result.roundNumber;

  /**
   * Whether the match has gone on without this seat, as of the position on the screen
   * (issue #144) — what darkens it, where it has sat all match.
   *
   * Out, *and* out before the round being shown: the round that took somebody out is scored
   * with them in it, and their hand and their score in it are exactly what a scored table is
   * for reading. So the seat wears the news that round (`wentOut`: the red ring, the Out
   * badge) and is dim from the next deal on, which is the first position they are genuinely
   * not in.
   */
  const isOut = (player: SelfView | OpponentView): boolean =>
    player.outInRound !== null && !wentOut(player);

  /**
   * Whether the seat wears that news *yet* — the red ring on its namecard, and the Out badge
   * beside its name, both drawn off this one answer. On a seat counting a milestone both wait
   * for the landing (spec #280, amended on review #281): shown from the first frame, the ring
   * would give away what the count is holding back. Everywhere else, `wentOut` as it was.
   */
  const outShown = (player: SelfView | OpponentView, row: PlayerRoundResultView): boolean =>
    outShownFor(counting, landed, row, wentOut(player));

  /**
   * One opponent in their zone, in whichever of the two shapes the phase calls for — the
   * fan they were holding, or the same hand face up in the same seat.
   *
   * The seat is chosen before the round is consulted, never the other way round: which zone
   * anybody is in comes off the live roster in both phases, and the round's record only says
   * what to draw in it.
   */
  /**
   * The banner over one seat, or nothing. Every seat asks, and at most two get an answer —
   * which of them, and in what order, is `announcement.ts`'s and is asserted there.
   *
   * A one-shot off the session snapshot, so it is on the screen for the length of its own
   * animation and gone from the next publication: a deal landing over the top of it unmounts
   * it mid-sequence, which is the accepted price of the tension beat (issue #156).
   */
  const announcedAt = (playerId: string) => {
    const banner = bannerAt(announcement, playerId);
    return banner === null ? null : <CallAnnouncement banner={banner} />;
  };

  const seatFor = (zone: Zone, opponent: OpponentView) => {
    const row = scored(opponent.id);
    if (result === null || row === null) {
      return (
        <OpponentSeat
          zone={zone}
          opponent={opponent}
          isTurn={opponent.id === view.currentTurnPlayerId}
          isOut={isOut(opponent)}
          key={opponent.id}
        />
      );
    }
    return (
      <Seat
        zone={zone}
        name={opponent.name}
        isOut={isOut(opponent)}
        wentOut={outShown(opponent, row)}
        // The same badges the live seat wears (spec #293): who is there is as true of a round
        // being scored as of one being played, and a seat that says "away" while the table
        // waits on the deal is saying exactly what is worth knowing. Out is worn by a seat out
        // before this round, and by the one this round took out from the moment its red ring
        // is — `outShown` alone is false for the first of those, so both are asked.
        badges={seatBadges(opponent, { outShown: isOut(opponent) || outShown(opponent, row) })}
        // The call over their seat, where there is one: position is what says who called
        // (issue #156), so it goes in the seat's own box rather than anywhere central.
        banner={announcedAt(opponent.id)}
        detail={
          <ScoredDetail
            player={row}
            clock={clockFor(opponent.id)}
            still={counting?.still}
          />
        }
        key={opponent.id}
      >
        <CascadeReveal cards={row.hand} zone={zone} />
      </Seat>
    );
  };

  /** The viewer's own row of the round, for the footer under their revealed hand. */
  const yourRound = scored(view.you.id);
  const yourOutShown = yourRound !== null && outShown(view.you, yourRound);

  /**
   * The cards to lay out where this player's hand goes, or `null` when there are none and
   * the bar goes there instead (issue #143).
   *
   * A watcher has no hand — with one exception, and it is the round that took them out:
   * that round is scored with them in it, so its record still holds the hand they actually
   * played, and it is read here off `roundResult` exactly as every other seat's is. Being
   * dimmed out of the *next* round does not retract the last one. From the following deal
   * on there is no record of theirs to find, and the bar is what the row says.
   */
  const handShown = yours !== null ? yours.hand : (yourRound?.hand ?? null);

  /*
   * What the one line above the felt says, and how loudly. Four things can be true of a
   * position and only one of them is ever the news: how the round ended, that a window is
   * open, that it is this player's go, or whose it is instead. Sentence and tone come out of
   * one branch rather than two, since a colour saying one thing over words saying another is
   * the only way this line can be wrong.
   */
  const line =
    result !== null
      ? {
          said: roundOutcome(result, view.you.id),
          tone: result.assaferId === null ? "turn--stood" : "turn--assaf",
        }
      : slapdownTarget
        ? {
            said: "Slapdown! Tap the pile to send the card you just drew straight back",
            tone: "turn--slap",
          }
        : { said: `${nameOf(view.currentTurnPlayerId)} is playing`, tone: yourTurn ? "turn--yours" : "" };

  /* ---------------- PROTOTYPE (#306): the controls, as pieces each variant lays out ---------------- */
  const variant = usePrototypeVariant();
  const callLive = canCall || (live && yours !== null && forcedCall());
  const short = variant === "B" || variant === "D";
  const callSlot =
    over || (live && yours === null) ? null : live ? (
      <button
        className={`button call ${callLive ? "call--live" : ""}`}
        type="button"
        disabled={!callLive}
        onClick={onCallYaniv}
      >
        Yaniv!
      </button>
    ) : dealOffered ? (
      variant === "A" ? (
        // The deal wears the call's look (#306 verdict): Slate while held, lit once live.
        <button
          className={`button call deal ${busy || dealHeld ? "" : "call--live"}`}
          type="button"
          disabled={busy || dealHeld}
          onClick={onNextRound}
        >
          Deal
        </button>
      ) : (
        <button
          className="button button--primary deal"
          type="button"
          disabled={busy || dealHeld}
          onClick={onNextRound}
        >
          {short ? "Deal" : "Deal next round"}
        </button>
      )
    ) : (
      <p className="hint">{short ? "Waiting…" : "Waiting for the next round."}</p>
    );

  const history = live ? (
    <MoveHistory
      entries={view.moveHistory}
      nameOf={nameOf}
      icon={variant === "A" ? undefined : <ProtoIcon name="history" />}
    />
  ) : variant === "A" ? null : (
    <span className="proto-gap" />
  );

  const corner =
    variant === "C" ? (
      <>
        <div className="topbar topbar--left">
          <LeaveTable busy={busy} onExit={onExit} />
        </div>
        <div className="topbar">
          <SettingsDialog settings={view.settings} />
        </div>
      </>
    ) : variant === "D" ? (
      <div className="topbar">
        <RoomMenu settings={view.settings} busy={busy} onExit={onExit} />
      </div>
    ) : (
      <div className="topbar">
        <LeaveTable busy={busy} onExit={onExit} />
        <SettingsDialog settings={view.settings} />
      </div>
    );

  const scoreLine =
    result !== null && yourRound !== null ? (
      <span className="you__scored">
        <ScoredDetail player={yourRound} clock={clockFor(view.you.id)} still={counting?.still} />
      </span>
    ) : (
      <span className="player__score">
        <span className="player__total">{view.you.score}</span>
        <span className="player__pts">pts</span>
      </span>
    );
  const handWorth =
    live && yours !== null ? (
      <span className="you__value">
        <b>{handValue(yours.hand)}</b> in hand
      </span>
    ) : null;
  const youClass = `you ${live && yourTurn ? "you--turn" : ""} ${yourOutShown ? "you--went-out" : ""}`;
  const identity = (
    <span className="you__id">
      <span className="player__name">{view.you.name}</span>
      {scoreLine}
    </span>
  );

  const bottom =
    over ? null : variant === "A" ? (
      <footer className={youClass}>
        <Scorecard view={view} />
        {identity}
        {handWorth}
      </footer>
    ) : variant === "B" ? (
      <footer className={youClass}>
        {history}
        <Scorecard view={view} />
        {identity}
        {handWorth}
        {callSlot}
      </footer>
    ) : variant === "C" ? (
      <div className="proto-row">
        {history}
        <footer className={youClass}>
          <span className="you__top">
            <span className="player__name">{view.you.name}</span>
            {handWorth}
          </span>
          {scoreLine}
        </footer>
        <Scorecard view={view} />
      </div>
    ) : (
      <div className="proto-row">
        <footer className={youClass}>
          {history}
          <Scorecard view={view} />
          {identity}
          {handWorth}
        </footer>
        {callSlot}
      </div>
    );

  return (
    <>
      {/*
        The table, and — for the length of a slapdown's aftershock — the table being knocked
        (issue #95). The class is worn by the whole felt rather than by the pile, because what
        a slapdown is worth showing is the room reacting to it, and it is taken off again by
        the layer that put it on. The keyframe is transform-only and the element it moves is
        the one every control here is already inside, so a tap during it lands exactly where
        it looks like it lands, and the jolt costs nobody a move.

        How long it lasts comes down from `timing.ts` (`SHAKE_MS`) rather than being a number
        in the stylesheet, so every duration on the table is tuned in one file. The stylesheet
        keeps what it is better at — how far the table moves, and in which directions.
      */}
      <main
        className={`screen table tc tc--${variant}${jolt ? " table--jolt" : ""}`}
        style={{ "--jolt-ms": `${SHAKE_MS}ms` } as CSSProperties}
        ref={rootRef}
      >
        {/*
          The corner every in-match screen carries: the room's locked settings, one tap away
          and nowhere on the table itself — what a Yaniv may be called on is worth being able
          to check, and worth nothing at all in front of a player who is looking at their
          hand — and, beside it, the way out of a match still being played (issue #147).

          One leave for everybody looking at this table, player and watcher alike, in one
          place: the bar where a watcher's hand would be carried the only copy of it until
          this, and a second control saying the same thing lower down the same screen would
          be two answers to one tap. It asks before it acts, where every other way out does
          not, because this is the one taken from inside a match that goes on without them
          (`LeaveTable.tsx`). The host's close-room icon that stood here until issue #145 is
          not coming back — no control on a running table ends anybody else's match
          (docs/adr/0012).

          Gone once the match is over: the panel over this table carries its own settings
          icon and its own way out, and two of each on one screen would be two answers to
          the same tap (issue #130).
        */}
        {!over && corner}

        {/*
          The round so far, behind an arrow on the left edge (issues #89, #91) — and only
          while it is still being played. A scored round is already the whole story told at
          full size in the seats, so a drawer listing the same moves in icons would be
          competing with the reveal rather than adding to it. The phase and not `result`,
          because it is the phase the rule is about: `moveHistory` still arrives at
          `roundEnd`, and this screen simply stops drawing it.
        */}
        {variant === "A" && history}

        {/*
          Everybody else, seated round three sides of the felt with the viewer holding the
          fourth. Each seat is their hand as it actually stands — one face-down card per card
          they are holding — so a hand shrinking or growing is something to see rather than a
          number to notice.

          Which side anyone is on is `seatZones`, off the room's roster rebased on the viewer's
          own seat (`byRelativeSeat`), so the sweep always starts one place along from them —
          and off the same list once the round is scored, where the fans turn face up where
          they already are. A seat the match has gone on without keeps its place there and is
          drawn dim, so the table never rearranges itself around whoever is left (issue #144).
        */}
        <div className="table__seats">
          {ZONES.map((zone) => (
            <SeatZone zone={zone} key={zone}>
              {zones[zone].map((opponent) => seatFor(zone, opponent))}
            </SeatZone>
          ))}
        </div>

        <section className="felt">
          {/*
            The deck. Its count is the honest one the server sends — a count and nothing
            more, because the draw pile's contents never leave the server.
          */}
          <button
            className="pick pick--deck"
            type="button"
            aria-label={`Draw from the deck, ${view.drawPileCount} cards left`}
            disabled={!canDraw}
            onClick={() => onCommitTurn({ kind: "deck" })}
          >
            {/*
              Measured by the flight layer without being a card (`DECK_BOX`, and each seat's
              own box is the other): a card drawn off here was nowhere on the screen a moment
              ago, so the deck is where its journey starts. The back stays put throughout —
              the deck is a pile, not the card that left it.
            */}
            <span className="card card--back" data-flight-box={DECK_BOX} />
            <span className="pick__count">{view.drawPileCount}</span>
          </button>

          {slapdownTarget ? (
            /*
              The whole pile as one target, flashing, for as long as the window lasts. It
              is one control rather than a card each because there is only one card it
              could be about — a player draws one card a turn, so the server already knows
              which — and because a pile that offered both meanings at once would make a
              tap a guess.

              Locked on `busy` the moment it is tapped rather than on the ack, so a thumb
              that lands twice sends once. Correctness does not rest on that: a second slap
              is refused by the server for free.
            */
            <button
              // Still live and still flashing while the cards it is about arrive: only the
              // faces inside it wait (`.landing .card`), never the control.
              className={`slapdown ${pileLanding ? "landing" : ""}`}
              type="button"
              aria-label="Slap down the card you just drew"
              disabled={busy}
              onClick={onSlapDown}
            >
              {view.lastDiscard.map((card) => (
                <PlayingCard card={card} key={card.id} />
              ))}
            </button>
          ) : (
            /*
              The last discard, laid out as it lies. Which of it may be taken comes from the
              rulebook, not from counting to the ends here — so whatever is not on offer is
              rendered without a control at all and dimmed, rather than as buttons that
              quietly do nothing.
            */
            <ul className="discard">
              {view.lastDiscard.map((card) =>
                takeable.has(card.id) ? (
                  // A card still in the air leaves its place empty rather than sitting in it
                  // twice — the face only, so the draw target underneath it stays a control.
                  <li className={landingClass(card.id, "pile")} key={card.id}>
                    <button
                      className="pick"
                      type="button"
                      aria-label={`Take the ${cardLabel(card)}`}
                      disabled={!canDraw}
                      onClick={() => onCommitTurn({ kind: "discard", cardId: card.id })}
                    >
                      <PlayingCard card={card} />
                    </button>
                  </li>
                ) : (
                  // Deliberately not a `.pick`: there is no control here at all, so there is
                  // nothing to give it a pointer cursor or a focus stop either.
                  <li className={`discard__out ${landingClass(card.id, "pile")}`} key={card.id}>
                    <PlayingCard card={card} />
                  </li>
                ),
              )}
            </ul>
          )}
        </section>

        {/*
          One line, three things to say and only ever one of them at a time.

          A window says what it is in words as well as in the flashing, because it is the
          one thing on this screen that is not a rule about the cards in front of the
          player: nothing they can see explains why the pile has started asking for a tap.
          It goes above whose turn it is, which is true at the same time and matters less
          for as long as the window lasts.

          And once the round is scored this same line says how it ended, rather than a
          heading appearing above the seats and pushing every one of them down the page
          (issue #78). The two facts are one sentence because neither means anything without
          the other: a call that was Assafed cost the caller 30 and won somebody else the
          round (docs/rules.md §6).
        */}
        <p className={`turn ${line.tone}`} role="status">
          {line.said}
        </p>

        {/*
          One slot, and whatever this player can do from here.

          During play it is the call that replaces a turn rather than taking one, so it is a
          button where nothing else on this screen is one — there is no set to choose and
          nothing to draw. Always on the screen and inert until the hand is low enough,
          rather than appearing when it becomes legal: a control that materialises under a
          thumb already on its way down is one nobody meant to press, and a permanent one
          also tells a player what they are playing towards.

          Once the round is scored it is the deal, in the same place rather than as a new
          control somewhere else (issue #78). Everybody still in the match gets that button
          — nobody is host once the cards are out (docs/adr/0012), and a table should not be
          waiting on one particular person — and a player the match has gone on without gets
          the line instead, which is the same rule the server states as `NOT_IN_MATCH`.

          Empty once the match is over: both things this slot can say are about a round that
          is coming, and there is not one. Dealing again is a whole match and is asked for on
          the panel, beside leaving (issue #130).
        */}
        {/*
          Nothing at all where the Yaniv call is, for a player who is only watching: the
          one thing that slot ever offers mid-round is a move, and they have none. The
          scored-round branch below is left alone deliberately — dealing the next round is
          not a move in a hand, and who may ask for it is the server's rule.
        */}
        {(variant === "A" || variant === "C") && callSlot}

        {/*
          The viewer's own hand, in the order the server sorted it and in no other: sorting
          again here would rearrange a hand under a player's finger between one move and the
          next. Display order is `sortHand`'s and the serializer's alone — see `shared/cards.ts`.

          Face up and untappable once the round is scored — there is no turn left to build,
          and a card that lifted under a thumb would be offering one.

          Where there are no cards to lay out, the row says why (issue #143): a bar of about
          the same height, so the felt and every seat above it keep the position they had
          while this player was still playing. No control in it at all — nothing here should
          read as a move, and the way out moved to the corner with issue #147, where it is
          the same one control for a watcher and for a player still holding cards.

          Nothing at all at `gameEnd`: the panel over this table carries its own way out,
          and the bottom of the screen is given up there exactly as the topbar is.

          Wrapped, since issue #156, so the viewer's own call can be announced over it the way
          an opponent's is announced over their seat — position is what says who, and this row
          is where this player is. The **hand actually being shown** is the anchor and not the
          live hand: the caller may be the player the round has just knocked out, and their
          hand is still on the screen here, read off the round's own record. Being dimmed out
          of the next round does not retract the last one.
        */}
        <div className="hand-row">
          {announcedAt(view.you.id)}
          {handShown !== null ? (
            <ul className="hand">
              {handShown.map((card) => {
                const chosen = selection.includes(card.id);
                return (
                  // A card still on its way into the hand keeps its place in the row and waits
                  // there — the face only, so it can be tapped into a selection the whole time
                  // it is arriving, exactly as it could if nothing were in the air.
                  <li className={landingClass(card.id, "hand")} key={card.id}>
                    {live ? (
                      <button
                        className={`pick ${chosen ? "pick--chosen" : ""}`}
                        type="button"
                        aria-label={cardLabel(card)}
                        aria-pressed={chosen}
                        disabled={busy}
                        onClick={() => onToggleCard(card.id)}
                      >
                        <PlayingCard card={card} />
                      </button>
                    ) : (
                      <PlayingCard card={card} />
                    )}
                  </li>
                );
              })}
            </ul>
          ) : over ? null : (
            <div className="spectating">
              <span className="spectating__said">
                You are out of the match — watching the rest of it.
              </span>
            </div>
          )}
        </div>

        {/*
          The same row in both phases, in the same place. What it says changes with what is
          worth knowing: while the hand is being played, what it is worth — the number the
          Yaniv control turns on, so it is worth knowing without adding the cards up, and
          what says how far off a call still is. Once the round is scored the cards are face
          up and that number is there to be read off them, so the row says where the round
          left this player instead, in the words every seat's label uses.
        */}
        {bottom}
      </main>

      {/*
        Over the screen and deliberately outside it: the cards of the move that produced this
        position, drawn crossing the table on their way to the places left empty for them
        above. It is fixed to the viewport and inert to every tap, so it is part of no layout
        — and a ghost is a copy of a card, carrying the same id, so a layer *inside* the
        measured screen would answer for the card it copies. See `measure` in
        `CardsInFlight.tsx`.
      */}
      <CardsInFlight flying={flying} onSettled={settle} />
      <PrototypeSwitcher />
    </>
  );
}

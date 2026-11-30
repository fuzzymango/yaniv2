/**
 * Bounded-exhaustive check of the engine's card promises, run on the real code.
 *
 * From each start position, every action the engine accepts is applied, then every action
 * accepted after that, down to a fixed depth. Each position reached is checked against the
 * properties below. The check runs real transitions (`server/src/game.ts`) and the real
 * serializer (`server/src/serialize.ts`). It models nothing: the only thing hand-built is the
 * set of start positions.
 *
 *   node .claude/skills/verify-cards/check.ts [--depth N] [--starts N] [--start I] [--quiet]
 *
 * Exit 0 means every property held on every position reached, and the last line says how
 * many. Exit 1 prints the first violation as a numbered list of moves from its start.
 */

import { createHash } from "node:crypto";
import type { Card, RoomSettings } from "@yaniv/shared";
import { canCallYaniv, handValue, legalDiscards, pickupCandidates } from "@yaniv/shared";
import { createDeck } from "../../../server/src/deck.ts";
import {
  callYaniv,
  playAgain,
  removePlayer,
  slapDown,
  startGame,
  startNextRound,
  takeTurn,
} from "../../../server/src/game.ts";
import { mulberry32 } from "../../../server/src/rng.ts";
import { serializeStateForPlayer } from "../../../server/src/serialize.ts";
import type { ActionResult, GameState, Player } from "../../../server/src/state.ts";
import { inMatch } from "../../../server/src/state.ts";

// ---------------------------------------------------------------------------
// Bounds
// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const option = (name: string, fallback: number): number => {
  const i = args.indexOf(name);
  return i === -1 ? fallback : Number(args[i + 1]);
};
const DEPTH = option("--depth", 3);
// 21 = 7 start variants x 3 table sizes: every variant at 2, 3 and 4 players.
const STARTS = option("--starts", 21);
const QUIET = args.includes("--quiet");
/** Explore only this start (its `#` in the output); -1 means all of them. */
const ONLY = option("--start", -1);

const DECK = createDeck();
const DECK_IDS = DECK.map((c) => c.id).sort();
const TOKEN_MARK = "resume-token-for-";

// ---------------------------------------------------------------------------
// Start positions
// ---------------------------------------------------------------------------

/**
 * A start position and the cards each player may already have seen. The variants push the
 * search to places a depth of three cannot reach from a fresh deal: a draw pile one draw
 * from a reshuffle, a hand low enough to call, and scores one round from elimination.
 */
interface Start {
  label: string;
  state: GameState;
  seen: Map<string, Set<string>>;
}

function lobby(playerCount: number, settings: RoomSettings): GameState {
  const players: Player[] = Array.from({ length: playerCount }, (_, i) => ({
    id: `p${i + 1}`,
    name: `P${i + 1}`,
    score: 0,
    resumeToken: `${TOKEN_MARK}${i + 1}`,
    accountId: null,
    customYanivCall: null,
    customAssafCall: null,
    isBot: false,
    outInRound: null,
    departed: false,
  }));
  return {
    phase: "lobby",
    round: null,
    roomCode: "TEST",
    hostId: "p1",
    players,
    settings,
    roundNumber: 0,
    lastRoundResult: null,
    scorecard: [],
    winnerIds: null,
  };
}

function makeStarts(count: number): Start[] {
  const starts: Start[] = [];
  const variants = [
    "fresh",
    "nearReshuffle",
    "emptyDeck",
    "lowHand",
    "nearOut",
    "slapReady",
    "assafReady",
  ] as const;
  for (let i = 0; i < count; i++) {
    const variant = variants[i % variants.length]!;
    const playerCount = 2 + (i % 3); // 2, 3, 4
    // An Assaf needs the caller's hand above the lowest possible, so its threshold is 11.
    const threshold = variant === "assafReady" ? 11 : 7;
    const settings: RoomSettings = { handSize: 5, yanivThreshold: threshold, maxScore: 100, botCount: 0 };
    const rng = mulberry32(1000 + i);
    const started = startGame(lobby(playerCount, settings), "p1", rng);
    if (!started.ok) throw new Error(`start ${i} refused: ${started.error.code}`);
    let state = started.value;
    if (state.phase !== "playing") throw new Error("start did not deal");
    const round = { ...state.round };
    const current = round.currentTurnPlayerId;
    const next = round.turnOrder[(round.turnOrder.indexOf(current) + 1) % round.turnOrder.length]!;

    /** Swap a player's hand for the lowest cards left in the draw pile. */
    const giveLowHand = (playerId: string) => {
      const byValue = [...round.drawPile].sort((a, b) => a.value - b.value || (a.id < b.id ? -1 : 1));
      const low = byValue.slice(0, round.hands[playerId]!.length);
      const lowIds = new Set(low.map((c) => c.id));
      round.drawPile = [...round.drawPile.filter((c) => !lowIds.has(c.id)), ...round.hands[playerId]!];
      round.hands = { ...round.hands, [playerId]: low };
    };

    if (variant === "nearReshuffle" || variant === "emptyDeck") {
      // Most of the draw pile becomes earlier discards, as if many turns had been played.
      const keep = variant === "nearReshuffle" ? 1 : 0;
      round.buried = round.drawPile.slice(keep);
      round.drawPile = round.drawPile.slice(0, keep);
    }
    // A hand low enough to call at once. Near elimination, so the call can knock players out.
    if (variant === "lowHand" || variant === "nearOut") giveLowHand(current);
    if (variant === "assafReady") {
      // The next seat holds the lowest cards and the caller the next lowest, so a call is
      // legal and is Assafed.
      giveLowHand(next);
      giveLowHand(current);
    }
    if (variant === "slapReady") {
      // The top of the draw pile matches a rank in the current player's hand, so a lone
      // discard of that rank and a deck draw opens a slapdown window.
      const hand = round.hands[current]!;
      const match = round.drawPile.findIndex(
        (c) => c.suit !== null && hand.some((h) => h.rank === c.rank),
      );
      if (match > 0) {
        const pile = [...round.drawPile];
        const [top] = pile.splice(match, 1);
        round.drawPile = [top!, ...pile];
      }
    }
    state = { ...state, round };
    if (variant === "nearOut") {
      state = { ...state, players: state.players.map((p) => ({ ...p, score: 95 })) };
    }

    // Everything already discarded is public, and each player knows their own hand.
    const publicIds = [...state.round!.lastDiscard, ...state.round!.buried].map((c) => c.id);
    const seen = new Map(
      state.players.map((p) => [
        p.id,
        new Set([...publicIds, ...(state.round!.hands[p.id] ?? []).map((c) => c.id)]),
      ]),
    );
    starts.push({ label: `#${i} ${variant}, ${playerCount} players`, state, seen });
  }
  return starts;
}

// ---------------------------------------------------------------------------
// Actions: everything a player could send from this position
// ---------------------------------------------------------------------------

interface Action {
  label: string;
  apply: (state: GameState) => ActionResult;
  /** What this action makes public, given the position before and the one after it. */
  reveals: (before: GameState, after: GameState) => { toAll: Card[]; toActor: Card[] };
  actor: string;
}

const none = () => ({ toAll: [], toActor: [] });
const name = (c: Card) => c.id;

/** A run with a joker is laid out from the submitted order, so both orders are real moves. */
function orderings(set: Card[]): Card[][] {
  if (!set.some((c) => c.suit === null) || set.length < 3) return [set];
  const jokers = set.filter((c) => c.suit === null);
  const real = set.filter((c) => c.suit !== null);
  return [[...real, ...jokers], [...jokers, ...real]];
}

function actionsAt(state: GameState): Action[] {
  const actions: Action[] = [];
  if (state.phase === "playing") {
    const round = state.round;
    const current = round.currentTurnPlayerId;
    const hand = round.hands[current] ?? [];
    const draws = [
      { source: "deck" as const },
      ...pickupCandidates(round.lastDiscard).map((c) => ({ source: "discard" as const, cardId: c.id })),
    ];
    for (const set of legalDiscards(hand)) {
      for (const ordered of orderings(set)) {
        for (const draw of draws) {
          const ids = ordered.map(name);
          actions.push({
            label: `${current} discards [${ids.join(" ")}], draws ${draw.source === "deck" ? "from the deck" : draw.cardId}`,
            actor: current,
            apply: (s) => takeTurn(s, current, { discardCardIds: ids, draw }, rngFor(s)),
            reveals: (_before, after) => {
              const r = after.round!;
              const drawn = r.lastMove?.drawnCard;
              return { toAll: r.lastDiscard, toActor: drawn ? [drawn] : [] };
            },
          });
        }
      }
    }
    if (canCallYaniv(hand, state.settings.yanivThreshold)) {
      actions.push({
        label: `${current} calls Yaniv (hand worth ${handValue(hand)})`,
        actor: current,
        apply: (s) => callYaniv(s, current),
        // Scoring the round turns every hand face up, for everyone (docs/rules.md §6).
        reveals: (before) => ({ toAll: Object.values(before.round!.hands).flat(), toActor: [] }),
      });
    }
    if (round.slapdown) {
      const holder = round.slapdown.playerId;
      actions.push({
        label: `${holder} slaps down ${round.slapdown.card.id}`,
        actor: holder,
        apply: (s) => slapDown(s, holder),
        reveals: (before) => ({ toAll: [before.round!.slapdown!.card], toActor: [] }),
      });
    }
  }
  if (state.phase === "roundEnd") {
    const requester = state.players.find(inMatch)!.id;
    actions.push({
      label: `${requester} deals the next round`,
      actor: requester,
      apply: (s) => startNextRound(s, requester, rngFor(s)),
      reveals: dealReveals,
    });
  }
  if (state.phase === "gameEnd") {
    const requester = state.players.find((p) => !p.departed)?.id;
    if (requester) {
      actions.push({
        label: `${requester} plays again`,
        actor: requester,
        apply: (s) => playAgain(s, requester, rngFor(s)),
        reveals: dealReveals,
      });
    }
  }
  for (const player of state.players) {
    if (player.departed) continue;
    actions.push({
      label: `${player.id} leaves`,
      actor: player.id,
      apply: (s) => removePlayer(s, player.id),
      reveals: none,
    });
  }
  return actions;
}

/** A fresh deal: each player sees their own new hand, and everyone sees the first discard. */
function dealReveals(_before: GameState, after: GameState) {
  return { toAll: after.round?.lastDiscard ?? [], toActor: [] };
}

// A fresh, fixed-seed rng per transition, so a run (and every counterexample) replays exactly.
// Seeded from the position a move is made in, never from search order, so a reshuffle or a
// deal comes out the same whether the whole run or one `--start` reaches that position.
function rngFor(state: GameState) {
  const digest = createHash("sha1").update(JSON.stringify(state)).digest();
  return mulberry32(digest.readUInt32BE(0));
}

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

/** Returns a violation in plain words, or null. */
function check(state: GameState, seen: Map<string, Set<string>>): string | null {
  const round = state.round;

  // CONSERVATION: in every phase with a round, each of the 54 cards is in exactly one of
  // the four places, and no card exists that the deck does not have.
  if (round) {
    const places: [string, Card[]][] = [
      ...Object.entries(round.hands).map(([id, h]) => [`${id}'s hand`, h] as [string, Card[]]),
      ["the draw pile", round.drawPile],
      ["the face-up discard", round.lastDiscard],
      ["the buried pile", round.buried],
    ];
    const where = new Map<string, string[]>();
    for (const [place, cards] of places) {
      for (const c of cards) where.set(c.id, [...(where.get(c.id) ?? []), place]);
    }
    for (const id of DECK_IDS) {
      const at = where.get(id) ?? [];
      if (at.length === 0) return `CONSERVATION: card ${id} is nowhere: it was lost`;
      if (at.length > 1) return `CONSERVATION: card ${id} is in ${at.length} places at once: ${at.join(", ")}`;
    }
    for (const id of where.keys()) {
      if (!DECK_IDS.includes(id)) return `CONSERVATION: card ${id} is not in the deck`;
    }
  }

  // SHAPE: while a round is played, turn order is exactly the players still in the match,
  // hands are held by exactly those players, the turn is one of theirs, and there is a
  // face-up card to take.
  if (state.phase === "playing") {
    const r = state.round;
    const inMatchIds = state.players.filter(inMatch).map((p) => p.id);
    if (r.turnOrder.join() !== inMatchIds.join()) {
      return `SHAPE: turn order [${r.turnOrder}] is not the players still in the match [${inMatchIds}]`;
    }
    if (Object.keys(r.hands).sort().join() !== [...inMatchIds].sort().join()) {
      return `SHAPE: hands are held by [${Object.keys(r.hands)}], not the players in the match [${inMatchIds}]`;
    }
    if (!r.turnOrder.includes(r.currentTurnPlayerId)) {
      return `SHAPE: it is ${r.currentTurnPlayerId}'s turn, and they are not in turn order`;
    }
    if (r.lastDiscard.length === 0) return "SHAPE: nothing is face up to take";
  }

  // SECRECY: no view carries a card its viewer has never been shown, and no view carries
  // a resume token.
  const everyone = new Set(state.players.filter((p) => !p.departed).map((p) => p.id));
  for (const viewer of state.players) {
    const wire = JSON.stringify(serializeStateForPlayer(state, viewer.id, everyone));
    if (wire.includes(TOKEN_MARK)) return `SECRECY: ${viewer.id}'s view carries a resume token`;
    const known = seen.get(viewer.id)!;
    for (const id of DECK_IDS) {
      if (!known.has(id) && wire.includes(`"${id}"`)) {
        return `SECRECY: ${viewer.id}'s view names ${id}, a card they have never been shown`;
      }
    }
  }
  return null;
}

/** LIVENESS: while a round is played, the player whose turn it is always has a move. */
function wedged(state: GameState, accepted: Action[]): string | null {
  if (state.phase !== "playing") return null;
  const current = state.round.currentTurnPlayerId;
  const moves = accepted.filter((a) => a.actor === current && !a.label.endsWith("leaves"));
  return moves.length === 0 ? `LIVENESS: it is ${current}'s turn and the engine accepts no move from them` : null;
}

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

function withReveals(
  seen: Map<string, Set<string>>,
  action: Action,
  before: GameState,
  after: GameState,
): Map<string, Set<string>> {
  const { toAll, toActor } = action.reveals(before, after);
  const next = new Map<string, Set<string>>();
  for (const p of after.players) {
    const s = new Set(seen.get(p.id));
    for (const c of toAll) s.add(c.id);
    if (p.id === action.actor) for (const c of toActor) s.add(c.id);
    // A player always knows the hand they are holding.
    for (const c of after.round?.hands[p.id] ?? []) s.add(c.id);
    next.set(p.id, s);
  }
  return next;
}

function key(state: GameState, seen: Map<string, Set<string>>): string {
  const h = createHash("sha1");
  h.update(JSON.stringify(state));
  for (const [id, s] of seen) h.update(`${id}:${[...s].sort().join(",")}`);
  return h.digest("hex");
}

interface Failure {
  start: string;
  path: string[];
  violation: string;
}

let positions = 0;

/** How often each kind of move was accepted, so a pass says what it covered. */
const coverage = new Map<string, number>();
const bump = (kind: string) => coverage.set(kind, (coverage.get(kind) ?? 0) + 1);

function count(action: Action, before: GameState, after: GameState): void {
  const label = action.label;
  if (label.includes(" slaps down ")) bump("slapdown");
  else if (label.includes(" calls Yaniv")) bump(after.lastRoundResult?.assaferId ? "Yaniv call, Assafed" : "Yaniv call");
  else if (label.endsWith(" leaves")) bump(`leave from ${before.phase}`);
  else if (label.includes(" deals the next round")) bump("next round dealt");
  else if (label.includes(" plays again")) bump("play again");
  else if (label.includes("from the deck")) {
    bump(before.round!.drawPile.length === 0 ? "deck draw with a reshuffle" : "deck draw");
  } else bump("face-up pickup");

  if (after.phase !== before.phase) bump(`${before.phase} -> ${after.phase}`);
  if (after.round?.slapdown && !before.round?.slapdown) bump("slapdown window opened");
  const eliminated = after.players.some(
    (p, i) => p.outInRound !== null && !p.departed && before.players[i]?.outInRound === null,
  );
  if (eliminated) bump("player eliminated");
}

function explore(start: Start): Failure | null {
  const visited = new Set<string>();
  const stack: { state: GameState; seen: Map<string, Set<string>>; path: string[] }[] = [
    { state: start.state, seen: start.seen, path: [] },
  ];
  while (stack.length > 0) {
    const { state, seen, path } = stack.pop()!;
    const k = key(state, seen);
    if (visited.has(k)) continue;
    visited.add(k);
    positions++;

    const violation = check(state, seen);
    if (violation) return { start: start.label, path, violation };

    const accepted: Action[] = [];
    const children: typeof stack = [];
    for (const action of actionsAt(state)) {
      let result: ActionResult;
      try {
        result = action.apply(state);
      } catch (error) {
        return { start: start.label, path: [...path, action.label], violation: `THROW: ${(error as Error).message}` };
      }
      if (!result.ok) continue;
      accepted.push(action);
      count(action, state, result.value);
      if (path.length < DEPTH) {
        children.push({
          state: result.value,
          seen: withReveals(seen, action, state, result.value),
          path: [...path, action.label],
        });
      }
    }
    const stuck = wedged(state, accepted);
    if (stuck) return { start: start.label, path, violation: stuck };
    stack.push(...children);
  }
  return null;
}

const started = Date.now();
const starts = makeStarts(Math.max(STARTS, ONLY + 1)).filter((_, i) => ONLY === -1 || i === ONLY);
for (const start of starts) {
  const before = positions;
  const failure = explore(start);
  if (failure) {
    console.log(`VIOLATION from start ${failure.start}:`);
    failure.path.forEach((step, i) => console.log(`  ${i + 1}. ${step}`));
    console.log(`  => ${failure.violation}`);
    process.exit(1);
  }
  if (!QUIET) console.log(`ok  ${start.label}: ${positions - before} positions`);
}
const seconds = ((Date.now() - started) / 1000).toFixed(1);
console.log("coverage (accepted transitions by kind):");
for (const [kind, n] of [...coverage].sort()) console.log(`  ${kind}: ${n}`);
console.log(
  `PASS: conservation, shape, secrecy and liveness held on all ${positions} positions ` +
    `(${STARTS} starts, depth ${DEPTH}, ${seconds}s)`,
);

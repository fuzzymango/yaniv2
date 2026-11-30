/**
 * PROTOTYPE (#308) — throwaway. Plays seeded bots-only matches in process to `gameEnd` and
 * writes the finished table, as one viewer would receive it, to
 * `client/src/prototypeGameEndViews.json`. The client loads one with `?fake=<name>`, so the
 * game-end variants can be judged over a real finished table without playing a match.
 * Lives on `prototype/game-end` only; never merge.
 *
 *   node server/scripts/prototypeGameEnd.ts
 */
import { writeFileSync } from "node:fs";
import type { PlayerGameView } from "@yaniv/shared";
import { callYaniv, removePlayer, startGame, startNextRound, takeTurn } from "../src/game.ts";
import { RoomManager, type Occupant } from "../src/roomManager.ts";
import { mulberry32 } from "../src/rng.ts";
import { NO_CONNECTIONS, serializeStateForPlayer } from "../src/serialize.ts";
import type { GameState } from "../src/state.ts";
import { playersInMatch } from "../src/state.ts";
import { decideTurn } from "../src/bot.ts";

const NAMES = ["Ada", "Shoshana Rosenberg", "Grace", "Edsger", "Noa", "Barbara"];
const BOTS = new Set(["Grace", "Edsger", "Barbara"]);

const guest = (name: string): Occupant => ({
  name,
  accountId: null,
  customYanivCall: null,
  customAssafCall: null,
});

interface Plan {
  seats: number;
  seed: number;
  /** Who gives up their seat, and in which round (mid-round, after a few turns). */
  leaver?: { name: string; round: number };
}

function play({ seats, seed, leaver }: Plan): GameState {
  const rooms = new RoomManager({ rng: mulberry32(seed), newRoomRng: () => mulberry32(seed + 1) });
  const created = rooms.createRoom(guest(NAMES[0]!));
  if (!created.ok) throw new Error(created.error.message);
  const { roomCode } = created.value;
  for (let i = 1; i < seats; i++) rooms.joinRoom(roomCode, guest(NAMES[i]!));
  const started = rooms.apply(roomCode, (s, rng) => startGame(s, s.hostId, rng));
  if (!started.ok) throw new Error(started.error.message);

  let turnsThisRound = 0;
  for (let step = 0; step < 20000; step++) {
    const state = rooms.getState(roomCode)!;
    if (state.phase === "gameEnd") return state;
    if (state.phase === "roundEnd") {
      rooms.apply(roomCode, (s, rng) => startNextRound(s, playersInMatch(s)[0]!.id, rng));
      turnsThisRound = 0;
      continue;
    }
    if (state.phase !== "playing") throw new Error(state.phase);

    if (leaver && state.roundNumber === leaver.round && turnsThisRound === 3) {
      const id = state.players.find((p) => p.name === leaver.name)!.id;
      const left = rooms.apply(roomCode, (s) => removePlayer(s, id));
      if (!left.ok) throw new Error(left.error.message);
      turnsThisRound++;
      continue;
    }

    const playerId = state.round.currentTurnPlayerId;
    const decision = decideTurn(serializeStateForPlayer(state, playerId, NO_CONNECTIONS));
    const r =
      decision.type === "yaniv"
        ? rooms.apply(roomCode, (s) => callYaniv(s, playerId))
        : rooms.apply(roomCode, (s, rng) => takeTurn(s, playerId, decision.action, rng));
    if (!r.ok) throw new Error(r.error.message);
    turnsThisRound++;
  }
  throw new Error("match did not finish");
}

function viewFor(state: GameState, name: string): PlayerGameView {
  const id = state.players.find((p) => p.name === name)!.id;
  // Every human still seated is connected, so nobody draws as away.
  const here = new Set(state.players.filter((p) => !BOTS.has(p.name) && !p.departed).map((p) => p.id));
  const view = serializeStateForPlayer(state, id, here);
  return {
    ...view,
    opponents: view.opponents.map((o) => ({ ...o, isBot: BOTS.has(o.name) })),
  };
}

const humanNotGone = (s: GameState, n: string) => {
  const p = s.players.find((x) => x.name === n);
  return p !== undefined && !BOTS.has(n) && !p.departed;
};

/** The first seed whose match suits `want`, and the viewer to draw it for. */
function find(
  base: Omit<Plan, "seed">,
  pick: (s: GameState) => string | undefined,
): PlayerGameView {
  for (let seed = 1; seed < 500; seed++) {
    const state = play({ ...base, seed });
    const viewer = pick(state);
    if (viewer) {
      console.log(`  seed ${seed}: viewer ${viewer}, ${state.roundNumber} rounds`);
      return viewFor(state, viewer);
    }
  }
  throw new Error("no seed fits");
}

const winnerName = (s: GameState) => s.players.find((p) => s.winnerIds?.includes(p.id))!.name;

const views: Record<string, PlayerGameView> = {
  // Six seats, the viewer won, one human left in round 4.
  win: find({ seats: 6, leaver: { name: "Noa", round: 4 } }, (s) => {
    const w = winnerName(s);
    return w === "Ada" && s.roundNumber >= 8 ? w : undefined;
  }),
  // Six seats, the viewer lost (went out late, so mid-table), one human left in round 4.
  lose: find({ seats: 6, leaver: { name: "Noa", round: 4 } }, (s) => {
    const w = winnerName(s);
    if (BOTS.has(w) === false || s.roundNumber < 8) return undefined;
    return humanNotGone(s, "Shoshana Rosenberg") ? "Shoshana Rosenberg" : undefined;
  }),
  // Three seats, the viewer out first.
  three: find({ seats: 3 }, (s) => {
    const ada = s.players.find((p) => p.name === "Ada")!;
    const others = s.players.filter((p) => p !== ada);
    return ada.outInRound !== null && others.every((o) => o.outInRound === null || o.outInRound > ada.outInRound!)
      ? "Ada"
      : undefined;
  }),
  // Two seats, the opponent walked out mid-round: no final round to show.
  walkover: find({ seats: 2, leaver: { name: "Shoshana Rosenberg", round: 3 } }, (s) =>
    winnerName(s) === "Ada" ? "Ada" : undefined,
  ),
};

const out = new URL("../../client/src/prototypeGameEndViews.json", import.meta.url);
writeFileSync(out, JSON.stringify(views, null, 1));
console.log(`wrote ${out.pathname}`);

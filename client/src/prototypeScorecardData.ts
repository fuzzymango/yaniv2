/**
 * PROTOTYPE (#307) — throwaway. A fake six-seat match for the scorecard variants, so a
 * long, busy card can be judged without playing twelve rounds against bots. Simulates
 * docs/rules.md §6–7 closely enough to look real: one caller a round, an Assaf about one
 * round in five, milestones cut by 50, elimination past the max score, and one player
 * who leaves the room mid-match. Lives on `prototype/scorecard` only; never merge.
 *
 * `?fake=0` uses the real match's scorecard instead. `?seats=2..6`, `?max=`, `?seed=`, `?rounds=`.
 */
import type { CellTone, ScorecardCell } from "./scorecard.ts";

export interface ProtoColumn {
  playerId: string;
  name: string;
  isYou: boolean;
  isBot: boolean;
  /** Where the seat stands now: still playing, knocked out, or gone from the room. */
  status: "in" | "out" | "left";
  /** The newest total this seat has, or null if it never played a round. */
  total: number | null;
}

export interface ProtoRow {
  roundNumber: number;
  cells: ScorecardCell[];
}

export interface ProtoGrid {
  columns: ProtoColumn[];
  rows: ProtoRow[];
  maxScore: number;
}

const mulberry32 = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const SEATS = [
  { name: "Shoshana Rosenberg", isBot: false },
  { name: "Grace", isBot: true },
  { name: "", isBot: false }, // the viewer — named from the real view
  { name: "Edsger", isBot: true },
  { name: "Noa", isBot: false },
  { name: "Barbara", isBot: true },
];

export function fakeGrid(
  youName: string,
  { seats = 6, maxScore = 150, seed = 31, leaverAfter = 4, rounds = 12 } = {},
): ProtoGrid {
  const rand = mulberry32(seed);
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
  const roster = SEATS.slice(0, Math.max(2, Math.min(6, seats))).map((s, i) => ({
    id: `p${i}`,
    name: s.name || youName,
    isYou: s.name === "",
    isBot: s.isBot,
    score: 0,
    status: "in" as ProtoColumn["status"],
    played: false,
  }));
  // The viewer may have been sliced off at two seats; keep them on the card.
  if (!roster.some((p) => p.isYou)) {
    roster[roster.length - 1] = { ...roster[roster.length - 1]!, name: youName, isYou: true, isBot: false };
  }

  const rows: ProtoRow[] = [];
  for (let round = 1; round <= rounds; round++) {
    const playing = roster.filter((p) => p.status === "in");
    if (playing.length < 2) break;
    const caller = playing[int(0, playing.length - 1)]!;
    const callerHand = int(1, 7);
    const hands = new Map(playing.map((p) => [p.id, p === caller ? callerHand : int(3, 30)]));
    let assafer: (typeof roster)[number] | null = null;
    if (rand() < 0.22) {
      const others = playing.filter((p) => p !== caller);
      assafer = others[int(0, others.length - 1)]!;
      hands.set(assafer.id, Math.max(0, callerHand - int(0, 2)));
    }
    const cells: ScorecardCell[] = [];
    for (const p of roster) {
      if (p.status !== "in") {
        cells.push({ played: false });
        continue;
      }
      const delta =
        p === caller ? (assafer ? callerHand + 30 : 0) : p === assafer ? 0 : hands.get(p.id)!;
      let total = p.score + delta;
      let cut = 0;
      if (delta > 0 && total > 0 && total % 50 === 0) {
        total -= 50;
        cut = 50;
      }
      p.score = total;
      p.played = true;
      const tone: CellTone =
        cut > 0 ? "milestone" : p === caller ? "yaniv" : p === assafer ? "assaf" : null;
      cells.push({ played: true, total, tone });
      if (total > maxScore) p.status = "out";
    }
    rows.push({ roundNumber: round, cells });
    const leaver = roster[4];
    if (round === leaverAfter && leaver && leaver.status === "in") leaver.status = "left";
  }

  return {
    columns: roster.map((p) => ({
      playerId: p.id,
      name: p.name,
      isYou: p.isYou,
      isBot: p.isBot,
      status: p.status,
      total: p.played ? p.score : null,
    })),
    rows,
    maxScore,
  };
}

import { ROOM_CODE_LENGTH } from "@yaniv/shared";
import { entryName } from "./entryName.ts";
import type { AccountStanding } from "./session.ts";

export interface RoomCodeSlot {
  readonly char: string | null;
  /** The slot the next character lands in: only while focused, and never once full. */
  readonly current: boolean;
}

/** Keeps `A–Z` and `0–9`, upper-cased, and the first `length` of them. */
export function normaliseRoomCode(raw: string, length: number): string {
  return raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, length);
}

export function roomCodeSlots(value: string, length: number, focused: boolean): RoomCodeSlot[] {
  return Array.from({ length }, (_, i) => ({
    char: value[i] ?? null,
    current: focused && i === value.length,
  }));
}

/**
 * Where a caret the player put inside the code belongs: at its end, since the slots draw the
 * next character there and the caret itself is invisible. `null` leaves it be, as for a caret
 * already at the end or a selection, which a paste or a keystroke replaces whole.
 */
export function roomCodeCaret(value: string, start: number, end: number): number | null {
  return start === end && end !== value.length ? value.length : null;
}

export interface AutoJoinInput {
  /** The code before this change, and after it, both already normalised. */
  readonly before: string;
  readonly after: string;
  readonly account: AccountStanding;
  /** The name field. Signed in it is ignored, as the session core sends the account's name. */
  readonly name: string;
  readonly busy: boolean;
}

/**
 * Whether this change to the code joins at once, as tapping Join would: only when it leaves a
 * complete code that wasn't there before. That is a code becoming complete, or a whole code
 * pasted over another to correct it. A re-render or a keystroke past four leaves the code as it
 * was, so nothing joins twice, and a refused join leaves the code for Join to retry. Only when
 * a join could succeed on the name (`entryName`), so an empty name waits for Join and its
 * refusal rather than toasting on a keystroke.
 */
export function shouldAutoJoin({ before, after, account, name, busy }: AutoJoinInput): boolean {
  if (busy || after.length < ROOM_CODE_LENGTH || after === before) return false;
  return entryName(account, name) !== null;
}

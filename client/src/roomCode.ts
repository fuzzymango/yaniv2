import { ROOM_CODE_LENGTH } from "@yaniv/shared";
import { entryName } from "./entryName.ts";
import type { AccountStanding } from "./session.ts";

export interface RoomCodeSlot {
  readonly char: string | null;
  /** The slot the next character lands in: only while focused, and never once full. */
  readonly current: boolean;
}

export type RoomCode = string & { readonly __brand: "RoomCode" };

/** Keeps `A–Z` and `0–9`, upper-cased, and the first `length` of them. */
export function normaliseRoomCode(raw: string, length: number): RoomCode {
  return raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, length) as RoomCode;
}

/**
 * The code an edit leaves. A whole code's worth of characters arriving at once replaces
 * the code, since the caret is held at the end and a paste over it lands after it; fewer
 * keep the first `length`, so a keystroke past the end is dropped.
 */
export function nextRoomCode(before: RoomCode, raw: string, length: number): RoomCode {
  const typed = normaliseRoomCode(raw, Infinity);
  return normaliseRoomCode(typed.length - before.length >= length ? typed.slice(-length) : typed, length);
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
  readonly before: RoomCode;
  readonly after: RoomCode;
  readonly account: AccountStanding;
  readonly name: string;
  readonly busy: boolean;
}

export function shouldAutoJoin({ before, after, account, name, busy }: AutoJoinInput): boolean {
  if (busy || after.length < ROOM_CODE_LENGTH || after === before) return false;
  return entryName(account, name) !== null;
}

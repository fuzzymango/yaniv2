import { ROOM_CODE_LENGTH, normalizeDisplayName } from "@yaniv/shared";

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
  readonly signedIn: boolean;
  /** The name field. Signed in it is ignored, as the session core sends the account's name. */
  readonly name: string;
  readonly busy: boolean;
}

/**
 * Whether this change to the code joins at once, as tapping Join would: only as the code
 * *becomes* complete, so a re-render or a keystroke at four never joins twice, and a refused
 * join leaves the code for Join to retry. Only when a join could succeed on the name, so an
 * empty name waits for Join and its refusal rather than toasting on a keystroke.
 */
export function shouldAutoJoin({ before, after, signedIn, name, busy }: AutoJoinInput): boolean {
  if (busy) return false;
  if (before.length >= ROOM_CODE_LENGTH || after.length < ROOM_CODE_LENGTH) return false;
  return signedIn || normalizeDisplayName(name) !== null;
}

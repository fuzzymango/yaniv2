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

/**
 * What a paste leaves in the field: the pasted text spliced over the selection, as a field
 * with no limit would take it, then normalised. The field's `maxLength` would otherwise cut
 * "j6-zh" to "j6-z" before its dashes were dropped.
 */
export function pasteRoomCode(value: string, start: number, end: number, pasted: string, length: number): string {
  return normaliseRoomCode(value.slice(0, start) + pasted + value.slice(end), length);
}

/**
 * The room-code entry's logic (spec #303): one real input drawn as slots, so everything
 * the field shows is decided here and the component only draws it.
 *
 * Nothing filters to the server's alphabet. A mistyped `O` is left for the server to
 * refuse rather than silently dropped.
 */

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
 * What a paste leaves in the field: the pasted text spliced over the selection, as a field
 * with no limit would take it, then normalised. The field's `maxLength` would otherwise cut
 * "j6-zh" to "j6-z" before its dashes were dropped.
 */
export function pasteRoomCode(value: string, start: number, end: number, pasted: string, length: number): string {
  return normaliseRoomCode(value.slice(0, start) + pasted + value.slice(end), length);
}

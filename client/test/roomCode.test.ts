/**
 * The room-code entry's logic (spec #303): what was typed or pasted, normalised to what a
 * code can hold, and laid out as the slots the field draws.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normaliseRoomCode, roomCodeSlots } from "../src/roomCode.ts";

describe("normaliseRoomCode", () => {
  it("upper-cases what was typed", () => {
    assert.equal(normaliseRoomCode("j6zh", 4), "J6ZH");
  });

  it("drops the spaces and dashes of a pasted code", () => {
    assert.equal(normaliseRoomCode("j6-zh", 4), "J6ZH");
    assert.equal(normaliseRoomCode(" J6 ZH ", 4), "J6ZH");
  });

  it("keeps only the first length characters", () => {
    assert.equal(normaliseRoomCode("ABCDEF", 4), "ABCD");
  });

  it("leaves an empty string empty", () => {
    assert.equal(normaliseRoomCode("", 4), "");
  });

  it("drops non-Latin characters rather than transliterating them", () => {
    assert.equal(normaliseRoomCode("שלוםA1", 4), "A1");
    assert.equal(normaliseRoomCode("ßb", 4), "B");
  });

  it("does not filter to the server's alphabet", () => {
    assert.equal(normaliseRoomCode("o0i1", 4), "O0I1");
  });
});

describe("roomCodeSlots", () => {
  it("draws one empty slot per character, the first current, when empty and focused", () => {
    assert.deepEqual(roomCodeSlots("", 4, true), [
      { char: null, current: true },
      { char: null, current: false },
      { char: null, current: false },
      { char: null, current: false },
    ]);
  });

  it("marks no slot current when not focused", () => {
    assert.deepEqual(roomCodeSlots("", 4, false), [
      { char: null, current: false },
      { char: null, current: false },
      { char: null, current: false },
      { char: null, current: false },
    ]);
    assert.deepEqual(roomCodeSlots("J6", 4, false), [
      { char: "J", current: false },
      { char: "6", current: false },
      { char: null, current: false },
      { char: null, current: false },
    ]);
  });

  it("makes the next empty slot current for a partial value", () => {
    assert.deepEqual(roomCodeSlots("J6", 4, true), [
      { char: "J", current: false },
      { char: "6", current: false },
      { char: null, current: true },
      { char: null, current: false },
    ]);
  });

  it("marks no slot current once every slot is full", () => {
    assert.deepEqual(roomCodeSlots("J6ZH", 4, true), [
      { char: "J", current: false },
      { char: "6", current: false },
      { char: "Z", current: false },
      { char: "H", current: false },
    ]);
  });
});

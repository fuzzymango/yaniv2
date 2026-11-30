import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normaliseRoomCode, pasteRoomCode, roomCodeCaret, roomCodeSlots } from "../src/roomCode.ts";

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

describe("pasteRoomCode", () => {
  it("fills an empty field from a pasted code longer than the field, dashes and all", () => {
    assert.equal(pasteRoomCode("", 0, 0, "j6-zh", 4), "J6ZH");
  });

  it("lands what was pasted at the caret", () => {
    assert.equal(pasteRoomCode("JH", 1, 1, "6z", 4), "J6ZH");
  });

  it("replaces the selection, so pasting over a selected code swaps it", () => {
    assert.equal(pasteRoomCode("ABCD", 0, 4, "j6-zh", 4), "J6ZH");
  });

  it("keeps the first length characters once the paste overflows the field", () => {
    assert.equal(pasteRoomCode("AB", 2, 2, "j6-zh", 4), "ABJ6");
  });
});

describe("roomCodeCaret", () => {
  it("moves a caret placed inside the code to its end, where the current slot is drawn", () => {
    assert.equal(roomCodeCaret("J6Z", 0, 0), 3);
    assert.equal(roomCodeCaret("J6Z", 1, 1), 3);
  });

  it("leaves a caret already at the end where it is", () => {
    assert.equal(roomCodeCaret("J6Z", 3, 3), null);
    assert.equal(roomCodeCaret("", 0, 0), null);
  });

  it("leaves a selection alone, so pasting over a selected code still replaces it", () => {
    assert.equal(roomCodeCaret("ABCD", 0, 4), null);
    assert.equal(roomCodeCaret("ABCD", 1, 3), null);
  });
});

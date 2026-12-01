import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ROOM_CODE_LENGTH } from "@yaniv/shared";
import { nextRoomCode, normaliseRoomCode, roomCodeCaret, roomCodeSlots, shouldAutoJoin } from "../src/roomCode.ts";
import type { AccountStanding } from "../src/session.ts";

const code = (typed: string) => normaliseRoomCode(typed, ROOM_CODE_LENGTH);

const GUEST: AccountStanding = { status: "guest" };
const SIGNED_IN: AccountStanding = {
  status: "signedIn",
  account: { id: "a1", displayName: "Ada", customYanivCall: null, customAssafCall: null },
};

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

describe("nextRoomCode", () => {
  // The field holds the caret at the end, so a paste with nothing selected arrives appended.
  it("replaces a full code with a whole code pasted after it", () => {
    assert.equal(nextRoomCode(code("J6ZH"), "J6ZHk7-ab", 4), "K7AB");
  });

  it("replaces a partial code with a whole code pasted after it", () => {
    assert.equal(nextRoomCode(code("J6"), "J6K7AB", 4), "K7AB");
  });

  it("drops a keystroke past four", () => {
    assert.equal(nextRoomCode(code("J6ZH"), "J6ZHX", 4), "J6ZH");
  });

  it("drops a paste too short to be a code past four", () => {
    assert.equal(nextRoomCode(code("J6ZH"), "J6ZHK7A", 4), "J6ZH");
  });

  it("types, deletes and pastes into an empty field as the normaliser does", () => {
    assert.equal(nextRoomCode(code("J6Z"), "J6Zh", 4), "J6ZH");
    assert.equal(nextRoomCode(code("J6ZH"), "J6Z", 4), "J6Z");
    assert.equal(nextRoomCode(code(""), "j6-zh", 4), "J6ZH");
  });

  it("leaves a paste over a selection to the normaliser", () => {
    assert.equal(nextRoomCode(code("J6ZH"), "K7AB", 4), "K7AB");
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

describe("roomCodeCaret", () => {
  it("moves a caret placed inside the code to its end, where the current slot is drawn", () => {
    assert.equal(roomCodeCaret("J6Z", 0, 0), 3);
    assert.equal(roomCodeCaret("J6Z", 1, 1), 3);
  });

  it("leaves a caret already at the end where it is", () => {
    assert.equal(roomCodeCaret("J6Z", 3, 3), null);
    assert.equal(roomCodeCaret("", 0, 0), null);
  });

  it("leaves a selection alone, so typing or pasting over a selected code replaces it", () => {
    assert.equal(roomCodeCaret("ABCD", 0, 4), null);
    assert.equal(roomCodeCaret("ABCD", 1, 3), null);
  });
});

describe("shouldAutoJoin", () => {
  const signedOut = { account: GUEST, name: "Dana", busy: false };

  it("joins when the fourth character is typed, signed out with a usable name", () => {
    assert.equal(shouldAutoJoin({ ...signedOut, before: code("J6Z"), after: code("J6ZH") }), true);
  });

  it("joins when a whole code is pasted into an empty field", () => {
    assert.equal(shouldAutoJoin({ ...signedOut, before: code(""), after: code("J6ZH") }), true);
  });

  it("joins when a different whole code is pasted over a full one, to correct it", () => {
    assert.equal(shouldAutoJoin({ ...signedOut, before: code("J6ZH"), after: code("K7AB") }), true);
  });

  it("joins signed in with the name field empty, since the account's name is used", () => {
    assert.equal(
      shouldAutoJoin({ before: code("J6Z"), after: code("J6ZH"), account: SIGNED_IN, name: "", busy: false }),
      true,
    );
  });

  it("does not join again when a full code stays as it is (a re-render, a keystroke past four)", () => {
    assert.equal(shouldAutoJoin({ ...signedOut, before: code("J6ZH"), after: code("J6ZH") }), false);
  });

  it("does not join when a character is deleted from a full code", () => {
    assert.equal(shouldAutoJoin({ ...signedOut, before: code("J6ZH"), after: code("J6Z") }), false);
  });

  it("does not join signed out with an empty or unusable name", () => {
    assert.equal(shouldAutoJoin({ ...signedOut, name: "", before: code("J6Z"), after: code("J6ZH") }), false);
    assert.equal(shouldAutoJoin({ ...signedOut, name: "   ", before: code("J6Z"), after: code("J6ZH") }), false);
    assert.equal(
      shouldAutoJoin({ ...signedOut, name: "x".repeat(200), before: code("J6Z"), after: code("J6ZH") }),
      false,
    );
  });

  it("does not join while an earlier attempt is in flight", () => {
    assert.equal(shouldAutoJoin({ ...signedOut, busy: true, before: code("J6Z"), after: code("J6ZH") }), false);
    assert.equal(shouldAutoJoin({ ...signedOut, busy: true, before: code("J6ZH"), after: code("K7AB") }), false);
  });

  it("does not join before the code is complete", () => {
    assert.equal(shouldAutoJoin({ ...signedOut, before: code("J6"), after: code("J6Z") }), false);
    assert.equal(shouldAutoJoin({ ...signedOut, before: code(""), after: code("J") }), false);
  });
});

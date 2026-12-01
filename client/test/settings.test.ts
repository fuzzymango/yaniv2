/**
 * `turn.ts`'s counterpart for the one screen that edits the room rather than plays it —
 * pure and total, so every case below asserts on a return value. A number field is the
 * only place in this client where a player can type something that is not a move, so
 * "nonsense in, nothing out" is the normal case here too.
 *
 * What a room may be set to is not asked here: `botSeatLimit`, `isValidSettings` and the
 * option sets are `@yaniv/shared`'s, and `shared/test/settings.test.ts` covers them.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { OpponentView, PlayerGameView, RoomSettings } from "@yaniv/shared";
import { botOptions, botsSeated, humansAtDeal, sameSettings, stillPending, wholeNumber } from "../src/settings.ts";
import { viewOf } from "./helpers.ts";

const SETTINGS: RoomSettings = {
  handSize: 5,
  yanivThreshold: 7,
  maxScore: 100,
  botCount: 0,
};

describe("wholeNumber", () => {
  it("reads a number that has been typed out", () => {
    assert.equal(wholeNumber("250"), 250);
  });

  it("ignores the spaces around it", () => {
    assert.equal(wholeNumber("  250  "), 250);
  });

  it("refuses a field with nothing in it", () => {
    assert.equal(wholeNumber(""), null);
    assert.equal(wholeNumber("   "), null);
  });

  it("refuses anything that is not a number", () => {
    assert.equal(wholeNumber("abc"), null);
    assert.equal(wholeNumber("12abc"), null);
  });

  it("refuses a number that is not whole, since a round is scored in points", () => {
    assert.equal(wholeNumber("2.5"), null);
  });

  it("refuses a number with no end to it", () => {
    assert.equal(wholeNumber("Infinity"), null);
  });

  it("reads a number the room would refuse, and leaves refusing it to the rulebook", () => {
    assert.equal(wholeNumber("999999"), 999999);
    assert.equal(wholeNumber("-100"), -100);
  });
});

describe("sameSettings", () => {
  it("is true for a room that says what was asked of it", () => {
    assert.equal(sameSettings(SETTINGS, { ...SETTINGS }), true);
  });

  it("is false when any one of the four differs", () => {
    assert.equal(sameSettings(SETTINGS, { ...SETTINGS, handSize: 6 }), false);
    assert.equal(sameSettings(SETTINGS, { ...SETTINGS, yanivThreshold: 11 }), false);
    assert.equal(sameSettings(SETTINGS, { ...SETTINGS, maxScore: 250 }), false);
    assert.equal(sameSettings(SETTINGS, { ...SETTINGS, botCount: 3 }), false);
  });
});

function matchWith(...changes: Partial<OpponentView>[]): PlayerGameView {
  const view = viewOf([], []);
  const [template] = view.opponents;
  assert.ok(template);
  const opponents = changes.map((change, n) => ({ ...template, id: `p${n + 2}`, ...change }));
  return { ...view, opponents, seating: ["p1", ...opponents.map(({ id }) => id)] };
}

describe("humansAtDeal", () => {
  it("counts you and every opponent who isn't a bot", () => {
    assert.equal(humansAtDeal(matchWith({})), 2);
  });

  it("still counts a human who has departed, since the roster keeps their seat", () => {
    assert.equal(humansAtDeal(matchWith({}, { departed: true, connected: false })), 3);
  });

  it("doesn't count bots", () => {
    assert.equal(humansAtDeal(matchWith({}, { isBot: true }, { isBot: true })), 2);
  });
});

describe("botsSeated", () => {
  it("counts the bots at the table", () => {
    assert.equal(botsSeated(matchWith({}, { isBot: true }, { isBot: true })), 2);
  });

  it("is none for a table of people, departed ones included", () => {
    assert.equal(botsSeated(matchWith({}, { departed: true, connected: false })), 0);
  });
});

describe("stillPending", () => {
  const room = SETTINGS;

  it("has nothing pending when nothing was asked for", () => {
    assert.equal(stillPending(null, room), null);
  });

  it("clears the choice once the room echoes it", () => {
    assert.equal(stillPending({ ...room }, room), null);
  });

  it("keeps the choice while the room still says otherwise", () => {
    const asked = { ...room, botCount: room.botCount + 1 };
    assert.equal(stillPending(asked, room), asked);
  });
});

describe("botOptions", () => {
  it("offers 0 to 4 bots to a room of two humans", () => {
    assert.deepEqual(botOptions(2), [0, 1, 2, 3, 4]);
  });

  it("offers only none to a full room", () => {
    assert.deepEqual(botOptions(6), [0]);
  });

  it("offers up to five to a host alone", () => {
    assert.deepEqual(botOptions(1), [0, 1, 2, 3, 4, 5]);
  });
});

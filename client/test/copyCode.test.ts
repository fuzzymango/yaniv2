/**
 * The room code's copy button: whether it shows the check, on a clock the test turns by hand.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { COPIED_MS, copyCode } from "../src/copyCode.ts";
import type { CopyClock } from "../src/copyCode.ts";

/** A clock that moves only when `advance` is called, running whatever falls due on the way. */
function handClock(): CopyClock & { advance: (ms: number) => void } {
  let now = 0;
  let pending: { at: number; fn: () => void }[] = [];
  return {
    after(ms, fn) {
      const timer = { at: now + ms, fn };
      pending.push(timer);
      return () => {
        pending = pending.filter((other) => other !== timer);
      };
    },
    advance(ms) {
      now += ms;
      const due = pending.filter((timer) => timer.at <= now);
      pending = pending.filter((timer) => timer.at > now);
      for (const timer of due) timer.fn();
    },
  };
}

const written = async (): Promise<void> => {};
const refused = async (): Promise<void> => {
  throw new Error("NotAllowedError");
};

describe("copyCode", () => {
  it("shows the check until 1.5s after the copy, and the copy icon after", async () => {
    const clock = handClock();
    const button = copyCode(written, clock);

    await button.copy("ABCD");
    assert.equal(button.copied(), true);

    clock.advance(COPIED_MS - 1);
    assert.equal(button.copied(), true);

    clock.advance(1);
    assert.equal(button.copied(), false);
  });

  it("restarts the 1.5s on a second tap", async () => {
    const clock = handClock();
    const button = copyCode(written, clock);

    await button.copy("ABCD");
    clock.advance(1000);
    await button.copy("ABCD");

    clock.advance(COPIED_MS - 1);
    assert.equal(button.copied(), true);

    clock.advance(1);
    assert.equal(button.copied(), false);
  });

  it("never shows the check when the write fails", async () => {
    const clock = handClock();
    const button = copyCode(refused, clock);

    await button.copy("ABCD");
    assert.equal(button.copied(), false);
  });

  it("writes the code it is given", async () => {
    const texts: string[] = [];
    const button = copyCode(async (text) => {
      texts.push(text);
    }, handClock());

    await button.copy("ABCD");
    assert.deepEqual(texts, ["ABCD"]);
  });

  it("tells its listeners when the check comes and goes", async () => {
    const clock = handClock();
    const button = copyCode(written, clock);
    const heard: boolean[] = [];
    button.subscribe(() => heard.push(button.copied()));

    await button.copy("ABCD");
    clock.advance(COPIED_MS);
    assert.deepEqual(heard, [true, false]);
  });

  it("leaves no timer running once disposed", async () => {
    const clock = handClock();
    const button = copyCode(written, clock);
    const heard: boolean[] = [];
    button.subscribe(() => heard.push(button.copied()));

    await button.copy("ABCD");
    button.dispose();
    clock.advance(COPIED_MS);
    assert.deepEqual(heard, [true]);
  });
});

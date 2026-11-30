/**
 * The lobby's seat grid: how many dashed Bot tiles and Open tiles follow the people.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { RoomSettings } from "@yaniv/shared";
import { MAX_PLAYERS } from "@yaniv/shared";
import { lobbySeats } from "../src/lobbySeats.ts";

const withBots = (botCount: number): RoomSettings => ({
  handSize: 5,
  yanivThreshold: 7,
  maxScore: 100,
  botCount,
});

describe("lobbySeats", () => {
  it("leaves five seats open for a host alone with no bots", () => {
    assert.deepEqual(lobbySeats(1, withBots(0)), { bots: 0, open: 5 });
  });

  it("draws a Bot tile for each bot the setting will seat, and the rest open", () => {
    assert.deepEqual(lobbySeats(2, withBots(2)), { bots: 2, open: 2 });
  });

  it("draws only the bots that fit, when the setting asks for more", () => {
    assert.deepEqual(lobbySeats(4, withBots(5)), { bots: 2, open: 0 });
  });

  it("draws no Bot or Open tiles for a full room of people", () => {
    assert.deepEqual(lobbySeats(6, withBots(3)), { bots: 0, open: 0 });
  });

  it("always comes to MAX_PLAYERS tiles with the people", () => {
    for (let humans = 1; humans <= MAX_PLAYERS; humans++) {
      for (let botCount = 0; botCount < MAX_PLAYERS; botCount++) {
        const { bots, open } = lobbySeats(humans, withBots(botCount));
        assert.equal(humans + bots + open, MAX_PLAYERS, `${humans} humans, ${botCount} bots`);
      }
    }
  });
});

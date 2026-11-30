/**
 * The lobby's seat grid after its people: one dashed Bot tile for each bot the setting will
 * seat at the deal, and an Open tile for every seat left. People, bots and open seats always
 * come to `MAX_PLAYERS` tiles.
 *
 * The bots are placeholders. None is in the room until `startGame` seats them
 * (docs/adr/0006), so the count is read off the setting, clamped as the deal will clamp it.
 */

import type { RoomSettings } from "@yaniv/shared";
import { MAX_PLAYERS, effectiveBotCount } from "@yaniv/shared";

export function lobbySeats(
  humanCount: number,
  settings: RoomSettings,
): { bots: number; open: number } {
  const bots = effectiveBotCount(settings, humanCount);
  return { bots, open: MAX_PLAYERS - humanCount - bots };
}

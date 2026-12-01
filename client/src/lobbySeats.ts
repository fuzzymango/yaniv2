import type { RoomSettings } from "@yaniv/shared";
import { MAX_PLAYERS, effectiveBotCount } from "@yaniv/shared";

export function lobbySeats(
  humanCount: number,
  settings: RoomSettings,
): { bots: number; open: number } {
  const bots = effectiveBotCount(settings, humanCount);
  return { bots, open: MAX_PLAYERS - humanCount - bots };
}

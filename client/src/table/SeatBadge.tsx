/**
 * One badge on a seat's nameplate (spec #293): out, away, left, watching or a bot.
 *
 * Which badges a seat wears, and in what order, is `seatBadges`'s (`status.ts`); this draws one
 * it is handed, through the kit's `Badge` (spec #303). What it adds is the seat's vocabulary:
 * the icon and the word for each badge, and which one is in colour — only away, the one that may
 * yet change.
 */

import type { Badge as SeatBadgeKind } from "../status.ts";
import { Badge } from "../shared/Badge.tsx";
import type { IconName } from "../shared/Icon.tsx";

/** The icon each badge is drawn with, and the word it stands for: what a screen reader says. */
const BADGE: Record<SeatBadgeKind, { icon: IconName; label: string }> = {
  out: { icon: "out", label: "out" },
  away: { icon: "away", label: "away" },
  left: { icon: "left", label: "left" },
  watching: { icon: "watching", label: "watching" },
  bot: { icon: "robot", label: "bot" },
};

export function SeatBadge({ badge }: { badge: SeatBadgeKind }) {
  const { icon, label } = BADGE[badge];
  return <Badge icon={icon} label={label} tone={badge === "away" ? "away" : undefined} />;
}

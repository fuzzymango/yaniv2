import type { Badge as SeatBadgeKind } from "../status.ts";
import { Badge } from "../shared/Badge.tsx";
import type { IconName } from "../shared/Icon.tsx";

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

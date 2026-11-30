import type { ComponentProps } from "react";
import type { Badge as SeatBadgeKind } from "../status.ts";
import { Badge } from "../shared/Badge.tsx";

const BADGE: Record<SeatBadgeKind, ComponentProps<typeof Badge>> = {
  out: { icon: "out", label: "out" },
  away: { icon: "away", label: "away", tone: "away" },
  left: { icon: "left", label: "left" },
  watching: { icon: "watching", label: "watching" },
  bot: { icon: "robot", label: "bot" },
};

export function SeatBadge({ badge }: { badge: SeatBadgeKind }) {
  return <Badge {...BADGE[badge]} />;
}

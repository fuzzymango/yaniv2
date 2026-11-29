/**
 * A badge (spec #303): a 12px icon in an 18px round chip, saying one thing about a player —
 * on the nameplate today (`table/SeatBadge.tsx`), and in the lobby's seats later.
 *
 * An icon is not a word, so the chip carries one: an `img` role named by `label` for a screen
 * reader, and the same word as a `title` for a pointer. The caller supplies the word.
 */

import { Icon } from "./Icon.tsx";
import type { IconName } from "./Icon.tsx";

export function Badge({ icon, label, tone }: { icon: IconName; label: string; tone?: "away" | undefined }) {
  return (
    <span
      className={tone ? `badge badge--${tone}` : "badge"}
      role="img"
      aria-label={label}
      title={label}
    >
      <Icon name={icon} size={12} />
    </span>
  );
}

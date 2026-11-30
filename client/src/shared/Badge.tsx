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

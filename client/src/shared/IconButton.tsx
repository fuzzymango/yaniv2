/**
 * A button that is an icon (spec #303): a round Slate button `--tap` across with a 20px icon,
 * or 36px across when `small`, beside something it changes in place. What is drawn is what is
 * tapped; there is no invisible tap area around the small one.
 *
 * An icon is not a word, so the caller names the button: `label` is its accessible name and,
 * for a pointer, its tooltip. Everything else a `<button>` takes passes through, and it is a
 * plain button unless the caller says `type="submit"`.
 */

import type { ButtonHTMLAttributes } from "react";
import { Icon } from "./Icon.tsx";
import type { IconName } from "./Icon.tsx";

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className" | "aria-label" | "title"> & {
  icon: IconName;
  label: string;
  small?: boolean;
};

export function IconButton({ icon, label, small = false, type = "button", ...button }: IconButtonProps) {
  return (
    <button
      {...button}
      className={small ? "icon-button icon-button--small" : "icon-button"}
      type={type}
      aria-label={label}
      title={label}
    >
      <Icon name={icon} size={20} />
    </button>
  );
}

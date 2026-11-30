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

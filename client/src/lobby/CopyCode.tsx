import { useEffect, useState, useSyncExternalStore } from "react";
import { copyCode } from "../copyCode.ts";
import { IconButton } from "../shared/IconButton.tsx";

export function CopyCode({ code }: { code: string }) {
  const [button] = useState(() => copyCode((text) => navigator.clipboard.writeText(text)));
  useEffect(() => button.dispose, [button]);
  const copied = useSyncExternalStore(button.subscribe, button.copied);

  // Typed as always there, but absent outside a secure context.
  if (navigator.clipboard === undefined) return null;

  return (
    <>
      <IconButton
        icon={copied ? "check" : "copy"}
        label={copied ? "Copied" : "Copy room code"}
        small
        onClick={() => void button.copy(code)}
      />
      {/* A screen reader is not told when a button's label changes. */}
      <span className="visually-hidden" role="status">
        {copied ? "Copied" : ""}
      </span>
    </>
  );
}

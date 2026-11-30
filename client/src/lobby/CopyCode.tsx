/**
 * The small button beside the room code that puts it on the clipboard (spec #305). For 1.5s
 * after a copy it shows a check and reads "Copied", which a polite live region also says,
 * since a screen reader is not told when a button's label changes. No toast: the check is
 * where the thumb already is.
 *
 * Not drawn where there is no clipboard to write to, which is any insecure origin, such as the
 * LAN address over plain http. A write the browser refuses leaves the button as it was. Either
 * way the code is still on screen to read out. When the check shows is `copyCode.ts`'s rule.
 */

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
      <span className="visually-hidden" role="status">
        {copied ? "Copied" : ""}
      </span>
    </>
  );
}

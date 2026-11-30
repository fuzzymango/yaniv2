/**
 * The room's settings once they are locked: an icon in the corner, and the four values
 * behind it.
 *
 * Every in-match screen carries one — the table, a scored round, a finished match — and
 * none of them shows a setting anywhere else. That is deliberate: the table is a game to
 * play, not a room to read about, and a row of numbers standing over it would be four
 * things to look past on every turn. Behind an icon they cost a tap on the rare occasion
 * anybody wants them, which is usually once: "why is Yaniv not lighting up at seven?"
 *
 * The bar it sits in belongs to the screen rather than to this component. It is the only
 * thing in that bar now (docs/adr/0012), but the bar is the screen's furniture and this is
 * one control put into it.
 *
 * Read-only for everybody, host included, because by now they are read-only *for*
 * everybody: `startGame` locks them for the life of the room and `playAgain` never passes
 * back through the lobby to reopen them (docs/adr/0006). There is no control to show, so
 * this asks nothing of the session core and takes no `busy` — it publishes nothing and
 * cannot be refused.
 *
 * Whether the panel is open is state this component owns, as the lobby editor owns its
 * half-filled form. It is not a fact about the room and no arriving view can contradict
 * it: nothing on the wire knows or cares that somebody is looking at a panel, so keeping
 * it in the session core would put a purely local thing where server state lives. See
 * "The client's session core" in `docs/architecture.md`.
 */

import { useState } from "react";
import type { RoomSettings } from "@yaniv/shared";
import { IconButton } from "../shared/IconButton.tsx";
import { Modal } from "../shared/Modal.tsx";
import { SETTINGS_TITLE } from "./SettingsEditor.tsx";
import { SettingsValues } from "./SettingsValues.tsx";

export function SettingsDialog({ settings }: { settings: RoomSettings }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <IconButton
        icon="settings"
        label={SETTINGS_TITLE}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      />

      {open && (
        // One tap in, and three ways out of it — the backdrop, the control below, and
        // Escape. All three are the panel's own doing; see `Modal.tsx`.
        <Modal title={SETTINGS_TITLE} onDismiss={() => setOpen(false)}>
          {/* Why there is nothing to change, said once, rather than four dead controls. */}
          <p className="modal__hint">Locked for the life of the room.</p>

          <SettingsValues settings={settings} botCount={settings.botCount} />

          <button className="button" type="button" autoFocus onClick={() => setOpen(false)}>
            Close
          </button>
        </Modal>
      )}
    </>
  );
}

/**
 * Every in-match screen carries this icon — the table, a scored round, a finished match — and
 * none of them shows a setting anywhere else. That is deliberate: the table is a game to
 * play, not a room to read about, and a row of numbers standing over it would be four
 * things to look past on every turn. Behind an icon they cost a tap on the rare occasion
 * anybody wants them, which is usually once: "why is Yaniv not lighting up at seven?"
 *
 * The bar it sits in belongs to the screen rather than to this component. It is the only
 * thing in that bar now (docs/adr/0012), but the bar is the screen's furniture and this is
 * one control put into it.
 *
 * Whether the panel is open is state this component owns, as the lobby owns the host's
 * unechoed choice and the editor its half-typed score. It is not a fact about the room and no arriving view can contradict
 * it: nothing on the wire knows or cares that somebody is looking at a panel, so keeping
 * it in the session core would put a purely local thing where server state lives. See
 * "The client's session core" in `docs/architecture.md`.
 */

import { useState } from "react";
import type { PlayerGameView } from "@yaniv/shared";
import { IconButton } from "../shared/IconButton.tsx";
import { Modal } from "../shared/Modal.tsx";
import { botsSeated, humansAtDeal } from "../settings.ts";
import { SETTINGS_TITLE, SettingsEditor } from "./SettingsEditor.tsx";

export function SettingsDialog({ view }: { view: PlayerGameView }) {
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
        <Modal title={SETTINGS_TITLE} showTitle={false} onDismiss={() => setOpen(false)}>
          <SettingsEditor
            locked
            hint="Locked for the life of the room."
            settings={{ ...view.settings, botCount: botsSeated(view) }}
            humanCount={humansAtDeal(view)}
          />

          <button className="button" type="button" autoFocus onClick={() => setOpen(false)}>
            Close
          </button>
        </Modal>
      )}
    </>
  );
}

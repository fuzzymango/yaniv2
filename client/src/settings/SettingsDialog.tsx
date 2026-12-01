/**
 * The room's settings once they are locked: an icon in the corner, and behind it the lobby's
 * panel, locked.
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
 * Locked for everybody, the lobby's host included, because by now they are locked *for*
 * everybody: `startGame` locks them for the life of the room and `playAgain` never passes
 * back through the lobby to reopen them (docs/adr/0006). A locked editor takes no edit
 * callback, so this asks nothing of the session core and takes no `busy` — it publishes
 * nothing and cannot be refused.
 *
 * Whether the panel is open is state this component owns, as the lobby editor owns its
 * half-filled form. It is not a fact about the room and no arriving view can contradict
 * it: nothing on the wire knows or cares that somebody is looking at a panel, so keeping
 * it in the session core would put a purely local thing where server state lives. See
 * "The client's session core" in `docs/architecture.md`.
 */

import { useState } from "react";
import type { PlayerGameView } from "@yaniv/shared";
import { IconButton } from "../shared/IconButton.tsx";
import { Modal } from "../shared/Modal.tsx";
import { humanSeats } from "../settings.ts";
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
        // One tap in, and three ways out of it — the backdrop, the control below, and
        // Escape. All three are the panel's own doing; see `Modal.tsx`. The panel carries
        // its own heading, so the sheet doesn't draw a second one over it.
        <Modal title={SETTINGS_TITLE} showTitle={false} onDismiss={() => setOpen(false)}>
          {/*
            The lobby's panel, locked, with Bots offered as the lobby offered it at the deal
            and the bots actually seated pressed.
          */}
          <SettingsEditor
            locked
            hint="Locked for the life of the room."
            settings={view.settings}
            humanCount={humanSeats(view)}
          />

          <button className="button" type="button" autoFocus onClick={() => setOpen(false)}>
            Close
          </button>
        </Modal>
      )}
    </>
  );
}

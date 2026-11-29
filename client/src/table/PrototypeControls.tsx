/**
 * PROTOTYPE (#306) — throwaway. Stand-ins for the `kit` icons (#303, not built yet) and the
 * room menu variant D folds leave + settings into. Lives on `prototype/table-controls` only.
 */
import type { ReactNode } from "react";
import { useState } from "react";
import type { RoomSettings } from "@yaniv/shared";
import { Modal } from "../shared/Modal.tsx";
import { SettingsValues } from "../settings/SettingsValues.tsx";

type IconName = "history" | "menu" | "scorecard" | "leave" | "settings";

const PATHS: Record<IconName, ReactNode> = {
  history: <path d="M9 6l6 6-6 6" />,
  menu: (
    <>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  scorecard: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <path d="M3.5 9.5h17M3.5 14.5h17M9 4.5v15" />
    </>
  ),
  leave: (
    <>
      <path d="M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8" />
      <path d="M17 8l4 4-4 4M21 12H10" />
    </>
  ),
  settings: (
    <>
      <path d="M3 8h18M3 16h18" />
      <circle cx="9" cy="8" r="2.5" fill="var(--slate-bottom)" />
      <circle cx="15" cy="16" r="2.5" fill="var(--slate-bottom)" />
    </>
  ),
};

export function ProtoIcon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

/** Variant D: one ⋯ in the corner, opening a sheet with the room's settings and the way out. */
export function RoomMenu({
  settings,
  busy,
  onExit,
}: {
  settings: RoomSettings;
  busy: boolean;
  onExit: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const close = () => {
    setOpen(false);
    setLeaving(false);
  };
  return (
    <>
      <button
        className="topbar__button"
        type="button"
        aria-label="Room"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <ProtoIcon name="menu" />
      </button>
      {open && (
        <Modal title={leaving ? "Leave the match?" : "Room"} onDismiss={close}>
          {leaving ? (
            <>
              <p className="modal__hint">
                Your seat goes with you: the rest of this match is played without you, and
                there is no way back into it.
              </p>
              <div className="modal__choice">
                <button className="button" type="button" autoFocus onClick={close}>
                  Stay
                </button>
                <button
                  className="button proto-destructive"
                  type="button"
                  disabled={busy}
                  onClick={onExit}
                >
                  Leave
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="modal__hint">Settings are locked for the life of the room.</p>
              <SettingsValues settings={settings} botCount={settings.botCount} />
              <div className="modal__choice">
                <button className="button" type="button" autoFocus onClick={close}>
                  Close
                </button>
                <button
                  className="button proto-destructive"
                  type="button"
                  onClick={() => setLeaving(true)}
                >
                  Leave match
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}

/**
 * The room before the cards come out: its code, who is in it, and the two things left to
 * do — start, or leave.
 *
 * The first screen that is a function of `view.phase`. There is no route behind it and no
 * URL to reach it by; a player is looking at the lobby because the server says the room is
 * in it. See docs/adr/0004.
 *
 * Nothing here decides anything. The host marker, the start control and the ✕ on a row are
 * display: who may actually start or remove is the server's call, and it answers anyone else
 * with `NOT_HOST`. Showing the controls to the host alone spares a guest hunting for a button
 * that was never theirs — it is not what enforces the rule.
 *
 * The one screen in this client with a host on it at all. The role is the lobby's — the
 * settings, the start and freeing a seat (docs/adr/0028) — and it retires at the first deal,
 * `view.hostId` going null with it (docs/adr/0012). A host who leaves hands it to the next
 * seat, which arrives here as an ordinary roster update with the marker on somebody else.
 */

import { useEffect, useRef, useState } from "react";
import type { PlayerGameView, RoomSettings } from "@yaniv/shared";
import { CopyCode } from "./CopyCode.tsx";
import { SettingsEditor } from "../settings/SettingsEditor.tsx";
import { Badge } from "../shared/Badge.tsx";
import { Icon } from "../shared/Icon.tsx";
import { IconButton } from "../shared/IconButton.tsx";
import { WayOut } from "../shared/WayOut.tsx";
import { lobbySeats } from "../lobbySeats.ts";
import { bySeat } from "../seating.ts";
import { stillPending } from "../settings.ts";
import { seatStatus } from "../status.ts";

const DOUBLE_TAP_GAP_MS = 400;

interface LobbyProps {
  view: PlayerGameView;
  busy: boolean;
  onStart: () => void;
  onUpdateSettings: (settings: RoomSettings) => void;
  onKick: (playerId: string) => void;
  onExit: () => void;
}

export function Lobby({
  view,
  busy,
  onStart,
  onUpdateSettings,
  onKick,
  onExit,
}: LobbyProps) {
  const isHost = view.hostId === view.you.id;

  const seats = [view.you, ...view.opponents].sort(bySeat(view));

  const kicksIgnoredUntil = useRef(0);
  const ignoreKicksBriefly = () => {
    kicksIgnoredUntil.current = performance.now() + DOUBLE_TAP_GAP_MS;
  };
  useEffect(ignoreKicksBriefly, [seats.length]);
  const kickUnlessStrayTap = (playerId: string) => {
    const stray = performance.now() < kicksIgnoredUntil.current;
    ignoreKicksBriefly();
    if (!stray) onKick(playerId);
  };

  const [pending, setPending] = useState<RoomSettings | null>(null);

  const unechoed = stillPending(pending, view.settings);
  if (unechoed !== pending) setPending(unechoed);

  const shown = unechoed ?? view.settings;

  const updateSettings = (next: RoomSettings): void => {
    setPending(next);
    onUpdateSettings(next);
  };

  /*
   * Everyone in a lobby is a person: bots are seated by `startGame` and not before, so
   * the roster is the human count the bot setting is read against (docs/adr/0006). This
   * is the one phase where that is true, and the only phase this screen renders in.
   */
  const humanCount = seats.length;
  const { bots, open } = lobbySeats(humanCount, shown);

  return (
    <main className="screen lobby">
      <header className="code">
        <p className="code__label">Room code</p>
        <div className="code__row">
          <p className="code__value">{view.roomCode}</p>
          <CopyCode code={view.roomCode} />
        </div>
      </header>

      <div className="lobby__body">
        <section className="seats">
          <h2 className="seats__title">Seats</h2>
          <ul className="seats__grid">
            {seats.map((seat) => (
              <li className="seat" key={seat.id}>
                <span className="seat__name" title={seat.name}>
                  {seat.name}
                </span>
                {seat.id === view.hostId && <Badge icon="crown" label="host" />}
                {seat.id === view.you.id && <Badge icon="person" label="you" />}
                {seatStatus(seat) === "away" && <Badge icon="away" label="away" tone="away" />}
                {isHost && seat.id !== view.you.id && (
                  <IconButton
                    icon="close"
                    label={`Remove ${seat.name}`}
                    small
                    onClick={() => kickUnlessStrayTap(seat.id)}
                    disabled={busy}
                  />
                )}
              </li>
            ))}
            {Array.from({ length: bots }, (_, n) => (
              <li className="seat seat--bot" key={`bot-${n}`}>
                <Icon name="robot" size={16} />
                Bot
              </li>
            ))}
            {Array.from({ length: open }, (_, n) => (
              <li className="seat seat--open" key={`open-${n}`}>
                Open seat
              </li>
            ))}
          </ul>
        </section>

        {isHost ? (
          <SettingsEditor
            settings={shown}
            humanCount={humanCount}
            busy={busy}
            onChange={updateSettings}
          />
        ) : (
          <SettingsEditor
            locked
            hint="The host sets these."
            settings={view.settings}
            humanCount={humanCount}
          />
        )}
      </div>

      <div className="lobby__actions">
        {isHost && (
          <button
            className="button button--main"
            type="button"
            onClick={onStart}
            disabled={busy}
          >
            Start
          </button>
        )}

        {/*
          The same way out for everybody, the host included: leaving a lobby hands the role
          to the next seat rather than ending the room (docs/adr/0012).
        */}
        <WayOut busy={busy} onExit={onExit} />
      </div>
    </main>
  );
}

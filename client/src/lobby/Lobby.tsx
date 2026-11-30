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
import { effectiveBotCount } from "@yaniv/shared";
import { CopyCode } from "./CopyCode.tsx";
import { SettingsEditor } from "./SettingsEditor.tsx";
import { SettingsPanel } from "../settings/SettingsPanel.tsx";
import { SettingsValues } from "../settings/SettingsValues.tsx";
import { Badge } from "../shared/Badge.tsx";
import { Icon } from "../shared/Icon.tsx";
import { IconButton } from "../shared/IconButton.tsx";
import { WayOut } from "../shared/WayOut.tsx";
import { lobbySeats } from "../lobbySeats.ts";
import { bySeat } from "../seating.ts";
import { sameSettings } from "../settings.ts";
import { seatStatus } from "../status.ts";

/**
 * How long a ✕ ignores taps, counted from the last tap and from the last time the tiles moved
 * (docs/adr/0028). `busy` lets go on the ack and the tiles after it close up, so a tap meant for
 * one player would land on the next player's ✕. A tap that is ignored still counts, or a third
 * tap of a burst would get through. It outlasts a double tap's gap and is short enough for a
 * deliberate second kick.
 */
const KICK_HOLD_MS = 400;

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

  const heldUntil = useRef(0);
  const hold = () => {
    heldUntil.current = performance.now() + KICK_HOLD_MS;
  };
  useEffect(hold, [seats.length]);
  const kick = (playerId: string) => {
    const held = performance.now() < heldUntil.current;
    hold();
    if (!held) onKick(playerId);
  };

  /**
   * The last whole set of choices the host sent, until the room comes back saying the same
   * thing — or null, when the room's own settings are all there is to show.
   *
   * This is what makes four controls out of one whole-object event. A second tap builds on
   * what the first one asked for rather than on the position on screen, which may still be
   * the one before it: an edit is acked as soon as the server has it, and the view behind it
   * arrives separately. Two quick taps read from the screen would send the second with the
   * first still undone in it, and the room would land on hand size 5 a moment after the host
   * asked for 6.
   *
   * It lives here rather than in the editor because the seat grid reads it too: a tap on Bots
   * moves tiles between Bot and Open before the room answers. It is a draft of a form and
   * nothing more, so not the session core's: nothing outside this screen has any use for a
   * setting nobody has been told about yet. A refusal would leave it standing, since a refused
   * edit is broadcast to nobody — but every way one can be refused takes this screen with it
   * (the phase moved on, or the room did), so there is nothing left to be stale.
   */
  const [asked, setAsked] = useState<RoomSettings | null>(null);

  /* The room has caught up with what was asked for, so it is the room that is read again. */
  if (asked !== null && sameSettings(asked, view.settings)) setAsked(null);

  const shown = asked ?? view.settings;

  const updateSettings = (next: RoomSettings): void => {
    setAsked(next);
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
          {/*
            Letter-spaced in CSS rather than run together: these are four unrelated
            characters, read out one at a time and not pronounced as a word.
          */}
          <p className="code__value">{view.roomCode}</p>
          <CopyCode code={view.roomCode} />
        </div>
      </header>

      {/*
        The seats and the room's settings scroll together, so that however tall the settings
        are, the controls stay at the bottom of the phone where a thumb is (issue #263).
      */}
      <div className="lobby__body">
        <section className="seats">
          <h2 className="seats__title">Seats</h2>
          {/*
            Every seat the room has, people first in seat order, then a tile for each bot the
            deal will seat and one for each seat still open.
          */}
          <ul className="seats__grid">
            {seats.map((seat) => (
              <li className="seat" key={seat.id}>
                <span className="seat__name" title={seat.name}>
                  {seat.name}
                </span>
                {/*
                  "you" can only be decided here — it depends on whose screen this is,
                  which is why it is never stored or sent over the wire.
                */}
                {seat.id === view.hostId && <Badge icon="crown" label="host" />}
                {seat.id === view.you.id && <Badge icon="person" label="you" />}
                {/*
                  The felt's status rule (issue #146). In a lobby only "away" can come up:
                  nobody is out of a match that has not been dealt, and a player who leaves
                  one is spliced out of the roster. Worth saying for the reason it is worth
                  saying at the table: a room waiting to start should not be waiting on
                  somebody whose phone locked itself.
                */}
                {seatStatus(seat) === "away" && <Badge icon="away" label="away" tone="away" />}
                {/*
                  One tap and no confirm (docs/adr/0028): a seat removed by mistake costs that
                  player the code again, and an away tile gets one too, being the seat most
                  worth freeing. Never the host's own tile — leaving is the way out below.
                */}
                {isHost && seat.id !== view.you.id && (
                  <IconButton
                    icon="close"
                    label={`Remove ${seat.name}`}
                    small
                    onClick={() => kick(seat.id)}
                    disabled={busy}
                  />
                )}
              </li>
            ))}
            {/* Placeholders: no bot is in the room until the deal seats it. */}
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

        {/*
          The host's four choices, or the same four as text for everybody else. Shown on
          this screen and no other, because this is the only phase they can be edited in —
          once the match starts they move behind the icon every in-match screen carries.

          Which of the two a player gets is a courtesy and not the rule: the server answers
          a guest's `updateSettings` with `NOT_HOST` whatever this screen chose to draw.
        */}
        {isHost ? (
          <SettingsEditor
            settings={shown}
            humanCount={humanCount}
            busy={busy}
            onChange={updateSettings}
          />
        ) : (
          <SettingsPanel>
            {/* Says whose they are, so a guest is not hunting for the controls. */}
            <p className="hint hint--inline">The host sets these.</p>
            <SettingsValues
              settings={view.settings}
              botCount={effectiveBotCount(view.settings, humanCount)}
            />
          </SettingsPanel>
        )}
      </div>

      <div className="lobby__actions">
        {/*
          Start takes two-thirds of the row and Leave the rest. Nothing in Start's place for a
          guest: the host's crown and "The host sets these" already say whose the room is, and
          Leave takes the whole row.
        */}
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

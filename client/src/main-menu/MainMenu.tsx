/**
 * The screen before any room exists: who you are, and the two ways into a room.
 *
 * The one screen that renders without a view, which is why it takes none. The name and
 * the code are the player's typing and nothing more — they belong to this field until
 * an intent is called with them, so they live here rather than in the session.
 *
 * Neither button decides anything: an unusable name is refused by the session core and
 * a bad code by the server, and both come back the same way, as an error — which is held
 * up over this screen as over every other (`Toasts`, spec #245), so this file draws
 * none of its own, a panel open over it included.
 *
 * It is also where a player lands when a room goes away underneath them. The reason is news,
 * not a refusal of anything they did here, so it arrives as a neutral toast over this screen.
 *
 * **And it is the one screen where a player signs in or out** (#174): an account binds
 * before any room exists, so identity is asked about here and nowhere else, and the two
 * doors into a room are exactly as long as they were either way.
 *
 * - **Signed out**, Google's button sits at the top of the form, above the name — and a
 *   guest is told nothing else: no benefit copy, no nagging, no "or continue as a guest".
 *   Playing without an account is not the consolation path. Where Google's script cannot
 *   load there is no button at all, and the menu is what it was before accounts existed.
 * - **Signed in**, the name field is gone — a room is entered under the account's name,
 *   which the session core sends in place of anything typed — and in its place is a
 *   greeting, "Welcome <name>", plain text rather than a second way into anything. A
 *   person icon in the corner opens the **profile** (`ProfileDialog`, #228), where the
 *   name is changed (#229), the custom calls are chosen (#237) and the player signs out
 *   (#230), and nowhere else. Signing out
 *   forgets the seat as well as the account (docs/adr/0020), and at a table that would be
 *   the seat being sat in — which is why it sits behind a panel this screen alone opens.
 *
 * The prompt belongs in the flow and the state in the chrome, which is why the two are
 * drawn in different places rather than one control that changes its label.
 */

import { useState } from "react";
import type { Call, Stats } from "@yaniv/shared";
import { ROOM_CODE_LENGTH } from "@yaniv/shared";
import { shouldAutoJoin } from "../roomCode.ts";
import type { AccountStanding } from "../session.ts";
import { CardFan } from "./CardFan.tsx";
import { GoogleButton } from "./GoogleButton.tsx";
import { NameDialog } from "./NameDialog.tsx";
import { ProfileDialog } from "./ProfileDialog.tsx";
import { RoomCodeField } from "./RoomCodeField.tsx";

interface MainMenuProps {
  account: AccountStanding;
  stats: Stats | null;
  busy: boolean;
  onCreate: (playerName: string) => void;
  onJoin: (roomCode: string, playerName: string) => void;
  onSignIn: (idToken: string) => void;
  onCreateAccount: (displayName: string) => void;
  onCancelSignIn: () => void;
  onRenameAccount: (displayName: string) => void;
  onSetCustomCall: (call: Call, text: string) => void;
  onSignOut: () => void;
  onLoadStats: () => void;
}

export function MainMenu({
  account,
  stats,
  busy,
  onCreate,
  onJoin,
  onSignIn,
  onCreateAccount,
  onCancelSignIn,
  onRenameAccount,
  onSetCustomCall,
  onSignOut,
  onLoadStats,
}: MainMenuProps) {
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");

  /**
   * Nothing to join until every slot is full, so joining is inert until then rather than
   * sending a part of a code and reporting back that no room has it. A complete code usually
   * joins by itself (`shouldAutoJoin`), so Join is for a retry, and for a name typed after the
   * code. The name field shares this form, so Enter from it lands here too.
   */
  const canJoin = roomCode.length === ROOM_CODE_LENGTH;

  const changeRoomCode = (next: string) => {
    setRoomCode(next);
    const signedIn = account.status === "signedIn";
    if (shouldAutoJoin({ before: roomCode, after: next, signedIn, name, busy })) onJoin(next, name);
  };

  return (
    <main className="screen menu">
      {/*
        Drawn only while signed in, so the profile goes with the account — a sign-out, or an
        edit refused for a lapsed session — and the next sign-in finds it closed.
      */}
      {account.status === "signedIn" && (
        <div className="menu__corner">
          <ProfileDialog
            standing={account}
            stats={stats}
            busy={busy}
            onLoadStats={onLoadStats}
            onRename={onRenameAccount}
            onSetCustomCall={onSetCustomCall}
            onSignOut={onSignOut}
          />
        </div>
      )}

      <div className="menu__brand">
        <CardFan />
        <h1 className="menu__title">Yaniv</h1>
      </div>

      <form
        className="menu__form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canJoin) onJoin(roomCode, name);
        }}
      >
        {account.status === "signedIn" ? (
          <div className="menu__identity">
            <p className="menu__welcome">
              Welcome <strong className="menu__name">{account.account.displayName}</strong>
            </p>
          </div>
        ) : (
          <>
            {/*
              Still mounted while a first sign-in's name is being confirmed, so "Not now"
              lands back on the same button rather than on a slot waiting for it again.
            */}
            <GoogleButton onCredential={onSignIn} />
            <label className="field">
              <span className="field__label">Your name</span>
              <input
                className="field__input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="nickname"
                enterKeyHint="next"
                disabled={busy}
              />
            </label>
          </>
        )}

        <button
          className="button button--main"
          type="button"
          onClick={() => onCreate(name)}
          disabled={busy}
        >
          Create a room
        </button>

        <p className="menu__or">or join one</p>

        <RoomCodeField value={roomCode} disabled={busy} onChange={changeRoomCode} />

        <button
          className={canJoin ? "button button--main" : "button"}
          type="submit"
          disabled={busy || !canJoin}
        >
          Join
        </button>
      </form>

      {account.status === "nameNeeded" && (
        <NameDialog
          suggestedName={account.suggestedName}
          busy={busy}
          onSave={onCreateAccount}
          onDismiss={onCancelSignIn}
        />
      )}
    </main>
  );
}

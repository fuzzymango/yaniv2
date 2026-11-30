/**
 * PROTOTYPE (#309) — throwaway. Four variants of the signed-in main menu and the profile it
 * opens, on a fake account held in memory: no server and no Google needed.
 * Lives on `prototype/profile` only; never merge. Copy its values, not its code.
 *
 *   ?proto=profile           this screen (dev builds only)
 *   ?variant=A|B|C|D         which variant
 *   ?open                    the profile opens on load
 *   ?stats=loading|new       stats never arrive, or arrive as all zeros (default: a veteran's, 700ms)
 *   ?name=long               a 20-character name with no spaces
 *   ?calls=none|long         no custom calls, or two 24-character ones
 *   ?noswitch                hide the prototype bar
 */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Call, Card, Stats } from "@yaniv/shared";
import type { AccountStanding } from "../session.ts";
import { CALL_WORD } from "../announcement.ts";
import { Badge } from "../shared/Badge.tsx";
import { Icon } from "../shared/Icon.tsx";
import { IconButton } from "../shared/IconButton.tsx";
import { Modal } from "../shared/Modal.tsx";
import { PlayingCard } from "../shared/PlayingCard.tsx";
import { ProfileDialog } from "./ProfileDialog.tsx";
import { RoomCodeField } from "./RoomCodeField.tsx";
import { param, usePrototypeVariant } from "../prototypeVariant.ts";
import "../prototypeProfile.css";

/* ── the fake account ─────────────────────────────────────────────────────── */

const VETERAN: Stats = {
  gamesCompleted: 31,
  gamesWon: 12,
  yanivCalls: 58,
  callsAssafed: 9,
  assafs: 14,
  slapdowns: 6,
};
const NEW: Stats = { gamesCompleted: 0, gamesWon: 0, yanivCalls: 0, callsAssafed: 0, assafs: 0, slapdowns: 0 };

const ROWS: ReadonlyArray<readonly [keyof Stats, string]> = [
  ["gamesCompleted", "Games completed"],
  ["gamesWon", "Games won"],
  ["yanivCalls", "Yaniv calls"],
  ["callsAssafed", "Calls Assafed"],
  ["assafs", "Assafs"],
  ["slapdowns", "Slapdowns"],
];

const CALL_NAME: Record<Call, string> = { yaniv: "Yaniv call", assaf: "Assaf call" };

interface Fake {
  name: string;
  calls: Record<Call, string | null>;
  stats: Stats | null;
  signedIn: boolean;
  loadStats: () => void;
  rename: (name: string) => void;
  setCall: (call: Call, text: string) => void;
  signOut: () => void;
  signIn: () => void;
}

function useFake(): Fake {
  const [name, setName] = useState(param("name") === "long" ? "Bartholomew_Ozymandi" : "Noa");
  const [calls, setCalls] = useState<Record<Call, string | null>>(
    param("calls") === "none"
      ? { yaniv: null, assaf: null }
      : param("calls") === "long"
        ? { yaniv: "Read them and weep, kids", assaf: "Not so fast my friend!!!" }
        : { yaniv: "Yalla!", assaf: "Gotcha" },
  );
  const [stats, setStats] = useState<Stats | null>(null);
  const [signedIn, setSignedIn] = useState(true);

  return {
    name,
    calls,
    stats,
    signedIn,
    loadStats: () => {
      setStats(null);
      if (param("stats") === "loading") return;
      setTimeout(() => setStats(param("stats") === "new" ? NEW : VETERAN), 700);
    },
    rename: (next) => setName(next.trim() || name),
    setCall: (call, text) => setCalls((was) => ({ ...was, [call]: text.trim() || null })),
    signOut: () => setSignedIn(false),
    signIn: () => setSignedIn(true),
  };
}

const callText = (fake: Fake, call: Call) => fake.calls[call];
const statText = (stats: Stats | null, key: keyof Stats) => (stats === null ? "–" : String(stats[key]));

/* ── what every variant shares: the menu around the identity ──────────────── */

const FAN: Card[] = [
  { id: "spades-A", suit: "spades", rank: "A", value: 1 },
  { id: "hearts-2", suit: "hearts", rank: "2", value: 2 },
  { id: "clubs-3", suit: "clubs", rank: "3", value: 3 },
];

function Menu({ corner, identity }: { corner?: ReactNode; identity?: ReactNode }) {
  const [code, setCode] = useState("");
  return (
    <main className="screen menu pp-menu">
      {corner && <div className="menu__corner">{corner}</div>}
      <div className="pp-fan" aria-hidden="true">
        {FAN.map((card, i) => (
          <div className="pp-fan__card" key={card.id} style={{ rotate: `${(i - 1) * 12}deg` }}>
            <PlayingCard card={card} />
          </div>
        ))}
      </div>
      <h1 className="menu__title">Yaniv</h1>
      <form className="menu__form" onSubmit={(e) => e.preventDefault()}>
        {identity}
        <button className="button button--main" type="button">
          Create a room
        </button>
        <p className="pp-or">or join one</p>
        <RoomCodeField value={code} disabled={false} onChange={setCode} />
        <button className={code.length < 4 ? "button" : "button button--main"} type="submit" disabled={code.length < 4}>
          Join
        </button>
      </form>
    </main>
  );
}

/** Signed out: what's left, so a sign-out can be seen landing. */
function SignedOut({ fake }: { fake: Fake }) {
  return (
    <Menu
      identity={
        <>
          <button className="button pp-fake-google" type="button" onClick={fake.signIn}>
            (Google's button — tap to sign back in)
          </button>
          <label className="field">
            <span className="field__label">Your name</span>
            <input className="field__input" autoComplete="off" />
          </label>
        </>
      }
    />
  );
}

/* ── an in-place editor, for B and C ──────────────────────────────────────── */

function Editor({
  label,
  initial,
  placeholder,
  onSave,
  onCancel,
}: {
  label: string;
  initial: string;
  placeholder?: string;
  onSave: (text: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  return (
    <form
      className="pp-editor"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(draft);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onCancel();
      }}
    >
      <input
        className="field__input pp-editor__input"
        aria-label={label}
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        autoFocus
        onFocus={(e) => e.target.select()}
        autoComplete="off"
      />
      <IconButton icon="check" label={`Save ${label}`} type="submit" onMouseDown={(e) => e.preventDefault()} />
      <IconButton icon="close" label="Cancel" onClick={onCancel} />
    </form>
  );
}

/** A call as the table shouts it: caps, banner colour; unset, the banner's word dimmed. */
function CallWord({ call, text, className = "" }: { call: Call; text: string | null; className?: string }) {
  return text === null ? (
    <span className={`pp-call pp-call--unset ${className}`}>{CALL_WORD[call]}</span>
  ) : (
    <span className={`pp-call pp-call--${call} ${className}`}>{text.toLocaleUpperCase()}</span>
  );
}

/** The question, as #292's destructive dialog draws it: Stay plain, Sign out destructive. */
function ConfirmSignOut({ name, onStay, onSignOut }: { name: string; onStay: () => void; onSignOut: () => void }) {
  return (
    <div
      className="pp-confirm"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onStay();
      }}
    >
      <h2 className="modal__title pp-wrap">Sign out of {name}?</h2>
      <div className="modal__choice">
        <button className="button" type="button" autoFocus onClick={onStay}>
          Stay
        </button>
        <button className="button button--destructive" type="button" onClick={onSignOut}>
          Sign out
        </button>
      </div>
    </div>
  );
}

/* ── A: today's profile, in kit ───────────────────────────────────────────── */

function VariantA({ fake }: { fake: Fake }) {
  const standing: Extract<AccountStanding, { status: "signedIn" }> = {
    status: "signedIn",
    account: { id: "proto", displayName: fake.name, customYanivCall: fake.calls.yaniv, customAssafCall: fake.calls.assaf },
  };
  useEffect(() => {
    if (param("open") !== null) (document.querySelector('[aria-label="Profile"]') as HTMLButtonElement | null)?.click();
  }, []);
  return (
    <Menu
      corner={
        <ProfileDialog
          standing={standing}
          stats={fake.stats}
          busy={false}
          onLoadStats={fake.loadStats}
          onRename={fake.rename}
          onSetCustomCall={fake.setCall}
          onSignOut={fake.signOut}
        />
      }
      identity={
        <div className="menu__identity">
          <p className="menu__welcome">
            Welcome <strong className="menu__name">{fake.name}</strong>
          </p>
        </div>
      }
    />
  );
}

/* ── B: the identity is a nameplate; the sheet is tidied ──────────────────── */

type Mode = { kind: "showing" } | { kind: "editing"; field: "name" | Call } | { kind: "confirming" };

function VariantB({ fake }: { fake: Fake }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>({ kind: "showing" });
  const openProfile = () => {
    fake.loadStats();
    setMode({ kind: "showing" });
    setOpen(true);
  };
  useEffect(() => {
    if (param("open") !== null) openProfile();
  }, []);
  const show = () => setMode({ kind: "showing" });

  return (
    <>
      <Menu
        identity={
          <div className="field">
            <span className="field__label">Welcome</span>
            <button className="pp-plate" type="button" aria-haspopup="dialog" onClick={openProfile}>
              <span className="pp-plate__name">{fake.name}</span>
              <Badge icon="person" label="You" />
              <span className="pp-plate__chev">
                <Icon name="history" size={18} />
              </span>
            </button>
          </div>
        }
      />
      {open && (
        <Modal title="Profile" showTitle={false} onDismiss={() => setOpen(false)}>
          {mode.kind === "confirming" ? (
            <ConfirmSignOut name={fake.name} onStay={show} onSignOut={fake.signOut} />
          ) : (
            <>
              <div className="pp-b__head">
                {mode.kind === "editing" && mode.field === "name" ? (
                  <Editor
                    label="Your name"
                    initial={fake.name}
                    onSave={(t) => {
                      fake.rename(t);
                      show();
                    }}
                    onCancel={show}
                  />
                ) : (
                  <>
                    <h2 className="modal__title pp-b__name">{fake.name}</h2>
                    <IconButton icon="pencil" label="Change name" small onClick={() => setMode({ kind: "editing", field: "name" })} />
                    <span className="pp-spacer" />
                    <IconButton icon="close" label="Close" autoFocus onClick={() => setOpen(false)} />
                  </>
                )}
              </div>

              <span className="field__label">Stats</span>
              <dl className="pp-b__grid">
                {ROWS.map(([key, label]) => (
                  <div className="pp-b__tile" key={key}>
                    <dd className="pp-b__num">{statText(fake.stats, key)}</dd>
                    <dt className="pp-b__label">{label}</dt>
                  </div>
                ))}
              </dl>

              <span className="field__label">Custom calls</span>
              <div className="pp-b__calls">
                {(["yaniv", "assaf"] as const).map((call) =>
                  mode.kind === "editing" && mode.field === call ? (
                    <Editor
                      key={call}
                      label={CALL_NAME[call]}
                      initial={callText(fake, call) ?? ""}
                      placeholder={CALL_WORD[call]}
                      onSave={(t) => {
                        fake.setCall(call, t);
                        show();
                      }}
                      onCancel={show}
                    />
                  ) : (
                    <div className="pp-b__call" key={call}>
                      <span className="pp-b__callname">{call === "yaniv" ? "Yaniv" : "Assaf"}</span>
                      <CallWord call={call} text={callText(fake, call)} className="pp-b__callword" />
                      <IconButton
                        icon="pencil"
                        label={`Change ${CALL_NAME[call]}`}
                        small
                        onClick={() => setMode({ kind: "editing", field: call })}
                      />
                    </div>
                  ),
                )}
              </div>

              <button className="button button--destructive" type="button" onClick={() => setMode({ kind: "confirming" })}>
                Sign out
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}

/* ── C: a chip in the corner; the profile is a page of its own ────────────── */

function VariantC({ fake }: { fake: Fake }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<"name" | Call | null>(null);
  const [confirming, setConfirming] = useState(false);
  const openProfile = () => {
    fake.loadStats();
    setEditing(null);
    setOpen(true);
  };
  useEffect(() => {
    if (param("open") !== null) openProfile();
  }, []);

  if (!open) {
    return (
      <Menu
        corner={
          <button className="pp-chip" type="button" onClick={openProfile} aria-label={`Profile: ${fake.name}`}>
            <span className="pp-chip__name">{fake.name}</span>
            <Icon name="profile" size={20} />
          </button>
        }
      />
    );
  }

  return (
    <main className="screen pp-page">
      <div className="pp-page__bar">
        <span className="pp-page__back">
          <IconButton icon="history" label="Back to the menu" autoFocus onClick={() => setOpen(false)} />
        </span>
        <span className="field__label">Profile</span>
        <span className="pp-page__barspace" />
      </div>

      <div className="pp-page__who">
        {editing === "name" ? (
          <Editor
            label="Your name"
            initial={fake.name}
            onSave={(t) => {
              fake.rename(t);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <>
            <h1 className="modal__title pp-wrap">{fake.name}</h1>
            <IconButton icon="pencil" label="Change name" small onClick={() => setEditing("name")} />
          </>
        )}
      </div>

      <div className="pp-page__hero">
        <div>
          <div className="pp-page__big">{statText(fake.stats, "gamesWon")}</div>
          <div className="pp-page__biglabel">Games won</div>
        </div>
        <div>
          <div className="pp-page__big">{statText(fake.stats, "gamesCompleted")}</div>
          <div className="pp-page__biglabel">Games completed</div>
        </div>
      </div>
      <dl className="pp-page__list">
        {ROWS.slice(2).map(([key, label]) => (
          <div className="pp-page__row" key={key}>
            <dt>{label}</dt>
            <dd>{statText(fake.stats, key)}</dd>
          </div>
        ))}
      </dl>

      <span className="field__label">Your calls</span>
      {(["yaniv", "assaf"] as const).map((call) =>
        editing === call ? (
          <Editor
            key={call}
            label={CALL_NAME[call]}
            initial={callText(fake, call) ?? ""}
            placeholder={CALL_WORD[call]}
            onSave={(t) => {
              fake.setCall(call, t);
              setEditing(null);
            }}
            onCancel={() => setEditing(null)}
          />
        ) : (
          <button className="pp-page__banner" type="button" key={call} onClick={() => setEditing(call)} aria-label={`Change ${CALL_NAME[call]}`}>
            <span className={`pp-page__shout pp-page__shout--${call}`}>
              {(callText(fake, call) ?? CALL_WORD[call]).toLocaleUpperCase()}
            </span>
            <span className="pp-page__edit">
              <Icon name="pencil" size={16} />
            </span>
          </button>
        ),
      )}

      <button className="button button--quiet pp-page__signout" type="button" onClick={() => setConfirming(true)}>
        Sign out
      </button>

      {confirming && (
        <Modal title="Sign out" showTitle={false} onDismiss={() => setConfirming(false)}>
          <ConfirmSignOut name={fake.name} onStay={() => setConfirming(false)} onSignOut={fake.signOut} />
        </Modal>
      )}
    </main>
  );
}

/* ── D: one sheet, two tabs; the calls are a form ─────────────────────────── */

function VariantD({ fake }: { fake: Fake }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"stats" | "calls">("stats");
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [drafts, setDrafts] = useState<Record<Call, string>>({ yaniv: "", assaf: "" });
  const openProfile = () => {
    fake.loadStats();
    setTab("stats");
    setRenaming(false);
    setConfirming(false);
    setDrafts({ yaniv: fake.calls.yaniv ?? "", assaf: fake.calls.assaf ?? "" });
    setOpen(true);
  };
  useEffect(() => {
    if (param("open") !== null) openProfile();
  }, []);
  const dirty = (["yaniv", "assaf"] as const).some((c) => drafts[c].trim() !== (fake.calls[c] ?? ""));

  return (
    <>
      <Menu
        corner={<IconButton icon="profile" label="Profile" aria-haspopup="dialog" onClick={openProfile} />}
        identity={
          <p className="pp-d__signed">
            Signed in as <strong>{fake.name}</strong>
          </p>
        }
      />
      {open && (
        <Modal title="Profile" showTitle={false} onDismiss={() => setOpen(false)}>
          {confirming ? (
            <ConfirmSignOut name={fake.name} onStay={() => setConfirming(false)} onSignOut={fake.signOut} />
          ) : (
            <>
              <div className="pp-b__head">
                {renaming ? (
                  <Editor
                    label="Your name"
                    initial={fake.name}
                    onSave={(t) => {
                      fake.rename(t);
                      setRenaming(false);
                    }}
                    onCancel={() => setRenaming(false)}
                  />
                ) : (
                  <>
                    <Badge icon="person" label="You" />
                    <h2 className="modal__title pp-b__name">{fake.name}</h2>
                    <IconButton icon="pencil" label="Change name" small onClick={() => setRenaming(true)} />
                    <span className="pp-spacer" />
                    <IconButton icon="close" label="Close" autoFocus onClick={() => setOpen(false)} />
                  </>
                )}
              </div>

              <div className="segmented" role="tablist" aria-label="Profile">
                {(["stats", "calls"] as const).map((t) => (
                  <button
                    key={t}
                    className="segmented__option pp-d__tab"
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    aria-pressed={tab === t}
                    onClick={() => setTab(t)}
                  >
                    {t === "stats" ? "Stats" : "Custom calls"}
                  </button>
                ))}
              </div>

              <div className="pp-d__body">
                {tab === "stats" ? (
                  <dl className="pp-d__table">
                    {ROWS.map(([key, label]) => (
                      <div className="pp-d__row" key={key}>
                        <dt>{label}</dt>
                        <dd>{statText(fake.stats, key)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <form
                    className="pp-d__form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      fake.setCall("yaniv", drafts.yaniv);
                      fake.setCall("assaf", drafts.assaf);
                    }}
                  >
                    {(["yaniv", "assaf"] as const).map((call) => (
                      <label className="field" key={call}>
                        <span className="field__label">{CALL_NAME[call]}</span>
                        <input
                          className={`field__input pp-d__input pp-d__input--${call}`}
                          value={drafts[call]}
                          placeholder={CALL_WORD[call]}
                          onChange={(e) => setDrafts((d) => ({ ...d, [call]: e.target.value }))}
                          autoComplete="off"
                        />
                      </label>
                    ))}
                    <p className="pp-d__hint">Shouted over your seat when you call. Empty is the table's own word.</p>
                    <button className="button button--main" type="submit" disabled={!dirty}>
                      Save calls
                    </button>
                  </form>
                )}
              </div>

              <button className="button button--destructive" type="button" onClick={() => setConfirming(true)}>
                Sign out
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}

/* ── the switch ───────────────────────────────────────────────────────────── */

export function PrototypeProfile() {
  const variant = usePrototypeVariant();
  const fake = useFake();
  if (!fake.signedIn) return <SignedOut fake={fake} />;
  // Keyed by variant so each starts closed and clean.
  if (variant === "B") return <VariantB key="B" fake={fake} />;
  if (variant === "C") return <VariantC key="C" fake={fake} />;
  if (variant === "D") return <VariantD key="D" fake={fake} />;
  return <VariantA key="A" fake={fake} />;
}

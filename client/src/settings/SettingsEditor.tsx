/**
 * The room's four settings in their Slate panel: the host's controls, or the same panel locked
 * for anyone who can't change them.
 *
 * Locked is how a guest sees them in the lobby, and how everybody sees them in a match, behind
 * the settings icon (`SettingsDialog`). It is the same component rather than a second listing,
 * so a value can't be drawn one way before the deal and another way after it. A locked panel takes no
 * edit callback (`SettingsEditorProps`), so nothing in it can send `updateSettings`. Its hint
 * under the title says whose the settings are.
 *
 * Every control here offers exactly what `isValidSettings` accepts and nothing else — the
 * option sets and the range come from `@yaniv/shared` (ADR-0002), and `settings.ts` is
 * what turns them into what a control may put on offer. `INVALID_SETTINGS` exists for a
 * client that is off the contract, and this one stays on it rather than discovering the
 * rule by being refused.
 *
 * Nothing here decides who may edit: the controls are shown to the host alone as the same
 * courtesy the start control is, and the server is what says `NOT_HOST` and `WRONG_PHASE`.
 *
 * Each change is sent whole, because that is the shape of the event — a room is never
 * half-way between one set of choices and another (docs/adr/0006).
 */

import { useId, useState } from "react";
import type { HandSize, RoomSettings, YanivThreshold } from "@yaniv/shared";
import {
  HAND_SIZES,
  MAX_SCORE_LIMITS,
  YANIV_THRESHOLDS,
  effectiveBotCount,
  isValidSettings,
} from "@yaniv/shared";
import { SegmentedControl } from "../shared/SegmentedControl.tsx";
import type { SegmentedControlProps, Wiring } from "../shared/SegmentedControl.tsx";
import { botOptions, wholeNumber } from "../settings.ts";

/**
 * What the settings are called, wherever they are shown — this panel's heading and the
 * in-match modal's. One string, because two would be two things to keep the same.
 */
export const SETTINGS_TITLE = "Room settings";

interface Shown {
  /**
   * The settings to show: the room's own, or what the host last asked for while the room
   * catches up. The lobby holds that pending choice, because its seat grid follows it too.
   */
  settings: RoomSettings;
  /**
   * How many of the room's seats are people (`humanSeats`), which is what the bot control has
   * left to offer. In a lobby that is the roster, since bots are seated at `startGame` and not
   * before. In a match it is the seats that aren't bots, departed ones included.
   */
  humanCount: number;
}

interface Editable extends Shown {
  locked?: false;
  busy: boolean;
  onChange: (settings: RoomSettings) => void;
  hint?: never;
}

interface Locked extends Shown {
  locked: true;
  /** Why nothing here can be changed, under the title. */
  hint: string;
  busy?: never;
  onChange?: never;
}

export type SettingsEditorProps = Editable | Locked;

function Choices<T extends number>(props: SegmentedControlProps<T>) {
  return (
    <div className="setting">
      <span className="setting__label">{props.label}</span>
      <SegmentedControl<T> {...props} />
    </div>
  );
}

export function SettingsEditor(props: SettingsEditorProps) {
  const { settings: shown, humanCount } = props;

  /**
   * What the host has typed into the score field and not yet finished typing, or null
   * when the field is simply showing the number the room is set to. Always null when locked.
   *
   * The one free-form control here, so the one that can hold something meaningless
   * half-way through — "1" on the way to "150", or nothing at all while the field is
   * being cleared. A control bound straight to the room would fight the typing, so the
   * typing lives here until it is committed and the room is read from otherwise.
   */
  const [typed, setTyped] = useState<string | null>(null);

  /**
   * The score field's label names it by id rather than by wrapping it: in the lobby each
   * setting grows into spare height (issue #263), and a wrapping `<label>` grown with it
   * would make the blank space a tap that focuses the field and puts up a phone's keyboard.
   */
  const scoreId = useId();

  const change = (onChange: Editable["onChange"], choice: Partial<RoomSettings>): void => {
    const next = { ...shown, ...choice };
    if (!isValidSettings(next)) return;

    onChange(next);
  };

  /** A segmented control's wiring: to the change its option makes, or to nothing when locked. */
  const wire = <T extends number>(choose: (option: T) => Partial<RoomSettings>): Wiring<T> => {
    if (props.locked) return { locked: true };

    const { busy, onChange } = props;
    return { disabled: busy, onChoose: (option) => change(onChange, choose(option)) };
  };

  /**
   * The score field, finished with. What it says goes to `change`, which sends it only if
   * the room would take it; anything else — half-typed, not a number, past the end of the
   * range — is dropped, and the field goes back to the room's own number.
   *
   * None of that is an error to report: it is a field nobody finished, and the `min`/`max`
   * on the input is what says so before it gets this far.
   */
  const commitScore = (onChange: Editable["onChange"]): void => {
    const maxScore = wholeNumber(typed ?? "");
    setTyped(null);
    if (maxScore !== null && maxScore !== shown.maxScore) change(onChange, { maxScore });
  };

  const score = {
    id: scoreId,
    className: "field__input field__input--score",
    type: "number",
    value: typed ?? String(shown.maxScore),
  };

  return (
    <section className={props.locked ? "settings settings--locked" : "settings"}>
      <h2 className="settings__title">{SETTINGS_TITLE}</h2>
      {props.locked && <p className="settings__hint">{props.hint}</p>}

      <Choices<HandSize>
        label="Hand size"
        options={HAND_SIZES}
        chosen={shown.handSize}
        {...wire<HandSize>((handSize) => ({ handSize }))}
      />

      <Choices<YanivThreshold>
        label="Yaniv at"
        options={YANIV_THRESHOLDS}
        chosen={shown.yanivThreshold}
        {...wire<YanivThreshold>((yanivThreshold) => ({ yanivThreshold }))}
      />

      <Choices<number>
        label="Bots"
        // Only the seats the humans have left, recomputed as they arrive and leave. A host
        // who asked for more is not refused — the number simply means less than they asked
        // for (docs/adr/0006), and this is that same reading, one step earlier.
        options={botOptions(humanCount)}
        chosen={effectiveBotCount(shown, humanCount)}
        {...wire<number>((botCount) => ({ botCount }))}
      />

      <div className="setting setting--score">
        <label className="setting__label" htmlFor={scoreId}>
          Match ends at
        </label>
        {props.locked ? (
          // `disabled` like the locked options, so a tap can't focus it, and drawn unfaded.
          <input {...score} disabled />
        ) : (
          /*
            The one setting with no list to choose from, so the one control that is typed
            into. It commits when the field is left rather than on every keystroke: a room
            is not set to 2, then 25, then 250 on the way to a host typing 250, and only the
            last of those would survive the lock the first takes.
          */
          <input
            {...score}
            inputMode="numeric"
            min={MAX_SCORE_LIMITS.min}
            max={MAX_SCORE_LIMITS.max}
            step={1}
            disabled={props.busy}
            onFocus={() => setTyped(null)}
            onChange={(event) => setTyped(event.target.value)}
            onBlur={() => commitScore(props.onChange)}
            // Enter on a phone keyboard means "done with this field", which is what leaving
            // it means here too — so it is the same thing rather than a second way in.
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
        )}
        <span className="setting__unit">pts</span>
      </div>
    </section>
  );
}

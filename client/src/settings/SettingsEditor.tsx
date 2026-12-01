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

export const SETTINGS_TITLE = "Room settings";

interface Shown {
  settings: RoomSettings;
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

  const [typed, setTyped] = useState<string | null>(null);

  const scoreId = useId();

  const change = (onChange: Editable["onChange"], choice: Partial<RoomSettings>): void => {
    const next = { ...shown, ...choice };
    if (!isValidSettings(next)) return;

    onChange(next);
  };

  const wire = <T extends number>(choose: (option: T) => Partial<RoomSettings>): Wiring<T> => {
    if (props.locked) return { locked: true };

    const { busy, onChange } = props;
    return { disabled: busy, onChoose: (option) => change(onChange, choose(option)) };
  };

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
        options={botOptions(humanCount)}
        chosen={effectiveBotCount(shown, humanCount)}
        {...wire<number>((botCount) => ({ botCount }))}
      />

      <div className="setting setting--score">
        <label className="setting__label" htmlFor={scoreId}>
          Match ends at
        </label>
        {props.locked ? (
          <input {...score} disabled />
        ) : (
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

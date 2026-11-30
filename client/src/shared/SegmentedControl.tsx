/**
 * How a segmented control is wired: to a choice, or locked.
 *
 * Locked shows somebody a choice that isn't theirs to make. Every option is `disabled`, so
 * none taps or takes focus, but the stylesheet draws them unfaded: the chosen one in
 * `--chosen` at full strength, the rest in full ink. That is unlike `disabled`, which means
 * a control that is briefly unavailable. A locked control has no `onChoose` to call.
 */
export type Wiring<T extends number> =
  | { locked: true }
  | { locked?: false; disabled: boolean; onChoose: (option: T) => void };

export type SegmentedControlProps<T extends number> = {
  label: string;
  options: readonly T[];
  chosen: T;
} & Wiring<T>;

export function SegmentedControl<T extends number>(props: SegmentedControlProps<T>) {
  const { label, options, chosen } = props;

  return (
    <div
      className={props.locked ? "segmented segmented--locked" : "segmented"}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          className="segmented__option"
          type="button"
          key={option}
          aria-pressed={option === chosen}
          disabled={props.locked || props.disabled}
          onClick={props.locked ? undefined : () => props.onChoose(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

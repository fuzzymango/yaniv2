/**
 * A segmented control (spec #303): a Well track holding every option side by side at equal
 * widths, the chosen one raised out of it in `--chosen`.
 *
 * Every option is a tap of its own, visible without opening anything, which is why it is this
 * and not a `<select>` on a phone. The chosen one carries `aria-pressed`, and the stylesheet
 * reads that attribute rather than a class of its own, so what a screen reader is told and
 * what is drawn are the same fact.
 *
 * The group is named by `label` again, rather than pointed at a label beside it: the options
 * are bare numbers, and "5, pressed" out of context says nothing about what five of anything is.
 */

interface SegmentedControlProps<T extends number> {
  label: string;
  options: readonly T[];
  /** Which option is on. Not typed as `T`: a stored bot count can sit above what the table currently offers. */
  chosen: number;
  disabled: boolean;
  onChoose: (option: T) => void;
}

export function SegmentedControl<T extends number>({
  label,
  options,
  chosen,
  disabled,
  onChoose,
}: SegmentedControlProps<T>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          className="segmented__option"
          type="button"
          key={option}
          aria-pressed={option === chosen}
          disabled={disabled}
          onClick={() => onChoose(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

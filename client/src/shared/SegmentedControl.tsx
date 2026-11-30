interface SegmentedControlProps<T extends number> {
  label: string;
  options: readonly T[];
  chosen: T;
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

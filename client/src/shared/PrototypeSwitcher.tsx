/**
 * PROTOTYPE (#306) — throwaway. The floating bar that flips between table-controls variants.
 * Dev builds only. Lives on `prototype/table-controls` only; never merge.
 */
import { useEffect } from "react";
import { VARIANTS, setVariant, usePrototypeVariant } from "../prototypeVariant.ts";

export function PrototypeSwitcher() {
  const current = usePrototypeVariant();
  const index = VARIANTS.findIndex((v) => v.key === current);
  const step = (by: number) =>
    setVariant(VARIANTS[(index + by + VARIANTS.length) % VARIANTS.length]!.key);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  });

  if (!import.meta.env.DEV) return null;
  return (
    <div className="proto-switcher" role="toolbar" aria-label="Prototype variants">
      <button type="button" onClick={() => step(-1)} aria-label="Previous variant">
        ‹
      </button>
      <span>
        {current} — {VARIANTS[index]!.name}
      </span>
      <button type="button" onClick={() => step(1)} aria-label="Next variant">
        ›
      </button>
    </div>
  );
}

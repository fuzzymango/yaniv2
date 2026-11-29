/**
 * PROTOTYPE (#306) — throwaway. Four variants of the controls round the felt (A in place, B dock,
 * C corners, D thumb), switchable via `?variant=` on the real table. Which one is on screen.
 * Lives on `prototype/table-controls` only; never merge.
 */
import { useSyncExternalStore } from "react";

export const VARIANTS = [
  { key: "A", name: "In place" },
  { key: "B", name: "Dock" },
  { key: "C", name: "Corners" },
  { key: "D", name: "Thumb" },
] as const;

export type VariantKey = (typeof VARIANTS)[number]["key"];

const read = (): VariantKey => {
  const raw = new URLSearchParams(location.search).get("variant")?.toUpperCase();
  return VARIANTS.some((v) => v.key === raw) ? (raw as VariantKey) : "A";
};

const subscribe = (notify: () => void) => {
  addEventListener("popstate", notify);
  return () => removeEventListener("popstate", notify);
};

/** Re-renders on any query change (so `?call=1` takes too), and answers the variant. */
export const usePrototypeVariant = (): VariantKey => {
  useSyncExternalStore(subscribe, () => location.search);
  return read();
};

export const setVariant = (key: VariantKey) => {
  const url = new URL(location.href);
  url.searchParams.set("variant", key);
  history.replaceState(history.state, "", url);
  dispatchEvent(new PopStateEvent("popstate"));
};

/** A prototype-only switch: `?call=1` forces the Yaniv call live, to judge its look. */
export const forcedCall = (): boolean => new URLSearchParams(location.search).has("call");

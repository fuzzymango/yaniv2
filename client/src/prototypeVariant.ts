/**
 * PROTOTYPE (#308) — throwaway. Variants of the game-end standings, switchable via
 * `?variant=` over the real finished table. Which one is on screen. Lives on
 * `prototype/game-end` only; never merge.
 */
import { useSyncExternalStore } from "react";

export const VARIANTS = [
  { key: "A", name: "Today, in kit" },
  { key: "B", name: "Results sheet" },
  { key: "C", name: "On the table" },
  { key: "D", name: "Last one standing" },
  { key: "E", name: "A, revised" },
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

/** Re-renders on any query change (so `?seats=` takes too), and answers the variant. */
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

/** A numeric query param, or the fallback. */
export const param = (name: string, fallback: number): number => {
  const raw = new URLSearchParams(location.search).get(name);
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : fallback;
};

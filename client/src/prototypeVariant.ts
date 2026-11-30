/**
 * PROTOTYPE (#309) — throwaway. Variants of the signed-in main menu and the profile,
 * switchable via `?variant=`. Lives on `prototype/profile` only; never merge.
 */
import { useSyncExternalStore } from "react";

export const VARIANTS = [
  { key: "A", name: "Today, in kit" },
  { key: "B", name: "Nameplate + tidy sheet" },
  { key: "C", name: "Corner chip + profile page" },
  { key: "D", name: "Tabs in a sheet" },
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

/** Re-renders on any query change, and answers the variant. */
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

/** A string query param, or null. */
export const param = (name: string): string | null => new URLSearchParams(location.search).get(name);

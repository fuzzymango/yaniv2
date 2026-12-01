import { normalizeDisplayName } from "@yaniv/shared";
import type { AccountStanding } from "./session.ts";

export function entryName(account: AccountStanding, typed: string): string | null {
  return account.status === "signedIn" ? account.account.displayName : normalizeDisplayName(typed);
}

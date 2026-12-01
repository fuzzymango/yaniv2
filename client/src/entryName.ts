import { normalizeDisplayName } from "@yaniv/shared";
import type { AccountStanding } from "./session.ts";

/**
 * The name a room is entered under, or null when there is none to enter with.
 *
 * Signed in, it is the account's: there was no field to type one into, and refusing an empty
 * one would be refusing a player for a question nobody asked them. Otherwise it is what was
 * typed, as `shared`'s rule leaves it, the same rule the server applies to whatever is sent.
 *
 * Asked by the session core before it sends a create or a join, and by the menu before a
 * complete code joins by itself (`shouldAutoJoin`), so the two can't disagree about a name.
 */
export function entryName(account: AccountStanding, typed: string): string | null {
  return account.status === "signedIn" ? account.account.displayName : normalizeDisplayName(typed);
}

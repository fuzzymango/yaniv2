import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { entryName } from "../src/entryName.ts";
import type { AccountStanding } from "../src/session.ts";

const SIGNED_IN: AccountStanding = {
  status: "signedIn",
  account: { id: "a1", displayName: "Ada", customYanivCall: null, customAssafCall: null },
};

describe("entryName", () => {
  it("is the account's name when signed in, whatever is in the field", () => {
    assert.equal(entryName(SIGNED_IN, ""), "Ada");
    assert.equal(entryName(SIGNED_IN, "Grace"), "Ada");
  });

  it("is what was typed as shared's rule leaves it, for a guest", () => {
    assert.equal(entryName({ status: "guest" }, "  Grace  "), "Grace");
  });

  it("is what was typed while a first sign-in's name is still being confirmed", () => {
    assert.equal(entryName({ status: "nameNeeded", suggestedName: "Ada" }, "Grace"), "Grace");
  });

  it("is null for a guest with no usable name", () => {
    assert.equal(entryName({ status: "guest" }, ""), null);
    assert.equal(entryName({ status: "guest" }, "   "), null);
    assert.equal(entryName({ status: "guest" }, "x".repeat(200)), null);
  });
});

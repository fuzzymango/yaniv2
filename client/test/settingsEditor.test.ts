/**
 * The settings editor's props, checked by the compiler rather than at run time.
 *
 * Components have no tests here, but this one promise is a type: a locked editor has no way to
 * send an edit. A guest's panel and the in-match dialog are drawn locked, so if their props
 * could carry `onChange`, a tap could reach `updateSettings`. Each `@ts-expect-error` below
 * fails `npm run typecheck` the day that becomes possible.
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { RoomSettings } from "@yaniv/shared";
import type { SettingsEditorProps } from "../src/settings/SettingsEditor.tsx";

const SETTINGS: RoomSettings = { handSize: 5, yanivThreshold: 7, maxScore: 200, botCount: 1 };

describe("SettingsEditor's props", () => {
  it("lock with a hint and no edit callback", () => {
    const locked: SettingsEditorProps = { locked: true, hint: "The host sets these.", settings: SETTINGS, humanCount: 2 };

    // @ts-expect-error a locked editor takes no onChange
    const withEdit: SettingsEditorProps = { ...locked, onChange: () => {} };

    assert.equal(locked.locked, true);
    assert.equal(withEdit.locked, true);
  });

  it("edit with a callback and a busy flag, and no hint", () => {
    const editable: SettingsEditorProps = { settings: SETTINGS, humanCount: 2, busy: false, onChange: () => {} };

    // @ts-expect-error an editable editor needs its onChange
    const withoutEdit: SettingsEditorProps = { settings: SETTINGS, humanCount: 2, busy: false };

    assert.equal(editable.locked, undefined);
    assert.equal(withoutEdit.locked, undefined);
  });
});

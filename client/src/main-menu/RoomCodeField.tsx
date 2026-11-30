/**
 * The main menu's room code, typed into four slots (spec #303). It is one real `<input>`,
 * transparent and laid over the slots, so the keyboard, paste, autofill and a screen reader
 * all meet an ordinary text field. The slots only draw what it holds, as `roomCodeSlots`
 * lays it out.
 */

import { useState } from "react";
import { ROOM_CODE_LENGTH } from "@yaniv/shared";
import { normaliseRoomCode, pasteRoomCode, roomCodeSlots } from "../roomCode.ts";

interface RoomCodeFieldProps {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}

export function RoomCodeField({ value, disabled, onChange }: RoomCodeFieldProps) {
  const [focused, setFocused] = useState(false);

  return (
    <label className="field">
      <span className="field__label">Room code</span>
      <span className="room-code">
        {roomCodeSlots(value, ROOM_CODE_LENGTH, focused).map((slot, i) => (
          <span
            key={i}
            className={slot.current ? "room-code__slot room-code__slot--current" : "room-code__slot"}
            aria-hidden="true"
          >
            {slot.char}
          </span>
        ))}
        <input
          className="room-code__input"
          value={value}
          onChange={(event) => onChange(normaliseRoomCode(event.target.value, ROOM_CODE_LENGTH))}
          onPaste={(event) => {
            event.preventDefault();
            const { selectionStart, selectionEnd } = event.currentTarget;
            const pasted = event.clipboardData.getData("text");
            onChange(pasteRoomCode(value, selectionStart ?? value.length, selectionEnd ?? value.length, pasted, ROOM_CODE_LENGTH));
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={ROOM_CODE_LENGTH}
          // Typed off a code somebody read aloud, so case is not the player's problem.
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="off"
          inputMode="text"
          enterKeyHint="go"
          disabled={disabled}
        />
      </span>
    </label>
  );
}

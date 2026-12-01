import { useState } from "react";
import { ROOM_CODE_LENGTH } from "@yaniv/shared";
import { normaliseRoomCode, roomCodeCaret, roomCodeSlots, type RoomCode } from "../roomCode.ts";

interface RoomCodeFieldProps {
  value: RoomCode;
  disabled: boolean;
  onChange: (value: RoomCode) => void;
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
          // No maxLength: it would cut a pasted, dropped or suggested "j6-zh" to "j6-z" before
          // the dash was dropped. normaliseRoomCode is the only length cap.
          onChange={(event) => onChange(normaliseRoomCode(event.target.value, ROOM_CODE_LENGTH))}
          onSelect={(event) => {
            const input = event.currentTarget;
            const caret = roomCodeCaret(input.value, input.selectionStart ?? 0, input.selectionEnd ?? 0);
            if (caret !== null) input.setSelectionRange(caret, caret);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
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

/**
 * The client's one icon family (spec #303): hand-written SVG on a 24-unit grid, 2-unit strokes
 * with round caps and joins, in `currentColor`, filled only where a dot is drawn. So an icon
 * takes its colour from whatever holds it, and its size from whoever asks for it.
 *
 * Always decorative. An icon is not a word, so the thing around it — a badge, a button — carries
 * the name, and the SVG is hidden from a screen reader.
 *
 * The icons #292's images draw follow those images; the rest are drawn to match them. The five
 * nameplate badges (`out`, `away`, `left`, `watching`, `robot`) came from `SeatBadge` unchanged.
 */

import type { ReactNode } from "react";

export type IconName =
  | "crown"
  | "person"
  | "robot"
  | "leave"
  | "settings"
  | "scorecard"
  | "profile"
  | "history"
  | "copy"
  | "close"
  | "alert"
  | "check"
  | "info"
  | "pencil"
  | "out"
  | "away"
  | "left"
  | "watching";

/** A filled dot: the one shape in the family that is not a stroke. */
const dot = (cx: number, cy: number, r: number) => (
  <circle cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />
);

const PATHS: Record<IconName, ReactNode> = {
  // A three-pointed crown on a band: the host.
  crown: <path d="M4 18h16M4 15L3 7l5 4 4-6 4 6 5-4-1 8z" />,
  // A head and shoulders: you.
  person: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" />
    </>
  ),
  // A robot's head.
  robot: (
    <>
      <rect x="4.5" y="8" width="15" height="11.5" rx="3" />
      <path d="M12 8V4.5" />
      {dot(12, 3.6, 1.2)}
      {dot(9.3, 13.6, 1.5)}
      {dot(14.7, 13.6, 1.5)}
    </>
  ),
  // A door, with an arrow leaving through it: leaving the match, or signing out.
  leave: (
    <>
      <path d="M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8" />
      <path d="M17 8l4 4-4 4M21 12H10" />
    </>
  ),
  // Two sliders: the room's settings.
  settings: (
    <>
      <path d="M3 8h18M3 16h18" />
      <circle cx="9" cy="8" r="2.5" />
      <circle cx="15" cy="16" r="2.5" />
    </>
  ),
  // A ruled grid: the scorecard.
  scorecard: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
      <path d="M3.5 9.5h17M3.5 14.5h17M9 4.5v15" />
    </>
  ),
  // A head and shoulders in a circle: the account.
  profile: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <circle cx="12" cy="10" r="3" />
      <path d="M6.3 18.6a6.5 6.5 0 0 1 11.4 0" />
    </>
  ),
  // A chevron pointing in from the edge: the move history.
  history: <path d="M9 6l6 6-6 6" />,
  // One sheet over another: copy.
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 5V4.5A1.5 1.5 0 0 0 13.5 3h-9A1.5 1.5 0 0 0 3 4.5v9A1.5 1.5 0 0 0 4.5 15H5" />
    </>
  ),
  // A cross: close, dismiss, remove.
  close: <path d="M6 6l12 12M18 6L6 18" />,
  // An exclamation mark in a circle: something was refused.
  alert: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 7.5v5.5" />
      {dot(12, 16.5, 1.2)}
    </>
  ),
  // A tick: done, saved.
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  // An "i" in a circle: news.
  info: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 11v5.5" />
      {dot(12, 7.5, 1.2)}
    </>
  ),
  // A pencil: rename.
  pencil: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
  // A card, crossed out.
  out: (
    <>
      <rect x="5.5" y="3" width="13" height="18" rx="2" />
      <path d="M9.5 9.5l5 5M14.5 9.5l-5 5" />
    </>
  ),
  // Wifi, with a slash through it.
  away: (
    <>
      <path d="M2 8.8a15 15 0 0 1 20 0" />
      <path d="M5 12.6a10 10 0 0 1 14 0" />
      <path d="M8.5 16.3a5 5 0 0 1 7 0" />
      {dot(12, 20, 1.4)}
      <path d="M3 3l18 18" />
    </>
  ),
  // A door, with an arrow leaving through it.
  left: (
    <>
      <path d="M13 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20H13" />
      <path d="M10 12h11M17 8l4 4-4 4" />
    </>
  ),
  // An eye.
  watching: (
    <>
      <path d="M2.5 12C5 7.3 8.2 5.5 12 5.5s7 1.8 9.5 6.5c-2.5 4.7-5.7 6.5-9.5 6.5S5 16.7 2.5 12z" />
      {dot(12, 12, 2.8)}
    </>
  ),
};

/** One icon, `size` pixels square. */
export function Icon({ name, size }: { name: IconName; size: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

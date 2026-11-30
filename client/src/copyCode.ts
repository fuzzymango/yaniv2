/**
 * The room code's copy button (spec #305): whether it shows the check, as a store the button
 * subscribes to.
 *
 * A write that succeeds shows the check for `COPIED_MS`, and a second one restarts the count
 * rather than letting the first one's end cut it short. A write that fails shows nothing: the
 * code is still on screen to read out.
 *
 * Framework-free and handed its clock, so it runs under `node:test` on a hand-turned one and in
 * the browser on real timers. It knows nothing of the clipboard either: `CopyCode.tsx` hands it
 * the write.
 */

/** How long the check stays up after a copy. */
export const COPIED_MS = 1500;

/** The half of the server's `Clock` this needs: run `fn` in `ms`, returning the call that cancels it. */
export interface CopyClock {
  readonly after: (ms: number, fn: () => void) => () => void;
}

const realTime: CopyClock = {
  after(ms, fn) {
    const timer = setTimeout(fn, ms);
    return () => clearTimeout(timer);
  },
};

export interface CopyCode {
  /** Register a listener for every change, returning the call that removes it. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Whether the check is showing. */
  readonly copied: () => boolean;
  /** Write `text`, and show the check if the write succeeds. Never rejects. */
  readonly copy: (text: string) => Promise<void>;
  /** Cancel the pending end of the check, so no timer outlives the button. */
  readonly dispose: () => void;
}

export function copyCode(
  write: (text: string) => Promise<void>,
  clock: CopyClock = realTime,
): CopyCode {
  let cancel: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) listener();
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    copied: () => cancel !== null,
    async copy(text) {
      try {
        await write(text);
      } catch {
        return;
      }
      cancel?.();
      cancel = clock.after(COPIED_MS, () => {
        cancel = null;
        tell();
      });
      tell();
    },
    dispose() {
      cancel?.();
      cancel = null;
    },
  };
}

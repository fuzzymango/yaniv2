export const COPIED_MS = 1500;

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
  readonly subscribe: (listener: () => void) => () => void;
  readonly copied: () => boolean;
  readonly copy: (text: string) => Promise<void>;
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

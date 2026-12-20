export interface Autosave {
  /** Marks a write as due and restarts the countdown to it. */
  schedule: () => void;
  /** Runs a due write now, after any write in progress; resolves once nothing is left to write. */
  flush: () => Promise<void>;
  /** Cancels a due write; one in progress still finishes. */
  dispose: () => void;
  /** Resolves once no write is in progress. */
  idle: () => Promise<void>;
}

export interface AutosaveTimers {
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

const DEFAULT_TIMERS: AutosaveTimers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/**
 * Debounce writes without overlap; a schedule during a write queues another. Read current state when
 * writing, and allow retries after rejection.
 */
export const createAutosave = (
  write: () => Promise<void>,
  delay: number,
  timers: AutosaveTimers = DEFAULT_TIMERS,
): Autosave => {
  let timer: unknown = null;
  let due = false;
  let running: Promise<void> | null = null;

  const stopTimer = () => {
    if (timer !== null) timers.clearTimeout(timer);
    timer = null;
  };

  const run = (): Promise<void> => {
    stopTimer();
    if (running) return running.then(() => (due ? run() : undefined));
    if (!due) return Promise.resolve();
    due = false;
    running = write()
      .catch((): void => undefined)
      .then(() => {
        running = null;
      });
    return running;
  };

  return {
    schedule: () => {
      due = true;
      stopTimer();
      timer = timers.setTimeout(() => void run(), delay);
    },
    flush: run,
    dispose: () => {
      due = false;
      stopTimer();
    },
    idle: () => running ?? Promise.resolve(),
  };
};

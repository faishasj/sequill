import type { RunState } from "./engine";
import type { StateCause } from "./story-view";

export const MAX_RUN_HISTORY = 100;

export interface RunHistory {
  state: RunState | null;
  /** Oldest first; only states awaiting a reply, so stepping back never lands on a delayed or Auto state. */
  past: RunState[];
}

export type RunHistoryAction =
  | { type: "posted"; state: RunState; cause: StateCause }
  | { type: "stepBack" }
  | { type: "clear" };

export const EMPTY_RUN_HISTORY: RunHistory = { state: null, past: [] };

/**
 * Start clears history; reply saves the previous state; other causes replace it. A step back is sent to
 * the frame and reported as `resume`.
 */
export const reduceRunHistory = (history: RunHistory, action: RunHistoryAction): RunHistory => {
  const { state, past } = history;
  switch (action.type) {
    case "posted":
      if (action.cause === "start") return { state: action.state, past: [] };
      if (action.cause === "reply" && state)
        return { state: action.state, past: [...past, state].slice(-MAX_RUN_HISTORY) };
      return { state: action.state, past };
    case "stepBack":
      return past.length ? { state: past[past.length - 1], past: past.slice(0, -1) } : history;
    case "clear":
      return EMPTY_RUN_HISTORY;
  }
};

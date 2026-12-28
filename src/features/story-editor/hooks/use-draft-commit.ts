import { useLayoutEffect, useRef } from "react";

const drafts = new Set<{ commit: () => void; discard: () => void }>();

/** Commit every field draft that's still being typed. Call before reading the story to save it. */
export const commitDrafts = () => drafts.forEach(({ commit }) => commit());

/** Commit every draft that's valid and discard the rest. Call before undo, which could make one valid. */
export const settleDrafts = () =>
  drafts.forEach(({ commit, discard }) => {
    commit();
    discard();
  });

/** Calls `commit` on unmount and from `commitDrafts`. */
export const useDraftCommit = (commit: () => void, onDiscard: () => void) => {
  const latest = useRef({ commit, onDiscard });

  useLayoutEffect(() => {
    latest.current = { commit, onDiscard };
  });

  useLayoutEffect(() => {
    const draft = {
      commit: () => latest.current.commit(),
      discard: () => {
        latest.current.onDiscard();
        // The field can unmount before it renders without the draft.
        latest.current.commit = () => undefined;
      },
    };
    drafts.add(draft);
    return () => {
      drafts.delete(draft);
      draft.commit();
    };
  }, []);
};

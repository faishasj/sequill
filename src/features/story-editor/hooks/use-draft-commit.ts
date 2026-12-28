import { useLayoutEffect, useRef } from "react";

const drafts = new Set<() => void>();

/** Commit every field draft that's still being typed. Call before reading the story to save it. */
export const commitDrafts = () => drafts.forEach((commit) => commit());

/** Calls `commit` on unmount and from `commitDrafts`. */
export const useDraftCommit = (commit: () => void) => {
  const latest = useRef(commit);

  useLayoutEffect(() => {
    latest.current = commit;
  });

  useLayoutEffect(() => {
    const run = () => latest.current();
    drafts.add(run);
    return () => {
      drafts.delete(run);
      run();
    };
  }, []);
};

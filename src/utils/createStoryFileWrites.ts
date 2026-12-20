/**
 * Track actual file contents across pending autosave/manual writes, including edits undone while a
 * write is landing. Writes land in request order per file.
 */
export interface StoryFileWrites {
  /** Record `json` from `loadCount` when `saved` confirms the write landed. */
  write: <T>(
    filePath: string,
    loadCount: number,
    json: string,
    save: () => Promise<T>,
    saved: (result: T) => boolean,
  ) => Promise<T>;
  /** Notes that a write made some other way (Save as, a first save) put `json` in `filePath`. */
  note: (filePath: string, loadCount: number, json: string) => void;
  /** Whether a write to `filePath` of another version than `json` is still landing. */
  landingOther: (filePath: string | null, json: string) => boolean;
  /** Wait for pending writes from this load; return the last written JSON or `saved`. */
  settled: (filePath: string | null, loadCount: number, saved: string) => Promise<string>;
  /** Release closed-load contents, retaining pending writes until they land. */
  release: (loadCount: number) => void;
}

export const createStoryFileWrites = (): StoryFileWrites => {
  const landing = new Set<{ filePath: string; json: string; landed: Promise<void> }>();
  // Only retain the latest load's file contents.
  const contents = new Map<string, { loadCount: number; json: string }>();
  const hold = (filePath: string, loadCount: number, json: string) => {
    for (const [path, held] of contents) {
      if (held.loadCount > loadCount) return;
      if (held.loadCount < loadCount) contents.delete(path);
    }
    contents.set(filePath, { loadCount, json });
  };
  const writesTo = (filePath: string | null) => [...landing].filter((write) => write.filePath === filePath);

  return {
    write: (filePath, loadCount, json, save, saved) => {
      const writing = save().then((result) => {
        if (saved(result)) hold(filePath, loadCount, json);
        return result;
      });
      const write = { filePath, json, landed: writing.then((): void => undefined, (): void => undefined) };
      landing.add(write);
      void write.landed.then(() => landing.delete(write));
      return writing;
    },
    note: hold,
    landingOther: (filePath, json) => writesTo(filePath).some((write) => write.json !== json),
    settled: async (filePath, loadCount, saved) => {
      await Promise.all(writesTo(filePath).map((write) => write.landed));
      const held = filePath === null ? undefined : contents.get(filePath);
      return held?.loadCount === loadCount ? held.json : saved;
    },
    release: (loadCount) => {
      for (const [path, held] of contents) if (held.loadCount === loadCount) contents.delete(path);
    },
  };
};

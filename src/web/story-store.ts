import { t } from "@i18n";
import { idbDelete, idbGet, idbKeys, idbUpdate } from "./idb";
import { readStoredText, StoredText, toStoredText } from "./stored-text";

/** Browser story locations are opaque `browser:` keys, used like desktop file paths throughout the editor. */
export const BROWSER_STORY_PREFIX = "browser:";

export interface StoredStory {
  json: StoredText;
  /** When it was last written, as an ISO date. */
  savedAt: string;
  /** Revision counter for cross-tab conflicts; absent in legacy records. */
  rev?: number;
}

export interface BrowserStory {
  json: string;
  rev: number;
}

/** Another tab wrote or deleted the story since this one last read or wrote it. */
export class StoryConflictError extends Error {
  constructor() {
    super("The story was changed in another tab");
    this.name = "StoryConflictError";
  }
}

export const isBrowserStoryKey = (key: string): boolean => key.startsWith(BROWSER_STORY_PREFIX);

export const newBrowserStoryKey = (): string => `${BROWSER_STORY_PREFIX}${crypto.randomUUID()}`;

/**
 * Atomically check and write the expected revision (null means create-only); reject stale or deleted
 * stories with StoryConflictError.
 */
export const writeBrowserStory = async (key: string, json: string, expectedRev: number | null): Promise<number> => {
  const stored = toStoredText(json);
  const written = await idbUpdate<StoredStory>("stories", key, (current) => {
    const currentRev = current ? (current.rev ?? 0) : null;
    if (currentRev !== expectedRev) throw new StoryConflictError();
    return { json: stored, savedAt: new Date().toISOString(), rev: (currentRev ?? 0) + 1 };
  });
  return written?.rev ?? 0;
};

export const readBrowserStory = async (key: string): Promise<BrowserStory | null> => {
  if (!isBrowserStoryKey(key)) return null;
  const stored = await idbGet<StoredStory>("stories", key);
  const json = await readStoredText(stored?.json);
  return stored && json !== null ? { json, rev: stored.rev ?? 0 } : null;
};

export const readBrowserStoryInfo = async (key: string): Promise<{ title?: string; savedAt: string } | null> => {
  const stored = await idbGet<StoredStory>("stories", key);
  const json = await readStoredText(stored?.json);
  if (!stored || json === null) return null;
  let title: unknown;
  try {
    title = JSON.parse(json)?.title;
  } catch {
    // Listed untitled.
  }
  return { ...(typeof title === "string" && { title }), savedAt: stored.savedAt };
};

export const listBrowserStoryKeys = async (): Promise<Set<string>> => new Set(await idbKeys("stories"));

export const deleteBrowserStory = (key: string): Promise<void> => idbDelete("stories", key);

export const describeStorageError = (error: unknown): string => {
  const name = (error as { name?: string } | null)?.name;
  if (name === "QuotaExceededError") return t("files.browserFull");
  // Older Safari refuses Blobs in private windows with a DataCloneError.
  if (name === "DataCloneError" || (name === "UnknownError" && /too large/i.test(String(error)))) {
    return t("files.browserTooLarge");
  }
  if (error instanceof StoryConflictError) return t("files.changedInAnotherTab");
  return (error instanceof Error && error.message ? error.message : String(error)).replace(/\.$/, "");
};

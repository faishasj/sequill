import { t } from "@i18n";
import { idbDelete, idbGet, idbKeys, idbUpdate } from "./idb";

/** Browser story locations are opaque `browser:` keys, used like desktop file paths throughout the editor. */
export const BROWSER_STORY_PREFIX = "browser:";

export interface StoredStory {
  json: string;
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
  const written = await idbUpdate<StoredStory>("stories", key, (current) => {
    const currentRev = current ? (current.rev ?? 0) : null;
    if (currentRev !== expectedRev) throw new StoryConflictError();
    return { json, savedAt: new Date().toISOString(), rev: (currentRev ?? 0) + 1 };
  });
  return written?.rev ?? 0;
};

export const readBrowserStory = async (key: string): Promise<BrowserStory | null> => {
  if (!isBrowserStoryKey(key)) return null;
  const stored = await idbGet<StoredStory>("stories", key);
  return typeof stored?.json === "string" ? { json: stored.json, rev: stored.rev ?? 0 } : null;
};

export const readBrowserStoryInfo = async (key: string): Promise<{ title?: string; savedAt: string } | null> => {
  const stored = await idbGet<StoredStory>("stories", key);
  if (typeof stored?.json !== "string") return null;
  let title: unknown;
  try {
    title = JSON.parse(stored.json)?.title;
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
  if (error instanceof StoryConflictError) return t("files.changedInAnotherTab");
  return error instanceof Error && error.message ? error.message : String(error);
};

import type { UserData } from "../store/slices/user-data-slice";
import { isBrowserStoryKey } from "./story-store";

/** Merge only this tab's changes onto current storage so stale tabs cannot overwrite others' settings. */

type RecentFile = UserData["recentFiles"][number];
type Json = Record<string, unknown>;

const isPlainObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Apply changes from base to mine, preserving stored values for untouched keys. Merge plain objects
 * recursively; replace other values wholesale. Undefined removes a key.
 */
export const applyChanges = (stored: unknown, base: unknown, mine: unknown): unknown => {
  if (sameJson(mine, base)) return stored;
  // Merge concurrently added objects as if both started empty.
  if (base === undefined && isPlainObject(mine) && (stored === undefined || isPlainObject(stored))) {
    return applyChanges(stored ?? {}, {}, mine);
  }
  if (!isPlainObject(mine) || !isPlainObject(base) || !isPlainObject(stored)) return mine;
  const next: Json = { ...stored };
  for (const key of new Set([...Object.keys(base), ...Object.keys(mine)])) {
    const value = applyChanges(stored[key], base[key], mine[key]);
    if (value === undefined) delete next[key];
    else next[key] = value;
  }
  return next;
};

const isRecentFile = (value: unknown): value is RecentFile =>
  isPlainObject(value) && typeof value.filePath === "string" && typeof value.modifiedAt === "string";

const byPath = (files: unknown): Map<string, RecentFile> =>
  new Map((Array.isArray(files) ? files : []).filter(isRecentFile).map((file) => [file.filePath, file]));

const isHeld = (file: RecentFile, held: Set<string> | null) =>
  !held || !isBrowserStoryKey(file.filePath) || held.has(file.filePath);

const newestFirst = (files: RecentFile[]) => files.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));

/**
 * Merge changed Recent entries by key; remove browser stories absent from known storage so stale tabs
 * cannot resurrect deleted entries. Null held means storage is unknown.
 */
export const mergeRecentFiles = (
  base: unknown,
  mine: RecentFile[],
  stored: unknown,
  held: Set<string> | null,
): RecentFile[] => {
  const before = byPath(base);
  const merged = byPath(stored);
  const own = byPath(mine);
  for (const [path, file] of own) {
    const was = before.get(path);
    const current = merged.get(path);
    if (sameJson(file, was)) continue;
    merged.set(path, was && current ? (applyChanges(current, was, file) as RecentFile) : file);
  }
  for (const path of before.keys()) if (!own.has(path)) merged.delete(path);
  return newestFirst([...merged.values()].filter((file) => isHeld(file, held)));
};

export interface BrowserStoryInfo {
  key: string;
  title?: string;
  savedAt: string;
}

/**
 * Reconcile Recent with stored story keys, including stories missing after a failed metadata write.
 * Return null if unchanged.
 */
export const reconcileRecentFiles = (
  files: unknown,
  held: Set<string>,
  missing: BrowserStoryInfo[],
): RecentFile[] | null => {
  const listed = byPath(files);
  const kept = [...listed.values()].filter((file) => isHeld(file, held));
  const added = missing
    .filter((story) => !listed.has(story.key))
    .map((story): RecentFile => ({
      filePath: story.key,
      ...(story.title !== undefined && { title: story.title }),
      modifiedAt: story.savedAt,
      createdAt: story.savedAt,
    }));
  if (!added.length && kept.length === listed.size) return null;
  return newestFirst([...kept, ...added]);
};

/** Merge changes since base; null base treats every value in mine as a change. */
export const mergeUserData = (
  base: Json | null,
  mine: UserData,
  stored: Json | null,
  held: Set<string> | null,
): Json => {
  const { recentFiles: baseRecent, ...baseRest } = base ?? {};
  const { recentFiles: storedRecent, ...storedRest } = stored ?? {};
  const { recentFiles: mineRecent, ...mineRest } = mine;
  const rest = base ? applyChanges(storedRest, baseRest, mineRest) : { ...storedRest, ...mineRest };
  return {
    ...(rest as Json),
    recentFiles: mergeRecentFiles(base ? baseRecent : [], mineRecent, storedRecent, held),
  };
};

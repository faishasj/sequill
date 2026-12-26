import { getIntlLocale, t } from "@i18n";
import type { Story } from "@models";
import type { RecentFile } from "../store/slices/user-data-slice";
import type { StoryFileRead } from "../story-files";
import { IS_WEB } from "../platform";
import { isBrowserStoryKey } from "../web/story-store";
import { isStoryData } from "./isStoryData";
import { normalizeStory } from "./nodeRoles";

const segments = (filePath: string) => filePath.replace(/\\/g, "/").split("/");

/** Use the title or untitled for browser-stored stories; otherwise return the filename. */
export const fileNameOf = (filePath: string, title?: string): string =>
  isBrowserStoryKey(filePath)
    ? title?.trim() || t("files.untitledStory")
    : (segments(filePath).pop() ?? filePath);

export const storyFileName = (filePath: string, title?: string): string =>
  isBrowserStoryKey(filePath)
    ? title?.trim() || t("files.untitledStory")
    : (segments(filePath).pop()?.replace(/\.sequill$/, "") ?? filePath);

/** Containing folder, with the home directory shortened to `~`; none for a story kept in the browser. */
export const storyDirectory = (filePath: string): string =>
  isBrowserStoryKey(filePath)
    ? ""
    : segments(filePath)
        .slice(0, -1)
        .join("/")
        .replace(/^\/(Users|home)\/[^/]+/, "~");

export const storyTitle = (file: RecentFile): string =>
  file.title || storyFileName(file.filePath);

/** Never cap web Recent: it is the only way back to browser-stored stories. */
export const MAX_RECENT_FILES = IS_WEB ? Infinity : 20;

const newestFirst = (files: RecentFile[]): RecentFile[] =>
  [...files].sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));

export const groupRecentStories = (
  files: RecentFile[],
): { starred: RecentFile[]; recent: RecentFile[] } => {
  const sorted = newestFirst(files);
  return {
    starred: sorted.filter((f) => f.starred),
    recent: sorted.filter((f) => !f.starred),
  };
};

/**
 * Retain all starred stories and the newest unstarred entries, always including the just-acted-on
 * story. Starred entries don't count toward the cap.
 */
const capRecentFiles = (files: RecentFile[], keep: string): RecentFile[] => {
  const keepIsUnstarred = files.some((f) => f.filePath === keep && !f.starred);
  const kept = new Set(
    newestFirst(files.filter((f) => !f.starred && f.filePath !== keep))
      .slice(0, keepIsUnstarred ? MAX_RECENT_FILES - 1 : MAX_RECENT_FILES)
      .map((f) => f.filePath),
  );
  return files.filter((f) => f.starred || f.filePath === keep || kept.has(f.filePath));
};

/** Reject non-text titles from hand-edited story files. */
export const recentTitle = (title: unknown): string | undefined =>
  typeof title === "string" ? title : undefined;

/** Move to the top without changing creation time or starred state. */
export const addRecentFile = (
  files: RecentFile[],
  filePath: string,
  title: unknown,
  now: string,
): RecentFile[] => {
  const existing = files.find((f) => f.filePath === filePath);
  const entry: RecentFile = {
    filePath,
    title: recentTitle(title),
    modifiedAt: now,
    createdAt: existing?.createdAt ?? now,
    starred: existing?.starred,
  };
  return capRecentFiles([entry, ...files.filter((f) => f.filePath !== filePath)], filePath);
};

/** Unstarring retains the story and drops the oldest other unstarred entry if needed. */
export const setRecentStarred = (
  files: RecentFile[],
  filePath: string,
  starred: boolean,
): RecentFile[] =>
  capRecentFiles(
    files.map((f) => (f.filePath === filePath ? { ...f, starred: starred || undefined } : f)),
    filePath,
  );

/** Refresh a title without changing order or star; preserve list identity if unchanged. */
export const setRecentTitle = (
  files: RecentFile[],
  filePath: string,
  title: unknown,
): RecentFile[] => {
  const kept = recentTitle(title);
  const index = files.findIndex((f) => f.filePath === filePath);
  if (index < 0 || files[index].title === kept) return files;
  const { title: _, ...entry } = files[index];
  return files.map((f, i) => (i === index ? { ...entry, ...(kept !== undefined && { title: kept }) } : f));
};

/** Takes a story off the recent list; its file stays where it is. */
export const removeRecentFile = (files: RecentFile[], filePath: string): RecentFile[] =>
  files.filter((f) => f.filePath !== filePath);

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

export const formatRelativeTime = (iso: string, now: Date): string => {
  const seconds = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return t("counts.justNow");
  const format = new Intl.RelativeTimeFormat(getIntlLocale(), { numeric: "auto" });
  const [unit, size] = UNITS.find(([, s]) => seconds >= s) ?? UNITS[UNITS.length - 1];
  return format.format(-Math.floor(seconds / size), unit);
};

/** Parse and normalize top-level story data; the editor catches render failures. */
export const parseStoryFile = (json: string): Story | null => {
  try {
    const parsed: unknown = JSON.parse(json);
    return isStoryData(parsed) ? normalizeStory(parsed) : null;
  } catch {
    return null;
  }
};

/** Translate missing, unreadable or invalid story reads into a message. Browser stories use titles. */
export const openStoryFile = (
  read: StoryFileRead,
  title?: string,
): { story: Story } | { error: string } => {
  const file = fileNameOf(read.filePath, title);
  if ("missing" in read) return { error: t("export.notFound", { file }) };
  if ("error" in read) return { error: t("mainMenu.readError", { file, reason: read.error }) };
  const story = parseStoryFile(read.storyJson);
  return story ? { story } : { error: t("mainMenu.unreadable", { file }) };
};

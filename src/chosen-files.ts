import * as fs from "fs";
import * as path from "path";
import { writeFileAtomic } from "./file-io";
import { isStoryPath } from "./story-files";

const MAX_CHOSEN_FILES = 200;

export interface ChosenFiles {
  add: (filePath: string) => void;
  has: (filePath: string) => boolean;
}

/**
 * Files the user picked in a dialog or asked the OS to open, kept across runs in a file only the main
 * process writes, so the editor can reopen them but name no others.
 */
export const createChosenFiles = (
  file: string,
  windows = process.platform === "win32",
  limit = MAX_CHOSEN_FILES,
): ChosenFiles => {
  const paths = windows ? path.win32 : path.posix;
  const keyOf = (filePath: string) => {
    const resolved = paths.resolve(filePath);
    return windows ? resolved.toLowerCase() : resolved;
  };
  let chosen: string[] | null = null;
  const load = (): string[] => {
    if (!chosen) {
      try {
        const saved: unknown = JSON.parse(fs.readFileSync(file, "utf-8"));
        chosen = Array.isArray(saved) ? saved.filter((entry): entry is string => typeof entry === "string") : [];
      } catch {
        chosen = [];
      }
    }
    return chosen;
  };
  return {
    add: (filePath) => {
      const key = keyOf(filePath);
      chosen = [key, ...load().filter((entry) => entry !== key)].slice(0, limit);
      writeFileAtomic(file, JSON.stringify(chosen)).catch((error) =>
        console.error("Error saving chosen files:", error),
      );
    },
    has: (filePath) => load().includes(keyOf(filePath)),
  };
};

/**
 * The path the editor may read or write for `filePath`, or null. It is resolved before checking, and file
 * operations must use it: the OS follows a link before `..`, so the path as given can reach another file.
 */
export const getPermittedPath = (
  filePath: unknown,
  chosen: ChosenFiles,
  windows = process.platform === "win32",
): string | null => {
  const paths = windows ? path.win32 : path.posix;
  if (typeof filePath !== "string" || !paths.isAbsolute(filePath)) return null;
  const resolved = paths.resolve(filePath);
  return isStoryPath(resolved, windows) || chosen.has(resolved) ? resolved : null;
};

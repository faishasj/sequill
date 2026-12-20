import * as fs from "fs";
import * as path from "path";
import { describeReadError, isMissingFileError } from "./file-io";

/** A read returns story text, `missing` for an absent path, or an error reason. */
export type StoryFileRead =
  | { filePath: string; storyJson: string }
  | { filePath: string; missing: true }
  | { filePath: string; error: string };

export const readStoryFile = async (filePath: string): Promise<StoryFileRead> => {
  try {
    return { filePath, storyJson: await fs.promises.readFile(filePath, "utf-8") };
  } catch (error) {
    console.error("Error opening story file:", error);
    return isMissingFileError(error)
      ? { filePath, missing: true }
      : { filePath, error: describeReadError(error) };
  }
};

export const STORY_EXTENSION = "sequill";

/** A Windows share (`\\server\share`) or device path (`\\?\…`, `\\.\…`); reaching a share sends the user's credentials. */
export const isNetworkPath = (filePath: string, windows = process.platform === "win32"): boolean =>
  windows && /^[\\/]{2}/.test(filePath);

/** Accept absolute .sequill paths that are not Windows UNC or device paths. */
export const isStoryPath = (filePath: unknown, windows = process.platform === "win32"): filePath is string => {
  if (typeof filePath !== "string") return false;
  const paths = windows ? path.win32 : path.posix;
  return (
    paths.isAbsolute(filePath) &&
    !isNetworkPath(filePath, windows) &&
    paths.extname(filePath).toLowerCase() === `.${STORY_EXTENSION}`
  );
};

/** Resolve the last `.sequill` argument against the launching process's cwd; ignore flags. */
export const findStoryPath = (argv: readonly string[], cwd: string): string | null => {
  const files = argv.filter(
    (arg) => !arg.startsWith("-") && arg.toLowerCase().endsWith(`.${STORY_EXTENSION}`),
  );
  return files.length ? path.resolve(cwd, files[files.length - 1]) : null;
};

/** Compare device and inode, falling back to resolved paths if unreadable. */
export const isSameFile = async (a: string, b: string): Promise<boolean> => {
  if (path.resolve(a) === path.resolve(b)) return true;
  try {
    const [statA, statB] = await Promise.all([
      fs.promises.stat(a, { bigint: true }),
      fs.promises.stat(b, { bigint: true }),
    ]);
    return statA.dev === statB.dev && statA.ino === statB.ino;
  } catch {
    return false;
  }
};

export const STORY_TYPE_NAME = "Sequill story";

export const STORY_TYPE_ID = "app.sequill.story";
const STORY_PROG_ID = "Sequill.Story";

/** Where Windows keeps file types for the signed-in user, which an installer can write without admin. */
const CLASSES_KEY = "HKCU\\Software\\Classes";

/** Use Squirrel's stable launcher for file associations; refresh the versioned icon path on update. */
export const getWindowsAssociation = (execPath: string, resourcesPath: string): string[][] => {
  const { basename, dirname, join } = path.win32;
  const stub = join(dirname(dirname(execPath)), basename(execPath));
  const icon = join(resourcesPath, "document.ico");
  const type = `${CLASSES_KEY}\\${STORY_PROG_ID}`;
  return [
    ["add", `${CLASSES_KEY}\\.${STORY_EXTENSION}`, "/ve", "/d", STORY_PROG_ID, "/f"],
    ["add", type, "/ve", "/d", STORY_TYPE_NAME, "/f"],
    ["add", `${type}\\DefaultIcon`, "/ve", "/d", `"${icon}"`, "/f"],
    ["add", `${type}\\shell\\open\\command`, "/ve", "/d", `"${stub}" "%1"`, "/f"],
  ];
};

/** reg.exe by its full path, so a reg.exe planted beside Sequill is never run in its place. */
export const getRegPath = (systemRoot = "C:\\Windows"): string => path.win32.join(systemRoot, "System32", "reg.exe");

export const getWindowsDisassociation = (): string[][] => [
  ["delete", `${CLASSES_KEY}\\.${STORY_EXTENSION}`, "/f"],
  ["delete", `${CLASSES_KEY}\\${STORY_PROG_ID}`, "/f"],
];

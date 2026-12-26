import * as fs from "fs";
import * as path from "path";
import { t } from "./i18n";
import { SoundFileRead, toSoundFile } from "./sound-files";

/** Atomic writes use a temporary file beside the target, then rename it. */

/** Counts temp files, so two writes to one file never share one, even in the same millisecond. */
let tempCount = 0;

const tempPathFor = (filePath: string) =>
  path.join(path.dirname(filePath), `.${path.basename(filePath)}.${process.pid}.${++tempCount}.tmp`);

/** Each file's last synchronous write, by count, so a write asked for before it never lands after it. */
const syncWrites = new Map<string, number>();
let syncCount = 0;

/** Check and rename synchronously so a newer synchronous write cannot intervene. */
const writeNow = async (filePath: string, data: string | Uint8Array, isCurrent: () => boolean): Promise<void> => {
  if (!isCurrent()) return;
  const temp = tempPathFor(filePath);
  try {
    await fs.promises.writeFile(temp, data, typeof data === "string" ? "utf-8" : undefined);
    if (isCurrent()) fs.renameSync(temp, filePath);
    else await fs.promises.rm(temp, { force: true });
  } catch (error) {
    await fs.promises.rm(temp, { force: true }).catch((): void => undefined);
    throw error;
  }
};

/** Each file's latest write, settled or not, which the next write to it waits for. */
const pendingWrites = new Map<string, Promise<void>>();

/** Writes to the same file are queued; a newer synchronous write supersedes pending ones. */
export const writeFileAtomic = (filePath: string, data: string | Uint8Array): Promise<void> => {
  const key = path.resolve(filePath);
  const syncedBefore = syncWrites.get(key);
  const isCurrent = () => syncWrites.get(key) === syncedBefore;
  const write = (pendingWrites.get(key) ?? Promise.resolve()).then(() => writeNow(filePath, data, isCurrent));
  const settled = write.catch((): void => undefined);
  pendingWrites.set(key, settled);
  void settled.then(() => {
    if (pendingWrites.get(key) === settled) pendingWrites.delete(key);
  });
  return write;
};

export const writeFileAtomicSync = (filePath: string, data: string): void => {
  const temp = tempPathFor(filePath);
  try {
    fs.writeFileSync(temp, data, "utf-8");
    fs.renameSync(temp, filePath);
  } catch (error) {
    fs.rmSync(temp, { force: true });
    throw error;
  }
  syncWrites.set(path.resolve(filePath), ++syncCount);
};

/** Error codes with a reason in words (`files.writeErrors`). */
const WRITE_ERRORS = ["ENOENT", "EACCES", "EPERM", "EROFS", "ENOSPC", "EISDIR"] as const;
type WriteErrorCode = (typeof WRITE_ERRORS)[number];

const isWriteErrorCode = (code: string): code is WriteErrorCode =>
  (WRITE_ERRORS as readonly string[]).includes(code);

export const describeWriteError = (error: unknown): string => {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  if (code && isWriteErrorCode(code)) return t(`files.writeErrors.${code}`);
  return error instanceof Error ? error.message : String(error);
};

/** Error codes mapped to `files.readErrors`. */
const READ_ERRORS = ["EACCES", "EPERM", "EISDIR"] as const;
type ReadErrorCode = (typeof READ_ERRORS)[number];

const isReadErrorCode = (code: string): code is ReadErrorCode =>
  (READ_ERRORS as readonly string[]).includes(code);

/** Whether a read failed because nothing is at the path, or a folder on it is gone. */
export const isMissingFileError = (error: unknown): boolean => {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  return code === "ENOENT" || code === "ENOTDIR";
};

export const describeReadError = (error: unknown): string => {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  if (code && isReadErrorCode(code)) return t(`files.readErrors.${code}`);
  return error instanceof Error ? error.message : String(error);
};

export const readSoundFile = async (filePath: string): Promise<SoundFileRead> => {
  const name = path.basename(filePath);
  try {
    const buffer = await fs.promises.readFile(filePath);
    return toSoundFile(name, buffer.toString("base64")) ?? { name, data: "" };
  } catch (error) {
    console.error("Error reading sound file:", error);
    return { name, error: describeReadError(error) };
  }
};

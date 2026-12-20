import type { Story } from "@models";
import { isStoryData } from "./isStoryData";

/** Recovery stores unsaved changes not yet written to story storage. */
export interface Recovery {
  story: Story;
  filePath: string | null;
}

const RECOVERY_VERSION = 1;

export const serializeRecovery = (recovery: Recovery): string =>
  JSON.stringify({ v: RECOVERY_VERSION, ...recovery });

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The recovery copy in `json`, or null when it's missing, unreadable or from another version. */
export const parseRecovery = (json: string | null): Recovery | null => {
  if (!json) return null;
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isObject(data) || data.v !== RECOVERY_VERSION) return null;
  const { story, filePath } = data;
  if (!isStoryData(story)) return null;
  if (filePath !== null && typeof filePath !== "string") return null;
  return { story, filePath: filePath as string | null };
};

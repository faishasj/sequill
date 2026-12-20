import type { Story } from "@models";
import { normalizeStory } from "./nodeRoles";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Validate top-level lists and normalization only; the story error boundary handles malformed contents
 * that fail to render.
 */
export const isStoryData = (value: unknown): value is Story => {
  if (
    !isObject(value) ||
    !Array.isArray(value.nodes) ||
    !Array.isArray(value.paths) ||
    !Array.isArray(value.variables)
  ) {
    return false;
  }
  try {
    normalizeStory(value as unknown as Story);
    return true;
  } catch {
    return false;
  }
};

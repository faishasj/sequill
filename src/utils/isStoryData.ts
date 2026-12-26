import type { Story } from "@models";
import { normalizeStory } from "./nodeRoles";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSound = (value: unknown) => isObject(value) && typeof value.id === "string" && typeof value.name === "string";

/**
 * Validate top-level lists, sounds and normalization only; the story error boundary handles malformed contents
 * that fail to render.
 */
export const isStoryData = (value: unknown): value is Story => {
  if (
    !isObject(value) ||
    !Array.isArray(value.nodes) ||
    !Array.isArray(value.paths) ||
    !Array.isArray(value.variables) ||
    (value.sounds !== undefined && !(Array.isArray(value.sounds) && value.sounds.every(isSound)))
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

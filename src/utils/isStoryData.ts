import type { Story } from "@models";
import { isStoryImage } from "./images";
import { normalizeStory } from "./nodeRoles";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isSound = (value: unknown) => isObject(value) && typeof value.id === "string" && typeof value.name === "string";

const isListOf = (value: unknown, isItem: (item: unknown) => boolean) =>
  value === undefined || (Array.isArray(value) && value.every(isItem));

/**
 * Validate top-level lists, images, sounds and normalization only; the story error boundary handles malformed contents
 * that fail to render.
 */
export const isStoryData = (value: unknown): value is Story => {
  if (
    !isObject(value) ||
    !Array.isArray(value.nodes) ||
    !Array.isArray(value.paths) ||
    !Array.isArray(value.variables) ||
    !isListOf(value.sounds, isSound) ||
    !isListOf(value.images, isStoryImage)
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

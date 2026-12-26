import type { Story } from "@models";

let latest: { story: Story; json: string } | null = null;

/**
 * The story as JSON, kept for the story asked about last: with sounds it can take tens of milliseconds, and
 * one autosave asks several times.
 */
export const getStoryJson = (story: Story): string => {
  if (latest?.story !== story) latest = { story, json: JSON.stringify(story) };
  return latest.json;
};

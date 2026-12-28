import * as path from "path";
import type { RecentStory } from "./app-menu";
import { STORY_EXTENSION } from "./story-files";

const fileTitle = (filePath: string) => path.basename(filePath, `.${STORY_EXTENSION}`);

const shortenHome = (filePath: string, home: string) =>
  filePath.startsWith(home + path.sep) ? `~${filePath.slice(home.length)}` : filePath;

export const readRecentStories = (userData: unknown, home: string): RecentStory[] => {
  const files = (userData as { recentFiles?: unknown } | null)?.recentFiles;
  if (!Array.isArray(files)) return [];
  const stories = files.flatMap((file): RecentStory[] => {
    const { filePath, title } = (file ?? {}) as { filePath?: unknown; title?: unknown };
    if (typeof filePath !== "string") return [];
    return [{ filePath, title: typeof title === "string" && title.trim() ? title : fileTitle(filePath) }];
  });
  return stories.map(({ filePath, title }) => ({
    filePath,
    title:
      stories.filter((story) => story.title === title).length > 1
        ? `${title} (${shortenHome(filePath, home)})`
        : title,
  }));
};

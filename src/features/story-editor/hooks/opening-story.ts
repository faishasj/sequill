import { useStore } from "@store";
import { afterPaint, LOADING_DELAY, storyFileName } from "@utils";
import type { StoryFileRead } from "../../../story-files";

export const getRecentTitle = (filePath: string): string | undefined =>
  useStore.getState().userData.recentFiles.find((file) => file.filePath === filePath)?.title;

export const SLOW_STORY_SIZE = 2_000_000;

export interface Opening {
  show: () => Promise<void>;
  hide: () => void;
}

let latestRequest = 0;

const startOpening = (title: string) => {
  const request = ++latestRequest;
  const { loadCount } = useStore.getState();
  let slow = false;

  const setTitle = (openingTitle: string | null) => {
    const state = useStore.getState();
    if (request === latestRequest && state.loadCount === loadCount) state.setLayout({ openingTitle });
  };
  const timer = setTimeout(() => setTitle(title), LOADING_DELAY);

  return {
    setSize: (size: number) => {
      slow ||= size >= SLOW_STORY_SIZE;
      if (slow) setTitle(title);
    },
    show: async () => {
      if (!slow) return;
      setTitle(title);
      await afterPaint();
    },
    hide: () => {
      clearTimeout(timer);
      setTitle(null);
    },
  };
};

const finishReading = async (opening: ReturnType<typeof startOpening>, read: StoryFileRead) => {
  if ("storyJson" in read) opening.setSize(read.storyJson.length);
  await opening.show();
};

export const readStory = async (
  filePath: string,
  title = storyFileName(filePath, getRecentTitle(filePath)),
): Promise<{ read: StoryFileRead; opening: Opening }> => {
  const opening = startOpening(title);
  try {
    const read = await window.menuAPI.openStoryByPath(filePath);
    if (read) await finishReading(opening, read);
    return { read, opening };
  } catch (error) {
    opening.hide();
    throw error;
  }
};

export const pickStory = async (
  onPicked?: () => void,
): Promise<{ read: StoryFileRead; opening: Opening } | null> => {
  let picked: ReturnType<typeof startOpening> | null = null;
  const startPicked = (filePath: string) => {
    onPicked?.();
    return startOpening(storyFileName(filePath));
  };
  try {
    const read = await window.menuAPI.openStory((name, size) => {
      picked = startPicked(name);
      picked.setSize(size);
    });
    if (!read) {
      picked?.hide();
      return null;
    }
    const opening = picked ?? startPicked(read.filePath);
    await finishReading(opening, read);
    return { read, opening };
  } catch (error) {
    picked?.hide();
    throw error;
  }
};

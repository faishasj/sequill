import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { useStore } from "@store";
import { openStoryFile } from "@utils";
import { readStory } from "@features/story-editor/hooks/opening-story";
import { addStoryToRecent } from "@features/story-editor/hooks/keep-opened-story";

/** The latest click on a recent story, from any list: an earlier one still reading gives way to it. */
let latestRequest = 0;

/**
 * Return null on success or a superseded request, otherwise an error. Wait for recovery; never replace
 * a story opened since this request started.
 */
export const useOpenRecent = (ready: boolean) => {
  const navigate = useNavigate();
  const loadStory = useStore((state) => state.loadStory);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  return useCallback(
    async (filePath: string, title?: string): Promise<string | null> => {
      if (!ready) return null;
      const request = ++latestRequest;
      const { loadCount } = useStore.getState();
      const { read, opening } = await readStory(filePath, title);
      if (!mounted.current || request !== latestRequest || useStore.getState().loadCount !== loadCount) {
        opening.hide();
        return null;
      }
      const opened = openStoryFile(read, title);
      if ("error" in opened) {
        opening.hide();
        return opened.error;
      }
      const { story } = opened;
      loadStory(story, filePath);
      addStoryToRecent(filePath, story.title);
      navigate("/edit/opened", { replace: true });
      return null;
    },
    [ready, loadStory, navigate],
  );
};

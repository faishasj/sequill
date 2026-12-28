import { useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { useStore } from "@store";
import { openStoryFile } from "@utils";
import { readStory } from "@features/story-editor/hooks/opening-story";
import { addStoryToRecent } from "@features/story-editor/hooks/keep-opened-story";
import { claimOpenRequest } from "@features/story-editor/hooks/open-request";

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
      const request = claimOpenRequest();
      const { read, opening } = await readStory(filePath, title);
      if (!mounted.current || !request.isLatest()) {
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

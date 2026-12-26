import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box } from "@mui/material";
import { Story } from "@models";
import { getStoryOpening, getStoryPreviewDocument, STORY_PREVIEW_SIZE, StoryPreviewRun } from "@utils";
import { createStoryView, StoryViewActions } from "../../lib/story-view";

const NO_ACTIONS: StoryViewActions = { submit: () => undefined, restart: () => undefined, skip: () => undefined };

interface PagePreviewProps {
  srcDoc: string;
  getRun: () => StoryPreviewRun;
  title?: string;
}

const setTitle = (doc: Document | null | undefined, title: string | undefined) => {
  const element = doc?.getElementById("title");
  if (element && title !== undefined) element.textContent = title;
};

/** Render without scripts in a sandboxed srcDoc frame, laid out at STORY_PREVIEW_SIZE and scaled to fit. */
export const PagePreview: React.FC<PagePreviewProps> = ({ srcDoc, getRun, title }) => {
  const [scale, setScale] = useState(0);
  const boxRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  const onLoad = useCallback(
    (e: React.SyntheticEvent<HTMLIFrameElement>) => {
      const doc = e.currentTarget.contentDocument;
      if (!doc?.getElementById("output")) return;
      const { story, state } = getRun();
      createStoryView(doc, NO_ACTIONS).render(state, story, false);
      setTitle(doc, title);
      e.currentTarget.style.visibility = "visible";
    },
    [getRun, title],
  );

  useEffect(() => setTitle(frameRef.current?.contentDocument, title), [title]);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setScale(box.clientWidth / STORY_PREVIEW_SIZE.width));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return (
    <Box
      ref={boxRef}
      aria-hidden
      sx={{
        position: "relative",
        aspectRatio: `${STORY_PREVIEW_SIZE.width} / ${STORY_PREVIEW_SIZE.height}`,
        overflow: "hidden",
        backgroundColor: "background.default",
      }}
    >
      {scale > 0 && (
        <iframe
          key={srcDoc}
          ref={frameRef}
          srcDoc={srcDoc}
          sandbox="allow-same-origin"
          tabIndex={-1}
          onLoad={onLoad}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: STORY_PREVIEW_SIZE.width,
            height: STORY_PREVIEW_SIZE.height,
            border: 0,
            // A page that sets no background shows white, as in a browser, not the editor behind it.
            background: "#fff",
            visibility: "hidden",
            transform: `scale(${scale})`,
            transformOrigin: "0 0",
            pointerEvents: "none",
          }}
        />
      )}
    </Box>
  );
};

export const StoryPreview: React.FC<{ story: Story }> = ({ story }) => {
  const srcDoc = useMemo(() => getStoryPreviewDocument(story), [story]);
  const getRun = useCallback(() => getStoryOpening(story), [story]);
  return <PagePreview srcDoc={srcDoc} getRun={getRun} />;
};

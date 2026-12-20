import { CustomElement, newNode, newPath, Node, Path, PATH_TYPE, Story } from "@models";
import { buildRunStory, engine, RunState, RunStory } from "../lib/engine";
import { getPageLanguageAttributes, getStoryPageBodyHtml } from "./storyLanguage";
import { getThemeCss, themes } from "../themes";

/** The page a story or theme preview lays out, in CSS pixels, before it's scaled down to fit its box. */
export const STORY_PREVIEW_SIZE = { width: 960, height: 600 };

/** Pixel-art sample for themes that pin pictures. */
const PICTURE = "data:image/png;base64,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";

const paragraph = (text: string) => ({ type: "paragraph" as const, children: [{ text }] });

const sampleNode = (pathType: PATH_TYPE, ...blocks: CustomElement[]): Node => {
  const node = newNode(pathType);
  node.data.content = { children: blocks };
  return node;
};

const samplePath = (source: Node, target: Node): Path => {
  const path = newPath();
  path.source = source.id;
  path.target = target.id;
  return path;
};

/** Preview excerpt from The Ferry; picture themes include its ferry image. */
const getSampleStory = (themeId: string): Story => {
  const picture = themes.find((theme) => theme.id === themeId)?.picture === true;
  const quay = sampleNode(
    PATH_TYPE.TEXT,
    ...(picture ? [{ type: "image" as const, url: PICTURE, children: [{ text: "" }] }] : []),
    paragraph("The ferryman holds out a hand for the coin. “Where to?”"),
  );
  const fare = sampleNode(PATH_TYPE.BUTTON, paragraph("“Two coins. Same as always.”"));
  fare.data.pathOptions = {
    buttons: [
      { id: "pay", label: "Pay the fare" },
      { id: "wait", label: "Wait" },
    ],
  };
  return {
    title: "The Ferry",
    nodes: [quay, fare],
    paths: [samplePath(quay, fare)],
    variables: [],
    startNodeId: quay.id,
    errorMessages: [],
    replaceNode: false,
    theme: themeId,
  };
};

export interface StoryPreviewRun {
  story: RunStory;
  state: RunState;
}

/** Moves a story on until it waits for the reader or ends, at most this many times. */
const MAX_OPENING_STEPS = 100;

const openings = new WeakMap<Story, StoryPreviewRun>();

/** Play through delays/Auto nodes until input or ending, without running scripts. Cache per story object. */
export const getStoryOpening = (story: Story): StoryPreviewRun => {
  let opening = openings.get(story);
  if (!opening) {
    const run = buildRunStory(story);
    let state = engine.start(run);
    for (let i = 0; i < MAX_OPENING_STEPS; i++) {
      if (state.inputMode === "auto") state = engine.advance(run, state);
      else if (state.inputMode === "pending") state = engine.reveal(state);
      else break;
    }
    opening = { story: run, state };
    openings.set(story, opening);
  }
  return opening;
};

/** Preview document without scripts or animations. */
const getPreviewDocument = (story: Story, css = ""): string => `<!DOCTYPE html>
<html${getPageLanguageAttributes(story)}>
  <head>
    <meta charset="UTF-8">
    <style>${getThemeCss(story.theme)}</style>
    <style>${story.customCss ?? ""}</style>
    <style>*, *::before, *::after { animation: none !important; transition: none !important; } html { scrollbar-width: none; }${css}</style>
  </head>
  <body>${getStoryPageBodyHtml(story).replace(" autofocus", "")}</body>
</html>`;

export const getStoryPreviewDocument = (story: Story): string => getPreviewDocument(story);

const samples = new Map<string, { story: Story; run: StoryPreviewRun }>();

const getSample = (themeId: string) => {
  let sample = samples.get(themeId);
  if (!sample) {
    const story = getSampleStory(themeId);
    const opening = getStoryOpening(story);
    sample = { story, run: { story: opening.story, state: engine.submit(opening.story, opening.state, "The island") } };
    samples.set(themeId, sample);
  }
  return sample;
};

export const getThemePreviewRun = (themeId: string): StoryPreviewRun => getSample(themeId).run;

export const getThemePreviewDocument = (themeId: string): string =>
  getPreviewDocument(getSample(themeId).story, " img { image-rendering: pixelated; }");

import escapeHtml from "escape-html";
import { Story, StoryImage } from "@models";
import { createRuntimeScope } from "../lib/runtime";
import { buildRunStory, createEngine, RunStory } from "../lib/engine";
import { assemblePlayer, createPlayer, createStoryView, getStoryBodyHtml, playStory } from "../lib/story-view";
import { createScriptHost } from "../lib/script-host";
import { createMeaningModel, decodeMeaningModel } from "../lib/meaning";
import { createSoundPlayer, getSoundIconHtml } from "../lib/sound";
import { isSoundData } from "../sound-files";
import { getMeaningModelInfo } from "../meaning-models";
import { parseImageData } from "../image-files";
import { getImageReference, getStoryIcon, getUsedImages } from "./images";
import { getUniqueName } from "./uniqueName";
import { usesMeaning } from "./meaningConditions";
import { createWindowPort, runStoryFrame } from "../lib/story-frame";
import { getThemeCss } from "../themes";
import { getPageLanguageAttributes, getStoryPageBodyHtml } from "./storyLanguage";
import { ExportFiles } from "../export-files";

export type { ExportFiles };

export interface ExportOptions {
  embedJs: boolean;
  embedCss: boolean;
}

const getScript = (story: Story) => (story.script?.trim() ? story.script : "");

/** Text for an inline `<script>`: `</script` is escaped so the script can't close its tag early. */
const inlineScript = (js: string) => js.replace(/<\/(script)/gi, "<\\/$1");

type PageData = { path: string; js: string | undefined }[];

const getHtml = (story: Story, options: ExportOptions, js: string, data: PageData, themeCss: string, icon: string) => {
  const script = getScript(story);
  const dataBlock = data
    .filter(({ js }) => js !== undefined)
    .map(({ path, js }) => (options.embedJs ? `<script>\n${js}\n  </script>\n    ` : `<script src='${path}'></script>\n    `))
    .join("");
  const playerBlock = options.embedJs
    ? `${dataBlock}<script>\n${js}\n  </script>`
    : `${dataBlock}<script src='js/index.js'></script>`;
  const scriptBlock = !script
    ? ""
    : options.embedJs
      ? `<script>\n${inlineScript(script)}\n  </script>`
      : `<script src='js/script.js'></script>`;
  const jsBlock = scriptBlock ? `${playerBlock}\n    ${scriptBlock}` : playerBlock;

  const themeCssBlock = !themeCss
    ? ""
    : options.embedCss
      ? `<style id="theme-css">\n${themeCss}\n    </style>`
      : `<link rel="stylesheet" href="css/theme.css">`;

  const cssLinkBlock = !options.embedCss && story.customCss
    ? `<link rel="stylesheet" href="css/style.css">`
    : "";

  const cssInlineBlock = options.embedCss && story.customCss
    ? `<style>\n${story.customCss}\n    </style>`
    : "";

  return `<html${getPageLanguageAttributes(story)}>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="ie=edge">
    <title>${story.title}</title>
    <link rel="icon" href="${escapeHtml(icon)}">
    ${themeCssBlock}
    ${cssLinkBlock}
    ${cssInlineBlock}
  </head>
  <body>${getStoryPageBodyHtml(story)}
    ${jsBlock}
  </body>
</html>`;
};

/** JSON for a `<script>` body: `<` is escaped so story text can't close the tag. */
const toScriptJson = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");

export const getPlayerPartsJs = () => `{
  createRuntimeScope: ${createRuntimeScope.toString()},
  createEngine: ${createEngine.toString()},
  createStoryView: ${createStoryView.toString()},
  createPlayer: ${createPlayer.toString()},
  createScriptHost: ${createScriptHost.toString()},
  createMeaningModel: ${createMeaningModel.toString()},
  decodeMeaningModel: ${decodeMeaningModel.toString()},
  createSoundPlayer: ${createSoundPlayer.toString()},
  getSoundIconHtml: ${getSoundIconHtml.toString()}
}`;

/** Where an export keeps the reader's progress, or null when the story doesn't remember it. */
const getSaveKey = (story: Story) => (story.rememberProgress === false ? null : `sequill:${story.startNodeId}`);

/** The page's `localStorage`, or null where reading it throws (storage blocked). */
const STORAGE_JS = "(function () { try { return localStorage; } catch (e) { return null; } })()";

const getJs = (story: Story, runStory: RunStory) =>
  `(${playStory.toString()})(
  ${toScriptJson(runStory)},
  ${getPlayerPartsJs()},
  ${assemblePlayer.toString()},
  document,
  ${STORAGE_JS},
  location,
  ${toScriptJson(getSaveKey(story))},
  typeof window.sequillMeaningModel === "string" ? window.sequillMeaningModel : null,
  window.sequillSounds || null,
  ${toScriptJson(`sequill-muted:${story.startNodeId}`)}
);`;

/** Model licence and base64 data, loaded before the player. */
const getMeaningJs = (story: Story, base64: string) =>
  `/*\n${getMeaningModelInfo(story.meaningModel).notice.replace(/\*\//g, "* /")}\n*/\nwindow.sequillMeaningModel = ${JSON.stringify(base64)};`;

export const getSoundData = (story: Pick<Story, "sounds">): Record<string, string> =>
  Object.fromEntries((story.sounds ?? []).filter((s) => isSoundData(s.data)).map((s) => [s.id, s.data]));

const getSoundsJs = (story: Story) => {
  const sounds = getSoundData(story);
  return Object.keys(sounds).length ? `window.sequillSounds = ${toScriptJson(sounds)};` : undefined;
};

const getImageFiles = (story: Story, icon: StoryImage) => {
  const names: string[] = [];
  const references = new Set<string>();
  return [...getUsedImages(story.nodes, story.images), icon].flatMap((image) => {
    const reference = getImageReference(image);
    const data = parseImageData(image.data);
    if (!data || references.has(reference)) return [];
    references.add(reference);
    const base = image.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "image";
    const name = getUniqueName(base, names, "-");
    names.push(name);
    return [{ reference, path: `images/${name}.${data.extension}`, content: data.content, base64: data.base64 }];
  });
};

/** Embed the model only for stories using `means`; ZIP exports put it in js/meaning.js. */
export const compileStory = (
  story: Story,
  options: ExportOptions,
  meaningModel = "",
): ExportFiles => {
  const runStory = buildRunStory(story);
  const icon = getStoryIcon(story);
  const images = options.embedJs ? [] : getImageFiles(story, icon);
  images.forEach(({ reference, path }) => {
    if (reference in runStory.images) runStory.images[reference] = path;
  });
  const js = getJs(story, runStory);
  const meaning = usesMeaning(story) ? getMeaningJs(story, meaningModel) : undefined;
  const sounds = getSoundsJs(story);
  const themeCss = getThemeCss(story.theme);
  const data = [
    { path: "js/meaning.js", js: meaning },
    { path: "js/sounds.js", js: sounds },
  ];
  const iconFile = images.find(({ reference }) => reference === getImageReference(icon));
  const html = getHtml(story, options, js, data, themeCss, iconFile?.path ?? icon.data);
  return {
    html,
    meaning: options.embedJs ? undefined : meaning,
    sounds: options.embedJs ? undefined : sounds,
    js: options.embedJs ? undefined : js,
    script: options.embedJs || !getScript(story) ? undefined : getScript(story),
    themeCss: options.embedCss || !themeCss ? undefined : themeCss,
    css: !options.embedCss && story.customCss ? story.customCss : undefined,
    images: images.length ? images.map(({ path, content, base64 }) => ({ path, content, base64 })) : undefined,
  };
};

/** Run frame document; remaining content arrives through `FrameCommand`. */
export const compileRunFrame = (script: string | undefined): string => {
  const player = `(${runStoryFrame.toString()})(
  ${getPlayerPartsJs()},
  ${assemblePlayer.toString()},
  document,
  (${createWindowPort.toString()})(window)
);`;
  const scriptBlock = script?.trim() ? `\n  <script>\n${inlineScript(script)}\n  </script>` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <style>html { color-scheme: light; }</style>
  <style id="theme-css"></style>
  <style id="custom-css"></style>
</head>
<body>${getStoryBodyHtml("", "")}
  <script>
${player}
  </script>${scriptBlock}
</body>
</html>`;
};


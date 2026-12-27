import aboutMessages from "./about.json";
import attributesMessages from "./attributes.json";
import canvasMessages from "./canvas.json";
import commandsMessages from "./commands.json";
import countsMessages from "./counts.json";
import crashMessages from "./crash.json";
import cssProblemsMessages from "./cssProblems.json";
import editorMessages from "./editor.json";
import explorerMessages from "./explorer.json";
import exportMessages from "./export.json";
import filesMessages from "./files.json";
import hooksMessages from "./hooks.json";
import imagesMessages from "./images.json";
import inspectorMessages from "./inspector.json";
import labelsMessages from "./labels.json";
import licensesMessages from "./licenses.json";
import mainMenuMessages from "./mainMenu.json";
import menuMessages from "./menu.json";
import newStoryMessages from "./newStory.json";
import nodesMessages from "./nodes.json";
import pathsMessages from "./paths.json";
import portalExtractionMessages from "./portalExtraction.json";
import problemsMessages from "./problems.json";
import runMessages from "./run.json";
import scriptProblemsMessages from "./scriptProblems.json";
import settingsMessages from "./settings.json";
import soundsMessages from "./sounds.json";
import splashMessages from "./splash.json";
import storySettingsMessages from "./storySettings.json";
import textEditorMessages from "./textEditor.json";
import themesMessages from "./themes.json";
import uiMessages from "./ui.json";
import undoMessages from "./undo.json";
import updatesMessages from "./updates.json";
import variablesMessages from "./variables.json";
import warningsMessages from "./warnings.json";

/**
 * The editor's US English messages, the base every other locale falls back to, one file per
 * area. Keys are typed (see `i18next.d.ts`), so a missing one fails the build.
 */
export const enUS = {
  about: aboutMessages,
  attributes: attributesMessages,
  canvas: canvasMessages,
  commands: commandsMessages,
  counts: countsMessages,
  crash: crashMessages,
  cssProblems: cssProblemsMessages,
  editor: editorMessages,
  explorer: explorerMessages,
  export: exportMessages,
  files: filesMessages,
  hooks: hooksMessages,
  images: imagesMessages,
  inspector: inspectorMessages,
  labels: labelsMessages,
  licenses: licensesMessages,
  mainMenu: mainMenuMessages,
  menu: menuMessages,
  newStory: newStoryMessages,
  nodes: nodesMessages,
  paths: pathsMessages,
  portalExtraction: portalExtractionMessages,
  problems: problemsMessages,
  run: runMessages,
  scriptProblems: scriptProblemsMessages,
  settings: settingsMessages,
  sounds: soundsMessages,
  splash: splashMessages,
  storySettings: storySettingsMessages,
  textEditor: textEditorMessages,
  themes: themesMessages,
  ui: uiMessages,
  undo: undoMessages,
  updates: updatesMessages,
  variables: variablesMessages,
  warnings: warningsMessages,
};

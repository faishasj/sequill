import { t } from "./i18n";

/** One HTML file with everything inside, or a ZIP holding `index.html` beside `css/`, `js/` and `images/` folders. */
export type ExportFormat = "html" | "zip";

export const DEFAULT_EXPORT_FORMAT: ExportFormat = "html";

export const isExportFormat = (value: unknown): value is ExportFormat =>
  value === "html" || value === "zip";

export interface ZipEntry {
  path: string;
  content: string;
  base64?: boolean;
}

export interface ExportFiles {
  html: string;
  /** The meaning model and its licence, for a story that matches replies by meaning. */
  meaning?: string;
  sounds?: string;
  js?: string;
  script?: string;
  themeCss?: string;
  css?: string;
  images?: ZipEntry[];
}

/** Where each of `ExportFiles` but the images goes in a ZIP, in the order they're listed. */
const ZIP_PATHS: [Exclude<keyof ExportFiles, "images">, string][] = [
  ["html", "index.html"],
  ["themeCss", "css/theme.css"],
  ["css", "css/style.css"],
  ["meaning", "js/meaning.js"],
  ["sounds", "js/sounds.js"],
  ["js", "js/index.js"],
  ["script", "js/script.js"],
];

export const getZipEntries = (files: ExportFiles): ZipEntry[] => [
  ...ZIP_PATHS.flatMap(([key, path]) => (files[key] === undefined ? [] : [{ path, content: files[key] }])),
  ...(files.images ?? []),
];

export const getCompileOptions = (format: ExportFormat) => ({
  embedJs: format === "html",
  embedCss: format === "html",
});

/** Replace invalid filename characters with dashes. */
const getSafeFileName = (title: string): string =>
  title.trim().replace(/[/\\:*?"<>|]/g, "-") || t("files.untitledStory");

export const getExportFileName = (title: string, format: ExportFormat): string =>
  `${getSafeFileName(title)}.${format}`;

export const getStoryFileName = (title: string): string => `${getSafeFileName(title)}.sequill`;

export const getSuggestedFileName = (storyJson: string): string => {
  let title: unknown;
  try {
    title = JSON.parse(storyJson)?.title;
  } catch {
    // The untitled name will do.
  }
  return getStoryFileName(typeof title === "string" ? title : "");
};

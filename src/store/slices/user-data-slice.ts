import { StateCreator } from "zustand";
import { ColorMode, ColorModeSetting, isColorModeSetting, isUiScale, UiScale } from "../../color-mode";
import { DEFAULT_EXPORT_FORMAT, ExportFormat, isExportFormat } from "../../export-files";
import { isLanguageSetting, LanguageSetting } from "../../i18n/locale";
import { MEANING_MODELS } from "../../meaning-models";
import {
  DEFAULT_NEW_NODE,
  DEFAULT_NEW_STORY,
  NEW_NODE_PATH_TYPES,
  NEW_NODE_SIZE_LIMITS,
  NewNodeDefaults,
  NewNodePathType,
  NewStoryDefaults,
  TYPEWRITER_SPEED_LIMITS,
} from "@models";

export type { ColorMode, ColorModeSetting, LanguageSetting, UiScale };

export interface RecentFile {
  filePath: string;
  title?: string;
  modifiedAt: string;
  createdAt: string;
  starred?: boolean;
}

/** Where a node's images show on the canvas, beside or around its text. */
export const IMAGE_POSITIONS = ["right", "left", "above", "below"] as const;
export type ImagePosition = (typeof IMAGE_POSITIONS)[number];

/** What dropping a path on empty canvas adds: a node, a fork, or a menu that asks which. */
export const PATH_DROPS = ["node", "fork", "ask"] as const;
export type PathDrop = (typeof PATH_DROPS)[number];

export interface StoryExport {
  format: ExportFormat;
  filePath?: string;
  /** When, as an ISO date. */
  exportedAt?: string;
}

export interface UserData {
  recentFiles: RecentFile[];
  defaultFilePath: string | null;
  libraryViewMode: "list" | "grid";
  colorMode: ColorModeSetting;
  uiScale: UiScale;
  language: LanguageSetting;
  /** Write a story to its file a couple of seconds after each edit. */
  autosave: boolean;
  /** Check for new versions and download them in the background (packaged macOS and Windows builds). */
  checkForUpdates: boolean;
  imagePosition: ImagePosition;
  pathDrop: PathDrop;
  newStories: NewStoryDefaults;
  newNodes: NewNodeDefaults;
  /** The format a story starts with in the Export view, until its own is picked. */
  exportFormat: ExportFormat;
  runMuted: boolean;
  /** Each story file's export settings, by its path. Absent until a story is exported. */
  storyExports?: Record<string, StoryExport>;
}

export const initialUserData: UserData = {
  recentFiles: [],
  defaultFilePath: null,
  libraryViewMode: "list",
  colorMode: "dark",
  uiScale: "default",
  language: "system",
  autosave: true,
  checkForUpdates: true,
  imagePosition: "above",
  pathDrop: "node",
  newStories: DEFAULT_NEW_STORY,
  newNodes: DEFAULT_NEW_NODE,
  exportFormat: DEFAULT_EXPORT_FORMAT,
  runMuted: false,
};

const isOneOf = <T extends string>(values: readonly T[], value: unknown): value is T =>
  values.includes(value as T);

const sizeOr = (value: unknown, { min, max }: { min: number; max: number }, fallback: number) =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    ? value
    : fallback;

/** Saved New nodes settings, each field this build doesn't recognise replaced by its default. */
const normalizeNewNodes = (value: unknown): NewNodeDefaults => {
  const saved = (typeof value === "object" && value ? value : {}) as Partial<NewNodeDefaults>;
  return {
    pathType: isOneOf<NewNodePathType>(NEW_NODE_PATH_TYPES, saved.pathType)
      ? saved.pathType
      : DEFAULT_NEW_NODE.pathType,
    width: sizeOr(saved.width, NEW_NODE_SIZE_LIMITS.width, DEFAULT_NEW_NODE.width),
    height: sizeOr(saved.height, NEW_NODE_SIZE_LIMITS.height, DEFAULT_NEW_NODE.height),
    ignoreCapitalisation: saved.ignoreCapitalisation === true,
    ignorePunctuation: saved.ignorePunctuation === true,
  };
};

/** Saved New stories settings, without a model this build doesn't have or a number out of range. */
const normalizeNewStories = (value: unknown): NewStoryDefaults => {
  const saved = (typeof value === "object" && value ? value : {}) as Partial<NewStoryDefaults>;
  const { meaningModel, meaningThreshold, typewriter, typewriterSpeed, rememberProgress } = saved;
  const known = MEANING_MODELS.slice(1).some((model) => model.id === meaningModel);
  const inRange = sizeOr(meaningThreshold, { min: 0, max: 100 }, -1) !== -1;
  const validSpeed = sizeOr(typewriterSpeed, TYPEWRITER_SPEED_LIMITS, -1) !== -1;
  return {
    ...(known && { meaningModel }),
    ...(inRange && { meaningThreshold }),
    ...(typewriter === true && { typewriter }),
    ...(validSpeed && { typewriterSpeed }),
    ...(rememberProgress === false && { rememberProgress }),
  };
};

/** A saved `StoryExport` with the fields this build reads, or undefined when it has no known format. */
const normalizeStoryExport = (value: unknown): StoryExport | undefined => {
  const record = value as Partial<StoryExport> | null;
  if (typeof record !== "object" || !record || !isExportFormat(record.format)) return undefined;
  return {
    format: record.format,
    ...(typeof record.filePath === "string" && { filePath: record.filePath }),
    ...(typeof record.exportedAt === "string" && { exportedAt: record.exportedAt }),
  };
};

const normalizeStoryExports = (value: unknown): Record<string, StoryExport> | undefined => {
  if (typeof value !== "object" || !value) return undefined;
  const entries = Object.entries(value).flatMap(([path, record]) => {
    const normalized = normalizeStoryExport(record);
    return normalized ? [[path, normalized] as const] : [];
  });
  return entries.length ? Object.fromEntries(entries) : undefined;
};

/** Drop non-string titles so malformed story metadata cannot crash Welcome. */
const normalizeRecentFiles = (files: RecentFile[] | undefined): RecentFile[] | undefined =>
  Array.isArray(files)
    ? files.map((file) => {
        if (file?.title === undefined || typeof file.title === "string") return file;
        const { title: _, ...untitled } = file;
        return untitled;
      })
    : files;

export const normalizeUserData = (data: Partial<UserData>): Partial<UserData> => ({
  ...data,
  ...(data.recentFiles !== undefined && { recentFiles: normalizeRecentFiles(data.recentFiles) }),
  colorMode: isColorModeSetting(data.colorMode) ? data.colorMode : initialUserData.colorMode,
  uiScale: isUiScale(data.uiScale) ? data.uiScale : initialUserData.uiScale,
  language: isLanguageSetting(data.language) ? data.language : initialUserData.language,
  autosave: typeof data.autosave === "boolean" ? data.autosave : initialUserData.autosave,
  checkForUpdates:
    typeof data.checkForUpdates === "boolean" ? data.checkForUpdates : initialUserData.checkForUpdates,
  imagePosition: isOneOf(IMAGE_POSITIONS, data.imagePosition)
    ? data.imagePosition
    : initialUserData.imagePosition,
  pathDrop: isOneOf(PATH_DROPS, data.pathDrop) ? data.pathDrop : initialUserData.pathDrop,
  newStories: normalizeNewStories(data.newStories),
  newNodes: normalizeNewNodes(data.newNodes),
  exportFormat: isExportFormat(data.exportFormat) ? data.exportFormat : initialUserData.exportFormat,
  runMuted: data.runMuted === true,
  storyExports: normalizeStoryExports(data.storyExports),
});

export interface UserDataSlice {
  userData: UserData;
  setUserData: (data: Partial<UserData>) => void;
}

export const createUserDataSlice: StateCreator<UserDataSlice> = (set): UserDataSlice => ({
  userData: initialUserData,

  setUserData: (data) => {
    set((state) => ({
      userData: {
        ...state.userData,
        ...data,
      },
    }));
  },
});

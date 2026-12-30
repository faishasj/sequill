import { messageRecord } from "@i18n";
import { Variable, Node, Path, Sound, StoryComment, StoryImage } from "@models";

export interface Portal {
  id: string;
  name: string;
}

export interface Story {
  title: string;
  nodes: Node[];
  paths: Path[];
  variables: Variable[];
  images?: StoryImage[];
  /** The id of the image shown as the exported page's tab icon; absent for Sequill's. */
  icon?: string;
  sounds?: Sound[];
  startNodeId: string;
  portals?: Portal[];
  comments?: StoryComment[];
  blurb?: string;
  replaceNode?: boolean;
  /** Shown at random when a reply matches no path; absent for the page's default. */
  errorMessages?: string[];
  /** The story page's language, a BCP 47 tag for `<html lang>`; absent for English. */
  language?: string;
  /** The story page's Restart button label; absent for `Restart`. */
  restartLabel?: string;
  /** The story page's mute button label, for screen readers; absent for `Mute`. */
  muteLabel?: string;
  customCss?: string;
  /** JavaScript run on the story page before the story starts; absent when blank. */
  script?: string;
  /** Exports save the reader's progress unless this is `false`; absent when on. */
  rememberProgress?: false;
  /** New text types out on the story page; absent when off. */
  typewriter?: true;
  /** Characters the typewriter types a second; absent for `DEFAULT_TYPEWRITER_SPEED`. */
  typewriterSpeed?: number;
  /** The model `means` conditions compare text with (`MEANING_MODELS` in `src/meaning-models.ts`); absent for the default. */
  meaningModel?: string;
  /** How similar in meaning, in percent, text must be to a `means` phrase; absent for the model's own `threshold`. */
  meaningThreshold?: number;
  /** List display format; absent for defaults. */
  listFormat?: ListFormat;
  /** Number display format; absent for defaults. */
  numberFormat?: NumberFormat;
  /** Map display format; absent for defaults. */
  mapFormat?: MapFormat;
  theme?: string;
}

export interface ListFormat {
  /** Between items; `", "` when absent. */
  separator?: string;
  /** Between the last two items; the separator when absent. */
  lastSeparator?: string;
  /** What a list with no items reads as; nothing when absent. */
  empty?: string;
}

export interface NumberFormat {
  /** The most decimal places it rounds to, a whole number from 0 to `MAX_DECIMALS`; as it is when absent. */
  decimals?: number;
  /** Between each group of three digits in the whole part; none when absent. */
  thousands?: string;
  /** Before the fraction; `"."` when absent. */
  decimalMark?: string;
}

export interface MapFormat {
  /** After each key; `": "` when absent. */
  keySeparator?: string;
  /** Between entries; `", "` when absent. */
  separator?: string;
  /** What a map with no entries reads as; nothing when absent. */
  empty?: string;
}

export const DEFAULT_LIST_SEPARATOR = ", ";

export const MAX_DECIMALS = 10;

/** Omit blank or undefined parts; return undefined when none remain. */
export const withFormatPart = <T extends object, K extends keyof T>(
  format: T | undefined,
  part: K,
  value: T[K] | "" | undefined,
): T | undefined => {
  const next = { ...format, [part]: value === "" ? undefined : value } as T;
  (Object.keys(next) as (keyof T)[]).forEach((key) => next[key] === undefined && delete next[key]);
  return Object.keys(next).length ? next : undefined;
};

export const getListFormat = (format?: ListFormat): Required<ListFormat> => {
  const separator = format?.separator ?? DEFAULT_LIST_SEPARATOR;
  return {
    separator,
    lastSeparator: format?.lastSeparator ?? separator,
    empty: format?.empty ?? "",
  };
};

/** `format` with its defaults filled in, as the runtime reads it; `decimals` stays absent unless set, and is kept within 0 to `MAX_DECIMALS`. */
export const getNumberFormat = (format?: NumberFormat): NumberFormat & { thousands: string; decimalMark: string } => {
  const decimals = format?.decimals;
  return {
    ...(typeof decimals === "number" && isFinite(decimals)
      ? { decimals: Math.min(MAX_DECIMALS, Math.max(0, Math.round(decimals))) }
      : {}),
    thousands: format?.thousands ?? "",
    decimalMark: format?.decimalMark ?? ".",
  };
};

export const getMapFormat = (format?: MapFormat): Required<MapFormat> => ({
  keySeparator: format?.keySeparator ?? ": ",
  separator: format?.separator ?? ", ",
  empty: format?.empty ?? "",
});

export const DEFAULT_TYPEWRITER_SPEED = 190;

export const TYPEWRITER_SPEED_LIMITS = { min: 1, max: 1000 };

export const getTypewriterSpeed = (speed?: number): number =>
  typeof speed === "number" && isFinite(speed)
    ? Math.min(TYPEWRITER_SPEED_LIMITS.max, Math.max(TYPEWRITER_SPEED_LIMITS.min, speed))
    : DEFAULT_TYPEWRITER_SPEED;

export const MEANING_MODEL_LABEL: Readonly<Record<string, string>> = messageRecord({
  "potion-base-8M": "storySettings.meaningModelSmall",
  "mdbr-leaf-mt": "storySettings.meaningModelLarge",
});

/** How new stories start: the New stories settings. Like the `Story` fields they set, each is absent for the default. */
export interface NewStoryDefaults {
  /** A `MEANING_MODELS` id other than the default. */
  meaningModel?: string;
  /** A whole percent from 0 to 100. */
  meaningThreshold?: number;
  /** Stored only as `true`, like `Story.typewriter`. */
  typewriter?: true;
  /** A whole number within `TYPEWRITER_SPEED_LIMITS`. */
  typewriterSpeed?: number;
  /** Stored only as `false`, like `Story.rememberProgress`. */
  rememberProgress?: false;
}

export const DEFAULT_NEW_STORY: NewStoryDefaults = {};

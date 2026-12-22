import escapeHtml from "escape-html";
import { DEFAULT_ERROR_MESSAGES } from "../lib/engine";
import { DEFAULT_MUTE_LABEL, DEFAULT_RESTART_LABEL, getStoryBodyHtml } from "../lib/story-view";
import { isSoundData } from "../sound-files";
import { Story } from "@models";

export const DEFAULT_STORY_LANGUAGE = "en";

/** Every ISO 639-1 language, then the Chinese scripts, whose glyphs differ. */
const LANGUAGE_TAGS = (
  "aa ab ae af ak am an ar as av ay az ba be bg bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz " +
  "ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik " +
  "io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml " +
  "mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd " +
  "se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi " +
  "vo wa wo xh yi yo za zh zh-Hans zh-Hant zu"
).split(" ");

/** Scripts written right to left: every script Unicode writes right to left, historic ones included. */
const RTL_SCRIPTS = new Set(
  (
    "Adlm Arab Armi Avst Chrs Cprt Elym Hatr Hebr Hung Khar Lydi Mand Mani Mend Merc Mero Narb Nbat Nkoo Orkh Ougr " +
    "Palm Phli Phlp Phnx Prti Rohg Samr Sarb Sogd Sogo Syrc Thaa Yezi"
  ).split(" "),
);

/** Languages written right to left unless a tag names another script, for tags `Intl` can't read. */
const RTL_LANGUAGES = new Set(["ar", "ckb", "dv", "fa", "he", "iw", "ks", "ps", "sd", "syr", "ug", "ur", "yi"]);

/** Explicit or likely script from Intl.Locale; undefined for an invalid tag. */
const getScript = (tag: string): string | undefined => {
  try {
    return new Intl.Locale(tag).maximize().script;
  } catch {
    return undefined;
  }
};

/**
 * Infer direction from script; for unsupported tags, inspect the script subtag before extensions, then
 * the language.
 */
export const isRtlLanguage = (tag: string): boolean => {
  const script = getScript(tag);
  if (script) return RTL_SCRIPTS.has(script);
  const [language, ...subtags] = tag.split(/[-_]/);
  const singleton = subtags.findIndex((subtag) => subtag.length === 1);
  const named = (singleton < 0 ? subtags : subtags.slice(0, singleton)).find((subtag) => /^[a-z]{4}$/i.test(subtag));
  if (named) return RTL_SCRIPTS.has(named[0].toUpperCase() + named.slice(1).toLowerCase());
  return RTL_LANGUAGES.has(language.toLowerCase());
};

export const getPageLanguage = (story: Pick<Story, "language">): { lang: string; dir: "ltr" | "rtl" } => {
  const lang = story.language || DEFAULT_STORY_LANGUAGE;
  return { lang, dir: isRtlLanguage(lang) ? "rtl" : "ltr" };
};

export const getPageLanguageAttributes = (story: Pick<Story, "language">): string => {
  const { lang, dir } = getPageLanguage(story);
  return ` lang="${escapeHtml(lang)}"${dir === "rtl" ? ' dir="rtl"' : ""}`;
};

export const getRestartLabel = (story: Pick<Story, "restartLabel">): string => story.restartLabel || DEFAULT_RESTART_LABEL;

/** Null when the story has no sounds, and so no button. */
export const getMuteLabel = (story: Pick<Story, "muteLabel" | "sounds">): string | null =>
  story.sounds?.some((sound) => isSoundData(sound.data)) ? story.muteLabel || DEFAULT_MUTE_LABEL : null;

/** A tag's attributes: quoted values may hold `>`. */
const ATTRIBUTES = `(?:"[^"]*"|'[^']*'|[^"'>])*`;

/** Keep markup, raw-text elements and preformatted blocks intact; only match prose line breaks. */
const MARKUP_OR_LINE_BREAK = new RegExp(
  `(<(script|style|textarea|title|xmp|iframe|noembed|noframes|noscript|pre)(?=[\\t\\n\\f\\r />])${ATTRIBUTES}>[\\s\\S]*?(?:<\\/\\2\\s*>|$)` +
    `|<!--[\\s\\S]*?-->|<[A-Za-z/!]${ATTRIBUTES}>)|\\r?\\n`,
  "gi",
);

/** Convert prose newlines to `<br>` without changing markup. */
export const getBlurbHtml = (story: Pick<Story, "blurb">): string =>
  (story.blurb ?? "").replace(MARKUP_OR_LINE_BREAK, (match, markup?: string) => markup ?? "<br>");

export const getStoryPageBodyHtml = (
  story: Pick<Story, "title" | "blurb" | "restartLabel" | "muteLabel" | "sounds">,
): string => {
  const mute = getMuteLabel(story);
  return getStoryBodyHtml(
    story.title,
    getBlurbHtml(story),
    escapeHtml(getRestartLabel(story)),
    mute === null ? undefined : escapeHtml(mute),
  );
};

/** A language's name in `locale`, or the tag itself where `Intl` has none. */
export const getLanguageName = (tag: string, locale: string): string => {
  try {
    return new Intl.DisplayNames([locale], { type: "language", fallback: "code" }).of(tag) ?? tag;
  } catch {
    return tag;
  }
};

export interface LanguageOption {
  tag: string;
  /** In the editor's language. */
  name: string;
  /** In the language itself; absent when it's the same as `name`. */
  nativeName?: string;
}

export const getLanguageOption = (tag: string, locale: string): LanguageOption => {
  const name = getLanguageName(tag, locale);
  const nativeName = getLanguageName(tag, tag);
  return nativeName && nativeName !== name && nativeName !== tag ? { tag, name, nativeName } : { tag, name };
};

/** Sort supported language names in the editor locale, including the current saved tag. */
export const getLanguageOptions = (locale: string, current?: string): LanguageOption[] => {
  const tags = current && !LANGUAGE_TAGS.includes(current) ? [...LANGUAGE_TAGS, current] : LANGUAGE_TAGS;
  return tags
    .map((tag) => getLanguageOption(tag, locale))
    .filter((option) => option.name !== option.tag || option.tag === current)
    .sort((a, b) => a.name.localeCompare(b.name, locale));
};

export const formatErrorMessages = (messages?: string[]): string => (messages ?? []).join("\n");

/** Error messages typed one per line, blank lines dropped; undefined when there are none, so the page's default shows. */
export const parseErrorMessages = (text: string): string[] | undefined => {
  const messages = text.split("\n").filter((line) => line.trim());
  return messages.length ? messages : undefined;
};

/** Whether `messages` are what new stories used to save: the default, which `normalizeStory` drops. */
export const isDefaultErrorMessages = (messages?: string[]): boolean =>
  !!messages &&
  (messages.length === 0 ||
    (messages.length === DEFAULT_ERROR_MESSAGES.length && messages.every((m, i) => m === DEFAULT_ERROR_MESSAGES[i])));

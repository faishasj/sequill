/** Languages the editor ships in. US English is the base; the others fall back to it key by key. */
export const LOCALES = ["en-US", "en-GB"] as const;
export type Locale = (typeof LOCALES)[number];

export const BASE_LOCALE: Locale = "en-US";

/** Development-only pseudo-locale for testing translated text and layout. */
export const PSEUDO_LOCALE = "en-XA";
export type AppLocale = Locale | typeof PSEUDO_LOCALE;

export const LANGUAGE_SETTINGS = ["system", ...LOCALES] as const;
export type LanguageSetting = (typeof LANGUAGE_SETTINGS)[number];

export const isLanguageSetting = (value: unknown): value is LanguageSetting =>
  (LANGUAGE_SETTINGS as readonly unknown[]).includes(value);

export const isAppLocale = (value: unknown): value is AppLocale =>
  value === PSEUDO_LOCALE || (LOCALES as readonly unknown[]).includes(value);

export const LOCALE_NAME: Record<Locale, string> = {
  "en-US": "English (US)",
  "en-GB": "English (UK)",
};

/**
 * System uses the first preferred English locale: en/en-US as US English, other English as UK English.
 * Defaults to US English.
 */
export const resolveLocale = (setting: LanguageSetting, systemLanguages: readonly string[]): Locale => {
  if (setting !== "system") return setting;
  for (const language of systemLanguages) {
    const [lang, ...rest] = language.replace(/_/g, "-").split("-");
    if (lang.toLowerCase() !== "en") continue;
    const region = rest.find((part) => /^[A-Za-z]{2}$|^\d{3}$/.test(part));
    return !region || region.toUpperCase() === "US" ? "en-US" : "en-GB";
  }
  return BASE_LOCALE;
};

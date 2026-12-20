import { createInstance, ParseKeys } from "i18next";
import { enUS } from "./locales/en-US";
import enGB from "./locales/en-GB.json";
import { AppLocale, BASE_LOCALE, PSEUDO_LOCALE } from "./locale";
import { pseudoLocalize } from "./pseudo";

export * from "./locale";
export { pseudoLocalize, pseudoLocalizeText } from "./pseudo";

/** Initialise synchronously in US English so import-time lookups and tests have base text. */
export const i18n = createInstance();

i18n.init({
  resources: {
    "en-US": { translation: enUS },
    "en-GB": { translation: enGB },
  },
  lng: BASE_LOCALE,
  fallbackLng: BASE_LOCALE,
  initAsync: false,
  returnNull: false,
  interpolation: {
    // Single braces, so the editor's own copy can mention story placeholders (`{{name}}`).
    prefix: "{",
    suffix: "}",
    // React escapes what it renders; menus and dialogs aren't HTML.
    escapeValue: false,
  },
});

export const t = i18n.t.bind(i18n) as typeof i18n.t;

export type MessageKey = ParseKeys;

/** Resolve translated label maps on property access so they follow language changes. */
export const messageRecord = <K extends string>(
  entries: Record<K, MessageKey | (() => string)>,
): Readonly<Record<K, string>> => {
  const record = {} as Record<K, string>;
  for (const key of Object.keys(entries) as K[]) {
    const entry = entries[key];
    Object.defineProperty(record, key, {
      enumerable: true,
      get: () => (typeof entry === "function" ? entry() : t(entry)),
    });
  }
  return record;
};

export const hasPseudoLocale = (): boolean => process.env.NODE_ENV === "development";

/** Switches the editor's language, generating the pseudo-locale the first time it's asked for. */
export const setLocale = (locale: AppLocale): void => {
  if (locale === PSEUDO_LOCALE && !i18n.hasResourceBundle(PSEUDO_LOCALE, "translation")) {
    i18n.addResourceBundle(PSEUDO_LOCALE, "translation", pseudoLocalize(enUS));
  }
  if (i18n.language !== locale) i18n.changeLanguage(locale);
};

export const getLocale = (): AppLocale => i18n.language as AppLocale;

/** A locale `Intl` formatters can use: the pseudo-locale formats like US English. */
export const getIntlLocale = (): string => {
  const locale = getLocale();
  return locale === PSEUDO_LOCALE ? BASE_LOCALE : locale;
};

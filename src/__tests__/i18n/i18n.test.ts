import {
  getIntlLocale,
  i18n,
  LANGUAGE_SETTINGS,
  LOCALES,
  PSEUDO_LOCALE,
  pseudoLocalizeText,
  resolveLocale,
  setLocale,
  t,
} from "@i18n";
import { enUS } from "../../i18n/locales/en-US";
import enGB from "../../i18n/locales/en-GB.json";
import { COMMAND_SPECS } from "@features/commands/command-specs";
import { ACTION, ACTION_LABEL } from "@models";
import { themes } from "../../themes";

type Messages = { [key: string]: string | Messages };

const flatten = (messages: Messages, prefix = ""): Record<string, string> =>
  Object.fromEntries(
    Object.entries(messages).flatMap(([key, value]) =>
      typeof value === "string"
        ? [[`${prefix}${key}`, value]]
        : Object.entries(flatten(value, `${prefix}${key}.`)),
    ),
  );

const tags = (message: string): string[] => (message.match(/<\/?[a-z]+\/?>/g) ?? []).sort();

/** A message's `{placeholder}`s, sorted; `{{…}}` is the editor's copy naming story placeholders. */
const placeholders = (message: string): string[] =>
  (message.replace(/\{\{[^}]*\}\}/g, "").match(/\{[^{}]+\}/g) ?? []).sort();

const base = flatten(enUS);

afterEach(() => setLocale("en-US"));

describe("resolveLocale", () => {
  it("returns a picked language as it is", () => {
    expect(resolveLocale("en-GB", ["en-US"])).toBe("en-GB");
    expect(resolveLocale("en-US", ["en-AU"])).toBe("en-US");
  });

  it("follows the system's first English", () => {
    expect(resolveLocale("system", ["en-US", "en-GB"])).toBe("en-US");
    expect(resolveLocale("system", ["en-GB"])).toBe("en-GB");
    expect(resolveLocale("system", ["fr-FR", "en-AU"])).toBe("en-GB");
  });

  it("gives any English but American UK English", () => {
    for (const language of ["en-AU", "en-NZ", "en-IE", "en-IN", "en-ZA", "en_CA", "en-Latn-GB"]) {
      expect(resolveLocale("system", [language])).toBe("en-GB");
    }
  });

  it("gives plain English and US English with a script US English", () => {
    expect(resolveLocale("system", ["en"])).toBe("en-US");
    expect(resolveLocale("system", ["en-Latn-US"])).toBe("en-US");
    expect(resolveLocale("system", ["EN-us"])).toBe("en-US");
  });

  it("falls back to US English without any English", () => {
    expect(resolveLocale("system", ["ja-JP", "de"])).toBe("en-US");
    expect(resolveLocale("system", [])).toBe("en-US");
  });

  it("offers System and every shipped locale, never the pseudo-locale", () => {
    expect(LANGUAGE_SETTINGS).toEqual(["system", ...LOCALES]);
    expect(LANGUAGE_SETTINGS).not.toContain(PSEUDO_LOCALE);
  });
});

describe("messages", () => {
  it("starts in US English", () => {
    expect(i18n.language).toBe("en-US");
    expect(t("menu.undo")).toBe("Undo");
  });

  it("fills placeholders written with single braces", () => {
    expect(t("menu.undoAction", { action: "add node" })).toBe("Undo add node");
  });

  it("only translates keys US English has, with the same placeholders", () => {
    for (const [key, message] of Object.entries(flatten(enGB as Messages))) {
      expect(base).toHaveProperty([key]);
      expect([key, placeholders(message)]).toEqual([key, placeholders(base[key])]);
      expect([key, tags(message)]).toEqual([key, tags(base[key])]);
    }
  });

  it("spells US English the American way, leaving British spellings to UK English", () => {
    const british = /\b(colour|centre|centred|grey|[a-z]+isation|behaviour|cancelled|labelled|licences?)\b/i;
    expect(Object.entries(base).filter(([, message]) => british.test(message))).toEqual([]);
  });

  it("gives labels made outside React the current language", () => {
    expect(COMMAND_SPECS["arrange.alignCentre"].label).toBe("Align horizontal centers");
    setLocale("en-GB");
    expect(COMMAND_SPECS["arrange.alignCentre"].label).toBe("Align horizontal centres");
    expect(themes.find((theme) => theme.id === "gloam")?.description).toContain("grey");
    setLocale(PSEUDO_LOCALE);
    expect(ACTION_LABEL[ACTION.SET]).toMatch(/^\[.* ~+\]$/);
  });

  it("gives every plural an other form", () => {
    for (const key of Object.keys(base).filter((k) => /_(zero|one|two|few|many)$/.test(k))) {
      expect(base).toHaveProperty([key.replace(/_[a-z]+$/, "_other")]);
    }
  });

  it("falls back to US English for a key UK English leaves out", () => {
    setLocale("en-GB");
    expect(t("menu.undo")).toBe("Undo");
  });

  it("formats dates in the editor's locale, and the pseudo-locale's like US English", () => {
    setLocale("en-GB");
    expect(getIntlLocale()).toBe("en-GB");
    setLocale(PSEUDO_LOCALE);
    expect(getIntlLocale()).toBe("en-US");
  });
});

describe("pseudo-locale", () => {
  it("accents, pads and brackets a message", () => {
    expect(pseudoLocalizeText("Add node")).toBe("[Àðð ñöðé ~~~]");
  });

  it("keeps placeholders, tags and story placeholders as written", () => {
    expect(pseudoLocalizeText("Undo {action}")).toMatch(/^\[Ûñðö \{action\} ~+\]$/);
    expect(pseudoLocalizeText("Exported to <path/>")).toContain("<path/>");
    expect(pseudoLocalizeText("Unknown {{name}} in prose")).toContain("{{name}}");
  });

  it("translates every message once switched to", () => {
    setLocale(PSEUDO_LOCALE);
    expect(t("menu.undo")).toBe("[Ûñðö ~~]");
    expect(t("menu.undoAction", { action: "add node" })).toBe("[Ûñðö add node ~~]");
  });

  it("leaves an empty message empty", () => {
    expect(pseudoLocalizeText("")).toBe("");
  });
});

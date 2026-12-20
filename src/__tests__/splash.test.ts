import { readFileSync } from "fs";
import { join } from "path";
import { COLOR_MODES, COLOR_TOKENS, ColorMode, ColorTokens } from "../color-mode";
import { WORDMARK_PIXELS } from "../ui/wordmark/wordmark.component";

const html = readFileSync(join(__dirname, "../../public/splash.html"), "utf8");

const SELECTORS: Record<ColorMode, string> = {
  dark: ":root",
  light: ':root[data-mode="light"]',
  "high-contrast": ':root[data-mode="high-contrast"]',
};

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const declaredTokens = (mode: ColorMode): Record<string, string> => {
  const block = html.match(new RegExp(`^\\s*${escapeRegExp(SELECTORS[mode])}\\s*\\{([^}]*)\\}`, "m"));
  if (!block) throw new Error(`splash.html has no ${SELECTORS[mode]} block`);
  return Object.fromEntries(
    [...block[1].matchAll(/--sq-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)].map(([, name, value]) => [
      name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
      value.toLowerCase(),
    ]),
  );
};

describe("splash.html", () => {
  describe("colour tokens", () => {
    it("declares the same tokens in every mode", () => {
      const darkNames = Object.keys(declaredTokens("dark")).sort();
      expect(darkNames.length).toBeGreaterThan(0);
      for (const mode of COLOR_MODES) {
        expect(Object.keys(declaredTokens(mode)).sort()).toEqual(darkNames);
      }
    });

    it.each(COLOR_MODES)("matches COLOR_TOKENS in %s mode", (mode) => {
      for (const [name, value] of Object.entries(declaredTokens(mode))) {
        expect({ name, value }).toEqual({
          name,
          value: COLOR_TOKENS[mode][name as keyof ColorTokens].toLowerCase(),
        });
      }
    });
  });

  it("draws the same wordmark as the Wordmark component", () => {
    expect(html).toContain(`d="${WORDMARK_PIXELS}"`);
  });
});

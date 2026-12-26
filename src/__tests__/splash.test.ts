import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { COLOR_MODES, COLOR_TOKENS, ColorMode, ColorTokens } from "../color-mode";
import { WORDMARK_PIXELS } from "../ui/wordmark/wordmark.component";
import { SPLASH_MAX_MS, SPLASH_MS, splashDone } from "../splash";
import { getSplashMarkup } from "../web/splash";

const PUBLIC = join(__dirname, "../../public");
const html = readFileSync(join(PUBLIC, "splash.html"), "utf8");
const css = readFileSync(join(PUBLIC, "splash.css"), "utf8");

const SELECTORS: Record<ColorMode, string> = {
  dark: "#splash",
  light: ':root[data-mode="light"] #splash',
  "high-contrast": ':root[data-mode="high-contrast"] #splash',
};

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const declaredTokens = (mode: ColorMode): Record<string, string> => {
  const block = css.match(new RegExp(`^\\s*${escapeRegExp(SELECTORS[mode])}\\s*\\{([^}]*)\\}`, "m"));
  if (!block) throw new Error(`splash.css has no ${SELECTORS[mode]} block`);
  return Object.fromEntries(
    [...block[1].matchAll(/--sq-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)].map(([, name, value]) => [
      name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase()),
      value.toLowerCase(),
    ]),
  );
};

describe("splash", () => {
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

  it("shows each colour mode's app icon", () => {
    for (const mode of COLOR_MODES) {
      expect(css).toContain(`url("icon-${mode}.png")`);
      expect(existsSync(join(PUBLIC, `icon-${mode}.png`))).toBe(true);
    }
  });

  it("shares its scene with the web editor's page, with the build's version", () => {
    const markup = getSplashMarkup(html, "1.2.3");
    expect(markup.trim()).toMatch(/^<div id="splash">[\s\S]*<\/div>$/);
    expect(markup).toContain('<div id="version">v1.2.3</div>');
    expect(markup).toContain(`d="${WORDMARK_PIXELS}"`);
    expect(() => getSplashMarkup("<body></body>", "1.2.3")).toThrow();
  });

  describe("splashDone", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const start = (ready: Promise<unknown>[]) => {
      const done = jest.fn();
      splashDone(ready).then(done);
      return done;
    };

    it("shows for the minimum time when the editor is ready early", async () => {
      const done = start([Promise.resolve()]);
      await jest.advanceTimersByTimeAsync(SPLASH_MS - 1);
      expect(done).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(1);
      expect(done).toHaveBeenCalledTimes(1);
    });

    it("waits for every signal of a slow editor", async () => {
      let draw!: () => void;
      const drawn = new Promise<void>((resolve) => (draw = resolve));
      const done = start([Promise.resolve(), drawn]);
      await jest.advanceTimersByTimeAsync(SPLASH_MS * 2);
      expect(done).not.toHaveBeenCalled();
      draw();
      await jest.advanceTimersByTimeAsync(0);
      expect(done).toHaveBeenCalledTimes(1);
    });

    it("gives up on an editor that never draws", async () => {
      const done = start([new Promise(() => undefined)]);
      await jest.advanceTimersByTimeAsync(SPLASH_MAX_MS - 1);
      expect(done).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(1);
      expect(done).toHaveBeenCalledTimes(1);
    });
  });
});

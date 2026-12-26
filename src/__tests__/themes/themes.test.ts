import { DEFAULT_THEME_ID, getThemeBackground, getThemeCss, NO_THEME_ID, themes } from "../../themes";

const styledThemes = themes.filter((theme) => theme.id !== NO_THEME_ID);

describe("built-in themes", () => {
  it.each(styledThemes.map((t) => [t.id]))("%s styles every page state the baseline covers", (id) => {
    const css = getThemeCss(id);
    expect(css).toContain('body[data-state="delay"] #output::after');
    expect(css).toContain('body[data-state="ended"] #output');
    expect(css).toContain('body[data-state="ended"] #restart');
    expect(css).toMatch(/\n#sound \{ position:/);
    expect(css).toMatch(/#sound:focus-visible|\nbutton:focus-visible/);
    expect(css).toContain(".caret");
    expect(css).toContain(":focus-visible");
  });

  it.each(styledThemes.map((t) => [t.id]))("%s animates only for readers who don't prefer reduced motion", (id) => {
    const css = getThemeCss(id);
    const motion = css.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(motion).toBeGreaterThan(-1);
    const outside = css.slice(0, motion);
    expect(outside).not.toMatch(/\banimation:/);
    expect(outside).not.toMatch(/\btransition:/);
  });

  it.each(styledThemes.map((t) => [t.id]))("%s sets body's background", (id) => {
    expect(getThemeCss(id)).toMatch(/(^|\n)(html, )?body \{[^}]*\bbackground(-color)?:/);
  });

  it.each(styledThemes.map((t) => [t.id]))("%s loads on its page's background colour", (id) => {
    const rule = getThemeCss(id).match(/\nhtml(?:, body)? \{[^}]*\bbackground: (#[0-9a-f]{6})\b/);
    expect(rule?.[1]).toBe(getThemeBackground(id));
  });

  it.each([[NO_THEME_ID], ["missing"]])("%s loads on the browser's white", (id) => {
    expect(getThemeBackground(id)).toBe("#ffffff");
  });

  it.each(themes.map((t) => [t.id]))("%s loads nothing from the network", (id) => {
    const css = getThemeCss(id);
    expect(css).not.toMatch(/@import/);
    expect(css).not.toMatch(/url\(\s*["']?(https?:)?\/\//);
  });

  it.each([
    ["phosphor", "VT323"],
    ["console", "IBM Plex Mono"],
    ["bitquest", "Press Start 2P"],
    ["gloam", "Pixelify Sans"],
    ["spotlight", "Noto Sans"],
    ["rosewater", "Shippori Mincho"],
    ["pocket", "Nunito"],
  ])("%s embeds its font", (id, font) => {
    const css = getThemeCss(id);
    expect(css).toContain(`font-family: "${font}";`);
    expect(css).toMatch(/src: url\(data:font\/woff2;base64,[A-Za-z0-9+/]+=*\) format\("woff2"\)/);
    expect(css).toContain(`font-family: "${font}", `);
  });

  it.each([
    ["console", ["400", "600"]],
    ["spotlight", ["500", "700"]],
    ["rosewater", ["500", "700"]],
    ["pocket", ["700", "900"]],
  ])("%s embeds each weight it uses", (id, weights) => {
    const faces = getThemeCss(id).match(/@font-face \{[^}]*\}/g) ?? [];
    expect(faces.map((face) => face.match(/font-weight: (\d+);/)?.[1])).toEqual(weights);
  });

  // The Spotlight example's custom CSS lights the stage on #stage::before.
  // The page leaves #cursor empty and echoes replies as typed, so a theme draws any prompt itself.
  it.each([
    ["inkwell", '#cursor::before { content: "\\203a"; }'],
    ["inkwell", '.previousResponse p::before { content: "> "; white-space: pre; }'],
    ["phosphor", '.previousResponse p::before { content: "> "; white-space: pre; }'],
    ["console", '.previousResponse p::before { content: "$ "; white-space: pre; }'],
    ["bitquest", '.previousResponse p::before { content: "> "; white-space: pre; }'],
    ["gloam", '.previousResponse p::before { content: "> "; white-space: pre; }'],
  ])("%s draws its own prompt", (id, rule) => {
    expect(getThemeCss(id)).toContain(rule);
  });

  it.each([["bitquest"], ["gloam"]])("%s finds the latest step without chained sibling searches", (id) => {
    expect(getThemeCss(id)).not.toMatch(/:has\([^)]*~[^)]*~/);
  });

  it.each([["spotlight"], ["rosewater"], ["pocket"], ["letterbox"]])(
    "%s finds the latest node without searching every node's siblings",
    (id) => {
      const css = getThemeCss(id);
      expect(css).toContain("#output:not(:has(.current)) > .node:nth-last-child(1 of .node)");
      expect(css).not.toContain(":has(~ .node)");
    },
  );

  it.each([["spotlight"], ["rosewater"], ["pocket"], ["letterbox"]])(
    "%s shows the current node in browsers without :nth-last-child(… of …)",
    (id) => {
      const rule = getThemeCss(id).match(/\n\.node\.current,[^{]*\{[^}]*visibility: visible;/)?.[0];
      expect(rule).toBeDefined();
      expect(rule).not.toContain(":nth-last-child");
    },
  );

  it.each([["spotlight"], ["rosewater"], ["pocket"], ["letterbox"], ["bitquest"], ["gloam"]])(
    "%s shows only the pictures of the latest node that has any",
    (id) => {
      expect(getThemeCss(id)).toContain(
        ".node:nth-last-child(n + 2 of .node:has(img)) img { visibility: hidden; }",
      );
    },
  );

  it.each([["spotlight"], ["rosewater"], ["pocket"], ["letterbox"]])(
    "%s keeps the previous picture until the next one has faded in",
    (id) => {
      const css = getThemeCss(id);
      const [, fade] = css.match(/\.node\.current[^{]*\{ animation: scene-(?:fade|rise) ([\d.]+s)/);
      expect(css).toContain(`.node:nth-last-child(2 of .node:has(img)) img { animation: scene-hold ${fade}; }`);
    },
  );

  it("leaves #stage::before to Spotlight stories' own CSS", () => {
    expect(getThemeCss("spotlight")).not.toContain("#stage::before");
  });

  it("falls back to Inkwell when no theme is given", () => {
    expect(getThemeCss()).toBe(getThemeCss("inkwell"));
  });
});

describe("Spotlight", () => {
  it("moves the mute button to the corner at the end, clear of the centred Restart", () => {
    expect(getThemeCss("spotlight")).toMatch(/body\[data-state="ended"\] #sound \{ left: auto; right: \d+px;/);
  });
});

describe("No theme", () => {
  it("adds no CSS, not even the shared base", () => {
    expect(getThemeCss(NO_THEME_ID)).toBe("");
  });

  it("comes last in the list, while Inkwell stays the default", () => {
    expect(themes[themes.length - 1].id).toBe(NO_THEME_ID);
    expect(DEFAULT_THEME_ID).toBe("inkwell");
  });

  it("has a name and description", () => {
    const none = themes[themes.length - 1];
    expect(none.name).toBe("No theme");
    expect(none.description).toMatch(/custom CSS/);
  });
});

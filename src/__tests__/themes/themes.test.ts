import { getThemeCss, themes } from "../../themes";

describe("built-in themes", () => {
  it.each(themes.map((t) => [t.id]))("%s styles every page state the baseline covers", (id) => {
    const css = getThemeCss(id);
    expect(css).toContain('body[data-state="delay"] #output::after');
    expect(css).toContain('body[data-state="ended"] #output');
    expect(css).toContain('body[data-state="ended"] #restart');
    expect(css).toContain(".caret");
    expect(css).toContain(":focus-visible");
  });

  it.each(themes.map((t) => [t.id]))("%s animates only for readers who don't prefer reduced motion", (id) => {
    const css = getThemeCss(id);
    const motion = css.indexOf("@media (prefers-reduced-motion: no-preference)");
    expect(motion).toBeGreaterThan(-1);
    const outside = css.slice(0, motion);
    expect(outside).not.toMatch(/\banimation:/);
    expect(outside).not.toMatch(/\btransition:/);
  });

  // The Run frame's own style gives <body> a white background, so a theme that leaves body's
  // background alone shows white over its page there, though not in exports.
  it.each(themes.map((t) => [t.id]))("%s sets body's background, over the Run frame's white", (id) => {
    expect(getThemeCss(id)).toMatch(/(^|\n)(html, )?body \{[^}]*\bbackground(-color)?:/);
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

  it("leaves #stage::before to Spotlight stories' own CSS", () => {
    expect(getThemeCss("spotlight")).not.toContain("#stage::before");
  });

  it("falls back to Inkwell when no theme is given", () => {
    expect(getThemeCss()).toBe(getThemeCss("inkwell"));
  });
});

import { VARIABLE_TYPE } from "@models";
import { createAppTheme, tokenCssVariables } from "../app-theme";
import { COLOR_MODES, COLOR_TOKENS } from "../color-mode";

describe("createAppTheme", () => {
  it.each<[(typeof COLOR_MODES)[number], "light" | "dark"]>([
    ["light", "light"],
    ["dark", "dark"],
    ["high-contrast", "dark"],
  ])("maps %s to MUI palette mode %s", (mode, muiMode) => {
    expect(createAppTheme(mode).palette.mode).toBe(muiMode);
  });

  it.each(COLOR_MODES)("draws %s surfaces from its tokens", (mode) => {
    const { palette } = createAppTheme(mode);
    const t = COLOR_TOKENS[mode];

    expect(palette.tokens).toEqual(t);
    expect(palette.background).toMatchObject({ default: t.canvas, paper: t.panel });
    expect(palette.text).toMatchObject({ primary: t.text, secondary: t.textMuted });
    expect(palette.divider).toBe(t.border);
  });

  it.each(COLOR_MODES)("uses solid hover and selection colours in %s", (mode) => {
    const { action } = createAppTheme(mode).palette;
    expect(action.hover).toMatch(/^#[0-9a-f]{6}$/);
    expect(action.selected).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("maps variable types onto the CGA accents", () => {
    const { variables } = createAppTheme("dark").palette;
    const t = COLOR_TOKENS.dark;

    expect(variables[VARIABLE_TYPE.TEXT].main).toBe(t.cyan);
    expect(variables[VARIABLE_TYPE.NUMBER].main).toBe(t.green);
    expect(variables[VARIABLE_TYPE.BOOLEAN].main).toBe(t.magenta);
    expect(variables[VARIABLE_TYPE.LIST].main).toBe(t.red);
    expect(variables[VARIABLE_TYPE.BUTTON].main).toBe(t.amber);
    expect(variables[VARIABLE_TYPE.NODE].main).toBe(t.accentText);
  });

  it("darkens variable colours in light mode", () => {
    const light = createAppTheme("light").palette.variables;
    const dark = createAppTheme("dark").palette.variables;

    expect(light[VARIABLE_TYPE.TEXT].main).not.toBe(dark[VARIABLE_TYPE.TEXT].main);
  });

  it("squares corners and removes shadows", () => {
    const theme = createAppTheme("dark");

    expect(theme.shape.borderRadius).toBe(0);
    expect(new Set(theme.shadows)).toEqual(new Set(["none"]));
  });

  it("sets monospace as the UI font", () => {
    expect(createAppTheme("dark").typography.fontFamily).toMatch(/^"IBM Plex Mono"/);
  });
});

describe("tokenCssVariables", () => {
  it("emits one kebab-case custom property per token plus the font stacks", () => {
    const vars = tokenCssVariables("light");

    expect(vars["--sq-canvas"]).toBe(COLOR_TOKENS.light.canvas);
    expect(vars["--sq-border-strong"]).toBe(COLOR_TOKENS.light.borderStrong);
    expect(vars["--sq-on-selection"]).toBe(COLOR_TOKENS.light.onSelection);
    expect(vars["--sq-font-mono"]).toMatch(/IBM Plex Mono/);
    expect(vars["--sq-font-prose"]).toMatch(/IBM Plex Sans/);
    expect(Object.keys(vars)).toHaveLength(
      Object.keys(COLOR_TOKENS.light).length + 2,
    );
  });
});

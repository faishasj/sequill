import {
  COLOR_MODES,
  COLOR_TOKENS,
  ColorTokens,
  isColorMode,
  isColorModeSetting,
  resolveColorMode,
  resolveSavedColorMode,
  isUiScale,
  UI_SCALES,
  UI_ZOOM_FACTORS,
} from "../color-mode";

// WCAG 2.x relative luminance / contrast ratio.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

type Key = keyof ColorTokens;

const TEXT_ON_SURFACES: Key[] = [
  "text",
  "textMuted",
  "accentText",
  "amber",
  "cyan",
  "magenta",
  "green",
  "red",
  "orange",
];
const SURFACES: Key[] = ["canvas", "panel", "raised", "chrome", "input"];

describe.each(COLOR_MODES)("%s tokens", (mode) => {
  const t = COLOR_TOKENS[mode];

  it("are all opaque six-digit hex colours", () => {
    for (const value of Object.values(t)) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  describe.each(SURFACES)("on %s", (surface) => {
    it.each(TEXT_ON_SURFACES)("%s meets AA for text (4.5:1)", (fg) => {
      expect(contrast(t[fg], t[surface])).toBeGreaterThanOrEqual(4.5);
    });
  });

  it("keeps text legible on hover rows", () => {
    expect(contrast(t.text, t.hover)).toBeGreaterThanOrEqual(4.5);
  });

  it.each<[Key, Key]>([
    ["onAccent", "accent"],
    ["onSelection", "selection"],
  ])("%s on %s meets AA for text", (fg, bg) => {
    expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each<Key>(["edge", "edgeSelected"])(
    "%s stands out from the canvas (3:1)",
    (key) => {
      expect(contrast(t[key], t.canvas)).toBeGreaterThanOrEqual(3);
    },
  );

  it.each<[Key, Key]>([
    ["commentYellow", "commentYellowEdge"],
    ["commentGreen", "commentGreenEdge"],
    ["commentBlue", "commentBlueEdge"],
    ["commentPink", "commentPinkEdge"],
  ])("draws text legibly on %s, framed by %s against the canvas", (fill, edge) => {
    expect(contrast(t.text, t[fill])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t[edge], t.canvas)).toBeGreaterThanOrEqual(3);
  });

  it.each(SURFACES)("shows the scrollbar thumb on %s (3:1)", (surface) => {
    expect(contrast(t.scrollbar, t[surface])).toBeGreaterThanOrEqual(3);
  });

  it("draws variable-chip text (panel) legibly on each variable colour", () => {
    for (const fill of ["cyan", "magenta", "green", "red", "orange", "amber", "accentText"] as Key[]) {
      expect(contrast(t.panel, t[fill])).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("high-contrast tokens", () => {
  it("use a pure black ground with white text", () => {
    const t = COLOR_TOKENS["high-contrast"];
    expect(t.canvas).toBe("#000000");
    expect(t.text).toBe("#ffffff");
    expect(contrast(t.text, t.canvas)).toBe(21);
  });
});

describe("isColorMode", () => {
  it.each(COLOR_MODES)("accepts %s", (mode) => {
    expect(isColorMode(mode)).toBe(true);
  });

  it.each([undefined, null, "", "sepia", 1])("rejects %p", (value) => {
    expect(isColorMode(value)).toBe(false);
  });
});

describe("isColorModeSetting", () => {
  it.each(["system", ...COLOR_MODES])("accepts %s", (setting) => {
    expect(isColorModeSetting(setting)).toBe(true);
  });

  it.each([undefined, null, "", "auto", 1])("rejects %p", (value) => {
    expect(isColorModeSetting(value)).toBe(false);
  });
});

describe("resolveColorMode", () => {
  const darkOs = { dark: true, highContrast: false };
  const lightOs = { dark: false, highContrast: false };
  const contrastOs = { dark: false, highContrast: true };

  it.each(COLOR_MODES)("keeps %s whatever the OS asks for", (mode) => {
    expect(resolveColorMode(mode, darkOs)).toBe(mode);
    expect(resolveColorMode(mode, lightOs)).toBe(mode);
    expect(resolveColorMode(mode, contrastOs)).toBe(mode);
  });

  it("follows the OS's dark or light appearance for System", () => {
    expect(resolveColorMode("system", darkOs)).toBe("dark");
    expect(resolveColorMode("system", lightOs)).toBe("light");
  });

  it("picks high contrast for System when the OS asks for more contrast, dark or light", () => {
    expect(resolveColorMode("system", contrastOs)).toBe("high-contrast");
    expect(resolveColorMode("system", { dark: true, highContrast: true })).toBe("high-contrast");
  });
});

describe("resolveSavedColorMode", () => {
  const lightOs = { dark: false, highContrast: false };

  it("resolves a saved setting, System included", () => {
    expect(resolveSavedColorMode("light", { dark: true, highContrast: false })).toBe("light");
    expect(resolveSavedColorMode("system", lightOs)).toBe("light");
  });

  it.each([undefined, null, "sepia", 3])("starts dark when the saved setting is %p", (setting) => {
    expect(resolveSavedColorMode(setting, lightOs)).toBe("dark");
  });
});

describe("UI scale", () => {
  it.each(UI_SCALES)("accepts %s", (scale) => {
    expect(isUiScale(scale)).toBe(true);
  });

  it.each([undefined, "huge", 1.2])("rejects %p", (value) => {
    expect(isUiScale(value)).toBe(false);
  });

  it("orders zoom factors small < default < large with default at 1", () => {
    expect(UI_ZOOM_FACTORS.default).toBe(1);
    expect(UI_ZOOM_FACTORS.small).toBeLessThan(1);
    expect(UI_ZOOM_FACTORS.large).toBeGreaterThan(1);
  });
});

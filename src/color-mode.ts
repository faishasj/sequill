/** Shared by the MUI theme and the Electron main process (no renderer-only imports). */

export const COLOR_MODES = ["dark", "light", "high-contrast"] as const;
export type ColorMode = (typeof COLOR_MODES)[number];

export const isColorMode = (value: unknown): value is ColorMode =>
  COLOR_MODES.includes(value as ColorMode);

export const COLOR_MODE_SETTINGS = ["system", ...COLOR_MODES] as const;
export type ColorModeSetting = (typeof COLOR_MODE_SETTINGS)[number];

export const isColorModeSetting = (value: unknown): value is ColorModeSetting =>
  COLOR_MODE_SETTINGS.includes(value as ColorModeSetting);

export interface SystemAppearance {
  dark: boolean;
  highContrast: boolean;
}

export const resolveColorMode = (
  setting: ColorModeSetting,
  system: SystemAppearance,
): ColorMode => {
  if (setting !== "system") return setting;
  if (system.highContrast) return "high-contrast";
  return system.dark ? "dark" : "light";
};

/** Resolves a saved setting before the renderer has loaded user data; dark when none is saved. */
export const resolveSavedColorMode = (setting: unknown, system: SystemAppearance): ColorMode =>
  isColorModeSetting(setting) ? resolveColorMode(setting, system) : "dark";

/** All tokens must be opaque for high-contrast mode. */
export interface ColorTokens {
  canvas: string;
  panel: string;
  raised: string;
  chrome: string;
  hover: string;
  input: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textDisabled: string;
  /** Fills behind `onAccent` text: primary buttons, active panel headers. */
  accent: string;
  onAccent: string;
  /** Accent as text, icons and focus rings: ≥4.5:1 against panel. */
  accentText: string;
  /** Inverted-selection background. */
  selection: string;
  onSelection: string;
  /** Mnemonic letters, warnings, button-type variables. */
  amber: string;
  cyan: string;
  magenta: string;
  green: string;
  red: string;
  orange: string;
  edge: string;
  edgeSelected: string;
  gridDot: string;
  /** Canvas comment fills, behind `text`, and their edges (border, fold, minimap): ≥3:1 against canvas. */
  commentYellow: string;
  commentYellowEdge: string;
  commentGreen: string;
  commentGreenEdge: string;
  commentBlue: string;
  commentBlueEdge: string;
  commentPink: string;
  commentPinkEdge: string;
  /** Scrollbar thumb: ≥3:1 against every surface, as a control. */
  scrollbar: string;
}

export const COLOR_TOKENS: Record<ColorMode, ColorTokens> = {
  dark: {
    canvas: "#141414",
    panel: "#1c1c1c",
    raised: "#242424",
    chrome: "#181818",
    hover: "#2a2a2a",
    input: "#151515",
    border: "#2e2e2e",
    borderStrong: "#454545",
    text: "#e4e4e0",
    textMuted: "#9a9a94",
    textDisabled: "#6b6b66",
    accent: "#3b5bdb",
    onAccent: "#ffffff",
    accentText: "#7c94f2",
    selection: "#f5d547",
    onSelection: "#141414",
    amber: "#f5d547",
    cyan: "#4fd1d9",
    magenta: "#e06ad8",
    green: "#5fd068",
    red: "#f0645a",
    orange: "#f59e4a",
    edge: "#7a7a74",
    edgeSelected: "#f5d547",
    gridDot: "#2c2c2c",
    commentYellow: "#3a3418",
    commentYellowEdge: "#a08c30",
    commentGreen: "#1d3522",
    commentGreenEdge: "#4a8a52",
    commentBlue: "#1d2a45",
    commentBlueEdge: "#5470b8",
    commentPink: "#3f1f3b",
    commentPinkEdge: "#a05a96",
    scrollbar: "#7a7a74",
  },
  light: {
    canvas: "#f5f4f0",
    panel: "#ffffff",
    raised: "#f0eee8",
    chrome: "#faf9f6",
    hover: "#e9e7e0",
    input: "#faf9f6",
    border: "#dddad2",
    borderStrong: "#b9b5ab",
    text: "#1b1b1b",
    textMuted: "#62625c",
    textDisabled: "#a29f97",
    accent: "#2f4bc4",
    onAccent: "#ffffff",
    accentText: "#2f4bc4",
    selection: "#ffe066",
    onSelection: "#1b1b1b",
    amber: "#8a5a00",
    cyan: "#0a727a",
    magenta: "#a8279f",
    green: "#257a2c",
    red: "#b42318",
    orange: "#a14a00",
    edge: "#86827a",
    edgeSelected: "#8a5a00",
    gridDot: "#d6d3ca",
    commentYellow: "#fff2b3",
    commentYellowEdge: "#a68a1c",
    commentGreen: "#d9f2d3",
    commentGreenEdge: "#4f9a48",
    commentBlue: "#dbe6ff",
    commentBlueEdge: "#5a78cc",
    commentPink: "#fadcf1",
    commentPinkEdge: "#b8609f",
    scrollbar: "#86827a",
  },
  "high-contrast": {
    canvas: "#000000",
    panel: "#000000",
    raised: "#000000",
    chrome: "#000000",
    hover: "#2b2b2b",
    input: "#000000",
    border: "#ffffff",
    borderStrong: "#ffffff",
    text: "#ffffff",
    textMuted: "#e0e0e0",
    textDisabled: "#a0a0a0",
    accent: "#6f8cff",
    onAccent: "#000000",
    accentText: "#9fb3ff",
    selection: "#ffeb3b",
    onSelection: "#000000",
    amber: "#ffeb3b",
    cyan: "#00ffff",
    magenta: "#ff7cff",
    green: "#6bff6b",
    red: "#ff7070",
    orange: "#ffa94d",
    edge: "#ffffff",
    edgeSelected: "#ffeb3b",
    gridDot: "#3a3a3a",
    commentYellow: "#000000",
    commentYellowEdge: "#ffeb3b",
    commentGreen: "#000000",
    commentGreenEdge: "#6bff6b",
    commentBlue: "#000000",
    commentBlueEdge: "#9fb3ff",
    commentPink: "#000000",
    commentPinkEdge: "#ff7cff",
    scrollbar: "#ffffff",
  },
};

export const UI_SCALES = ["small", "default", "large"] as const;
export type UiScale = (typeof UI_SCALES)[number];

export const isUiScale = (value: unknown): value is UiScale =>
  UI_SCALES.includes(value as UiScale);

export const UI_ZOOM_FACTORS: Record<UiScale, number> = {
  small: 0.9,
  default: 1,
  large: 1.15,
};

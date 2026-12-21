import { COLOR_TOKENS, resolveSavedColorMode, type ColorMode } from "../color-mode";
import { readSystemAppearance } from "../utils/systemAppearance";

/** Where user data lives: `localStorage`, read synchronously before the first render. */
export const USER_DATA_KEY = "sequill:userData";

export const readUserDataJson = (): string | null => {
  try {
    return localStorage.getItem(USER_DATA_KEY);
  } catch {
    return null;
  }
};

export const readSavedColorMode = (): ColorMode => {
  let setting: unknown;
  try {
    setting = JSON.parse(readUserDataJson() ?? "null")?.colorMode;
  } catch {
    setting = undefined;
  }
  return resolveSavedColorMode(setting, readSystemAppearance((query) => window.matchMedia(query)));
};

export const applyPageColorMode = (mode: ColorMode) => {
  const tokens = COLOR_TOKENS[mode];
  Object.assign(document.documentElement.style, { backgroundColor: tokens.canvas, color: tokens.text });
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tokens.chrome);
};

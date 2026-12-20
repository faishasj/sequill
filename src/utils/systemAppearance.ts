import type { SystemAppearance } from "../color-mode";

type MatchMedia = (query: string) => MediaQueryList;

const DARK_QUERY = "(prefers-color-scheme: dark)";
/** macOS's Increase contrast and Windows's contrast themes. */
const CONTRAST_QUERIES = ["(prefers-contrast: more)", "(forced-colors: active)"];

export const readSystemAppearance = (matchMedia: MatchMedia): SystemAppearance => ({
  dark: matchMedia(DARK_QUERY).matches,
  highContrast: CONTRAST_QUERIES.some((query) => matchMedia(query).matches),
});

/** Calls `onChange` with the OS's appearance now and whenever it changes; returns the unsubscribe. */
export const watchSystemAppearance = (
  matchMedia: MatchMedia,
  onChange: (appearance: SystemAppearance) => void,
): (() => void) => {
  const lists = [DARK_QUERY, ...CONTRAST_QUERIES].map((query) => matchMedia(query));
  const update = () => onChange(readSystemAppearance(matchMedia));
  lists.forEach((list) => list.addEventListener("change", update));
  update();
  return () => lists.forEach((list) => list.removeEventListener("change", update));
};

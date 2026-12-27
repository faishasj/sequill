/**
 * Shortcuts are written `Mod+Shift+P`, `Alt+C` or `F5`: modifiers then one key.
 * `Mod` is ⌘ on macOS and Ctrl elsewhere.
 */
export type Shortcut = string;

export interface KeyChord {
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

const NAMED_CODES: Record<string, string> = {
  ",": "Comma",
  ".": "Period",
  "/": "Slash",
  "=": "Equal",
  "-": "Minus",
  "0": "Digit0",
  Enter: "Enter",
  Escape: "Escape",
};

/**
 * KeyboardEvent.code for a shortcut key. Matching on `code` keeps Alt/⌥ chords
 * working on macOS, where ⌥ rewrites `key` (⌥C → "ç").
 */
const codeFor = (key: string): string => {
  if (NAMED_CODES[key]) return NAMED_CODES[key];
  if (/^[A-Z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  if (/^[0-9]$/.test(key)) return `Digit${key}`;
  return key; // F1–F12 and other named keys share key and code.
};

const parse = (shortcut: Shortcut) => {
  const parts = shortcut.split("+");
  const key = parts[parts.length - 1];
  const mods = new Set(parts.slice(0, -1));
  return { key, mods };
};

export const matchesShortcut = (
  event: KeyChord,
  shortcut: Shortcut,
  mac: boolean,
): boolean => {
  const { key, mods } = parse(shortcut);
  const wantMeta = mods.has("Mod") && mac;
  const wantCtrl = mods.has("Mod") && !mac;
  return (
    event.code === codeFor(key) &&
    event.metaKey === wantMeta &&
    event.ctrlKey === wantCtrl &&
    event.shiftKey === mods.has("Shift") &&
    event.altKey === mods.has("Alt")
  );
};

const MAC_SYMBOLS: Record<string, string> = { Mod: "⌘", Shift: "⇧", Alt: "⌥" };
const PC_NAMES: Record<string, string> = { Mod: "Ctrl", Shift: "Shift", Alt: "Alt" };
const MAC_ORDER = ["Alt", "Shift", "Mod"];

/** Display form: `⌥⇧⌘P` on macOS (Apple's modifier order), `Ctrl+Shift+P` elsewhere. */
export const formatShortcut = (shortcut: Shortcut, mac: boolean): string => {
  const { key, mods } = parse(shortcut);
  const label = key === "Enter" ? "↵" : key.length === 1 ? key.toUpperCase() : key;
  if (mac) {
    return MAC_ORDER.filter((m) => mods.has(m)).map((m) => MAC_SYMBOLS[m]).join("") + label;
  }
  return [...[...mods].map((m) => PC_NAMES[m]), label].join("+");
};

export const isMacPlatform = (platform: string): boolean => /mac/i.test(platform);

/** Whether a click holds `Mod`: ⌘ on macOS, where Ctrl-click is a right-click, and Ctrl elsewhere. */
export const isModClick = (
  event: Pick<KeyChord, "metaKey" | "ctrlKey">,
  mac: boolean,
): boolean => (mac ? event.metaKey : event.ctrlKey);

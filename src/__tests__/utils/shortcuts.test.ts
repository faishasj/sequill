import { formatShortcut, isMacPlatform, isModClick, KeyChord, matchesShortcut } from "@utils";

const chord = (code: string, mods: Partial<Omit<KeyChord, "code">> = {}): KeyChord => ({
  code,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...mods,
});

describe("matchesShortcut", () => {
  describe("on macOS", () => {
    it("maps Mod to ⌘", () => {
      expect(matchesShortcut(chord("KeyR", { metaKey: true }), "Mod+R", true)).toBe(true);
      expect(matchesShortcut(chord("KeyR", { ctrlKey: true }), "Mod+R", true)).toBe(false);
    });

    it("matches ⌥ chords by physical key, whatever character ⌥ produces", () => {
      expect(matchesShortcut(chord("KeyC", { altKey: true }), "Alt+C", true)).toBe(true);
    });
  });

  describe("elsewhere", () => {
    it("maps Mod to Ctrl", () => {
      expect(matchesShortcut(chord("KeyR", { ctrlKey: true }), "Mod+R", false)).toBe(true);
      expect(matchesShortcut(chord("KeyR", { metaKey: true }), "Mod+R", false)).toBe(false);
    });
  });

  it("requires modifiers to match exactly", () => {
    expect(matchesShortcut(chord("KeyP", { metaKey: true }), "Mod+Shift+P", true)).toBe(false);
    expect(matchesShortcut(chord("KeyK", { metaKey: true, shiftKey: true }), "Mod+K", true)).toBe(false);
    expect(matchesShortcut(chord("KeyP", { metaKey: true, shiftKey: true }), "Mod+Shift+P", true)).toBe(true);
  });

  it("matches bare function keys and rejects them with modifiers", () => {
    expect(matchesShortcut(chord("F5"), "F5", true)).toBe(true);
    expect(matchesShortcut(chord("F5", { shiftKey: true }), "F5", true)).toBe(false);
  });

  it("matches punctuation and digits by code", () => {
    expect(matchesShortcut(chord("Comma", { metaKey: true }), "Mod+,", true)).toBe(true);
    expect(matchesShortcut(chord("Digit0", { metaKey: true }), "Mod+0", true)).toBe(true);
    expect(matchesShortcut(chord("Equal", { metaKey: true }), "Mod+=", true)).toBe(true);
    expect(matchesShortcut(chord("Minus", { ctrlKey: true }), "Mod+-", false)).toBe(true);
  });

  it("does not match a different key", () => {
    expect(matchesShortcut(chord("KeyE", { metaKey: true }), "Mod+R", true)).toBe(false);
  });
});

describe("formatShortcut", () => {
  it("uses symbols in Apple's modifier order on macOS", () => {
    expect(formatShortcut("Mod+Shift+P", true)).toBe("⇧⌘P");
    expect(formatShortcut("Mod+Alt+N", true)).toBe("⌥⌘N");
    expect(formatShortcut("Mod+Enter", true)).toBe("⌘↵");
    expect(formatShortcut("Alt+c", true)).toBe("⌥C");
  });

  it("spells modifiers out elsewhere", () => {
    expect(formatShortcut("Mod+Shift+P", false)).toBe("Ctrl+Shift+P");
  });

  it("leaves function keys as named", () => {
    expect(formatShortcut("F5", true)).toBe("F5");
    expect(formatShortcut("F5", false)).toBe("F5");
  });
});

describe("isMacPlatform", () => {
  it.each([
    ["MacIntel", true],
    ["Win32", false],
    ["Linux x86_64", false],
  ])("%s → %p", (platform, expected) => {
    expect(isMacPlatform(platform)).toBe(expected);
  });
});

describe("isModClick", () => {
  const click = (mods: { metaKey?: boolean; ctrlKey?: boolean }) => ({
    metaKey: false,
    ctrlKey: false,
    ...mods,
  });

  it("is ⌘ on macOS", () => {
    expect(isModClick(click({ metaKey: true }), true)).toBe(true);
  });

  it("ignores Ctrl on macOS, where Ctrl-click is a right-click", () => {
    expect(isModClick(click({ ctrlKey: true }), true)).toBe(false);
  });

  it("is Ctrl elsewhere", () => {
    expect(isModClick(click({ ctrlKey: true }), false)).toBe(true);
    expect(isModClick(click({ metaKey: true }), false)).toBe(false);
  });

  it("is false for a plain click", () => {
    expect(isModClick(click({}), true)).toBe(false);
    expect(isModClick(click({}), false)).toBe(false);
  });
});

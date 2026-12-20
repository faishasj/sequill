import { KeyChord } from "@utils";
import { findCommand } from "../../../features/commands/use-command-shortcuts";
import { Command } from "../../../features/commands/use-commands";

const command = (id: string, shortcut: string, extra: Partial<Command> = {}) =>
  ({ id, label: id, group: "Test", shortcuts: [shortcut], enabled: true, run: jest.fn(), ...extra }) as unknown as Command;

const chord = (code: string, mods: Partial<KeyChord> = {}): KeyChord => ({
  code,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  ...mods,
});

describe("findCommand", () => {
  const palette = command("palette", "Mod+K", { allowInInput: true, fromRunFrame: true });
  const mnemonic = command("mnemonic", "Alt+C");
  const disabled = command("disabled", "F5", { enabled: false });
  const native = command("native", "Mod+Z", { native: true });
  const duplicate = command("duplicate", "Mod+D");
  const commands = [palette, mnemonic, disabled, native, duplicate];

  it("matches a chord by code and modifiers, Mod as ⌘ on macOS and Ctrl elsewhere", () => {
    expect(findCommand(commands, chord("KeyK", { metaKey: true }), false, true)).toBe(palette);
    expect(findCommand(commands, chord("KeyK", { ctrlKey: true }), false, false)).toBe(palette);
    expect(findCommand(commands, chord("KeyK", { ctrlKey: true }), false, true)).toBeUndefined();
  });

  it("skips commands without allowInInput when the chord was typed into a field", () => {
    expect(findCommand(commands, chord("KeyC", { altKey: true }), false, true)).toBe(mnemonic);
    expect(findCommand(commands, chord("KeyC", { altKey: true }), true, true)).toBeUndefined();
    expect(findCommand(commands, chord("KeyK", { metaKey: true }), true, true)).toBe(palette);
  });

  it("skips disabled and native commands", () => {
    expect(findCommand(commands, chord("F5"), false, true)).toBeUndefined();
    expect(findCommand(commands, chord("KeyZ", { metaKey: true }), false, true)).toBeUndefined();
  });

  it("runs only fromRunFrame commands for a key the Run frame reported", () => {
    expect(findCommand(commands, chord("KeyD", { metaKey: true }), false, true)).toBe(duplicate);
    expect(findCommand(commands, chord("KeyD", { metaKey: true }), false, true, true)).toBeUndefined();
    expect(findCommand(commands, chord("KeyK", { metaKey: true }), false, true, true)).toBe(palette);
  });
});

import * as fs from "fs";
import { getAppMenu, getAppMenuActions } from "../../../app-menu";
import * as path from "path";
import {
  COMMAND_SPECS,
  CommandId,
  CommandSpec,
  mnemonicOf,
} from "../../../features/commands/command-specs";

const specs = Object.entries(COMMAND_SPECS) as [CommandId, CommandSpec][];

/** The native menu's accelerators, in the registry's notation, on macOS and elsewhere. */
const menuAccelerators = (): string[] =>
  (["mac", "desktop"] as const).flatMap((platform) =>
    getAppMenuActions(getAppMenu(platform)).flatMap((item) => (item.shortcut ? [item.shortcut] : [])),
  );

/** Slate hotkeys (`"mod+b"` → `Mod+B`) bound by the story text editor. */
const textEditorHotkeys = (): string[] => {
  const editor = fs.readFileSync(
    path.join(__dirname, "../../../features/story-editor/components/text-editor/text-editor.component.tsx"),
    "utf-8",
  );
  return [...editor.matchAll(/"mod\+(.)":/g)].map(([, key]) => `Mod+${key.toUpperCase()}`);
};

describe("COMMAND_SPECS", () => {
  it("gives every shortcut to exactly one command", () => {
    const owners = new Map<string, CommandId[]>();
    for (const [id, spec] of specs) {
      for (const shortcut of spec.shortcuts ?? []) {
        const key = shortcut.toLowerCase();
        owners.set(key, [...(owners.get(key) ?? []), id]);
      }
    }
    const clashes = [...owners].filter(([, ids]) => ids.length > 1);
    expect(clashes).toEqual([]);
  });

  it("declares every native menu accelerator, and only those, as native", () => {
    const accelerators = new Set(menuAccelerators().map((a) => a.toLowerCase()));
    for (const [id, spec] of specs) {
      for (const shortcut of spec.shortcuts ?? []) {
        expect({ id, shortcut, native: accelerators.has(shortcut.toLowerCase()) }).toEqual({
          id,
          shortcut,
          native: !!spec.native,
        });
      }
    }
  });

  it("lets the Run frame's keys run only commands that change the view", () => {
    const fromRun = specs.filter(([, spec]) => spec.fromRunFrame).map(([id]) => id);
    expect(fromRun).toEqual(
      expect.arrayContaining(["palette.open", "run.start", "panel.toggle", "sidebar.toggle", "graph.fit"]),
    );
    for (const id of ["view.export", "file.save", "file.saveAs", "edit.selectAll", "node.add", "edit.duplicate", "arrange.alignLeft"]) {
      expect(fromRun).not.toContain(id);
    }
    expect(specs.filter(([, spec]) => spec.fromRunFrame && spec.native)).toEqual([]);
  });

  it("never lets a shortcut that fires while typing steal a text-editor hotkey", () => {
    const hotkeys = textEditorHotkeys();
    expect(hotkeys).toContain("Mod+B");
    for (const [id, spec] of specs) {
      if (!spec.allowInInput) continue;
      for (const shortcut of spec.shortcuts ?? []) {
        expect({ id, shortcut, stealsEditorHotkey: hotkeys.includes(shortcut) }).toEqual({
          id,
          shortcut,
          stealsEditorHotkey: false,
        });
      }
    }
  });

  it("keeps Alt mnemonics quiet in text fields, where ⌥ types characters", () => {
    for (const [id, spec] of specs) {
      if (spec.shortcuts?.some((s) => s.startsWith("Alt+"))) {
        expect({ id, allowInInput: !!spec.allowInInput }).toEqual({ id, allowInInput: false });
      }
    }
  });

  it("writes shortcuts as modifiers then a single key", () => {
    for (const [, spec] of specs) {
      for (const shortcut of spec.shortcuts ?? []) {
        expect(shortcut).toMatch(/^((Mod|Shift|Alt)\+)*([A-Z0-9,./=-]|F\d{1,2})$/);
      }
    }
  });

  it("has a hint label only on commands with a shortcut", () => {
    for (const [, spec] of specs) {
      if (spec.hint) expect(spec.shortcuts?.length).toBeGreaterThan(0);
    }
  });
});

describe("mnemonicOf", () => {
  it("reads the letter from a command's Alt shortcut", () => {
    expect(mnemonicOf("inspector.content")).toBe("C");
    expect(mnemonicOf("panel.problems")).toBe("O");
  });

  it("returns undefined for commands without an Alt shortcut", () => {
    expect(mnemonicOf("run.start")).toBeUndefined();
  });

  it("picks a letter that appears in the tab label it highlights", () => {
    const tabs: [CommandId, string][] = [
      ["inspector.content", "Content"],
      ["inspector.paths", "Paths"],
      ["inspector.actions", "Actions"],
      ["panel.run", "Run"],
      ["panel.problems", "Problems"],
    ];
    for (const [id, label] of tabs) {
      expect(label.toLowerCase()).toContain(mnemonicOf(id)?.toLowerCase());
    }
  });
});

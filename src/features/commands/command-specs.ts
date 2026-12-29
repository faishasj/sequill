import { MessageKey, t } from "@i18n";
import { Shortcut } from "@utils";
import { IS_WEB } from "../../platform";

/** Palette groups, in the order the palette lists them; each names `commands.groups.<group>`. */
type CommandGroup = "General" | "Run" | "View" | "File" | "Node" | "Edit" | "Arrange" | "Preferences";

export interface CommandSpec {
  label: string;
  group: string;
  /** First entry is the one displayed; the rest are aliases (F-keys). */
  shortcuts?: Shortcut[];
  /** Dispatched by the application menu; the command handler only displays the shortcut. */
  native?: boolean;
  /** Only for shortcuts not bound by text editors (checked by command-specs.test.ts). */
  allowInInput?: boolean;
  /** Also runs for a key the Run frame reports. Story scripts can forge those, so only view changes. */
  fromRunFrame?: boolean;
  hint?: string;
}

interface RawCommandSpec extends Omit<CommandSpec, "label" | "group" | "hint"> {
  group: CommandGroup;
  hint?: true;
}

/** Shortcuts must be unique and avoid native menu accelerators. `Alt+<letter>` supplies tab mnemonics. */
const RAW_SPECS = {
  "palette.open": {
    group: "General",
    shortcuts: ["Mod+K", "Mod+Shift+P", "F1"],
    allowInInput: true,
    fromRunFrame: true,
    hint: true,
  },
  "run.start": {
    group: "Run",
    shortcuts: ["Mod+R", "F5"],
    allowInInput: true,
    fromRunFrame: true,
    hint: true,
  },
  "run.restart": { group: "Run" },
  "run.popOut": { group: "Run" },
  "run.dock": { group: "Run" },

  "panel.toggle": {
    group: "View",
    shortcuts: ["Mod+J"],
    allowInInput: true,
    fromRunFrame: true,
    hint: true,
  },
  "panel.run": { group: "View", shortcuts: ["Alt+R"], fromRunFrame: true },
  "panel.problems": { group: "View", shortcuts: ["Alt+O"], fromRunFrame: true },
  "sidebar.toggle": { group: "View", shortcuts: ["Mod+B"], fromRunFrame: true },
  "view.explorer": {
    group: "View",
    shortcuts: ["Mod+Shift+E"],
    allowInInput: true,
    fromRunFrame: true,
  },
  "view.assets": { group: "View" },
  "view.settings": { group: "View" },
  "view.export": {
    group: "File",
    shortcuts: ["Mod+E", "F9"],
    allowInInput: true,
  },

  "inspector.content": { group: "Node", shortcuts: ["Alt+C"] },
  "inspector.paths": { group: "Node", shortcuts: ["Alt+P"] },
  "inspector.actions": { group: "Node", shortcuts: ["Alt+A"] },
  "inspector.properties": { group: "Node", shortcuts: ["Alt+E"] },
  "node.add": { group: "Node", shortcuts: ["Mod+Alt+N"], allowInInput: true },
  "node.addFork": {
    group: "Node",
    shortcuts: ["Mod+Alt+F"],
    allowInInput: true,
  },
  "node.moveToPortal": { group: "Node" },
  "comment.add": {
    group: "Node",
    shortcuts: ["Mod+Alt+C"],
    allowInInput: true,
  },
  "comment.toggleHidden": { group: "View" },
  "edit.selectAll": { group: "Edit", shortcuts: ["Mod+A"] },
  "edit.duplicate": { group: "Edit", shortcuts: ["Mod+D"] },
  "arrange.alignLeft": { group: "Arrange" },
  "arrange.alignCentre": { group: "Arrange" },
  "arrange.alignRight": { group: "Arrange" },
  "arrange.alignTop": { group: "Arrange" },
  "arrange.alignMiddle": { group: "Arrange" },
  "arrange.alignBottom": { group: "Arrange" },
  "arrange.distributeHorizontal": { group: "Arrange" },
  "arrange.distributeVertical": { group: "Arrange" },
  "arrange.autoLayout": { group: "Arrange", shortcuts: ["Mod+Shift+L"] },
  "graph.zoomIn": { group: "Node", shortcuts: ["Mod+="], allowInInput: true, fromRunFrame: true },
  "graph.zoomOut": { group: "Node", shortcuts: ["Mod+-"], allowInInput: true, fromRunFrame: true },
  "graph.fit": { group: "Node", shortcuts: ["Mod+0"], allowInInput: true, fromRunFrame: true },
  "graph.mainGraph": { group: "Node" },

  // Browsers keep ⌘N, so the web version's New has no shortcut.
  "file.new": { group: "File", shortcuts: IS_WEB ? undefined : ["Mod+N"], native: true },
  "file.open": { group: "File", shortcuts: ["Mod+O"], native: true },
  "file.save": {
    group: "File",
    shortcuts: ["Mod+S"],
    native: true,
    hint: true,
  },
  "file.saveAs": { group: "File", shortcuts: ["Mod+Shift+S"], native: true },
  "file.download": { group: "File" },
  "edit.undo": { group: "Edit", shortcuts: ["Mod+Z"], native: true },
  "edit.redo": { group: "Edit", shortcuts: ["Mod+Shift+Z"], native: true },

  "app.settings": { group: "Preferences", shortcuts: ["Mod+,"], native: true },
  "appearance.system": { group: "Preferences" },
  "appearance.dark": { group: "Preferences" },
  "appearance.light": { group: "Preferences" },
  "appearance.contrast": { group: "Preferences" },
  "dev.pseudoLocale": { group: "Preferences" },
} satisfies Record<string, RawCommandSpec>;

export type CommandId = keyof typeof RAW_SPECS;

export const COMMAND_SPECS = Object.fromEntries(
  (Object.entries(RAW_SPECS) as [CommandId, RawCommandSpec][]).map(([id, raw]) => {
    const { group, hint, ...spec } = raw;
    const command = { ...spec } as CommandSpec;
    Object.defineProperties(command, {
      label: { enumerable: true, get: () => t(`commands.labels.${id}` as MessageKey) },
      group: { enumerable: true, get: () => t(`commands.groups.${group}` as MessageKey) },
      ...(hint && { hint: { enumerable: true, get: () => t(`commands.hints.${id}` as MessageKey) } }),
    });
    return [id, command];
  }),
) as Record<CommandId, CommandSpec>;

export const commandSpec = (id: CommandId): CommandSpec => COMMAND_SPECS[id];

export const mnemonicOf = (id: CommandId): string | undefined =>
  commandSpec(id)
    .shortcuts?.find((s) => /^Alt\+[A-Z]$/i.test(s))
    ?.slice(-1);

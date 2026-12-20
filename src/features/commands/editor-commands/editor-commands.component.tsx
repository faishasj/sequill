import React from "react";
import { CommandPalette } from "../command-palette/command-palette.component";
import { FileHandlers, useCommands } from "../use-commands";
import { useCommandShortcuts } from "../use-command-shortcuts";

/** Binds editor shortcuts and hosts the palette. Must render inside the canvas's ReactFlowProvider. */
export const EditorCommands: React.FC<{ files: FileHandlers }> = ({ files }) => {
  const commands = useCommands(files);
  useCommandShortcuts(commands);
  return <CommandPalette commands={commands} />;
};

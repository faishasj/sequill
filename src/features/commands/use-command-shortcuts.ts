import { useEffect } from "react";
import { isEditableTarget, isMacPlatform, KeyChord, matchesShortcut } from "@utils";
import { Command } from "./use-commands";

let activeHandler: ((chord: KeyChord, editable: boolean, fromRun: boolean) => boolean) | null = null;

/** Skip native commands, input-disallowed commands in editable fields, and from Run all but `fromRunFrame` ones. */
export const findCommand = (commands: Command[], chord: KeyChord, editable: boolean, mac: boolean, fromRun = false) =>
  commands.find(
    (c) =>
      c.enabled &&
      !c.native &&
      (!editable || c.allowInInput) &&
      (!fromRun || c.fromRunFrame) &&
      c.shortcuts?.some((s) => matchesShortcut(chord, s, mac)),
  );

/** Run frame scripts can forge key events; route only `fromRunFrame` commands. */
export const routeCommandKey = (chord: KeyChord, editable: boolean) => !!activeHandler?.(chord, editable, true);

export const useCommandShortcuts = (commands: Command[]) => {
  useEffect(() => {
    const mac = isMacPlatform(navigator.platform);

    const run = (chord: KeyChord, editable: boolean, fromRun = false): boolean => {
      const command = findCommand(commands, chord, editable, mac, fromRun);
      command?.run();
      return !!command;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (run(e, isEditableTarget(e.target))) e.preventDefault();
    };

    activeHandler = run;
    window.addEventListener("keydown", onKeyDown);
    return () => {
      if (activeHandler === run) activeHandler = null;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [commands]);
};

import { StateCreator } from "zustand";
import type { StoryPart } from "@utils";

export interface Command {
  name: string;
  execute: () => void;
  undo: () => void;
  mergeKey?: unknown;
  /** The part of the story it belongs to, when the nodes it changes suggest otherwise. */
  part?: StoryPart;
}

export interface HistorySlice {
  _undoStack: Command[];
  _redoStack: Command[];
  _batchBuffer: Command[] | null;
  _batchName: string | null;
  executeCommand: (command: Command) => void;
  /** Drops the last undo step if it has this key, once its edits cancel out. */
  dropMerged: (mergeKey: unknown) => void;
  beginBatch: (name: string) => void;
  commitBatch: () => void;
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;
}

export const createHistorySlice: StateCreator<HistorySlice> = (
  set,
  get
): HistorySlice => ({
  _undoStack: [],
  _redoStack: [],
  _batchBuffer: null,
  _batchName: null,

  executeCommand: (command) => {
    command.execute();
    const { _batchBuffer, _undoStack } = get();
    if (_batchBuffer !== null) {
      set((state) => ({ _batchBuffer: [...state._batchBuffer, command] }));
      return;
    }
    const last = _undoStack[_undoStack.length - 1];
    const merges = command.mergeKey !== undefined && last?.mergeKey === command.mergeKey;
    set((state) => ({
      _undoStack: merges
        ? [...state._undoStack.slice(0, -1), { ...command, undo: last.undo }]
        : [...state._undoStack, command],
      _redoStack: [],
    }));
    window.menuAPI.updateUndoLabel(command.name);
    window.menuAPI.updateRedoLabel("");
  },

  dropMerged: (mergeKey) => {
    const { _undoStack } = get();
    if (_undoStack[_undoStack.length - 1]?.mergeKey !== mergeKey) return;
    set(() => ({ _undoStack: _undoStack.slice(0, -1) }));
    window.menuAPI.updateUndoLabel(_undoStack[_undoStack.length - 2]?.name ?? "");
  },

  beginBatch: (name) => {
    if (get()._batchBuffer !== null) return;
    set(() => ({ _batchBuffer: [], _batchName: name }));
  },

  commitBatch: () => {
    const { _batchBuffer, _batchName } = get();
    set(() => ({ _batchBuffer: null, _batchName: null }));
    if (!_batchBuffer || _batchBuffer.length === 0) return;
    const batchCommand: Command = {
      name: _batchName,
      execute: () => _batchBuffer.forEach((c) => c.execute()),
      undo: () => [..._batchBuffer].reverse().forEach((c) => c.undo()),
    };
    set((state) => ({
      _undoStack: [...state._undoStack, batchCommand],
      _redoStack: [],
    }));
    window.menuAPI.updateUndoLabel(_batchName);
    window.menuAPI.updateRedoLabel("");
  },

  undo: () => {
    const { _undoStack, _redoStack } = get();
    if (_undoStack.length === 0) return;

    const command = _undoStack.pop();
    command.undo();

    set(() => ({
      _undoStack,
      _redoStack: [..._redoStack, command],
    }));

    window.menuAPI.updateUndoLabel(
      _undoStack[_undoStack.length - 1]?.name ?? ""
    );
    window.menuAPI.updateRedoLabel(command.name);
  },

  redo: () => {
    const { _redoStack, _undoStack } = get();
    if (_redoStack.length === 0) return;

    const command = _redoStack.pop();
    command.execute();

    set(() => ({
      _undoStack: [..._undoStack, command],
      _redoStack,
    }));

    window.menuAPI.updateUndoLabel(command.name);
    window.menuAPI.updateRedoLabel(
      _redoStack[_redoStack.length - 1]?.name ?? ""
    );
  },

  clearHistory: () => {
    set(() => ({
      _undoStack: [],
      _redoStack: [],
    }));
  },
});

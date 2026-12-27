import { create } from "zustand";
import { createHistorySlice, HistorySlice, Command } from "../../store/slices/history-slice";

const makeStore = () =>
  create<HistorySlice>()((...a) => createHistorySlice(...a));

const makeCommand = (name = "test"): Command & { execCount: number; undoCount: number } => {
  const cmd = {
    name,
    execCount: 0,
    undoCount: 0,
    execute() {
      cmd.execCount++;
    },
    undo() {
      cmd.undoCount++;
    },
  };
  return cmd;
};

describe("executeCommand", () => {
  it("merges consecutive commands with the same key into one undo step", () => {
    const store = makeStore();
    const first = { ...makeCommand("edit"), mergeKey: "k" };
    const second = { ...makeCommand("edit"), mergeKey: "k" };
    store.getState().executeCommand(first);
    store.getState().executeCommand(second);
    expect(store.getState()._undoStack).toHaveLength(1);
    expect(store.getState()._undoStack[0].undo).toBe(first.undo);
    expect(store.getState()._undoStack[0].execute).toBe(second.execute);
  });

  it("keeps commands with different or no keys apart", () => {
    const store = makeStore();
    store.getState().executeCommand({ ...makeCommand(), mergeKey: "a" });
    store.getState().executeCommand({ ...makeCommand(), mergeKey: "b" });
    store.getState().executeCommand(makeCommand());
    store.getState().executeCommand(makeCommand());
    expect(store.getState()._undoStack).toHaveLength(4);
  });

  it("doesn't merge with a command separated by another", () => {
    const store = makeStore();
    store.getState().executeCommand({ ...makeCommand(), mergeKey: "k" });
    store.getState().executeCommand(makeCommand("move"));
    store.getState().executeCommand({ ...makeCommand(), mergeKey: "k" });
    expect(store.getState()._undoStack).toHaveLength(3);
  });

  it("drops the last undo step only when it has the key", () => {
    const store = makeStore();
    store.getState().executeCommand(makeCommand("move"));
    store.getState().executeCommand({ ...makeCommand("edit"), mergeKey: "k" });
    store.getState().dropMerged("other");
    expect(store.getState()._undoStack.map((c) => c.name)).toEqual(["move", "edit"]);
    store.getState().dropMerged("k");
    store.getState().dropMerged("k");
    expect(store.getState()._undoStack.map((c) => c.name)).toEqual(["move"]);
  });

  it("calls execute() on the command", () => {
    const store = makeStore();
    const cmd = makeCommand();
    store.getState().executeCommand(cmd);
    expect(cmd.execCount).toBe(1);
  });

  it("pushes the command onto the undo stack", () => {
    const store = makeStore();
    const cmd = makeCommand();
    store.getState().executeCommand(cmd);
    expect(store.getState()._undoStack).toHaveLength(1);
    expect(store.getState()._undoStack[0]).toBe(cmd);
  });

  it("clears the redo stack", () => {
    const store = makeStore();
    const cmd1 = makeCommand("cmd1");
    const cmd2 = makeCommand("cmd2");
    store.getState().executeCommand(cmd1);
    store.getState().undo();
    expect(store.getState()._redoStack).toHaveLength(1);
    store.getState().executeCommand(cmd2);
    expect(store.getState()._redoStack).toHaveLength(0);
  });

  it("accumulates multiple commands in order", () => {
    const store = makeStore();
    const a = makeCommand("a");
    const b = makeCommand("b");
    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    expect(store.getState()._undoStack).toHaveLength(2);
    expect(store.getState()._undoStack[0]).toBe(a);
    expect(store.getState()._undoStack[1]).toBe(b);
  });
});

describe("undo", () => {
  it("does nothing when the undo stack is empty", () => {
    const store = makeStore();
    expect(() => store.getState().undo()).not.toThrow();
    expect(store.getState()._undoStack).toHaveLength(0);
    expect(store.getState()._redoStack).toHaveLength(0);
  });

  it("calls undo() on the most recent command", () => {
    const store = makeStore();
    const cmd = makeCommand();
    store.getState().executeCommand(cmd);
    store.getState().undo();
    expect(cmd.undoCount).toBe(1);
  });

  it("removes the command from the undo stack", () => {
    const store = makeStore();
    const cmd = makeCommand();
    store.getState().executeCommand(cmd);
    store.getState().undo();
    expect(store.getState()._undoStack).toHaveLength(0);
  });

  it("moves the command to the redo stack", () => {
    const store = makeStore();
    const cmd = makeCommand();
    store.getState().executeCommand(cmd);
    store.getState().undo();
    expect(store.getState()._redoStack).toHaveLength(1);
    expect(store.getState()._redoStack[0]).toBe(cmd);
  });

  it("undoes in reverse order (LIFO)", () => {
    const store = makeStore();
    const a = makeCommand("a");
    const b = makeCommand("b");
    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    store.getState().undo();
    expect(store.getState()._redoStack[0]).toBe(b);
    store.getState().undo();
    expect(store.getState()._redoStack[1]).toBe(a);
  });
});

describe("redo", () => {
  it("does nothing when the redo stack is empty", () => {
    const store = makeStore();
    expect(() => store.getState().redo()).not.toThrow();
  });

  it("re-executes the most recent undone command", () => {
    const store = makeStore();
    const cmd = makeCommand();
    store.getState().executeCommand(cmd);
    store.getState().undo();
    store.getState().redo();
    expect(cmd.execCount).toBe(2);
  });

  it("moves the command back to the undo stack", () => {
    const store = makeStore();
    const cmd = makeCommand();
    store.getState().executeCommand(cmd);
    store.getState().undo();
    store.getState().redo();
    expect(store.getState()._undoStack).toHaveLength(1);
    expect(store.getState()._redoStack).toHaveLength(0);
  });
});

describe("clearHistory", () => {
  it("resets both stacks to empty arrays", () => {
    const store = makeStore();
    const a = makeCommand("a");
    const b = makeCommand("b");
    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    store.getState().undo();
    store.getState().clearHistory();
    expect(store.getState()._undoStack).toHaveLength(0);
    expect(store.getState()._redoStack).toHaveLength(0);
  });
});

describe("batch", () => {
  it("beginBatch + commitBatch with no commands produces no undo entry", () => {
    const store = makeStore();
    store.getState().beginBatch("empty");
    store.getState().commitBatch();
    expect(store.getState()._undoStack).toHaveLength(0);
  });

  it("commands inside a batch do not individually appear on the undo stack", () => {
    const store = makeStore();
    const a = makeCommand("a");
    const b = makeCommand("b");
    store.getState().beginBatch("my batch");
    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    expect(store.getState()._undoStack).toHaveLength(0);
  });

  it("commitBatch produces exactly one undo entry", () => {
    const store = makeStore();
    const a = makeCommand("a");
    const b = makeCommand("b");
    store.getState().beginBatch("my batch");
    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    store.getState().commitBatch();
    expect(store.getState()._undoStack).toHaveLength(1);
    expect(store.getState()._undoStack[0].name).toBe("my batch");
  });

  it("commands inside a batch are still executed immediately", () => {
    const store = makeStore();
    const a = makeCommand("a");
    const b = makeCommand("b");
    store.getState().beginBatch("my batch");
    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    expect(a.execCount).toBe(1);
    expect(b.execCount).toBe(1);
    store.getState().commitBatch();
  });

  it("undo after a committed batch calls sub-commands undo in reverse order", () => {
    const store = makeStore();
    const order: string[] = [];
    const a = { name: "a", execute: (): void => undefined, undo: () => order.push("undo-a") };
    const b = { name: "b", execute: (): void => undefined, undo: () => order.push("undo-b") };
    store.getState().beginBatch("my batch");
    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    store.getState().commitBatch();
    store.getState().undo();
    expect(order).toEqual(["undo-b", "undo-a"]);
  });

  it("redo after undoing a batch calls sub-commands execute in forward order", () => {
    const store = makeStore();
    const order: string[] = [];
    const a = { name: "a", execute: () => order.push("exec-a"), undo: (): void => undefined };
    const b = { name: "b", execute: () => order.push("exec-b"), undo: (): void => undefined };
    store.getState().beginBatch("my batch");
    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    store.getState().commitBatch();
    store.getState().undo();
    order.length = 0;
    store.getState().redo();
    expect(order).toEqual(["exec-a", "exec-b"]);
  });

  it("nested beginBatch is a no-op (first caller wins)", () => {
    const store = makeStore();
    const a = makeCommand("a");
    store.getState().beginBatch("outer");
    store.getState().beginBatch("inner");
    store.getState().executeCommand(a);
    store.getState().commitBatch();
    expect(store.getState()._undoStack).toHaveLength(1);
    expect(store.getState()._undoStack[0].name).toBe("outer");
  });

  it("commitBatch with no prior beginBatch is a safe no-op", () => {
    const store = makeStore();
    expect(() => store.getState().commitBatch()).not.toThrow();
    expect(store.getState()._undoStack).toHaveLength(0);
  });
});

describe("multi-step undo/redo sequence", () => {
  it("execute 3 → undo 2 → redo 1 results in correct stack state", () => {
    const store = makeStore();
    const a = makeCommand("a");
    const b = makeCommand("b");
    const c = makeCommand("c");

    store.getState().executeCommand(a);
    store.getState().executeCommand(b);
    store.getState().executeCommand(c);

    store.getState().undo();
    store.getState().undo();

    expect(store.getState()._undoStack).toHaveLength(1);
    expect(store.getState()._undoStack[0]).toBe(a);
    expect(store.getState()._redoStack).toHaveLength(2);

    store.getState().redo();

    expect(store.getState()._undoStack).toHaveLength(2);
    expect(store.getState()._redoStack).toHaveLength(1);
    expect(store.getState()._redoStack[0]).toBe(c);
  });
});

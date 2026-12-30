import { create } from "zustand";
import {
  createHistorySlice,
  HistorySlice,
} from "../../store/slices/history-slice";
import { createStorySlice, StorySlice } from "../../store/slices/story-slice";
import {
  createUserDataSlice,
  UserDataSlice,
} from "../../store/slices/user-data-slice";
import {
  newNode,
  newForkNode,
  newPath,
  createVariable,
  Portal,
  Sound,
  PATH_TYPE,
  VARIABLE_TYPE,
  ACTION,
  ActionGroup,
  Condition,
  COMPARATOR,
  CONNECTIVE,
  COMMENT_COLOR,
  newComment,
} from "@models";
import { selectHasUnsavedChanges } from "../../features/story-editor/store/selectors";
import { RootState } from "@store";
import { blocksNode, image, node, paragraph, picture, story } from "../fixtures/storyBuilder";

const makePortal = (): Portal => ({ id: crypto.randomUUID(), name: "Test Portal" });

type TestStore = HistorySlice & StorySlice & UserDataSlice;

const makeStore = () =>
  create<TestStore>()((...a) => ({
    ...createUserDataSlice(...a),
    ...createHistorySlice(...a),
    ...createStorySlice(...a),
  }));

describe("nodes", () => {
  it("addNode adds a node to the story", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    expect(
      store.getState().story.nodes.find((n) => n.id === node.id),
    ).toBeDefined();
  });

  it("addNode is undoable", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().undo();
    expect(
      store.getState().story.nodes.find((n) => n.id === node.id),
    ).toBeUndefined();
  });

  it("deleteNode removes a node from the story", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().deleteNode(node.id);
    expect(
      store.getState().story.nodes.find((n) => n.id === node.id),
    ).toBeUndefined();
  });

  it("deleteNode is undoable", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().deleteNode(node.id);
    store.getState().undo();
    expect(
      store.getState().story.nodes.find((n) => n.id === node.id),
    ).toBeDefined();
  });

  it("updateNode changes node data", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().updateNode(node.id, {
      data: { ...node.data, pathType: PATH_TYPE.BUTTON },
    });
    const updated = store.getState().story.nodes.find((n) => n.id === node.id);
    expect(updated?.data.pathType).toBe(PATH_TYPE.BUTTON);
  });

  it("updateNode is undoable", () => {
    const store = makeStore();
    const node = newNode(PATH_TYPE.TEXT);
    store.getState().addNode(node);
    store.getState().updateNode(node.id, {
      data: { ...node.data, pathType: PATH_TYPE.BUTTON },
    });
    store.getState().undo();
    const restored = store.getState().story.nodes.find((n) => n.id === node.id);
    expect(restored?.data.pathType).toBe(PATH_TYPE.TEXT);
  });

  it("updateNode sets isForkNode on a node", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().updateNode(node.id, {
      data: { ...node.data, isForkNode: true },
    });
    const updated = store.getState().story.nodes.find((n) => n.id === node.id);
    expect(updated?.data.isForkNode).toBe(true);
  });

  it("updateNode isForkNode is undoable", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().updateNode(node.id, {
      data: { ...node.data, isForkNode: true },
    });
    store.getState().undo();
    const restored = store.getState().story.nodes.find((n) => n.id === node.id);
    expect(restored?.data.isForkNode).toBeUndefined();
  });

  it("updateNode reorders onEnter action groups", () => {
    const store = makeStore();
    const node = newNode();
    const groupA: ActionGroup = {
      id: crypto.randomUUID(),
      actions: [{ variable: "v1", action: ACTION.SET, value: "a" }],
    };
    const groupB: ActionGroup = {
      id: crypto.randomUUID(),
      actions: [{ variable: "v2", action: ACTION.SET, value: "b" }],
    };
    store.getState().addNode(node);
    store.getState().updateNode(node.id, {
      data: { ...node.data, onEnter: [groupA, groupB] },
    });
    store.getState().updateNode(node.id, {
      data: { ...node.data, onEnter: [groupB, groupA] },
    });
    const updated = store.getState().story.nodes.find((n) => n.id === node.id);
    expect(updated?.data.onEnter?.[0].actions[0].value).toBe("b");
    expect(updated?.data.onEnter?.[1].actions[0].value).toBe("a");
  });

  it("updateNode reordering onEnter action groups is undoable", () => {
    const store = makeStore();
    const node = newNode();
    const groupA: ActionGroup = {
      id: crypto.randomUUID(),
      actions: [{ variable: "v1", action: ACTION.SET, value: "a" }],
    };
    const groupB: ActionGroup = {
      id: crypto.randomUUID(),
      actions: [{ variable: "v2", action: ACTION.SET, value: "b" }],
    };
    store.getState().addNode(node);
    store.getState().updateNode(node.id, {
      data: { ...node.data, onEnter: [groupA, groupB] },
    });
    store.getState().updateNode(node.id, {
      data: { ...node.data, onEnter: [groupB, groupA] },
    });
    store.getState().undo();
    const restored = store.getState().story.nodes.find((n) => n.id === node.id);
    expect(restored?.data.onEnter?.[0].actions[0].value).toBe("a");
    expect(restored?.data.onEnter?.[1].actions[0].value).toBe("b");
  });

  it("addNode adds a fork node to the story", () => {
    const store = makeStore();
    const node = newForkNode();
    store.getState().addNode(node);
    const stored = store.getState().story.nodes.find((n) => n.id === node.id);
    expect(stored?.data.isForkNode).toBe(true);
    expect(stored?.data.pathType).toBe(PATH_TYPE.CONDITION);
  });
});

describe("comments", () => {
  it("addComment adds a comment and undoes as one step", () => {
    const store = makeStore();
    const comment = { ...newComment(), text: "Note" };
    store.getState().addComment(comment);
    expect(store.getState().story.comments).toEqual([comment]);
    expect(store.getState()._undoStack.map((c) => c.name)).toEqual(["add comment"]);
    store.getState().undo();
    expect(store.getState().story.comments).toBeUndefined();
    store.getState().redo();
    expect(store.getState().story.comments).toEqual([comment]);
  });

  it("updateComment changes only that comment, under the given undo name", () => {
    const store = makeStore();
    const a = { ...newComment(), text: "A" };
    const b = { ...newComment(), text: "B" };
    store.getState().addComment(a);
    store.getState().addComment(b);
    store.getState().updateComment(a.id, { text: "A2", color: COMMENT_COLOR.PINK }, "edit comment");
    expect(store.getState().story.comments).toEqual([
      { ...a, text: "A2", color: COMMENT_COLOR.PINK },
      b,
    ]);
    expect(store.getState()._undoStack.at(-1)?.name).toBe("edit comment");
    store.getState().undo();
    expect(store.getState().story.comments).toEqual([a, b]);
  });

  it("deleteComment removes it from the story and the selection, and undo puts it back in place", () => {
    const store = makeStore();
    const a = { ...newComment(), text: "A" };
    const b = { ...newComment(), text: "B" };
    store.getState().addComment(a);
    store.getState().addComment(b);
    store.getState().setSelection([], [a.id, b.id]);
    store.getState().deleteComment(a.id);
    expect(store.getState().story.comments).toEqual([b]);
    expect(store.getState().selectedCommentIds).toEqual([b.id]);
    store.getState().undo();
    expect(store.getState().story.comments).toEqual([a, b]);
  });

  it("leaves comments absent once the last is deleted, so the story reads as saved", () => {
    const store = makeStore();
    store.getState().loadStory(store.getState().story);
    const comment = { ...newComment(), text: "A" };
    store.getState().addComment(comment);
    store.getState().deleteComment(comment.id);
    expect("comments" in store.getState().story).toBe(false);
    expect(selectHasUnsavedChanges(store.getState() as unknown as RootState)).toBe(false);
  });
});

describe("comment selection", () => {
  it("selectComment selects only that comment", () => {
    const store = makeStore();
    store.getState().setSelection(["n"], ["c1"]);
    store.getState().selectComment("c2");
    expect(store.getState().selectedNodeIds).toEqual([]);
    expect(store.getState().selectedCommentIds).toEqual(["c2"]);
  });

  it("selectNode and setSelectedNodes drop selected comments", () => {
    const store = makeStore();
    store.getState().selectComment("c");
    store.getState().selectNode("n");
    expect(store.getState().selectedCommentIds).toEqual([]);
    store.getState().selectComment("c");
    store.getState().setSelectedNodes(["a", "b"]);
    expect(store.getState().selectedCommentIds).toEqual([]);
  });

  it("toggles comments and nodes into one selection", () => {
    const store = makeStore();
    store.getState().selectNode("n");
    store.getState().toggleCommentSelection("c");
    expect(store.getState().selectedNodeIds).toEqual(["n"]);
    expect(store.getState().selectedCommentIds).toEqual(["c"]);
    store.getState().toggleCommentSelection("c");
    expect(store.getState().selectedCommentIds).toEqual([]);
  });

  it("setSelection sets both, dropping duplicates", () => {
    const store = makeStore();
    store.getState().setSelection(["a", "a"], ["c", "c"]);
    expect(store.getState().selectedNodeIds).toEqual(["a"]);
    expect(store.getState().selectedCommentIds).toEqual(["c"]);
  });

  it("deselect removes nodes and comments, keeping the rest", () => {
    const store = makeStore();
    store.getState().setSelection(["a", "b"], ["c", "d"]);
    store.getState().deselect(["a", "c"]);
    expect(store.getState().selectedNodeIds).toEqual(["b"]);
    expect(store.getState().selectedCommentIds).toEqual(["d"]);
  });

  it("clearSelectedNode and loadStory clear selected comments", () => {
    const store = makeStore();
    store.getState().setSelection(["a"], ["c"]);
    store.getState().clearSelectedNode();
    expect(store.getState().selectedCommentIds).toEqual([]);
    store.getState().setSelection(["a"], ["c"]);
    store.getState().loadStory(store.getState().story);
    expect(store.getState().selectedCommentIds).toEqual([]);
  });
});

describe("node selection", () => {
  it("selectNode replaces the selection with one node", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().selectNode(node.id);
    expect(store.getState().selectedNodeIds).toEqual([node.id]);
  });

  it("selectNode does not create an undo entry", () => {
    const store = makeStore();
    const node = newNode();
    const nodeCountBefore = store.getState().story.nodes.length;
    store.getState().addNode(node);
    store.getState().selectNode(node.id);
    expect(store.getState()._undoStack).toHaveLength(1);
    store.getState().undo();
    expect(store.getState().story.nodes).toHaveLength(nodeCountBefore);
  });

  it("undo and redo deselect a node they remove", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().setSelectedNodes([node.id, "other"]);
    store.getState().undo();
    expect(store.getState().selectedNodeIds).toEqual(["other"]);

    store.getState().redo();
    store.getState().deleteNode(node.id);
    store.getState().undo();
    store.getState().selectNode(node.id);
    store.getState().redo();
    expect(store.getState().selectedNodeIds).toEqual([]);
  });

  it("undo deselects a comment it removes", () => {
    const store = makeStore();
    const comment = newComment({ x: 0, y: 0 });
    store.getState().addComment(comment);
    store.getState().selectComment(comment.id);
    store.getState().undo();
    expect(store.getState().selectedCommentIds).toEqual([]);
  });

  it("undoing a new portal leaves it", () => {
    const store = makeStore();
    const portal = makePortal();
    store.getState().addPortal(portal);
    store.getState().setActivePortalId(portal.id);
    store.getState().undo();
    expect(store.getState().activePortalId).toBeNull();
  });

  it("clearSelectedNode empties the selection", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().selectNode(node.id);
    store.getState().clearSelectedNode();
    expect(store.getState().selectedNodeIds).toEqual([]);
  });

  it("selectNode drops the rest of a multi-selection", () => {
    const store = makeStore();
    store.getState().setSelectedNodes(["a", "b"]);
    store.getState().selectNode("c");
    expect(store.getState().selectedNodeIds).toEqual(["c"]);
  });

  it("setSelectedNodes replaces the selection and drops duplicates", () => {
    const store = makeStore();
    store.getState().selectNode("x");
    store.getState().setSelectedNodes(["a", "b", "a"]);
    expect(store.getState().selectedNodeIds).toEqual(["a", "b"]);
  });

  it("toggleNodeSelection appends an unselected node", () => {
    const store = makeStore();
    store.getState().selectNode("a");
    store.getState().toggleNodeSelection("b");
    expect(store.getState().selectedNodeIds).toEqual(["a", "b"]);
  });

  it("toggleNodeSelection removes a selected node and keeps the others in order", () => {
    const store = makeStore();
    store.getState().setSelectedNodes(["a", "b", "c"]);
    store.getState().toggleNodeSelection("b");
    expect(store.getState().selectedNodeIds).toEqual(["a", "c"]);
  });

  it("toggleNodeSelection can empty the selection", () => {
    const store = makeStore();
    store.getState().toggleNodeSelection("a");
    store.getState().toggleNodeSelection("a");
    expect(store.getState().selectedNodeIds).toEqual([]);
  });

  it("selection changes do not create undo entries", () => {
    const store = makeStore();
    store.getState().setSelectedNodes(["a", "b"]);
    store.getState().toggleNodeSelection("c");
    expect(store.getState()._undoStack).toHaveLength(0);
  });

  it("markNodeAsStart updates story.startNodeId", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    store.getState().markNodeAsStart(node.id);
    expect(store.getState().story.startNodeId).toBe(node.id);
  });

  it("markNodeAsStart is undoable", () => {
    const store = makeStore();
    const original = store.getState().story.startNodeId;
    const node = newNode();
    store.getState().addNode(node);
    store.getState().markNodeAsStart(node.id);
    store.getState().undo();
    expect(store.getState().story.startNodeId).toBe(original);
  });
});

describe("paths", () => {
  it("addPath adds a path to the story", () => {
    const store = makeStore();
    const path = newPath();
    store.getState().addPath(path);
    expect(
      store.getState().story.paths.find((p) => p.id === path.id),
    ).toBeDefined();
  });

  it("addPath is undoable", () => {
    const store = makeStore();
    const path = newPath();
    store.getState().addPath(path);
    store.getState().undo();
    expect(
      store.getState().story.paths.find((p) => p.id === path.id),
    ).toBeUndefined();
  });

  it("deletePath removes a path from the story", () => {
    const store = makeStore();
    const path = newPath();
    store.getState().addPath(path);
    store.getState().deletePath(path.id);
    expect(
      store.getState().story.paths.find((p) => p.id === path.id),
    ).toBeUndefined();
  });

  it("deletePath is undoable", () => {
    const store = makeStore();
    const path = newPath();
    store.getState().addPath(path);
    store.getState().deletePath(path.id);
    store.getState().undo();
    expect(
      store.getState().story.paths.find((p) => p.id === path.id),
    ).toBeDefined();
  });

  it("updatePath changes path data", () => {
    const store = makeStore();
    const path = newPath();
    store.getState().addPath(path);
    store.getState().updatePath(path.id, { source: "node-a" });
    const updated = store.getState().story.paths.find((p) => p.id === path.id);
    expect(updated?.source).toBe("node-a");
  });

  it("updatePath is undoable", () => {
    const store = makeStore();
    const path = { ...newPath(), source: "original" };
    store.getState().addPath(path);
    store.getState().updatePath(path.id, { source: "changed" });
    store.getState().undo();
    const restored = store.getState().story.paths.find((p) => p.id === path.id);
    expect(restored?.source).toBe("original");
  });

  it("updatePath reorders conditions", () => {
    const store = makeStore();
    const path = newPath();
    const condA: Condition = {
      id: crypto.randomUUID(),
      variable: "v1",
      comparator: COMPARATOR.EQUAL_TO,
      value: "a",
      connective: CONNECTIVE.AND,
    };
    const condB: Condition = {
      id: crypto.randomUUID(),
      variable: "v2",
      comparator: COMPARATOR.EQUAL_TO,
      value: "b",
      connective: CONNECTIVE.AND,
    };
    store.getState().addPath(path);
    store.getState().updatePath(path.id, {
      data: { ...path.data, conditions: [condA, condB] },
    });
    store.getState().updatePath(path.id, {
      data: { ...path.data, conditions: [condB, condA] },
    });
    const updated = store.getState().story.paths.find((p) => p.id === path.id);
    expect(updated?.data?.conditions[0].variable).toBe("v2");
    expect(updated?.data?.conditions[1].variable).toBe("v1");
  });

  it("updatePath reordering conditions is undoable", () => {
    const store = makeStore();
    const path = newPath();
    const condA: Condition = {
      id: crypto.randomUUID(),
      variable: "v1",
      comparator: COMPARATOR.EQUAL_TO,
      value: "a",
      connective: CONNECTIVE.AND,
    };
    const condB: Condition = {
      id: crypto.randomUUID(),
      variable: "v2",
      comparator: COMPARATOR.EQUAL_TO,
      value: "b",
      connective: CONNECTIVE.AND,
    };
    store.getState().addPath(path);
    store.getState().updatePath(path.id, {
      data: { ...path.data, conditions: [condA, condB] },
    });
    store.getState().updatePath(path.id, {
      data: { ...path.data, conditions: [condB, condA] },
    });
    store.getState().undo();
    const restored = store.getState().story.paths.find((p) => p.id === path.id);
    expect(restored?.data?.conditions[0].variable).toBe("v1");
    expect(restored?.data?.conditions[1].variable).toBe("v2");
  });

  it("reorderNodePaths reorders paths for a given node", () => {
    const store = makeStore();
    const node = newNode();
    const pathA = newPath();
    const pathB = newPath();
    const pathC = newPath();
    store.getState().addNode(node);
    store.getState().addPath({ ...pathA, source: node.id });
    store.getState().addPath({ ...pathB, source: node.id });
    store.getState().addPath({ ...pathC, source: node.id });
    const originalIds = store
      .getState()
      .story.paths.filter((p) => p.source === node.id)
      .map((p) => p.id);
    expect(originalIds).toEqual([pathA.id, pathB.id, pathC.id]);

    store.getState().reorderNodePaths(node.id, [pathC.id, pathA.id, pathB.id]);
    const reorderedIds = store
      .getState()
      .story.paths.filter((p) => p.source === node.id)
      .map((p) => p.id);
    expect(reorderedIds).toEqual([pathC.id, pathA.id, pathB.id]);
  });

  it("reorderNodePaths is undoable", () => {
    const store = makeStore();
    const node = newNode();
    const pathA = newPath();
    const pathB = newPath();
    store.getState().addNode(node);
    store.getState().addPath({ ...pathA, source: node.id });
    store.getState().addPath({ ...pathB, source: node.id });

    store.getState().reorderNodePaths(node.id, [pathB.id, pathA.id]);
    store.getState().undo();
    const restoredIds = store
      .getState()
      .story.paths.filter((p) => p.source === node.id)
      .map((p) => p.id);
    expect(restoredIds).toEqual([pathA.id, pathB.id]);
  });

  it("reorderNodePaths does not affect other nodes' paths", () => {
    const store = makeStore();
    const nodeA = newNode();
    const nodeB = newNode();
    const pathA1 = newPath();
    const pathA2 = newPath();
    const pathB1 = newPath();
    store.getState().addNode(nodeA);
    store.getState().addNode(nodeB);
    store.getState().addPath({ ...pathA1, source: nodeA.id });
    store.getState().addPath({ ...pathB1, source: nodeB.id });
    store.getState().addPath({ ...pathA2, source: nodeA.id });

    store.getState().reorderNodePaths(nodeA.id, [pathA2.id, pathA1.id]);
    const allIds = store.getState().story.paths.map((p) => p.id);
    expect(allIds).toEqual([pathA2.id, pathB1.id, pathA1.id]);
  });
});

describe("variables", () => {
  it("addVariable adds a variable to the story", () => {
    const store = makeStore();
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    store.getState().addVariable(variable);
    expect(
      store.getState().story.variables.find((v) => v.id === variable.id),
    ).toBeDefined();
  });

  it("addVariable is undoable", () => {
    const store = makeStore();
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    store.getState().addVariable(variable);
    store.getState().undo();
    expect(
      store.getState().story.variables.find((v) => v.id === variable.id),
    ).toBeUndefined();
  });

  it("deleteVariable removes a variable from the story", () => {
    const store = makeStore();
    const variable = createVariable(VARIABLE_TYPE.NUMBER);
    store.getState().addVariable(variable);
    store.getState().deleteVariable(variable.id);
    expect(
      store.getState().story.variables.find((v) => v.id === variable.id),
    ).toBeUndefined();
  });

  it("deleteVariable is undoable", () => {
    const store = makeStore();
    const variable = createVariable(VARIABLE_TYPE.NUMBER);
    store.getState().addVariable(variable);
    store.getState().deleteVariable(variable.id);
    store.getState().undo();
    expect(
      store.getState().story.variables.find((v) => v.id === variable.id),
    ).toBeDefined();
  });

  it("updateVariable changes variable data", () => {
    const store = makeStore();
    const variable = createVariable(VARIABLE_TYPE.TEXT);
    store.getState().addVariable(variable);
    store.getState().updateVariable(variable.id, { name: "username" });
    const updated = store
      .getState()
      .story.variables.find((v) => v.id === variable.id);
    expect(updated?.name).toBe("username");
  });

  it("updateVariable is undoable", () => {
    const store = makeStore();
    const variable = {
      ...createVariable(VARIABLE_TYPE.TEXT),
      name: "original",
    };
    store.getState().addVariable(variable);
    store.getState().updateVariable(variable.id, { name: "changed" });
    store.getState().undo();
    const restored = store
      .getState()
      .story.variables.find((v) => v.id === variable.id);
    expect(restored?.name).toBe("original");
  });

  it("updateVariable renames references to the variable as one undo step", () => {
    const store = makeStore();
    const variable = { ...createVariable(VARIABLE_TYPE.NUMBER), name: "hp" };
    store.getState().addVariable(variable);
    const node = newNode();
    node.data.content = { children: [{ type: "paragraph", children: [{ text: "HP {{hp}}" }] }] } as never;
    store.getState().addNode(node);
    store.getState().updateStory({ customCss: "body[data-var-hp] {}" });
    const before = store.getState().story;

    store.getState().updateVariable(variable.id, { name: "health" });
    const after = store.getState().story;
    expect(JSON.stringify(after.nodes.find((n) => n.id === node.id)?.data.content)).toContain("HP {{health}}");
    expect(after.customCss).toBe("body[data-var-health] {}");

    store.getState().undo();
    expect(store.getState().story.nodes).toBe(before.nodes);
    expect(store.getState().story.customCss).toBe("body[data-var-hp] {}");
    expect(store.getState().story.variables.find((v) => v.id === variable.id)?.name).toBe("hp");

    store.getState().redo();
    expect(store.getState().story.customCss).toBe("body[data-var-health] {}");
  });

  describe("setAnchor", () => {
    const makeAnchoredStore = (customCss?: string) => {
      const store = makeStore();
      const node = newNode();
      node.data.anchor = "cave";
      store.getState().addNode(node);
      if (customCss !== undefined) store.getState().updateStory({ customCss });
      return { store, node };
    };
    const anchorOf = (store: ReturnType<typeof makeStore>, id: string) =>
      store.getState().story.nodes.find((n) => n.id === id)?.data.anchor;

    it("renames the anchor in custom CSS as one undo step", () => {
      const { store, node } = makeAnchoredStore('[data-anchor="cave"] p {}');
      store.getState().setAnchor(node.id, "grotto");
      expect(anchorOf(store, node.id)).toBe("grotto");
      expect(store.getState().story.customCss).toBe('[data-anchor="grotto"] p {}');
      store.getState().undo();
      expect(anchorOf(store, node.id)).toBe("cave");
      expect(store.getState().story.customCss).toBe('[data-anchor="cave"] p {}');
    });

    it("leaves custom CSS when the anchor is set or cleared", () => {
      const { store, node } = makeAnchoredStore('[data-anchor="cave"] p {}');
      store.getState().setAnchor(node.id, undefined);
      expect(anchorOf(store, node.id)).toBeUndefined();
      store.getState().setAnchor(node.id, "grotto");
      expect(store.getState().story.customCss).toBe('[data-anchor="cave"] p {}');
    });

    it("works without custom CSS", () => {
      const { store, node } = makeAnchoredStore();
      store.getState().setAnchor(node.id, "grotto");
      expect(anchorOf(store, node.id)).toBe("grotto");
      expect(store.getState().story.customCss).toBeUndefined();
    });
  });

  it("renameTag renames a tag on nodes and in custom CSS as one undo step", () => {
    const store = makeStore();
    const a = newNode();
    a.data.tags = ["cave"];
    const b = newNode();
    b.data.tags = ["cave", "dark"];
    store.getState().addNode(a);
    store.getState().addNode(b);
    store.getState().updateStory({ customCss: ".cave {}" });
    const tagsOf = () => store.getState().story.nodes.filter((n) => n.data.tags).map((n) => n.data.tags);

    store.getState().renameTag("cave", "grotto");
    expect(tagsOf()).toEqual([["grotto"], ["grotto", "dark"]]);
    expect(store.getState().story.customCss).toBe(".grotto {}");

    store.getState().undo();
    expect(tagsOf()).toEqual([["cave"], ["cave", "dark"]]);
    expect(store.getState().story.customCss).toBe(".cave {}");
  });

  describe("reorderVariables", () => {
    const makeStoreWithVariables = () => {
      const store = makeStore();
      const variables = [
        createVariable(VARIABLE_TYPE.TEXT),
        createVariable(VARIABLE_TYPE.NUMBER),
        createVariable(VARIABLE_TYPE.BOOLEAN),
      ];
      store.getState().loadStory({ ...store.getState().story, variables });
      const ids = () => store.getState().story.variables.map((v) => v.id);
      return { store, ids, original: variables.map((v) => v.id) };
    };

    it("moves a variable from one index to another", () => {
      const { store, ids, original: [a, b, c] } = makeStoreWithVariables();
      store.getState().reorderVariables(0, 2);
      expect(ids()).toEqual([b, c, a]);
    });

    it("undoes and redoes as a single entry", () => {
      const { store, ids, original } = makeStoreWithVariables();
      store.getState().reorderVariables(2, 0);
      expect(store.getState()._undoStack.map((c) => c.name)).toEqual(["reorder variables"]);
      store.getState().undo();
      expect(ids()).toEqual(original);
      store.getState().redo();
      expect(ids()).toEqual([original[2], original[0], original[1]]);
    });
  });
});

describe("images", () => {
  const illustrated = () => {
    const store = makeStore();
    store.getState().loadStory(
      story([blocksNode("a", [picture("hall"), paragraph("Hall")]), blocksNode("b", [picture("hall")]), node("c", "C")], [], {
        images: [image("hall"), image("attic")],
      }),
    );
    return store;
  };

  it("adds an image, leaving no images field once undone", () => {
    const store = makeStore();
    store.getState().addImage(image("hall"));
    expect(store.getState().story.images).toEqual([image("hall")]);
    store.getState().undo();
    expect(store.getState().story).not.toHaveProperty("images");
  });

  it("updates one image, undoably", () => {
    const store = illustrated();
    store.getState().updateImage("hall", { name: "The hall" });
    expect(store.getState().story.images).toEqual([image("hall", { name: "The hall" }), image("attic")]);
    store.getState().undo();
    expect(store.getState().story.images).toEqual([image("hall"), image("attic")]);
  });

  it("reorders images, undoably", () => {
    const store = illustrated();
    store.getState().reorderImages(0, 1);
    expect(store.getState().story.images).toEqual([image("attic"), image("hall")]);
    store.getState().undo();
    expect(store.getState().story.images).toEqual([image("hall"), image("attic")]);
  });

  it("deletes the story's icon with its image, undoably", () => {
    const store = illustrated();
    store.getState().updateStory({ icon: "attic" });
    store.getState().deleteImage("hall");
    expect(store.getState().story.icon).toBe("attic");
    store.getState().deleteImage("attic");
    expect(store.getState().story).not.toHaveProperty("icon");
    store.getState().undo();
    expect(store.getState().story.icon).toBe("attic");
  });

  it("deletes an image from the story and its nodes in one undo step", () => {
    const store = illustrated();
    const before = store.getState().story;
    store.getState().deleteImage("hall");
    const { images, nodes } = store.getState().story;
    expect(images).toEqual([image("attic")]);
    expect(nodes.map((n) => n.data.content.children)).toEqual([[paragraph("Hall")], [paragraph("")], [paragraph("C")]]);
    expect(nodes[2]).toBe(before.nodes[2]);
    store.getState().undo();
    expect(store.getState().story).toEqual(before);
  });
});

describe("sounds", () => {
  const rain: Sound = { id: "rain", name: "Rainfall", file: "rain.mp3", data: "data:audio/mpeg;base64,AAAA", duration: 168 };
  const creak: Sound = { ...rain, id: "creak", name: "Door creak" };

  it("adds sounds in order", () => {
    const store = makeStore();
    store.getState().addSound(rain);
    store.getState().addSound(creak);
    expect(store.getState().story.sounds).toEqual([rain, creak]);
  });

  it("leaves no sounds field once the last one is undone or deleted", () => {
    const store = makeStore();
    store.getState().addSound(rain);
    store.getState().undo();
    expect(store.getState().story).not.toHaveProperty("sounds");
    store.getState().redo();
    store.getState().deleteSound(rain.id);
    expect(store.getState().story).not.toHaveProperty("sounds");
    store.getState().undo();
    expect(store.getState().story.sounds).toEqual([rain]);
  });

  it("updates one sound, undoably", () => {
    const store = makeStore();
    store.getState().addSound(rain);
    store.getState().addSound(creak);
    store.getState().updateSound(rain.id, { volume: 60 });
    expect(store.getState().story.sounds).toEqual([{ ...rain, volume: 60 }, creak]);
    store.getState().undo();
    expect(store.getState().story.sounds).toEqual([rain, creak]);
  });

  it("reorders sounds, undoably", () => {
    const store = makeStore();
    store.getState().addSound(rain);
    store.getState().addSound(creak);
    store.getState().reorderSounds(0, 1);
    expect(store.getState().story.sounds).toEqual([creak, rain]);
    store.getState().undo();
    expect(store.getState().story.sounds).toEqual([rain, creak]);
  });
});

describe("portals", () => {
  it("addPortal adds a portal to story.portals", () => {
    const store = makeStore();
    const portal = makePortal();
    store.getState().addPortal(portal);
    expect(
      store.getState().story.portals?.find((p) => p.id === portal.id),
    ).toBeDefined();
  });

  it("addPortal is undoable", () => {
    const store = makeStore();
    const portal = makePortal();
    store.getState().addPortal(portal);
    store.getState().undo();
    expect(
      store.getState().story.portals?.find((p) => p.id === portal.id),
    ).toBeUndefined();
  });

  it("deletePortal removes a portal from story.portals", () => {
    const store = makeStore();
    const portal = makePortal();
    store.getState().addPortal(portal);
    store.getState().deletePortal(portal.id);
    expect(
      store.getState().story.portals?.find((p) => p.id === portal.id),
    ).toBeUndefined();
  });

  it("deletePortal is undoable", () => {
    const store = makeStore();
    const portal = makePortal();
    store.getState().addPortal(portal);
    store.getState().deletePortal(portal.id);
    store.getState().undo();
    expect(
      store.getState().story.portals?.find((p) => p.id === portal.id),
    ).toBeDefined();
  });

  it("updatePortal changes the portal name", () => {
    const store = makeStore();
    const portal = makePortal();
    store.getState().addPortal(portal);
    store.getState().updatePortal(portal.id, { name: "Updated Name" });
    const updated = store
      .getState()
      .story.portals?.find((p) => p.id === portal.id);
    expect(updated?.name).toBe("Updated Name");
  });

  it("updatePortal is undoable", () => {
    const store = makeStore();
    const portal = { ...makePortal(), name: "Original" };
    store.getState().addPortal(portal);
    store.getState().updatePortal(portal.id, { name: "Changed" });
    store.getState().undo();
    const restored = store
      .getState()
      .story.portals?.find((p) => p.id === portal.id);
    expect(restored?.name).toBe("Original");
  });

  it("updatePortal merges edits that share a key into one undo step", () => {
    const store = makeStore();
    const portal = { ...makePortal(), name: "Original" };
    store.getState().addPortal(portal);
    store.getState().updatePortal(portal.id, { name: "C" }, "rename portal", "k");
    store.getState().updatePortal(portal.id, { name: "Changed" }, "rename portal", "k");
    store.getState().undo();
    expect(store.getState().story.portals?.[0].name).toBe("Original");
    store.getState().redo();
    expect(store.getState().story.portals?.[0].name).toBe("Changed");
  });

  describe("reorderPortals", () => {
    const makeStoreWithPortals = () => {
      const store = makeStore();
      const portals = [makePortal(), makePortal(), makePortal()];
      store.getState().loadStory({ ...store.getState().story, portals });
      const ids = () => store.getState().story.portals?.map((p) => p.id);
      return { store, ids, original: portals.map((p) => p.id) };
    };

    it("moves a portal from one index to another", () => {
      const { store, ids, original: [a, b, c] } = makeStoreWithPortals();
      store.getState().reorderPortals(2, 1);
      expect(ids()).toEqual([a, c, b]);
    });

    it("undoes and redoes as a single entry", () => {
      const { store, ids, original } = makeStoreWithPortals();
      store.getState().reorderPortals(0, 1);
      expect(store.getState()._undoStack.map((c) => c.name)).toEqual(["reorder portals"]);
      store.getState().undo();
      expect(ids()).toEqual(original);
      store.getState().redo();
      expect(ids()).toEqual([original[1], original[0], original[2]]);
    });
  });

  it("setActivePortalId sets activePortalId", () => {
    const store = makeStore();
    store.getState().setActivePortalId("portal-abc");
    expect(store.getState().activePortalId).toBe("portal-abc");
  });

  it("setActivePortalId can be set to null", () => {
    const store = makeStore();
    store.getState().setActivePortalId("portal-abc");
    store.getState().setActivePortalId(null);
    expect(store.getState().activePortalId).toBeNull();
  });

  it("setActivePortalId clears the selected node when entering a portal", () => {
    const store = makeStore();
    store.getState().selectNode("node-1");
    store.getState().setActivePortalId("portal-abc");
    expect(store.getState().selectedNodeIds).toEqual([]);
  });

  it("setActivePortalId clears selected comments", () => {
    const store = makeStore();
    store.getState().selectComment("comment-1");
    store.getState().setActivePortalId("portal-abc");
    expect(store.getState().selectedCommentIds).toEqual([]);
  });

  it("setActivePortalId clears the selected node when returning to the main graph", () => {
    const store = makeStore();
    store.getState().setActivePortalId("portal-abc");
    store.getState().selectNode("node-1");
    store.getState().setActivePortalId(null);
    expect(store.getState().selectedNodeIds).toEqual([]);
  });

  it("setActivePortalId keeps the selected node when the portal is unchanged", () => {
    const store = makeStore();
    store.getState().setActivePortalId("portal-abc");
    store.getState().selectNode("node-1");
    store.getState().setActivePortalId("portal-abc");
    expect(store.getState().selectedNodeIds).toEqual(["node-1"]);
  });

  it("setActivePortalId is not undoable", () => {
    const store = makeStore();
    store.getState().setActivePortalId("portal-abc");
    store.getState().undo();
    expect(store.getState().activePortalId).toBe("portal-abc");
  });
});

describe("undoing a deletion", () => {
  /** A store holding three of each item, loaded so no history precedes the test. */
  const setup = () => {
    const store = makeStore();
    const [a, b, c] = [newNode(), newNode(), newNode()];
    const paths = [b, c, a].map((target) => ({ ...newPath(), source: a.id, target: target.id }));
    const variables = [
      createVariable(VARIABLE_TYPE.TEXT),
      createVariable(VARIABLE_TYPE.NUMBER),
      createVariable(VARIABLE_TYPE.BOOLEAN),
    ];
    const portals = [makePortal(), makePortal(), makePortal()];
    store.getState().loadStory({
      ...store.getState().story,
      nodes: [a, b, c],
      paths,
      variables,
      portals,
    });
    return store;
  };

  it("restores a node at its original position", () => {
    const store = setup();
    const before = store.getState().story.nodes;
    store.getState().deleteNode(before[1].id);
    store.getState().undo();
    expect(store.getState().story.nodes).toEqual(before);
  });

  it("restores a path at its original position, keeping evaluation order", () => {
    const store = setup();
    const before = store.getState().story.paths;
    store.getState().deletePath(before[0].id);
    store.getState().undo();
    expect(store.getState().story.paths).toEqual(before);
  });

  it("restores paths deleted in one batch in their original order", () => {
    const store = setup();
    const before = store.getState().story.paths;
    store.getState().beginBatch("delete paths");
    store.getState().deletePath(before[0].id);
    store.getState().deletePath(before[2].id);
    store.getState().commitBatch();
    store.getState().undo();
    expect(store.getState().story.paths).toEqual(before);
  });

  it("restores a variable at its original position", () => {
    const store = setup();
    const before = store.getState().story.variables;
    store.getState().deleteVariable(before[0].id);
    store.getState().undo();
    expect(store.getState().story.variables).toEqual(before);
  });

  it("restores a portal at its original position", () => {
    const store = setup();
    const before = store.getState().story.portals;
    store.getState().deletePortal(before[0].id);
    store.getState().undo();
    expect(store.getState().story.portals).toEqual(before);
  });

  it("deletes the item again on redo", () => {
    const store = setup();
    const target = store.getState().story.nodes[1];
    store.getState().deleteNode(target.id);
    store.getState().undo();
    store.getState().redo();
    expect(store.getState().story.nodes.map((n) => n.id)).not.toContain(target.id);
  });
});

describe("undoing the deletion of the last of a list", () => {
  const portal = makePortal();
  const comment = newComment({ x: 0, y: 0 }, portal.id);
  const sound: Sound = { id: "bell", name: "bell", file: "bell.mp3", data: "", duration: 1 };

  it.each<[string, (state: TestStore) => void]>([
    ["sound", (state) => state.deleteSound(sound.id)],
    ["comment", (state) => state.deleteComment(comment.id)],
    ["comment in a deleted portal", (state) => state.deletePortal(portal.id)],
  ])("leaves the story saved: %s", (_, remove) => {
    const store = makeStore();
    const hasUnsavedChanges = () => selectHasUnsavedChanges(store.getState() as unknown as RootState);
    const { story } = store.getState();
    store.getState().loadStory({ ...story, portals: [portal], comments: [comment], sounds: [sound], muteLabel: "Quiet" });
    remove(store.getState());
    expect(hasUnsavedChanges()).toBe(true);
    store.getState().undo();
    expect(hasUnsavedChanges()).toBe(false);
    store.getState().redo();
    expect(hasUnsavedChanges()).toBe(true);
    store.getState().undo();
    expect(hasUnsavedChanges()).toBe(false);
  });
});

describe("deletePortal", () => {
  /**
   * Main graph: start → ref (calls P) → after. Portal P: entry → exit.
   * Portal Q holds one node, so deletion is scoped to P.
   */
  const setup = () => {
    const store = makeStore();
    const p = makePortal();
    const q = makePortal();
    const member = (portalId: string) => {
      const n = newNode();
      return { ...n, data: { ...n.data, portalMembership: portalId } };
    };
    const start = newNode();
    const ref = { ...newNode(), data: { ...newNode().data, isPortalRef: true, portalId: p.id } };
    const after = newNode();
    const entry = { ...member(p.id), data: { ...member(p.id).data, isPortalEntry: true } };
    const exit = { ...member(p.id), data: { ...member(p.id).data, isPortalExit: true } };
    const inQ = member(q.id);
    const link = (source: { id: string }, target: { id: string }) => ({
      ...newPath(),
      source: source.id,
      target: target.id,
    });
    const mainPaths = [link(start, ref), link(ref, after)];
    const portalPath = link(entry, exit);
    store.getState().loadStory({
      ...store.getState().story,
      startNodeId: start.id,
      nodes: [start, entry, ref, exit, after, inQ],
      paths: [mainPaths[0], portalPath, mainPaths[1]],
      portals: [p, q],
    });
    return { store, p, q, start, ref, after, entry, exit, inQ, mainPaths };
  };

  it("deletes the portal's nodes and the paths between them", () => {
    const { store, p, start, ref, after, inQ, mainPaths } = setup();
    store.getState().deletePortal(p.id);
    const { story } = store.getState();
    expect(story.nodes.map((n) => n.id)).toEqual([start.id, ref.id, after.id, inQ.id]);
    expect(story.paths.map((path) => path.id)).toEqual(mainPaths.map((path) => path.id));
  });

  it("keeps refs that call it, along with their paths", () => {
    const { store, p, ref } = setup();
    store.getState().deletePortal(p.id);
    const { story } = store.getState();
    expect(story.nodes.find((n) => n.id === ref.id)?.data.portalId).toBe(p.id);
    expect(story.paths.filter((path) => path.source === ref.id || path.target === ref.id)).toHaveLength(2);
  });

  it("undoes as one step, restoring nodes, paths and portal in place", () => {
    const { store, p } = setup();
    const before = store.getState().story;
    store.getState().deletePortal(p.id);
    store.getState().undo();
    const { story } = store.getState();
    expect(story.nodes).toEqual(before.nodes);
    expect(story.paths).toEqual(before.paths);
    expect(story.portals).toEqual(before.portals);
    expect(store.getState()._undoStack).toHaveLength(0);
  });

  it("deletes the portal's comments, keeping other graphs' comments, and undoes as one step", () => {
    const { store, p, q } = setup();
    const main = newComment();
    const inP = newComment({ x: 0, y: 0 }, p.id);
    const inQ = newComment({ x: 0, y: 0 }, q.id);
    store.getState().loadStory({ ...store.getState().story, comments: [main, inP, inQ] });
    store.getState().setSelection([], [inP.id, inQ.id]);
    store.getState().deletePortal(p.id);
    expect(store.getState().story.comments).toEqual([main, inQ]);
    expect(store.getState().selectedCommentIds).toEqual([inQ.id]);
    store.getState().undo();
    expect(store.getState().story.comments).toEqual([main, inP, inQ]);
  });

  it("returns to the main graph when the deleted portal is open", () => {
    const { store, p, entry } = setup();
    store.getState().setActivePortalId(p.id);
    store.getState().selectNode(entry.id);
    store.getState().deletePortal(p.id);
    expect(store.getState().activePortalId).toBeNull();
    expect(store.getState().selectedNodeIds).toEqual([]);
  });

  it("leaves another open portal and its selection alone", () => {
    const { store, p, q, inQ } = setup();
    store.getState().setActivePortalId(q.id);
    store.getState().selectNode(inQ.id);
    store.getState().deletePortal(p.id);
    expect(store.getState().activePortalId).toBe(q.id);
    expect(store.getState().selectedNodeIds).toEqual([inQ.id]);
  });
});

describe("node roles", () => {
  /** A store whose story is: a → b, with a and b in portal P and c, a second entry candidate. */
  const setup = () => {
    const store = makeStore();
    const inPortal = (n: ReturnType<typeof newNode>) => ({
      ...n,
      data: { ...n.data, portalMembership: "P" },
    });
    const a = inPortal(newNode());
    const b = inPortal(newNode());
    const c = { ...inPortal(newNode()), data: { ...inPortal(newNode()).data, isPortalEntry: true } };
    const ab = { ...newPath(), source: a.id, target: b.id };
    store.getState().loadStory({
      ...store.getState().story,
      nodes: [a, b, c],
      paths: [ab],
    });
    const node = (id: string) => store.getState().story.nodes.find((n) => n.id === id);
    return { store, a, b, c, node };
  };

  it.each([
    ["setEndNode", "isEndNode"],
    ["setPortalExit", "isPortalExit"],
  ] as const)("%s deletes the node's outgoing paths in one undo step", (action, flag) => {
    const { store, a, node } = setup();
    store.getState()[action](a.id, true);
    expect(node(a.id).data[flag]).toBe(true);
    expect(store.getState().story.paths).toEqual([]);

    store.getState().undo();
    expect(node(a.id).data[flag]).toBeFalsy();
    expect(store.getState().story.paths).toHaveLength(1);
  });

  it.each([
    ["setEndNode", "isEndNode"],
    ["setPortalExit", "isPortalExit"],
  ] as const)("%s unmarks without touching paths", (action, flag) => {
    const { store, a, node } = setup();
    store.getState().updateNode(a.id, { data: { ...node(a.id).data, [flag]: true } });
    store.getState()[action](a.id, false);
    expect(node(a.id).data[flag]).toBe(false);
    expect(store.getState().story.paths).toHaveLength(1);
  });

  it("setPortalEntry moves the portal's entry, undoable in one step", () => {
    const { store, a, c, node } = setup();
    store.getState().setPortalEntry(a.id, true);
    expect(node(a.id).data.isPortalEntry).toBe(true);
    expect(node(c.id).data.isPortalEntry).toBe(false);

    store.getState().undo();
    expect(node(a.id).data.isPortalEntry).toBeFalsy();
    expect(node(c.id).data.isPortalEntry).toBe(true);
  });

  it("loadStory drops paths leaving end nodes and portal exits", () => {
    const store = makeStore();
    const exit = { ...newNode(), data: { ...newNode().data, isPortalExit: true } };
    const other = newNode();
    store.getState().loadStory({
      ...store.getState().story,
      nodes: [exit, other],
      paths: [
        { ...newPath(), source: exit.id, target: other.id },
        { ...newPath(), source: other.id, target: exit.id },
      ],
    });
    expect(store.getState().story.paths.map((p) => p.source)).toEqual([other.id]);
  });
});

describe("filePath", () => {
  it("defaults to null", () => {
    const store = makeStore();
    expect(store.getState().filePath).toBeNull();
  });

  it("loadStory sets filePath when provided", () => {
    const store = makeStore();
    const story = { ...store.getState().story, title: "Test" };
    store.getState().loadStory(story, "/path/to/test.sequill");
    expect(store.getState().filePath).toBe("/path/to/test.sequill");
    expect(store.getState().story.title).toBe("Test");
  });

  it("loadStory clears the selection and active portal from the previous story", () => {
    const store = makeStore();
    const nodeId = store.getState().story.nodes[0].id;
    store.getState().setActivePortalId("portal-1");
    store.getState().selectNode(nodeId);
    expect(store.getState().selectedNodeIds).toEqual([nodeId]);
    store.getState().loadStory(store.getState().story);
    expect(store.getState().selectedNodeIds).toEqual([]);
    expect(store.getState().activePortalId).toBeNull();
  });

  it("loadStory bumps loadCount on every load", () => {
    const store = makeStore();
    expect(store.getState().loadCount).toBe(0);
    store.getState().loadStory(store.getState().story);
    store.getState().loadStory(store.getState().story, "/path/to/test.sequill");
    expect(store.getState().loadCount).toBe(2);
  });

  it("loadStory resets filePath to null when not provided", () => {
    const store = makeStore();
    store.getState().setFilePath("/some/path.sequill");
    store.getState().loadStory(store.getState().story);
    expect(store.getState().filePath).toBeNull();
  });

  it("setFilePath updates the filePath", () => {
    const store = makeStore();
    store.getState().setFilePath("/new/path.sequill");
    expect(store.getState().filePath).toBe("/new/path.sequill");
  });

  it("setFilePath can clear the filePath", () => {
    const store = makeStore();
    store.getState().setFilePath("/some/path.sequill");
    store.getState().setFilePath(null);
    expect(store.getState().filePath).toBeNull();
  });
});

describe("restoreStory", () => {
  it("loads the story and its file path like loadStory", () => {
    const store = makeStore();
    store.getState().addNode(newNode());
    store.getState().selectNode(store.getState().story.nodes[0].id);
    const before = store.getState().loadCount;
    const restored = { ...store.getState().story, title: "Restored" };

    store.getState().restoreStory(restored, "/stories/restored.sequill");

    expect(store.getState()).toMatchObject({
      story: { title: "Restored" },
      filePath: "/stories/restored.sequill",
      selectedNodeIds: [],
      loadCount: before + 1,
    });
  });

  it("starts with empty undo history", () => {
    const store = makeStore();
    store.getState().addNode(newNode());
    store.getState().restoreStory(store.getState().story, null);
    expect(store.getState()._undoStack).toHaveLength(0);
  });
});

describe("unsaved changes", () => {
  const hasUnsavedChanges = (store: ReturnType<typeof makeStore>) =>
    selectHasUnsavedChanges(store.getState() as unknown as RootState);

  it("has none for a story just loaded", () => {
    const store = makeStore();
    store.getState().loadStory({ ...store.getState().story, title: "Loaded" }, "/a.sequill");
    expect(hasUnsavedChanges(store)).toBe(false);
  });

  it("has none for the story the app starts with", () => {
    expect(hasUnsavedChanges(makeStore())).toBe(false);
  });

  it("has some after an edit", () => {
    const store = makeStore();
    store.getState().addNode(newNode());
    expect(hasUnsavedChanges(store)).toBe(true);
  });

  it("has none once undo returns to the saved story", () => {
    const store = makeStore();
    store.getState().addNode(newNode());
    store.getState().undo();
    expect(hasUnsavedChanges(store)).toBe(false);
  });

  it("has none after the story is marked saved", () => {
    const store = makeStore();
    store.getState().addNode(newNode());
    store.getState().markSaved(store.getState().story);
    expect(hasUnsavedChanges(store)).toBe(false);
  });

  it("has some when undo goes back past a save", () => {
    const store = makeStore();
    store.getState().addNode(newNode());
    store.getState().markSaved(store.getState().story);
    store.getState().undo();
    expect(hasUnsavedChanges(store)).toBe(true);
  });

  it("has some for a restored story, which never reached a file", () => {
    const store = makeStore();
    const restored = { ...store.getState().story, title: "Restored" };
    store.getState().restoreStory(restored, null);
    expect(hasUnsavedChanges(store)).toBe(true);
  });

  it("has none once a restored story is marked saved", () => {
    const store = makeStore();
    store.getState().restoreStory({ ...store.getState().story, title: "Restored" }, null);
    store.getState().markSaved(store.getState().story);
    expect(hasUnsavedChanges(store)).toBe(false);
  });

  it("ignores selection and graph navigation", () => {
    const store = makeStore();
    store.getState().selectNode(store.getState().story.nodes[0].id);
    store.getState().setActivePortalId("portal-1");
    expect(hasUnsavedChanges(store)).toBe(false);
  });
});

describe("setMeaningModel", () => {
  const withThresholds = () => {
    const store = makeStore();
    const tuned = newNode();
    tuned.data = { ...tuned.data, pathOptions: { ignoreCapitalisation: true, meaningThreshold: 35 } };
    const plain = newNode();
    store.getState().addNode(tuned);
    store.getState().addNode(plain);
    store.getState().updateStory({ meaningThreshold: 30 });
    return { store, tuned, plain };
  };

  it("picks the model and clears the story's and nodes' minimum similarity", () => {
    const { store, tuned, plain } = withThresholds();
    const before = store.getState().story.nodes.find((n) => n.id === plain.id);
    store.getState().setMeaningModel("mdbr-leaf-mt");
    const { story } = store.getState();
    expect(story.meaningModel).toBe("mdbr-leaf-mt");
    expect("meaningThreshold" in story).toBe(false);
    expect(story.nodes.find((n) => n.id === tuned.id).data.pathOptions).toEqual({ ignoreCapitalisation: true });
    expect(story.nodes.find((n) => n.id === plain.id)).toBe(before);
  });

  it("drops the key for the default model", () => {
    const { store } = withThresholds();
    store.getState().setMeaningModel("mdbr-leaf-mt");
    store.getState().setMeaningModel(undefined);
    expect("meaningModel" in store.getState().story).toBe(false);
  });

  it("undoes as one step", () => {
    const { store, tuned } = withThresholds();
    store.getState().setMeaningModel("mdbr-leaf-mt");
    store.getState().undo();
    const { story } = store.getState();
    expect(story.meaningModel).toBeUndefined();
    expect(story.meaningThreshold).toBe(30);
    expect(story.nodes.find((n) => n.id === tuned.id).data.pathOptions.meaningThreshold).toBe(35);
    store.getState().redo();
    expect(store.getState().story.meaningModel).toBe("mdbr-leaf-mt");
    expect(store.getState().story.meaningThreshold).toBeUndefined();
  });
});

describe("undoing text edits", () => {
  it("undoes a run of text edits in one step, then the move before it", () => {
    const store = makeStore();
    const node = newNode();
    store.getState().addNode(node);
    const current = () => store.getState().story.nodes.find((n) => n.id === node.id);
    const original = current();
    const editKey = {};
    const withText = (text: string) => ({
      data: { ...original.data, content: { children: [{ type: "paragraph" as const, children: [{ text }] }] } },
    });

    store.getState().updateNode(node.id, { position: { x: 50, y: 50 } });
    store.getState().updateNode(node.id, withText("H"), "Edit", editKey);
    store.getState().updateNode(node.id, withText("Hi"), "Edit", editKey);

    store.getState().undo();
    expect(current().data.content).toEqual(original.data.content);
    expect(current().position).toEqual({ x: 50, y: 50 });

    store.getState().undo();
    expect(current().position).toEqual(original.position);

    store.getState().redo();
    store.getState().redo();
    expect(current().data.content).toEqual(withText("Hi").data.content);
  });
});

import {
  selectSelectedNodeId,
  selectSelectedNode,
  selectSelectedNodePaths,
  selectPortals,
  selectMainNodes,
  selectPortalNodes,
  selectPortalPaths,
  selectActivePortalId,
  selectExplorerGroups,
  selectNodeLabels,
  selectProblemGroups,
  selectComments,
  selectActiveGraphComments,
} from "../../features/story-editor/store/selectors";
import { RootState, selectColorMode, selectStoryExport } from "@store";
import { PSEUDO_LOCALE, setLocale } from "@i18n";
import { DEFAULT_NEW_NODE, newComment, Node, Path } from "@models";
import { node as contentNode } from "../fixtures/storyBuilder";
import { initialLayoutState } from "../../store/slices/layout-slice";

const makeState = (
  paths: Partial<Path>[],
  selected: string | string[] | null,
  nodes: Partial<Node>[] = [],
  activePortalId: string | null = null,
  selectedCommentIds: string[] = [],
): RootState => ({
  story: {
    title: "",
    nodes: nodes as Node[],
    paths: paths as Path[],
    variables: [],
    startNodeId: "",
  },
  selectedNodeIds: selected === null ? [] : [selected].flat(),
  selectedCommentIds,
  activePortalId,
  loadCount: 0,
  _savedStoryJson: "",
  filePath: null,
  loadStory: jest.fn(),
  restoreStory: jest.fn(),
  setFilePath: jest.fn(),
  markSaved: jest.fn(),
  addNode: jest.fn(),
  deleteNode: jest.fn(),
  updateNode: jest.fn(),
  selectNode: jest.fn(),
  setSelectedNodes: jest.fn(),
  toggleNodeSelection: jest.fn(),
  setSelection: jest.fn(),
  selectComment: jest.fn(),
  toggleCommentSelection: jest.fn(),
  deselect: jest.fn(),
  clearSelectedNode: jest.fn(),
  markNodeAsStart: jest.fn(),
  setEndNode: jest.fn(),
  setPortalEntry: jest.fn(),
  setPortalExit: jest.fn(),
  setAnchor: jest.fn(),
  renameTag: jest.fn(),
  addPath: jest.fn(),
  deletePath: jest.fn(),
  updatePath: jest.fn(),
  addComment: jest.fn(),
  deleteComment: jest.fn(),
  updateComment: jest.fn(),
  reorderNodePaths: jest.fn(),
  updateStory: jest.fn(),
  setMeaningModel: jest.fn(),
  addPortal: jest.fn(),
  deletePortal: jest.fn(),
  updatePortal: jest.fn(),
  setActivePortalId: jest.fn(),
  reorderPortals: jest.fn(),
  addVariable: jest.fn(),
  deleteVariable: jest.fn(),
  updateVariable: jest.fn(),
  reorderVariables: jest.fn(),
  addSound: jest.fn(),
  addImage: jest.fn(),
  deleteImage: jest.fn(),
  updateImage: jest.fn(),
  reorderImages: jest.fn(),
  deleteSound: jest.fn(),
  updateSound: jest.fn(),
  reorderSounds: jest.fn(),
  _undoStack: [],
  _redoStack: [],
  _batchBuffer: null,
  _batchName: null,
  executeCommand: jest.fn(),
  beginBatch: jest.fn(),
  commitBatch: jest.fn(),
  dropMerged: jest.fn(),
  undo: jest.fn(),
  redo: jest.fn(),
  clearHistory: jest.fn(),
  userData: {
    recentFiles: [],
    defaultFilePath: null,
    libraryViewMode: "list",
    colorMode: "dark",
    uiScale: "default",
    language: "system",
    autosave: true,
    checkForUpdates: true,
    imagePosition: "right",
    pathDrop: "node",
    newStories: {},
    newNodes: DEFAULT_NEW_NODE,
    exportFormat: "html",
    runMuted: false,
  },
  setUserData: jest.fn(),
  layout: initialLayoutState,
  setLayout: jest.fn(),
  toggleSidebarView: jest.fn(),
  toggleRunPane: jest.fn(),
  requestRun: jest.fn(),
  editRunPane: jest.fn(),
});

const path = (id: string, source: string, target: string): Partial<Path> => ({
  id,
  source,
  target,
  data: { conditions: [] },
});

const node = (id: string, portalMembership?: string): Partial<Node> => ({
  id,
  data: {
    pathType: "TEXT" as any,
    portalMembership,
  },
  position: { x: 0, y: 0 },
});

describe("selectSelectedNodeId", () => {
  it("is null when nothing is selected", () => {
    expect(selectSelectedNodeId(makeState([], null))).toBeNull();
  });

  it("is the id of a single selected node", () => {
    expect(selectSelectedNodeId(makeState([], ["node-a"]))).toBe("node-a");
  });

  it("is null when several nodes are selected", () => {
    expect(selectSelectedNodeId(makeState([], ["node-a", "node-b"]))).toBeNull();
  });

  it("is null when a comment is selected with the node", () => {
    expect(selectSelectedNodeId(makeState([], ["node-a"], [], null, ["comment-a"]))).toBeNull();
  });
});

describe("selectComments", () => {
  it("returns one shared empty array for a story without comments", () => {
    const state = makeState([], null);
    expect(selectComments(state)).toEqual([]);
    expect(selectComments(state)).toBe(selectComments(makeState([], null)));
  });

  it("returns the story's comments", () => {
    const comment = newComment({ x: 1, y: 2 });
    const state = makeState([], null);
    state.story.comments = [comment];
    expect(selectComments(state)).toEqual([comment]);
  });
});

describe("selectActiveGraphComments", () => {
  const state = (activePortalId: string | null) => {
    const s = makeState([], null, [], activePortalId);
    s.story.comments = [
      { ...newComment(), id: "main" },
      { ...newComment({ x: 0, y: 0 }, "p1"), id: "inP1" },
      { ...newComment({ x: 0, y: 0 }, "p2"), id: "inP2" },
    ];
    return s;
  };

  it("keeps the main graph's comments on the main graph", () => {
    expect(selectActiveGraphComments(state(null)).map((c) => c.id)).toEqual(["main"]);
  });

  it("keeps a portal's comments inside it", () => {
    expect(selectActiveGraphComments(state("p1")).map((c) => c.id)).toEqual(["inP1"]);
  });

  it("memoizes: returns same reference when inputs unchanged", () => {
    const s = state(null);
    expect(selectActiveGraphComments(s)).toBe(selectActiveGraphComments(s));
  });
});

describe("selectSelectedNode", () => {
  it("returns the single selected node", () => {
    const state = makeState([], ["node-a"], [node("node-a"), node("node-b")]);
    expect(selectSelectedNode(state)?.id).toBe("node-a");
  });

  it("returns undefined when several nodes are selected", () => {
    const state = makeState([], ["node-a", "node-b"], [node("node-a"), node("node-b")]);
    expect(selectSelectedNode(state)).toBeUndefined();
  });
});

describe("selectSelectedNodePaths", () => {
  it("returns empty array when selectedNodeId is null", () => {
    const state = makeState([path("p1", "node-a", "node-b")], null);
    expect(selectSelectedNodePaths(state)).toEqual([]);
  });

  it("returns empty array when several nodes are selected", () => {
    const state = makeState(
      [path("p1", "node-a", "node-b"), path("p2", "node-b", "node-a")],
      ["node-a", "node-b"],
    );
    expect(selectSelectedNodePaths(state)).toEqual([]);
  });

  it("returns empty array when the selected node has no outgoing paths", () => {
    const state = makeState(
      [path("p1", "node-a", "node-b")],
      "node-x",
    );
    expect(selectSelectedNodePaths(state)).toEqual([]);
  });

  it("returns paths where source === selectedNodeId", () => {
    const state = makeState(
      [
        path("p1", "node-a", "node-b"),
        path("p2", "node-a", "node-c"),
        path("p3", "node-b", "node-c"),
      ],
      "node-a",
    );
    const result = selectSelectedNodePaths(state);
    expect(result).toHaveLength(2);
    expect(result.map((p) => p.id).sort()).toEqual(["p1", "p2"]);
  });

  it("memoizes: returns the same array reference when inputs haven't changed", () => {
    const state = makeState([path("p1", "node-a", "node-b")], "node-a");
    const first = selectSelectedNodePaths(state);
    const second = selectSelectedNodePaths(state);
    expect(first).toBe(second);
  });

  it("re-computes when selectedNodeId changes", () => {
    const paths = [
      path("p1", "node-a", "node-b"),
      path("p2", "node-b", "node-c"),
    ];
    const stateA = makeState(paths, "node-a");
    const stateB = makeState(paths, "node-b");
    const resultA = selectSelectedNodePaths(stateA);
    const resultB = selectSelectedNodePaths(stateB);
    expect(resultA.map((p) => p.id)).toEqual(["p1"]);
    expect(resultB.map((p) => p.id)).toEqual(["p2"]);
    expect(resultA).not.toBe(resultB);
  });
});

describe("selectPortals", () => {
  it("returns [] when portals is undefined (backward compat)", () => {
    const state = makeState([], null);
    expect(selectPortals(state)).toEqual([]);
  });

  it("returns the same empty array on every call when portals is undefined", () => {
    // A fresh [] per call makes zustand re-render forever (stories saved before portals existed).
    expect(selectPortals(makeState([], null))).toBe(selectPortals(makeState([], null)));
  });

  it("returns the portals array when present", () => {
    const state = makeState([], null);
    state.story.portals = [{ id: "p1", name: "Shop" }];
    expect(selectPortals(state)).toEqual([{ id: "p1", name: "Shop" }]);
  });
});

describe("selectActivePortalId", () => {
  it("returns null when activePortalId is null", () => {
    const state = makeState([], null, [], null);
    expect(selectActivePortalId(state)).toBeNull();
  });

  it("returns the active portal id when set", () => {
    const state = makeState([], null, [], "portal-xyz");
    expect(selectActivePortalId(state)).toBe("portal-xyz");
  });
});

describe("selectMainNodes", () => {
  it("returns all nodes when none have portalMembership", () => {
    const nodes = [node("n1"), node("n2")];
    const state = makeState([], null, nodes);
    expect(selectMainNodes(state)).toHaveLength(2);
  });

  it("excludes nodes with a portalMembership", () => {
    const nodes = [node("n1"), node("n2", "portal-1"), node("n3")];
    const state = makeState([], null, nodes);
    const result = selectMainNodes(state);
    expect(result.map((n) => n.id)).toEqual(["n1", "n3"]);
  });

  it("memoizes: returns same reference when inputs unchanged", () => {
    const state = makeState([], null, [node("n1")]);
    const first = selectMainNodes(state);
    const second = selectMainNodes(state);
    expect(first).toBe(second);
  });
});

describe("selectPortalNodes", () => {
  it("returns only nodes belonging to the given portalId", () => {
    const nodes = [
      node("n1", "portal-1"),
      node("n2", "portal-2"),
      node("n3", "portal-1"),
      node("n4"),
    ];
    const state = makeState([], null, nodes);
    const result = selectPortalNodes("portal-1")(state);
    expect(result.map((n) => n.id).sort()).toEqual(["n1", "n3"]);
  });

  it("returns empty array when no nodes match", () => {
    const state = makeState([], null, [node("n1", "portal-2")]);
    expect(selectPortalNodes("portal-1")(state)).toHaveLength(0);
  });

  it("memoizes: returns same reference when inputs unchanged", () => {
    const state = makeState([], null, [node("n1", "portal-1")]);
    const selector = selectPortalNodes("portal-1");
    const first = selector(state);
    const second = selector(state);
    expect(first).toBe(second);
  });
});

describe("selectPortalPaths", () => {
  it("returns paths whose both endpoints are in the portal", () => {
    const nodes = [node("n1", "portal-1"), node("n2", "portal-1"), node("n3")];
    const paths = [
      path("p1", "n1", "n2"),
      path("p2", "n1", "n3"),
      path("p3", "n3", "n1"),
    ];
    const state = makeState(paths, null, nodes);
    const result = selectPortalPaths("portal-1")(state);
    expect(result.map((p) => p.id)).toEqual(["p1"]);
  });

  it("returns empty array when no paths are fully inside the portal", () => {
    const nodes = [node("n1", "portal-1")];
    const paths = [path("p1", "n1", "n2")];
    const state = makeState(paths, null, nodes);
    expect(selectPortalPaths("portal-1")(state)).toHaveLength(0);
  });

  it("memoizes: returns same reference when inputs unchanged", () => {
    const nodes = [node("n1", "portal-1"), node("n2", "portal-1")];
    const paths = [path("p1", "n1", "n2")];
    const state = makeState(paths, null, nodes);
    const selector = selectPortalPaths("portal-1");
    const first = selector(state);
    const second = selector(state);
    expect(first).toBe(second);
  });
});

describe("selectColorMode", () => {
  it("returns the user's colour mode", () => {
    const state = makeState([], null);
    expect(selectColorMode(state)).toBe("dark");
    expect(
      selectColorMode({
        ...state,
        userData: { ...state.userData, colorMode: "light" },
      }),
    ).toBe("light");
  });

  it("resolves System from the OS's appearance", () => {
    const state = makeState([], null);
    const system = (systemAppearance: { dark: boolean; highContrast: boolean }) =>
      selectColorMode({
        ...state,
        userData: { ...state.userData, colorMode: "system" },
        layout: { ...state.layout, systemAppearance },
      });
    expect(system({ dark: true, highContrast: false })).toBe("dark");
    expect(system({ dark: false, highContrast: false })).toBe("light");
    expect(system({ dark: false, highContrast: true })).toBe("high-contrast");
  });
});

describe("selectStoryExport", () => {
  const record = { format: "zip" as const, filePath: "/out/Story.zip", exportedAt: "2026-11-29T10:58:00Z" };

  it("defaults to an HTML file, never exported", () => {
    expect(selectStoryExport(makeState([], null))).toEqual({ format: "html" });
  });

  it("defaults to the Export setting's format, the same object each time", () => {
    const state = makeState([], null);
    const zip = { ...state, userData: { ...state.userData, exportFormat: "zip" as const } };
    expect(selectStoryExport(zip)).toEqual({ format: "zip" });
    expect(selectStoryExport(zip)).toBe(selectStoryExport({ ...zip, filePath: "/stories/Other.sequill" }));
  });

  it("returns the same default each time", () => {
    const state = makeState([], null);
    expect(selectStoryExport(state)).toBe(selectStoryExport(state));
  });

  it("reads a story with a file from user data, by its path", () => {
    const state = makeState([], null);
    const withFile = {
      ...state,
      filePath: "/stories/a.sequill",
      userData: { ...state.userData, storyExports: { "/stories/a.sequill": record } },
    };
    expect(selectStoryExport(withFile)).toBe(record);
    expect(selectStoryExport({ ...withFile, filePath: "/stories/b.sequill" })).toEqual({ format: "html" });
  });

  it("reads a never-saved story from this load's unsaved export only", () => {
    const state = makeState([], null);
    const unsaved = { ...state, layout: { ...state.layout, unsavedExport: { ...record, loadCount: 0 } } };
    expect(selectStoryExport(unsaved)).toMatchObject(record);
    expect(selectStoryExport({ ...unsaved, loadCount: 1 })).toEqual({ format: "html" });
  });
});

describe("selectExplorerGroups", () => {
  const stateWithPortals = () => {
    const state = makeState([], null, [
      node("n1"),
      node("n2", "p2"),
      node("n3", "p1"),
      node("n4"),
    ]);
    state.story.portals = [
      { id: "p1", name: "Keeper's Log" },
      { id: "p2", name: "Cellar" },
    ];
    return state;
  };

  it("puts the main graph first, then portals in story order", () => {
    const groups = selectExplorerGroups(stateWithPortals());
    expect(groups.map((g) => [g.portalId, g.name])).toEqual([
      [null, "Main graph"],
      ["p1", "Keeper's Log"],
      ["p2", "Cellar"],
    ]);
  });

  it("assigns each node to its portal and keeps story order within a group", () => {
    const groups = selectExplorerGroups(stateWithPortals());
    expect(groups.map((g) => g.nodes.map((n) => n.id))).toEqual([
      ["n1", "n4"],
      ["n3"],
      ["n2"],
    ]);
  });

  it("lists an empty portal with no nodes", () => {
    const state = makeState([], null, [node("n1")]);
    state.story.portals = [{ id: "p1", name: "Empty" }];
    expect(selectExplorerGroups(state)[1].nodes).toEqual([]);
  });

  it("names the main graph in the editor's language, rebuilding when it changes", () => {
    const state = stateWithPortals();
    const groups = selectExplorerGroups(state);
    expect(selectExplorerGroups(state)).toBe(groups);
    setLocale(PSEUDO_LOCALE);
    try {
      const switched: RootState = { ...state, layout: { ...state.layout, locale: PSEUDO_LOCALE } };
      const renamed = selectExplorerGroups(switched);
      expect(renamed).not.toBe(groups);
      expect(renamed[0].name).not.toBe("Main graph");
    } finally {
      setLocale("en-US");
    }
  });

  it("returns only the main graph when the story has no portals", () => {
    expect(selectExplorerGroups(makeState([], null, [node("n1")]))).toHaveLength(1);
  });

  it("flags only the story's start node as the start", () => {
    const state = stateWithPortals();
    state.story.startNodeId = "n4";
    const flagged = selectExplorerGroups(state)
      .flatMap((g) => g.nodes)
      .filter((n) => n.data.isStartNode)
      .map((n) => n.id);
    expect(flagged).toEqual(["n4"]);
  });

  it("assigns each comment to its graph, in story order", () => {
    const state = stateWithPortals();
    state.story.comments = [
      { id: "c1", text: "", position: { x: 0, y: 0 }, width: 200, height: 80, portalMembership: "p2" },
      { id: "c2", text: "", position: { x: 0, y: 0 }, width: 200, height: 80 },
      { id: "c3", text: "", position: { x: 0, y: 0 }, width: 200, height: 80 },
    ];
    expect(selectExplorerGroups(state).map((g) => g.comments.map((c) => c.id))).toEqual([
      ["c2", "c3"],
      [],
      ["c1"],
    ]);
  });

  it("gives every graph an empty comment list when the story has none", () => {
    expect(selectExplorerGroups(stateWithPortals()).map((g) => g.comments)).toEqual([[], [], []]);
  });

  it("memoizes: returns same reference when inputs unchanged", () => {
    const state = stateWithPortals();
    expect(selectExplorerGroups(state)).toBe(selectExplorerGroups(state));
  });
});

describe("selectProblemGroups", () => {
  const withCss = (customCss: string): RootState => {
    const state = makeState([], null);
    return { ...state, story: { ...state.story, customCss } };
  };

  it("checks the story's custom CSS", () => {
    expect(selectProblemGroups(withCss(".nigth {}")).map((g) => g.key)).toContain("css");
  });

  it("recomputes when only the custom CSS changes", () => {
    const state = withCss(".node {}");
    const next = { ...state, story: { ...state.story, customCss: ".nigth {}" } };
    expect(selectProblemGroups(next)).not.toBe(selectProblemGroups(state));
  });

  it("memoizes: returns same reference when inputs unchanged", () => {
    const state = withCss(".nigth {}");
    expect(selectProblemGroups(state)).toBe(selectProblemGroups(state));
  });
});

describe("selectNodeLabels", () => {
  const labelsOf = (a: string, b: string) =>
    selectNodeLabels(makeState([], null, [contentNode("a", "", { name: a }), contentNode("b", "", { name: b })]));

  it("returns the same labels until one changes", () => {
    const labels = labelsOf("Hall", "Attic");
    expect(labels).toEqual({ a: "Hall", b: "Attic" });
    expect(labelsOf("Hall", "Attic")).toBe(labels);
    expect(labelsOf("Hall", "Cellar")).toEqual({ a: "Hall", b: "Cellar" });
  });
});

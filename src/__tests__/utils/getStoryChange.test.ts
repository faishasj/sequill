import { create } from "zustand";
import { ACTION, Story } from "@models";
import { RootState } from "@store";
import { getStoryChange } from "@utils";
import { createHistorySlice } from "../../store/slices/history-slice";
import { createLayoutSlice } from "../../store/slices/layout-slice";
import { createStorySlice } from "../../store/slices/story-slice";
import { createUserDataSlice } from "../../store/slices/user-data-slice";
import { node, numberVariable, path, portalRef, prose } from "../fixtures/storyBuilder";

const comment = { id: "note", text: "Hi", position: { x: 0, y: 0 }, width: 100, height: 50 };
const toBar = path("start", "bar");
const toCellar = path("start", "cellarRef");

const setup = (story: Partial<Story> = {}) => {
  const store = create<RootState>()((...a) => ({
    ...createUserDataSlice(...a),
    ...createHistorySlice(...a),
    ...createStorySlice(...a),
    ...createLayoutSlice(...a),
  }));
  store.getState().loadStory({
    ...store.getState().story,
    startNodeId: "start",
    nodes: [
      node("start", "Start"),
      node("bar", "Bar"),
      portalRef("cellarRef", "cellar"),
      node("steps", "Steps", { portalMembership: "cellar" }),
    ],
    paths: [toBar, toCellar],
    portals: [{ id: "cellar", name: "Cellar" }],
    variables: [numberVariable("coins")],
    ...story,
  });
  return store;
};

const undoing = (act: (state: RootState) => void, story?: Partial<Story>) => {
  const store = setup(story);
  act(store.getState());
  const before = store.getState().story;
  store.getState().undo();
  const undone = store.getState().story;
  store.getState().redo();
  return { undo: getStoryChange(before, undone), redo: getStoryChange(undone, store.getState().story) };
};

const dataOf = (state: RootState, id: string) => state.story.nodes.find((n) => n.id === id).data;

const graph = (...items: object[]) => ({ part: "graph", items: items.map((item) => expect.objectContaining(item)) });

describe("getStoryChange", () => {
  it("is null when nothing changed", () => {
    const { story } = setup().getState();
    expect(getStoryChange(story, story)).toBeNull();
  });

  it.each([
    ["content", { content: prose("New") }],
    ["paths", { pathOptions: { ignoreCapitalisation: true } }],
    ["actions", { onEnter: [{ id: "a", conditions: [], actions: [{ id: "b", variable: "coins", action: ACTION.SET, value: 1 }] }] }],
    ["properties", { name: "Stairs" }],
  ])("finds the %s tab of an edited node in a portal", (tab, data) => {
    const { undo, redo } = undoing((s) => s.updateNode("steps", { data: { ...dataOf(s, "steps"), ...data } as never }));
    const change = graph({ id: "steps", portalId: "cellar", type: "edited", tab });
    expect(undo).toEqual(change);
    expect(redo).toEqual(change);
  });

  it("has no tab for a node that moved", () => {
    const { undo } = undoing((s) => s.updateNode("steps", { position: { x: 90, y: 40 } }));
    expect(undo).toEqual(graph({ id: "steps", type: "drawn", tab: null, box: expect.objectContaining({ x: 0, y: 0 }) }));
  });

  it("finds nodes that come and go", () => {
    const { undo, redo } = undoing((s) => s.addNode(node("shelf", "Shelf", { portalMembership: "cellar" })));
    expect(undo).toEqual(graph({ id: "shelf", portalId: "cellar", type: "removed" }));
    expect(redo).toEqual(graph({ id: "shelf", portalId: "cellar", type: "added" }));
  });

  it("finds only the node when its paths come back with it", () => {
    const { undo } = undoing((s) => {
      s.beginBatch("delete node");
      s.deletePath(toBar.id);
      s.deleteNode("bar");
      s.commitBatch();
    });
    expect(undo).toEqual(graph({ id: "bar", type: "added" }));
  });

  it("finds the source of a path", () => {
    expect(undoing((s) => s.deletePath(toBar.id)).undo).toEqual(graph({ id: "start", type: "drawn", tab: null }));
    expect(undoing((s) => s.updatePath(toBar.id, { target: "start" })).undo).toEqual(graph({ id: "start", type: "drawn" }));
    expect(undoing((s) => s.updatePath(toBar.id, { data: { conditions: [], weight: 2 } })).undo).toEqual(
      graph({ id: "start", type: "edited", tab: "paths" }),
    );
  });

  it("finds reordered paths", () => {
    const { undo } = undoing((s) => s.reorderNodePaths("start", [toCellar.id, toBar.id]));
    expect(undo).toEqual(graph({ id: "start", type: "edited", tab: "paths" }));
  });

  it("finds the start node", () => {
    expect(undoing((s) => s.markNodeAsStart("bar")).undo).toEqual(graph({ id: "start", type: "drawn" }));
  });

  it("finds comments", () => {
    const { undo, redo } = undoing((s) => s.addComment({ ...comment, portalMembership: "cellar" }));
    expect(undo).toEqual(graph({ id: "note", isComment: true, portalId: "cellar", type: "removed" }));
    expect(redo).toEqual(graph({ id: "note", isComment: true, type: "added" }));
    expect(undoing((s) => s.updateComment("note", { text: "Bye" }), { comments: [comment] }).undo).toEqual(
      graph({ id: "note", type: "drawn" }),
    );
  });

  it("finds a deleted portal's nodes when it comes back, and the portal when it goes", () => {
    const { undo, redo } = undoing((s) => s.deletePortal("cellar"));
    expect(undo).toEqual(graph({ id: "steps", portalId: "cellar", type: "added" }));
    expect(redo).toEqual({ part: "portals" });
  });

  it("finds an anchor's node when its CSS changed too", () => {
    const { undo } = undoing((s) => s.setAnchor("bar", "pub"), {
      nodes: [node("start", "Start"), node("bar", "Bar", { anchor: "bar" })],
      paths: [],
      customCss: '[data-anchor="bar"] { color: red; }',
    });
    expect(undo).toEqual(graph({ id: "bar", tab: "properties" }));
  });

  it.each([
    ["variables", (s: RootState) => s.updateVariable("coins", { name: "gold" })],
    ["portals", (s: RootState) => s.updatePortal("cellar", { name: "Vault" })],
    ["settings", (s: RootState) => s.updateStory({ typewriter: true })],
    ["settings", (s: RootState) => s.updateStory({ icon: "i" })],
    ["settings", (s: RootState) => s.setMeaningModel("mdbr-leaf-mt")],
    ["theme", (s: RootState) => s.updateStory({ theme: "gloam" })],
    ["customCss", (s: RootState) => s.updateStory({ customCss: "p {}" })],
    ["script", (s: RootState) => s.updateStory({ script: "1" })],
    ["images", (s: RootState) => s.addImage({ id: "i", name: "Hall", data: "" } as never)],
    ["sounds", (s: RootState) => s.addSound({ id: "s", name: "Rain", data: "" } as never)],
  ])("finds changes to %s", (part, change) => {
    const { undo, redo } = undoing(change);
    expect(undo).toEqual({ part });
    expect(redo).toEqual({ part });
  });

  it("finds the variable when renaming it also rewrites nodes", () => {
    const { undo } = undoing((s) => s.updateVariable("coins", { name: "gold" }), {
      customCss: '[data-var="coins"] { color: gold; }',
    });
    expect(undo).toEqual({ part: "variables" });
  });
});

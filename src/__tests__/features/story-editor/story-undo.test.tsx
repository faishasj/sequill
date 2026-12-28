/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { RunProvider } from "@features/story-editor/components";
import { GraphEditor } from "@features/story-editor/components/graph-editor/graph-editor.component";
import { Inspector } from "@features/story-editor/components/inspector/inspector.component";
import { UndoSnackbar } from "@features/story-editor/components/undo-snackbar/undo-snackbar.component";
import { useStoryUndo } from "@features/story-editor/hooks/use-story-undo";
import { useStore } from "@store";
import { image, node, numberVariable, path, picture, portalRef, prose } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const VIEW = { width: 1000, height: 800 };

beforeAll(() => {
  installEditorDom();
  Object.assign(window, {
    DOMMatrixReadOnly: class {
      m22 = 1;
    },
  });
  jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(VIEW.width);
  jest.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(VIEW.height);
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const state = () => useStore.getState();
const viewport = () => document.querySelector<HTMLElement>(".react-flow__viewport").style.transform;
const dataOf = (id: string) => state().story.nodes.find((n) => n.id === id).data;
const at = (x: number, item: ReturnType<typeof node>) => ({ ...item, position: { x, y: 0 }, width: 200, height: 100 });

const Buttons = () => {
  const { undo, redo } = useStoryUndo();
  return (
    <>
      <button onClick={undo}>Undo</button>
      <button onClick={redo}>Redo</button>
    </>
  );
};

const press = (name: "Undo" | "Redo") => {
  fireEvent.click(screen.getByRole("button", { name }));
  act(() => jest.advanceTimersByTime(100));
};

const open = () => {
  openStory({
    nodes: [
      at(0, node("start", "Start")),
      at(9000, node("far", "Far")),
      at(300, portalRef("cellarRef", "cellar")),
      at(5000, node("steps", "Steps", { portalMembership: "cellar" })),
      at(0, node("loft", "Loft", { portalMembership: "attic" })),
    ],
    paths: [path("start", "far")],
    portals: [
      { id: "cellar", name: "Cellar" },
      { id: "attic", name: "Attic" },
    ],
    variables: [numberVariable("coins")],
  });
  renderWithTheme(
    <ReactFlowProvider>
      <RunProvider>
        <Buttons />
        <GraphEditor />
        <Inspector width={320} />
        <UndoSnackbar />
      </RunProvider>
    </ReactFlowProvider>,
  );
  act(() => jest.advanceTimersByTime(2000));
};

const edit = (change: () => void) => act(change);

describe("undo and redo", () => {
  it("open the portal, node and tab that changed", () => {
    open();
    edit(() => state().updateNode("steps", { data: { ...dataOf("steps"), name: "Stairs" } }));
    const before = viewport();
    press("Undo");
    expect(state().activePortalId).toBe("cellar");
    expect(state().selectedNodeIds).toEqual(["steps"]);
    expect(state().layout.inspectorTab).toBe("properties");
    expect(viewport()).not.toBe(before);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    act(() => state().setActivePortalId(null));
    press("Redo");
    expect(state().activePortalId).toBe("cellar");
  });

  it("go back to the main graph from a portal", () => {
    open();
    edit(() => state().updateNode("start", { data: { ...dataOf("start"), content: prose("Begin") } }));
    act(() => state().setActivePortalId("cellar"));
    press("Undo");
    expect(state().activePortalId).toBeNull();
    expect(state().selectedNodeIds).toEqual(["start"]);
  });

  it("move the canvas only when the change is out of view", () => {
    open();
    edit(() => state().updateNode("start", { position: { x: 60, y: 0 } }));
    edit(() => state().updateNode("far", { position: { x: 9500, y: 0 } }));
    const before = viewport();
    press("Undo");
    const moved = viewport();
    expect(moved).not.toBe(before);
    expect(state().selectedNodeIds).toEqual(["far"]);
    act(() => state().setSelection([], []));
    press("Redo");
    expect(viewport()).not.toBe(before);
    press("Undo");
    press("Undo");
    const back = viewport();
    act(() => state().setSelection([], []));
    press("Redo");
    expect(viewport()).toBe(back);
    expect(state().selectedNodeIds).toEqual([]);
  });

  it("show where a removed node was", () => {
    open();
    edit(() => state().addNode(at(7000, node("shelf", "Shelf", { portalMembership: "cellar" }))));
    const before = viewport();
    press("Undo");
    expect(state().activePortalId).toBe("cellar");
    expect(state().selectedNodeIds).toEqual([]);
    expect(viewport()).not.toBe(before);
  });

  it("select every node that comes back", () => {
    open();
    edit(() => state().deletePortal("cellar"));
    press("Undo");
    expect(state().activePortalId).toBe("cellar");
    expect(state().selectedNodeIds).toEqual(["steps"]);
  });

  it("leave a portal that undo removes", () => {
    open();
    edit(() => {
      state().beginBatch("new portal");
      state().addPortal({ id: "well", name: "Well" });
      state().addNode(at(0, portalRef("wellRef", "well", { portalMembership: "attic" })));
      state().commitBatch();
      state().setActivePortalId("well");
    });
    press("Undo");
    expect(state().activePortalId).toBe("attic");
  });

  it("stay put when the change is in several other graphs", () => {
    open();
    edit(() => {
      state().beginBatch("rename tag");
      ["steps", "loft"].forEach((id) => state().updateNode(id, { data: { ...dataOf(id), tags: ["dark"] } }));
      state().commitBatch();
    });
    press("Undo");
    expect(state().activePortalId).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Undo: Rename tag");
  });

  it("show hidden comments when one changed", () => {
    open();
    edit(() =>
      state().addComment({ id: "note", text: "Hi", position: { x: 0, y: 0 }, width: 100, height: 50, portalMembership: "attic" }),
    );
    edit(() => state().updateComment("note", { text: "Bye" }));
    act(() => state().setLayout({ commentsHidden: true }));
    press("Undo");
    expect(state().activePortalId).toBe("attic");
    expect(state().layout.commentsHidden).toBe(false);
    expect(state().selectedCommentIds).toEqual(["note"]);
  });

  it("name a change that isn't on a graph unless its panel is open", () => {
    open();
    edit(() => state().updateStory({ typewriter: true }, "set typewriter"));
    press("Undo");
    expect(screen.getByRole("status")).toHaveTextContent("Undo: Set typewriter");
    expect(state().layout.sidebarView).toBe("explorer");
    press("Redo");
    expect(screen.getByRole("status")).toHaveTextContent("Redo: Set typewriter");

    act(() => state().setLayout({ sidebarView: "settings" }));
    press("Undo");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("restart the message's timer", () => {
    open();
    edit(() => state().updateStory({ typewriter: true }));
    press("Undo");
    act(() => jest.advanceTimersByTime(4000));
    press("Redo");
    act(() => jest.advanceTimersByTime(4000));
    expect(screen.getByRole("status")).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("only name the change while Run fills the window", () => {
    open();
    edit(() => state().updateNode("steps", { data: { ...dataOf("steps"), name: "Stairs" } }, "rename node"));
    act(() => state().setLayout({ runPoppedOut: true }));
    press("Undo");
    expect(state().activePortalId).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Undo: Rename node");
  });

  it("keep a selected node selected when others changed with it", () => {
    open();
    act(() => state().selectNode("start"));
    edit(() => {
      state().beginBatch("rename tag");
      ["start", "far"].forEach((id) => state().updateNode(id, { data: { ...dataOf(id), tags: ["dark"] } }));
      state().commitBatch();
    });
    press("Undo");
    expect(state().selectedNodeIds).toEqual(["start"]);
  });

  it("undo a comment's text that's still being typed, and can redo it", () => {
    const textOf = () => state().story.comments[0].text;
    open();
    edit(() => state().addComment({ id: "note", text: "Hi", position: { x: 0, y: 0 }, width: 100, height: 50 }));
    act(() => state().setLayout({ editingCommentId: "note" }));
    act(() => jest.advanceTimersByTime(100));
    fireEvent.change(screen.getByRole("textbox", { name: "Comment" }), { target: { value: "Bye" } });
    press("Undo");
    expect(textOf()).toBe("Hi");
    expect(state().layout.editingCommentId).toBeNull();
    press("Redo");
    expect(textOf()).toBe("Bye");
  });

  it("discard an anchor that isn't valid, even if undo frees it", async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    const field = () => screen.getByRole("textbox", { name: "Anchor" });
    open();
    edit(() => state().setAnchor("far", "door"));
    act(() => {
      state().selectNode("start");
      state().setLayout({ inspectorTab: "properties" });
    });
    await user.type(field(), "door");
    press("Undo");
    expect(state().selectedNodeIds).toEqual(["far"]);
    act(() => state().selectNode("start"));
    expect(field()).toHaveValue("");
    expect(dataOf("start").anchor).toBeUndefined();
    press("Redo");
    expect(dataOf("far").anchor).toBe("door");
  });

  it.each([
    ["steps", ["steps"]],
    ["nodes in several portals", ["steps", "loft"]],
  ])("treat an image deleted from %s as a change in Assets", (_, ids) => {
    open();
    edit(() => {
      state().addImage(image("hall"));
      ids.forEach((id) => state().updateNode(id, { data: { ...dataOf(id), content: { children: [picture("hall")] } } }));
      state().deleteImage("hall");
      state().setLayout({ sidebarView: "assets" });
    });
    press("Undo");
    expect(state().activePortalId).toBeNull();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    act(() => state().setLayout({ sidebarView: "explorer" }));
    press("Redo");
    expect(state().activePortalId).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Redo: Delete image");
  });

  it("open the node when inserting its image is undone", () => {
    open();
    edit(() => {
      state().beginBatch("insert image");
      state().addImage(image("hall"));
      state().updateNode("steps", { data: { ...dataOf("steps"), content: { children: [picture("hall")] } } });
      state().commitBatch();
      state().setLayout({ sidebarView: "assets" });
    });
    press("Undo");
    expect(state().activePortalId).toBe("cellar");
  });

  it("deselect a comment on the graph they leave", () => {
    open();
    edit(() => {
      state().addComment({ id: "note", text: "Hi", position: { x: 0, y: 0 }, width: 100, height: 50 });
      state().addNode(at(0, node("shelf", "Shelf", { portalMembership: "cellar" })));
    });
    act(() => state().selectComment("note"));
    press("Undo");
    expect(state().activePortalId).toBe("cellar");
    expect(state().selectedCommentIds).toEqual([]);
  });

  it("undo an anchor that's still being typed, and can redo it", async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    open();
    edit(() => state().updateNode("steps", { position: { x: 5100, y: 0 } }));
    act(() => {
      state().selectNode("start");
      state().setLayout({ inspectorTab: "properties" });
    });
    await user.type(screen.getByRole("textbox", { name: "Anchor" }), "door");
    press("Undo");
    expect(dataOf("start").anchor).toBeUndefined();
    press("Undo");
    expect(state().activePortalId).toBe("cellar");
    press("Redo");
    press("Redo");
    expect(dataOf("start").anchor).toBe("door");
    expect(state().activePortalId).toBeNull();
  });
});

/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { Explorer } from "@features/story-editor/components";
import { newComment, newForkNode, Sound } from "@models";
import { useStore } from "@store";
import { node, portalRef } from "../../fixtures/storyBuilder";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const scrolledTo: string[] = [];
const rowTops = new Map<string, number>();

beforeAll(() => {
  global.ResizeObserver = class {
    constructor(private report: ResizeObserverCallback) {}
    observe = () => this.report([{ contentRect: new DOMRect(0, 0, 100, 800) } as ResizeObserverEntry], this);
    unobserve = jest.fn();
    disconnect = jest.fn();
  };
  Object.assign(window, { menuAPI: { updateUndoLabel: jest.fn(), updateRedoLabel: jest.fn() } });
  window.matchMedia = jest.fn().mockReturnValue({ matches: false });
  Element.prototype.scrollIntoView = function (this: HTMLElement) {
    scrolledTo.push(this.dataset.explorerItem ?? "");
  };
  jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const id = (this as HTMLElement).dataset.explorerItem;
    return id ? new DOMRect(0, rowTops.get(id) ?? 0, 100, 24) : new DOMRect(0, 0, 100, 100);
  });
});

const comment = { ...newComment({ x: 0, y: 0 }), id: "todo", text: "Todo" };

beforeEach(() => {
  scrolledTo.length = 0;
  rowTops.clear();
  act(() =>
    useStore.getState().loadStory({
      ...useStore.getState().story,
      nodes: [
        node("start", "Start"),
        portalRef("callsInn", "inn"),
        node("bar", "Bar", { portalMembership: "inn" }),
      ],
      portals: [{ id: "inn", name: "The Inn" }],
      comments: [comment],
      startNodeId: "start",
    }),
  );
  renderWithTheme(
    <ReactFlowProvider>
      <Explorer />
    </ReactFlowProvider>,
  );
});

const select = (nodes: string[], comments: string[] = []) =>
  act(() => useStore.getState().setSelection(nodes, comments));

const row = (name: string) => screen.getByRole("button", { name });

const enterPortal = (id: string | null) => act(() => useStore.getState().setActivePortalId(id));

const list = () => screen.getByRole("region", { name: "Portals" }).parentElement as HTMLElement;

const nodeRow = "The Inn PORTAL";
const portalRow = "The Inn";

it("lists a fork by its name", () => {
  const fork = newForkNode();
  fork.data.name = "Where to?";
  act(() =>
    useStore.getState().loadStory({
      ...useStore.getState().story,
      nodes: [node("start", "Start"), fork],
    }),
  );
  expect(row("Where to? FORK")).toBeInTheDocument();
});

describe("following the selection", () => {
  it("scrolls to a node or comment selected elsewhere", () => {
    rowTops.set("callsInn", 200).set("todo", 200);
    select(["callsInn"]);
    expect(scrolledTo).toEqual(["callsInn"]);
    select([], ["todo"]);
    expect(scrolledTo).toEqual(["callsInn", "todo"]);
  });

  it("stays put when the row is already on screen", () => {
    select(["start"]);
    expect(scrolledTo).toEqual([]);
  });

  it("stays put when the row was clicked", async () => {
    rowTops.set("start", 200);
    await userEvent.click(row("Start START"));
    expect(useStore.getState().selectedNodeIds).toEqual(["start"]);
    expect(scrolledTo).toEqual([]);
  });

  it("opens the collapsed portal and section holding the node", async () => {
    rowTops.set("bar", 200);
    await userEvent.click(row("Collapse The Inn"));
    await userEvent.click(row("▾ Portals 1"));
    act(() => {
      useStore.getState().setActivePortalId("inn");
      useStore.getState().setSelection(["bar"], []);
    });
    expect(row("Bar")).toBeInTheDocument();
    expect(scrolledTo).toEqual(["bar"]);
  });

  it("lets a section collapse over the selected node", async () => {
    select(["start"]);
    await userEvent.click(row("▾ Main graph"));
    expect(screen.queryByRole("button", { name: "Start START" })).not.toBeInTheDocument();
  });
});

describe("following the open portal", () => {
  it("brings a portal entered elsewhere to the top, even when it's already on screen", () => {
    rowTops.set("inn", 50);
    enterPortal("inn");
    expect(list().scrollTop).toBe(50);
  });

  it("brings it to the top again when it's entered again", () => {
    rowTops.set("inn", 200);
    enterPortal("inn");
    enterPortal(null);
    list().scrollTop = 0;
    enterPortal("inn");
    expect(list().scrollTop).toBe(200);
  });

  it("opens a collapsed Portals section, leaving the portal itself collapsed", async () => {
    rowTops.set("inn", 200);
    await userEvent.click(row("Collapse The Inn"));
    await userEvent.click(row("▾ Portals 1"));
    enterPortal("inn");
    expect(list().scrollTop).toBe(200);
    expect(row("Expand The Inn")).toBeInTheDocument();
  });

  it("stays put when the portal's row was clicked, then follows it again", async () => {
    rowTops.set("inn", 200);
    await userEvent.click(row(portalRow));
    expect(useStore.getState().activePortalId).toBe("inn");
    expect(list().scrollTop).toBe(0);
    enterPortal(null);
    enterPortal("inn");
    expect(list().scrollTop).toBe(200);
  });

  it("stays put when a node inside the portal was clicked", async () => {
    rowTops.set("inn", 200).set("bar", 200);
    await userEvent.click(row("Bar"));
    expect(useStore.getState()).toMatchObject({ activePortalId: "inn", selectedNodeIds: ["bar"] });
    expect(scrolledTo).toEqual([]);
    expect(list().scrollTop).toBe(0);
  });
});

describe("double-clicking a placed portal", () => {
  it("selects it on the first click, then enters it and scrolls to its row", async () => {
    rowTops.set("inn", 200);
    await userEvent.click(row(nodeRow));
    expect(useStore.getState()).toMatchObject({ activePortalId: null, selectedNodeIds: ["callsInn"] });
    await userEvent.dblClick(row(nodeRow));
    expect(useStore.getState()).toMatchObject({ activePortalId: "inn", selectedNodeIds: [] });
    expect(list().scrollTop).toBe(200);
  });

  it("does nothing more for a portal that was deleted", async () => {
    act(() => useStore.getState().deletePortal("inn"));
    await userEvent.dblClick(row("Missing portal PORTAL"));
    expect(useStore.getState()).toMatchObject({ activePortalId: null, selectedNodeIds: ["callsInn"] });
  });
});

describe("resizing Variables and Sounds", () => {
  const handle = (name: string) => screen.getByRole("separator", { name });
  const height = (name: string) => Number(handle(name).getAttribute("aria-valuenow"));
  const press = async (name: string, key: string) => {
    act(() => handle(name).focus());
    await userEvent.keyboard(key);
  };

  it("grows Variables alone while Sounds is collapsed", async () => {
    expect(screen.queryByRole("separator", { name: "Resize sounds" })).not.toBeInTheDocument();
    const before = height("Resize variables");
    await press("Resize variables", "{ArrowUp}");
    expect(height("Resize variables")).toBe(before + 16);
  });

  it("grows Sounds into Variables, and Variables without changing Sounds", async () => {
    await userEvent.click(row("▸ Sounds 0"));
    const variables = height("Resize variables");
    const sounds = height("Resize sounds");
    await press("Resize sounds", "{ArrowUp}");
    expect([height("Resize variables"), height("Resize sounds")]).toEqual([variables - 16, sounds + 16]);
    await press("Resize variables", "{ArrowUp}{ArrowUp}");
    expect([height("Resize variables"), height("Resize sounds")]).toEqual([variables + 16, sounds + 16]);
  });
});

describe("the Sounds pane", () => {
  const sound: Sound = { id: "bell", name: "bell", data: "", file: "bell.mp3", duration: 3 };
  const load = (sounds: Sound[]) =>
    act(() => useStore.getState().loadStory({ ...useStore.getState().story, sounds }));

  it("starts collapsed in a story with no sounds", async () => {
    expect(row("▸ Sounds 0")).toBeInTheDocument();
    await userEvent.click(row("▸ Sounds 0"));
    expect(screen.getByText("No sounds")).toBeInTheDocument();
  });

  it("opens for the story's first sound, wherever it was added", () => {
    act(() => useStore.getState().addSound(sound));
    expect(row("▾ Sounds 1")).toBeInTheDocument();
  });

  it("opens when something links to it", async () => {
    load([sound]);
    await userEvent.click(row("▾ Sounds 1"));
    expect(row("▸ Sounds 1")).toBeInTheDocument();
    act(() => useStore.getState().setLayout({ explorerFocus: "sounds" }));
    expect(row("▾ Sounds 1")).toBeInTheDocument();
    await userEvent.click(row("▾ Sounds 1"));
    expect(row("▸ Sounds 1")).toBeInTheDocument();
  });

  it("follows the story opened next, whatever was open before", () => {
    load([sound]);
    expect(row("▾ Sounds 1")).toBeInTheDocument();
    load([]);
    expect(row("▸ Sounds 0")).toBeInTheDocument();
  });

  it("stays as it is when the last sound is deleted", () => {
    load([sound]);
    act(() => useStore.getState().deleteSound("bell"));
    expect(row("▾ Sounds 0")).toBeInTheDocument();
  });
});

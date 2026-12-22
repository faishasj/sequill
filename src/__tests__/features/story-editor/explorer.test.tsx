/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { Explorer } from "@features/story-editor/components";
import { newComment } from "@models";
import { useStore } from "@store";
import { node, portalRef } from "../../fixtures/storyBuilder";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const LIST = { top: 0, bottom: 100 };

const scrolledTo: string[] = [];
const offScreen = new Set<string>();

beforeAll(() => {
  global.ResizeObserver = class {
    observe = jest.fn();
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
    const { top, bottom } = id && offScreen.has(id) ? { top: 200, bottom: 224 } : LIST;
    return new DOMRect(0, top, 100, bottom - top);
  });
});

const comment = { ...newComment({ x: 0, y: 0 }), id: "todo", text: "Todo" };

beforeEach(() => {
  scrolledTo.length = 0;
  offScreen.clear();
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

describe("following the selection", () => {
  it("scrolls to a node or comment selected elsewhere", () => {
    offScreen.add("callsInn").add("todo");
    select(["callsInn"]);
    expect(scrolledTo).toEqual(["callsInn"]);
    select([], ["todo"]);
    expect(scrolledTo).toEqual(["callsInn", "todo"]);
  });

  it("stays put when the row is already on screen", () => {
    select(["start"]);
    offScreen.add("callsInn");
    select(["callsInn", "bar"]);
    expect(scrolledTo).toEqual([]);
  });

  it("stays put when the row was clicked", async () => {
    offScreen.add("start");
    await userEvent.click(row("Start START"));
    expect(useStore.getState().selectedNodeIds).toEqual(["start"]);
    expect(scrolledTo).toEqual([]);
  });

  it("opens the closed portal and section holding the node", async () => {
    offScreen.add("bar");
    await userEvent.click(row("Collapse The Inn"));
    await userEvent.click(row("▾ Main graph"));
    select(["bar"]);
    expect(row("Bar")).toBeInTheDocument();
    expect(scrolledTo).toEqual(["bar"]);
  });

  it("lets a portal close over the selected node", async () => {
    select(["bar"]);
    await userEvent.click(row("Collapse The Inn"));
    expect(screen.queryByRole("button", { name: "Bar" })).not.toBeInTheDocument();
  });
});

describe("portal rows", () => {
  it("selects the portal's node on a click and enters the portal on a double-click", async () => {
    await userEvent.click(row("The Inn PORTAL"));
    expect(useStore.getState()).toMatchObject({ activePortalId: null, selectedNodeIds: ["callsInn"] });
    await userEvent.dblClick(row("The Inn PORTAL"));
    expect(useStore.getState()).toMatchObject({ activePortalId: "inn", selectedNodeIds: [] });
  });

  it("renames and deletes the portal from the row's menu", async () => {
    fireEvent.contextMenu(row("The Inn PORTAL"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Rename portal…" }));
    await userEvent.clear(screen.getByLabelText("Name"));
    await userEvent.type(screen.getByLabelText("Name"), "The Tavern{Enter}");
    expect(useStore.getState().story.portals).toEqual([{ id: "inn", name: "The Tavern" }]);

    fireEvent.contextMenu(row("The Tavern PORTAL"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Delete portal…" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(useStore.getState().story.portals).toEqual([]);
  });

  it("lists a portal as unused once nothing places it", () => {
    expect(screen.queryByRole("region", { name: "Unused portals" })).not.toBeInTheDocument();
    act(() => useStore.getState().deleteNode("callsInn"));
    expect(screen.getByRole("region", { name: "Unused portals" })).toHaveTextContent("The Inn");
  });
});

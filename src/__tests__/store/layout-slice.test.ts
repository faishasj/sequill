import { create } from "zustand";
import {
  createLayoutSlice,
  initialLayoutState,
  LayoutSlice,
  LayoutState,
} from "../../store/slices/layout-slice";

const makeStore = (layout: Partial<LayoutState> = {}) => {
  const store = create<LayoutSlice>()((...a) => createLayoutSlice(...a));
  store.getState().setLayout(layout);
  return store;
};

describe("toggleSidebarView", () => {
  it("opens the explorer by default", () => {
    expect(makeStore().getState().layout.sidebarView).toBe("explorer");
  });

  it("switches to a different view", () => {
    const store = makeStore();
    store.getState().toggleSidebarView("settings");
    expect(store.getState().layout.sidebarView).toBe("settings");
  });

  it("collapses the sidebar when the active view is toggled again", () => {
    const store = makeStore({ sidebarView: "export" });
    store.getState().toggleSidebarView("export");
    expect(store.getState().layout.sidebarView).toBeNull();
  });

  it("reopens a collapsed sidebar on the requested view", () => {
    const store = makeStore({ sidebarView: null });
    store.getState().toggleSidebarView("settings");
    expect(store.getState().layout.sidebarView).toBe("settings");
  });
});

describe("toggleRunPane", () => {
  it("shows the variables pane by default", () => {
    expect(makeStore().getState().layout.runPane).toBe("variables");
  });

  it("replaces the open pane, so only one shows at a time", () => {
    const store = makeStore({ runPane: "variables" });
    store.getState().toggleRunPane("style");
    expect(store.getState().layout.runPane).toBe("style");
  });

  it("hides the pane when the open one is toggled again", () => {
    const store = makeStore({ runPane: "style" });
    store.getState().toggleRunPane("style");
    expect(store.getState().layout.runPane).toBeNull();
  });

  it("opens the requested pane when none is shown", () => {
    const store = makeStore({ runPane: null });
    store.getState().toggleRunPane("variables");
    expect(store.getState().layout.runPane).toBe("variables");
  });
});

describe("requestRun", () => {
  it("opens the panel on the Run tab and bumps the request counter", () => {
    const store = makeStore({ panelOpen: false, panelTab: "problems" });
    store.getState().requestRun();

    expect(store.getState().layout).toMatchObject({
      panelOpen: true,
      panelTab: "run",
      runRequest: initialLayoutState.runRequest + 1,
    });
  });

  it("pops the run out when the Run tab is already open", () => {
    const store = makeStore({ panelOpen: true, panelTab: "run" });
    store.getState().requestRun();

    expect(store.getState().layout).toMatchObject({
      runPoppedOut: true,
      panelOpen: false,
      runRequest: 1,
    });
  });

  it("switches an open panel from Problems to the Run tab without popping out", () => {
    const store = makeStore({ panelOpen: true, panelTab: "problems" });
    store.getState().requestRun();

    expect(store.getState().layout).toMatchObject({
      runPoppedOut: false,
      panelOpen: true,
      panelTab: "run",
    });
  });

  it("increments on every request so repeated runs restart", () => {
    const store = makeStore();
    store.getState().requestRun();
    store.getState().requestRun();
    expect(store.getState().layout.runRequest).toBe(2);
  });

  it("leaves the docked panel alone while the run is popped out", () => {
    const store = makeStore({ runPoppedOut: true, panelOpen: false, panelTab: "problems" });
    store.getState().requestRun();

    expect(store.getState().layout).toMatchObject({
      panelOpen: false,
      panelTab: "problems",
      runRequest: 1,
    });
  });
});

describe("editRunPane", () => {
  it("opens the Run tab on the Style pane and asks it to focus the editor", () => {
    const store = makeStore({ panelOpen: false, panelTab: "problems", runPane: "variables" });
    store.getState().editRunPane("style");

    expect(store.getState().layout).toMatchObject({
      panelOpen: true,
      panelTab: "run",
      runPane: "style",
      runPaneFocus: "style",
    });
  });

  it("switches the pop-out to the Style pane without opening the docked panel", () => {
    const store = makeStore({ runPoppedOut: true, panelOpen: false, panelTab: "problems", runPane: null });
    store.getState().editRunPane("style");

    expect(store.getState().layout).toMatchObject({ panelOpen: false, panelTab: "problems", runPane: "style" });
  });
});

describe("setLayout", () => {
  it("merges partial updates", () => {
    const store = makeStore();
    store.getState().setLayout({ panelHeight: 400 });

    expect(store.getState().layout).toEqual({ ...initialLayoutState, panelHeight: 400 });
  });
});

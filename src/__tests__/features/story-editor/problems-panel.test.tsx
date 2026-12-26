/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { ProblemFilters, ProblemsPanel } from "@features/story-editor/components/problems";
import { useStore } from "@store";
import { node, path, playSound, sound, textVariable } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => installEditorDom());

const setup = (story: Parameters<typeof openStory>[0] = {}) => {
  openStory({
    nodes: [node("start", "Start"), node("end", "End", { isEndNode: true })],
    paths: [path("start", "end")],
    ...story,
  });
  renderWithTheme(
    <ReactFlowProvider>
      <ProblemFilters />
      <ProblemsPanel />
    </ReactFlowProvider>,
  );
};

const layout = () => useStore.getState().layout;
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const deletedSound = { nodes: [node("start", "Start", { isEndNode: true, onEnter: playSound("gone") })], paths: [] as never[] };

describe("ProblemsPanel", () => {
  it("says when there are none", () => {
    setup();
    expect(screen.getByText("No problems in this story")).toBeInTheDocument();
  });

  it("lists a sound's problems under its name, and goes to the Explorer", async () => {
    setup({ sounds: [sound("bell")] });
    act(() => useStore.getState().setLayout({ sidebarView: "settings" }));
    await userEvent.click(button("bell SOUND 1"));
    expect(layout()).toMatchObject({ sidebarView: "explorer", explorerFocus: "sounds" });
    expect(button("Never used")).toBeInTheDocument();
  });

  it("follows the story as it changes", () => {
    setup({ sounds: [sound("bell")] });
    act(() => useStore.getState().deleteSound("bell"));
    expect(screen.getByText("No problems in this story")).toBeInTheDocument();
  });

  it("opens the Actions tab of a node that plays a deleted sound", async () => {
    setup(deletedSound);
    await userEvent.click(button("On enter action uses a deleted sound"));
    expect(useStore.getState().selectedNodeIds).toEqual(["start"]);
    expect(layout().inspectorTab).toBe("actions");
  });

  it("goes to a variable, a portal, the script and the CSS", async () => {
    setup({
      variables: [textVariable("name")],
      portals: [{ id: "inn", name: "The Inn" }],
      script: "sequill.define(",
      customCss: "[data-tags~=\"gone\"] { color: red; }",
    });
    act(() => useStore.getState().setLayout({ sidebarView: "settings" }));
    await userEvent.click(button(/^name.*VARIABLE/));
    expect(layout()).toMatchObject({ sidebarView: "explorer", explorerFocus: "variables" });
    await userEvent.click(button(/^The Inn PORTAL/));
    expect(useStore.getState().activePortalId).toBe("inn");
    await userEvent.click(button(/^Script/));
    expect(layout()).toMatchObject({ runPane: "script", runPaneFocus: "script" });
    await userEvent.click(button(/^Custom CSS/));
    expect(layout()).toMatchObject({ runPane: "style", runPaneFocus: "style" });
  });

  it("collapses a group, or all of them", async () => {
    setup({ sounds: [sound("bell"), sound("rain")] });
    expect(screen.getAllByText("Never used")).toHaveLength(2);
    await userEvent.click(button("Collapse bell"));
    expect(screen.getAllByText("Never used")).toHaveLength(1);
    await userEvent.click(button("Collapse all"));
    expect(screen.queryByText("Never used")).not.toBeInTheDocument();
    await userEvent.click(button("Expand all"));
    expect(screen.getAllByText("Never used")).toHaveLength(2);
  });

  it("hides warnings, saying how many", async () => {
    setup({ ...deletedSound, sounds: [sound("bell")] });
    const list = within(screen.getByRole("list", { name: "Problems" }));
    await userEvent.click(button("1 warning"));
    expect(list.queryByText("Never used")).not.toBeInTheDocument();
    expect(list.getByText("On enter action uses a deleted sound")).toBeInTheDocument();
    expect(list.getByText("1 warning hidden")).toBeInTheDocument();
  });
});

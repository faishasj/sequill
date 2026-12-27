/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { PathsTab } from "@features/story-editor/components";
import { useStore } from "@store";
import { node, path, responseIs } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => installEditorDom());

const paths = () => useStore.getState().story.paths;
const targets = () => screen.queryAllByRole("button", { name: /^Go to / }).map((button) => button.textContent);

describe("deleting a path", () => {
  it("removes only that path, conditions included, in one undo step", async () => {
    const toBoat = path("start", "boat", [responseIs("row")]);
    const toHome = path("start", "home");
    const elsewhere = path("boat", "home");
    openStory({
      nodes: [node("start", "Start"), node("boat", "Boat"), node("home", "Home")],
      paths: [toBoat, toHome, elsewhere],
    });
    act(() => useStore.getState().setSelection(["start"], []));
    renderWithTheme(
      <ReactFlowProvider>
        <PathsTab />
      </ReactFlowProvider>,
    );

    await userEvent.click(screen.getAllByRole("button", { name: "Delete path" })[0]);
    expect(paths()).toEqual([toHome, elsewhere]);
    expect(targets()).toEqual(["Home"]);

    await userEvent.click(screen.getByRole("button", { name: "Delete path" }));
    expect(paths()).toEqual([elsewhere]);
    expect(screen.getByText("Connect this node to another to add a path.")).toBeInTheDocument();

    undo();
    undo();
    expect(paths()).toEqual([toBoat, toHome, elsewhere]);
    expect(targets()).toEqual(["Boat", "Home"]);
  });
});

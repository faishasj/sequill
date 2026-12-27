/**
 * @jest-environment jsdom
 */
import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { ReactFlowProvider } from "@xyflow/react";
import { GraphEditor } from "@features/story-editor/components/graph-editor/graph-editor.component";
import { node } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => {
  installEditorDom();
  Object.assign(window, {
    DOMMatrixReadOnly: class {
      m22 = 1;
    },
  });
  jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(200);
  jest.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(100);
});

const getZoomLevels = (farNodeX: number) => {
  openStory({ nodes: [node("start", "Start"), { ...node("far", "Far"), position: { x: farNodeX, y: 0 } }] });
  renderWithTheme(
    <ReactFlowProvider>
      <GraphEditor />
    </ReactFlowProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /^Zoom level/ }));
  return screen.getAllByRole("menuitem").map((item) => item.textContent);
};

describe("GraphEditor", () => {
  it.each([
    [0, "50%"],
    [600, "25%"],
    [2000, "10%"],
  ])("offers zoom levels down to one that fits a node %ipx away", (farNodeX, lowest) => {
    expect(getZoomLevels(farNodeX)[0]).toBe(lowest);
  });
});

/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen } from "@testing-library/react";
import { ReactFlowProvider } from "@xyflow/react";
import { useStore } from "@store";
import { NodeKindIcon, VariableIcon } from "@ui";
import { Explorer } from "@features/story-editor/components";
import { GraphEditor } from "@features/story-editor/components/graph-editor/graph-editor.component";
import { node, numberVariable, prose } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

jest.mock("@ui", () => ({
  ...jest.requireActual("@ui"),
  NodeKindIcon: jest.fn((): null => null),
  VariableIcon: jest.fn((): null => null),
}));

const drawnNodes = NodeKindIcon as unknown as jest.Mock;
const drawnVariables = VariableIcon as unknown as jest.Mock;

const type = (id: string, text: string) =>
  act(() => {
    const { story, updateNode } = useStore.getState();
    const { data } = story.nodes.find((n) => n.id === id);
    updateNode(id, { data: { ...data, content: prose(text) } });
  });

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

const nodes = ["start", "bar", "cellar", "attic"].map((name) => node(name, "", { name }));

const editStory = () => {
  openStory({
    nodes,
    paths: [{ id: "toBar", source: "start", target: "bar", data: { conditions: [] } }],
    variables: [numberVariable("coins")],
  });
  renderWithTheme(
    <ReactFlowProvider>
      <Explorer />
      <GraphEditor />
    </ReactFlowProvider>,
  );
  type("cellar", "Dark");
  drawnNodes.mockClear();
  drawnVariables.mockClear();
};

it("shows the new text on the canvas", () => {
  editStory();
  type("cellar", "Darker");
  expect(screen.getByText("Darker")).toBeInTheDocument();
});

it("doesn't redraw the other nodes or the variables", () => {
  editStory();
  type("cellar", "Darker");
  expect(drawnNodes.mock.calls.length).toBeGreaterThan(0);
  expect(drawnNodes.mock.calls.length).toBeLessThan(nodes.length);
  expect(drawnVariables).not.toHaveBeenCalled();
});

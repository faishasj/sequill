/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReactFlowProvider } from "@xyflow/react";
import { ActionsTab, ContentTab, PathsTab, RunProvider } from "@features/story-editor/components";
import { Condition, CONNECTIVE, Node, PATH_TYPE, Story, VARIABLE_TYPE } from "@models";
import { useStore } from "@store";
import { readMeaningModel } from "../../fixtures/meaning";
import {
  blocksNode,
  branch,
  conditional,
  fork,
  mapVariable,
  node,
  paragraph,
  path,
  responseIs,
  responseMeans,
  set,
  textMeans,
  textVariable,
} from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

beforeAll(() => installEditorDom({ readMeaningModel: async () => readMeaningModel() }));

const setup = async (Tab: React.FC, start: Node, story: Partial<Story> = {}) => {
  openStory({
    nodes: [start, node("a", "A"), node("b", "B")],
    variables: [textVariable("plan"), textVariable("mood")],
    startNodeId: start.id,
    ...story,
  });
  act(() => useStore.getState().selectNode(start.id));
  await act(async () => {
    renderWithTheme(
      <ReactFlowProvider>
        <RunProvider>
          <Tab />
        </RunProvider>
      </ReactFlowProvider>,
    );
  });
};

const or = (condition: Condition): Condition => ({ ...condition, connective: CONNECTIVE.OR });
const fields = () => screen.queryAllByPlaceholderText("Test a value");
const test = async (field: HTMLElement, value: string) => {
  await userEvent.type(field, value);
  await screen.findAllByRole("listitem");
};
const phrases = () => screen.queryAllByRole("listitem").map((row) => /“(.*)”/.exec(row.textContent)[1]);
const winner = () => screen.queryAllByRole("listitem").filter((row) => row.dataset.wins);

describe("the Paths tab", () => {
  const paths = [
    path("start", "a", [textMeans("plan", "sneak past the guard")]),
    path("start", "b", [textMeans("plan", "break down the gate")]),
  ];

  it("tests a variable against every path's phrases on a node that takes no reply", async () => {
    await setup(PathsTab, fork("start"), { paths });
    expect(screen.getByRole("heading", { name: "Variable matching" })).toBeInTheDocument();
    await test(screen.getByRole("textbox", { name: "plan" }), "smash the gate");
    expect(phrases()).toEqual(["break down the gate", "sneak past the guard"]);
    expect(winner()).toEqual([screen.getAllByRole("listitem")[0]]);
  });

  it("uses the story's minimum similarity", async () => {
    await setup(PathsTab, fork("start"), { paths, meaningThreshold: 99 });
    await test(fields()[0], "smash the gate");
    expect(winner()).toEqual([]);
  });

  it("scores phrases with their variables filled in", async () => {
    await setup(PathsTab, fork("start"), {
      paths: [path("start", "a", [textMeans("plan", "attack {{foe}}")]), path("start", "b", [textMeans("plan", "run from the troll")])],
      variables: [textVariable("plan"), textVariable("foe", "troll")],
    });
    await test(fields()[0], "attack the troll");
    expect(phrases()).toEqual(["attack troll", "run from the troll"]);
    expect(winner()).toEqual([screen.getAllByRole("listitem")[0]]);
  });

  it("has a field for each variable or map entry", async () => {
    await setup(PathsTab, fork("start"), {
      paths: [
        ...paths,
        path("start", "a", [textMeans("mood", "happy"), { ...textMeans("notes", "a warning"), key: "door" }]),
      ],
      variables: [textVariable("plan"), textVariable("mood"), mapVariable("notes", VARIABLE_TYPE.TEXT)],
    });
    expect(fields()).toEqual(["plan", "mood", "notes.door"].map((name) => screen.getByRole("textbox", { name })));
  });

  it("keeps a Text node's reply apart from its variables", async () => {
    await setup(PathsTab, node("start", "Start"), {
      paths: [path("start", "a", [responseMeans("go north"), textMeans("mood", "happy")])],
    });
    expect(screen.getByLabelText("Test reply")).toBeInTheDocument();
    expect(fields()).toEqual([screen.getByRole("textbox", { name: "mood" })]);
  });

  it("shows nothing when only replies are matched by meaning", async () => {
    await setup(PathsTab, node("start", "Start"), {
      paths: [path("start", "a", [responseMeans("go north")]), path("start", "b", [responseIs("stop")])],
    });
    expect(screen.queryByRole("heading", { name: "Variable matching" })).not.toBeInTheDocument();
    expect(fields()).toEqual([]);
  });
});

describe("the Actions tab", () => {
  it("tests each action's own phrases, in its card", async () => {
    const [first] = set("mood", "bold");
    await setup(
      ActionsTab,
      node("start", "Start", {
        onEnter: [
          { ...first, id: "1", conditions: [textMeans("plan", "attack the guard"), or(textMeans("plan", "break down the gate"))] },
          { ...first, id: "2", conditions: [textMeans("plan", "sneak past the guard")] },
          { ...first, id: "3" },
        ],
      }),
    );
    expect(fields()).toHaveLength(2);
    await test(fields()[0], "smash the gate");
    expect(phrases()).toEqual(["break down the gate", "attack the guard"]);
    expect(winner()).toEqual([screen.getAllByRole("listitem")[0]]);
  });
});

describe("conditional text's popover", () => {
  const content = [
    conditional(
      branch([textMeans("plan", "sneak past the guard")], paragraph("You keep to the wall.")),
      branch([textMeans("plan", "break down the gate")], paragraph("You run at it.")),
      branch([], paragraph("You wait.")),
    ),
  ];
  const open = async (label: RegExp) => {
    await userEvent.click(screen.getByRole("button", { name: label }));
    return waitFor(() => screen.getByRole("button", { name: "+ Branch" }));
  };

  it("tests against every branch's phrases", async () => {
    await setup(ContentTab, blocksNode("start", content, { pathType: PATH_TYPE.AUTO }));
    expect(fields()).toEqual([]);
    await open(/sneak past the guard/);
    await test(fields()[0], "smash the gate");
    expect(phrases()).toEqual(["break down the gate", "sneak past the guard"]);
    expect(within(winner()[0]).getByText("“break down the gate”")).toBeInTheDocument();
  });

  it("shows nothing on a branch without means", async () => {
    await setup(ContentTab, blocksNode("start", content, { pathType: PATH_TYPE.AUTO }));
    await open(/otherwise$/);
    expect(fields()).toEqual([]);
  });
});

/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PreviewPanel, RunProvider } from "@features/story-editor/components";
import { MeaningRows } from "@features/story-editor/components/tabs/paths-tab/meaning-rows.component";
import { Story } from "@models";
import { useStore } from "@store";
import { LOADING_DELAY } from "@utils";
import { FrameReport } from "../../../lib/story-frame";
import { readMeaningModel } from "../../fixtures/meaning";
import { fork, node, path, responseMeans, textMeans, textVariable } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory } from "../../helpers/editor";
import { renderWithTheme } from "../../helpers/renderWithTheme";

let progress: (bytesRead: number) => void;
let finish: (bytes: Uint8Array | null) => void;

beforeAll(() =>
  installEditorDom({
    readMeaningModel: (_id, onProgress) => {
      progress = onProgress;
      return new Promise((resolve) => (finish = resolve));
    },
  }),
);

beforeEach(() => jest.useFakeTimers());

afterEach(async () => {
  await act(async () => finish(null));
  jest.useRealTimers();
});

const wait = (ms = LOADING_DELAY) => act(() => jest.advanceTimersByTime(ms));
const bar = () => screen.queryByRole("progressbar", { name: "Loading meaning model" });

describe("the Run tab", () => {
  const run = (story: Partial<Story>) => {
    openStory({ meaningModel: "mdbr-leaf-mt", ...story });
    renderWithTheme(
      <RunProvider>
        <PreviewPanel />
      </RunProvider>,
    );
  };

  it("shows a slow model's progress until it has loaded", async () => {
    run({
      nodes: [fork("fork"), node("happy", "Happy")],
      paths: [path("fork", "happy", [textMeans("mood", "happy")])],
      variables: [textVariable("mood", "glad")],
      startNodeId: "fork",
    });
    expect(bar()).not.toBeInTheDocument();
    wait();
    expect(bar()).not.toHaveAttribute("aria-valuenow");
    expect(screen.getByText("The story starts when it's ready.")).toBeInTheDocument();
    act(() => progress(14_000_000));
    expect(bar()).toHaveAttribute("aria-valuenow", "58");
    expect(screen.getByText("14 of 24 MB")).toBeInTheDocument();
    await act(async () => finish(null));
    expect(bar()).not.toBeInTheDocument();
  });

  it("says the story waits when a run restarts before its model has loaded", () => {
    run({ nodes: [fork("fork"), node("happy", "Happy")], paths: [path("fork", "happy")], startNodeId: "fork" });
    const report = (type: FrameReport["type"]) =>
      act(() => {
        const source = screen.getByTitle<HTMLIFrameElement>("Run output").contentWindow;
        window.dispatchEvent(new MessageEvent("message", { data: { type }, source }));
      });
    report("drawn");
    act(() =>
      useStore.getState().updateStory(
        {
          paths: [path("fork", "happy", [textMeans("mood", "happy")])],
          variables: [textVariable("mood", "glad")],
        },
        "change",
      ),
    );
    wait();
    expect(screen.getByText("Replies wait until it's ready.")).toBeInTheDocument();
    report("restart");
    expect(screen.getByText("The story starts when it's ready.")).toBeInTheDocument();
  });

  it("shows nothing for a story that doesn't match by meaning", () => {
    run({});
    wait();
    expect(bar()).not.toBeInTheDocument();
  });
});

describe("Test reply", () => {
  it("shows the model loading where the scores will be", async () => {
    openStory();
    renderWithTheme(
      <MeaningRows paths={[path("a", "b", [responseMeans("go north")])]} setPathOptions={jest.fn()} labelWidth={90} />,
    );
    wait();
    expect(bar()).not.toBeInTheDocument();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.type(screen.getByLabelText("Test reply"), "head north");
    expect(bar()).toBeInTheDocument();
    await act(async () => finish(readMeaningModel()));
    wait();
    expect(bar()).not.toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("“go north”");
  });
});

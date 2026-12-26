/**
 * @jest-environment jsdom
 */
import React, { useEffect } from "react";
import { act, render } from "@testing-library/react";
import { RunProvider, useRun } from "@features/story-editor/components/preview/run-provider";
import { Path } from "@models";
import { useStore } from "@store";
import type { FrameCommand } from "../../../lib/story-frame";
import { readMeaningModel } from "../../fixtures/meaning";
import { fork, node, path, responseMeans, story, textMeans, textVariable } from "../../fixtures/storyBuilder";

const newFrame = () => {
  const commands: FrameCommand[] = [];
  return {
    commands,
    types: () => commands.map((c) => c.type).filter((type) => ["meaning", "start", "resume"].includes(type)),
    window: {
      postMessage: (command: FrameCommand) => {
        commands.push(command);
      },
    } as unknown as Window,
  };
};

const Frame: React.FC<{ window: Window }> = ({ window: win }) => {
  const { attachFrame } = useRun();
  useEffect(() => attachFrame(win), [attachFrame, win]);
  return null;
};

const ready = (source: Window) =>
  act(async () => {
    const event = new MessageEvent("message", { data: { type: "ready" } });
    Object.defineProperty(event, "source", { value: source });
    window.dispatchEvent(event);
  });

let finishReading: (bytes: Uint8Array | null) => void;

const run = (paths: Path[]) => {
  const s = story([fork("f"), node("a", "A"), node("b", "B")], paths, { variables: [textVariable("mood", "glad")] });
  act(() => useStore.getState().loadStory(s));
  const frame = newFrame();
  render(
    <RunProvider>
      <Frame window={frame.window} />
    </RunProvider>,
  );
  return frame;
};

beforeEach(() => {
  Object.assign(window, {
    menuAPI: {
      updateUndoLabel: jest.fn(),
      updateRedoLabel: jest.fn(),
      readMeaningModel: () => new Promise((resolve) => (finishReading = resolve)),
    },
  });
});

describe("RunProvider and the meaning model", () => {
  it("starts anyway when the model can't be read", async () => {
    const frame = run([path("f", "a", [textMeans("mood", "happy")]), path("f", "b")]);
    await ready(frame.window);
    expect(frame.types()).toEqual([]);
    await act(async () => finishReading(null));
    expect(frame.types()).toEqual(["start"]);
  });

  it("starts at once when only typed replies match by meaning, then starts others once the model is there", async () => {
    const replies = run([path("f", "a"), path("a", "b", [responseMeans("go")])]);
    await ready(replies.window);
    expect(replies.types()).toEqual(["start"]);

    const variables = run([path("f", "a", [textMeans("mood", "happy")]), path("f", "b")]);
    await ready(variables.window);
    expect(variables.types()).toEqual([]);

    await act(async () => finishReading(readMeaningModel()));
    expect(replies.types()).toEqual(["start", "meaning"]);
    expect(variables.types()).toEqual(["meaning", "start"]);

    await ready(variables.window);
    expect(variables.types()).toEqual(["meaning", "start", "meaning", "start"]);
  });
});

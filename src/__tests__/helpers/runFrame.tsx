import React from "react";
import { act, screen } from "@testing-library/react";
import { RunProvider } from "@features/story-editor/components/preview";
import { PreviewOutput } from "@features/story-editor/components/preview/preview-output";
import { engine, RunState, RunStory } from "../../lib/engine";
import { FrameCommand, FrameReport } from "../../lib/story-frame";
import { settle } from "../fixtures/run";
import { renderWithTheme } from "./renderWithTheme";

type Command<T extends FrameCommand["type"]> = Extract<FrameCommand, { type: T }>;

export const renderRun = (ui: React.ReactNode = null) => {
  const commands: FrameCommand[] = [];
  let story: RunStory;
  let state: RunState;

  const view = renderWithTheme(
    <RunProvider>
      <PreviewOutput />
      {ui}
    </RunProvider>,
  );
  const frame = () => screen.getByTitle<HTMLIFrameElement>("Run output");

  const report = (data: FrameReport, source: MessageEventSource = frame().contentWindow) =>
    act(() => {
      window.dispatchEvent(new MessageEvent("message", { data, source }));
    });

  const receive = (command: FrameCommand) => {
    commands.push(command);
    if (command.type === "story") story = command.story;
    if (command.type !== "start" && command.type !== "resume") return;
    story = command.story;
    state = command.type === "start" ? settle(story, engine.start(story, command.nodeId)) : command.state;
    report({ type: "state", state, cause: command.type });
  };

  const load = () => {
    frame().contentWindow.postMessage = receive as typeof window.postMessage;
    report({ type: "ready" });
  };

  const reply = (text: string) => {
    state = settle(story, engine.submit(story, state, text));
    report({ type: "state", state, cause: "reply" });
  };

  const sent = <T extends FrameCommand["type"]>(type: T) =>
    commands.filter((command): command is Command<T> => command.type === type);

  return { ...view, frame, load, reply, report, sent, commands };
};

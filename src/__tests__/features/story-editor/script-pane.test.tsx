/**
 * @jest-environment jsdom
 */
import React from "react";
import { completionStatus, currentCompletions, startCompletion } from "@codemirror/autocomplete";
import { EditorView } from "@codemirror/view";
import { act, screen, waitFor, within } from "@testing-library/react";
import { ScriptPane } from "@features/story-editor/components/preview/script-pane";
import { useStore } from "@store";
import { sound, textVariable } from "../../fixtures/storyBuilder";
import { installEditorDom, openStory, undo } from "../../helpers/editor";
import { renderRun } from "../../helpers/runFrame";

beforeAll(() => {
  installEditorDom();
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
});

const setup = (script?: string) => {
  openStory({ script, sounds: [sound("bell"), sound("door slam")], variables: [textVariable("name")] });
  const run = renderRun(<ScriptPane />);
  run.load();
  const code = screen.getByRole("textbox", { name: "Script" });
  return { ...run, code, view: EditorView.findFromDOM(code) };
};

const script = () => useStore.getState().story.script;

describe("ScriptPane", () => {
  it.each([
    ["the story's sounds to play", 'sequill.playMusic("', ["bell", "door slam"]],
    ["the variables to read", 'sequill.get("', expect.arrayContaining(["name", "turns"])],
  ])("completes %s", async (_, code, names) => {
    const { view } = setup(code);
    act(() => void startCompletion(view));
    await waitFor(() => expect(completionStatus(view.state)).toBe("active"));
    expect(currentCompletions(view.state).map((completion) => completion.label)).toEqual(names);
  });

  it("saves the script when it loses focus, as one undo step", () => {
    const { code, view } = setup();
    act(() => view.dispatch({ changes: { from: 0, insert: "sequill.stopMusic();" } }));
    expect(script()).toBeUndefined();
    act(() => code.dispatchEvent(new FocusEvent("blur")));
    expect(script()).toBe("sequill.stopMusic();");
    undo();
    expect(script()).toBeUndefined();
    expect(view.state.doc.toString()).toBe("");
  });

  it("marks a call left behind when its sound is renamed", async () => {
    const { code } = setup('sequill.play("bell");');
    const marked = () => code.querySelector(".cm-lintRange-warning")?.textContent;
    act(() => useStore.getState().updateSound("bell", { name: "gong" }));
    await waitFor(() => expect(marked()).toBe('"bell"'));
    act(() => useStore.getState().updateSound("bell", { name: "bell" }));
    await waitFor(() => expect(marked()).toBeUndefined());
  });

  it("takes focus when a problem sends the author to the script", () => {
    const { code } = setup();
    act(() => useStore.getState().setLayout({ runPaneFocus: "script" }));
    expect(code).toHaveFocus();
    expect(useStore.getState().layout.runPaneFocus).toBeNull();
  });

  it("lists the errors the script throws, until the frame reloads", () => {
    const { report } = setup();
    expect(screen.queryByRole("region", { name: "Script errors" })).not.toBeInTheDocument();
    report({ type: "error", message: "No sound named “gong”" });
    expect(within(screen.getByRole("region", { name: "Script errors" })).getByText("No sound named “gong”")).toBeInTheDocument();
    act(() => useStore.getState().updateStory({ script: "1;" }, "edit"));
    expect(screen.queryByRole("region", { name: "Script errors" })).not.toBeInTheDocument();
  });
});

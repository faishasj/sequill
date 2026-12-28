/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { Descendant } from "slate";
import { TextEditor } from "../../../features/story-editor/components/text-editor/text-editor.component";
import { renderWithTheme } from "../../helpers/renderWithTheme";

const content: Descendant[] = [{ type: "paragraph", children: [{ text: "Hello" }] }];

// jsdom lacks isContentEditable, which Slate checks before it handles a key.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "isContentEditable", {
    configurable: true,
    get(this: HTMLElement) {
      return this.closest("[contenteditable]")?.getAttribute("contenteditable") === "true";
    },
  });
});

afterAll(() => {
  delete (HTMLElement.prototype as { isContentEditable?: boolean }).isContentEditable;
});

const undoKey = { key: "z", keyCode: 90, which: 90, ctrlKey: true };
const redoKey = { ...undoKey, shiftKey: true };
const enterKey = { key: "Enter", keyCode: 13, shiftKey: true };

/** Longer than Slate's 100 ms throttle on selection changes. */
const SELECTION_SYNC_MS = 150;

const placeCaret = async (text: HTMLElement, offset?: number) => {
  const leaf = text.querySelector("[data-slate-string]")?.firstChild as Text;
  document.getSelection()?.collapse(leaf, offset ?? leaf.length);
  await act(async () => {
    document.dispatchEvent(new Event("selectionchange"));
    await new Promise((resolve) => setTimeout(resolve, SELECTION_SYNC_MS));
  });
};

/** Slate renders its changes in a microtask after the key. */
const press = async (text: HTMLElement, key: Parameters<typeof fireEvent.keyDown>[1]) => {
  fireEvent.keyDown(text, key);
  await act(async () => undefined);
};

const setup = () => {
  const onUndo = jest.fn();
  const onRedo = jest.fn();
  const onChange = jest.fn();
  renderWithTheme(<TextEditor initialValue={content} onChange={onChange} onUndo={onUndo} onRedo={onRedo} />);
  const text = document.querySelector("[data-slate-editor]") as HTMLElement;
  return { onUndo, onRedo, onChange, text };
};

describe("TextEditor", () => {
  it("replaces its own undo and redo with the given ones", async () => {
    const { onUndo, onRedo, text } = setup();
    await placeCaret(text);
    await press(text, enterKey);
    await press(text, undoKey);
    await press(text, redoKey);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onRedo).toHaveBeenCalledTimes(1);
    expect(text.textContent).toContain("\n");
  });

  it("goes back to the text once its tags are closed", async () => {
    const { text } = setup();
    text.focus();
    await placeCaret(text);
    fireEvent.click(screen.getByRole("button", { name: "Tag" }));
    expect(screen.getByRole("combobox")).toHaveFocus();
    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("combobox")).not.toBeInTheDocument());
    expect(text).toHaveFocus();
  });

  it("gives edits the same key while its own history would undo them together", async () => {
    const { onChange, text } = setup();
    await placeCaret(text);
    await press(text, enterKey);
    await press(text, enterKey);
    await placeCaret(text, 0);
    await press(text, enterKey);

    const keys = onChange.mock.calls.map(([, key]) => key).filter(Boolean);
    expect(new Set(keys).size).toBe(2);
    expect(keys[keys.length - 1]).not.toBe(keys[0]);
  });
});

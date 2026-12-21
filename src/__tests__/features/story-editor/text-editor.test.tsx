/**
 * @jest-environment jsdom
 */
import React from "react";
import { act, fireEvent } from "@testing-library/react";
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

const placeCaret = async (text: HTMLElement) => {
  const leaf = text.querySelector("[data-slate-string]")?.firstChild as Text;
  document.getSelection()?.collapse(leaf, leaf.length);
  await act(async () => {
    document.dispatchEvent(new Event("selectionchange"));
    await new Promise((resolve) => setTimeout(resolve, 150));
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
  it("undoes the story while the text has no history of its own", () => {
    const { onUndo, onRedo, text } = setup();
    fireEvent.keyDown(text, undoKey);
    fireEvent.keyDown(text, redoKey);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onRedo).toHaveBeenCalledTimes(1);
  });

  it("keeps the text's own undo and redo once it has been edited", async () => {
    const { onUndo, onRedo, text } = setup();
    await placeCaret(text);
    await press(text, { key: "Enter", keyCode: 13, shiftKey: true });
    expect(text.textContent).toContain("\n");

    await press(text, undoKey);
    expect(text.textContent).not.toContain("\n");
    await press(text, undoKey);
    await press(text, redoKey);
    expect(text.textContent).toContain("\n");
    expect(onUndo).not.toHaveBeenCalled();
    expect(onRedo).not.toHaveBeenCalled();
  });
});

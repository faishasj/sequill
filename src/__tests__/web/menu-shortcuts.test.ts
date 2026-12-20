/**
 * @jest-environment jsdom
 */
import { onMenuAction } from "../../web/menu-events";
import { keepsOwnUndo, runMenuShortcut } from "../../web/menu-shortcuts";

const ctrl = (code: string, target: EventTarget | null, shiftKey = false) => ({
  code,
  ctrlKey: true,
  metaKey: false,
  shiftKey,
  altKey: false,
  target,
});

const element = (html: string, selector: string) => {
  document.body.innerHTML = html;
  return document.querySelector(selector) as HTMLElement;
};

describe("runMenuShortcut", () => {
  const undo = jest.fn();
  const save = jest.fn();
  let stops: (() => void)[] = [];

  beforeEach(() => {
    jest.clearAllMocks();
    stops = [onMenuAction("undo", undo), onMenuAction("save", save)];
  });
  afterEach(() => stops.forEach((stop) => stop()));

  it("runs Undo on the canvas or the page", () => {
    expect(runMenuShortcut(ctrl("KeyZ", document.body), false)).toBe(true);
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it("leaves Undo to a text field, which keeps its own history", () => {
    const input = element("<input>", "input");
    expect(runMenuShortcut(ctrl("KeyZ", input), false)).toBe(false);
    expect(undo).not.toHaveBeenCalled();
  });

  it("runs the story's Undo in the code editor, which has no history of its own", () => {
    const content = element('<div class="cm-editor"><div class="cm-content" contenteditable="true"></div></div>', ".cm-content");
    expect(runMenuShortcut(ctrl("KeyZ", content), false)).toBe(true);
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it("runs Save from a text field", () => {
    const input = element("<input>", "input");
    expect(runMenuShortcut(ctrl("KeyS", input), false)).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("keepsOwnUndo", () => {
  // jsdom has no isContentEditable, so the text editor's case is checked in the browser.
  it("is true for text fields, false elsewhere", () => {
    expect(keepsOwnUndo(element("<textarea></textarea>", "textarea"))).toBe(true);
    expect(keepsOwnUndo(element("<button></button>", "button"))).toBe(false);
    expect(keepsOwnUndo(null)).toBe(false);
  });
});

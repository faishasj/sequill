import { isEditableTarget } from "@utils";

const el = (tagName: string, isContentEditable = false) =>
  ({ tagName, isContentEditable }) as unknown as EventTarget;

describe("isEditableTarget", () => {
  it.each(["INPUT", "TEXTAREA", "SELECT"])("treats %s as editable", (tag) => {
    expect(isEditableTarget(el(tag))).toBe(true);
  });

  it("treats contenteditable elements (the Slate editor) as editable", () => {
    expect(isEditableTarget(el("DIV", true))).toBe(true);
  });

  it.each(["DIV", "BUTTON", "BODY"])("treats %s as not editable", (tag) => {
    expect(isEditableTarget(el(tag))).toBe(false);
  });

  it("handles a missing target", () => {
    expect(isEditableTarget(null)).toBe(false);
  });
});

import { keepUnchanged } from "@utils";

const item = (id: string, x = 0, data: object = {}) => ({ id, position: { x, y: 0 }, data });

describe("keepUnchanged", () => {
  it("returns the previous list when every item is the same", () => {
    const actions = [{ value: 1 }];
    const previous = [item("a", 0, { actions }), item("b")];
    expect(keepUnchanged(previous, [item("a", 0, { actions }), item("b")])).toBe(previous);
  });

  it("keeps the items that haven't changed beside one that has", () => {
    const previous = [item("a"), item("b")];
    const next = [item("a"), item("b", 10)];
    const kept = keepUnchanged(previous, next);
    expect(kept[0]).toBe(previous[0]);
    expect(kept[1]).toBe(next[1]);
  });

  it("follows the new order, additions and removals", () => {
    const previous = [item("a"), item("b"), item("c")];
    const added = item("d");
    expect(keepUnchanged(previous, [item("c"), item("a"), added])).toEqual([previous[2], previous[0], added]);
    expect(keepUnchanged(previous, [item("a"), item("b")])).toHaveLength(2);
  });

  it("replaces an item that gains or loses a property", () => {
    const previous: { id: string; selected?: boolean }[] = [{ id: "a", selected: false }, { id: "b" }];
    const next: typeof previous = [{ id: "a" }, { id: "b", selected: false }];
    const kept = keepUnchanged(previous, next);
    expect(kept[0]).toBe(next[0]);
    expect(kept[1]).toBe(next[1]);
  });
});

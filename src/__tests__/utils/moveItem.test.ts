import { moveItem } from "@utils";

describe("moveItem", () => {
  it("moves an item later in the list", () => {
    expect(moveItem(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
  });

  it("moves an item earlier in the list", () => {
    expect(moveItem(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("moves between the first and last positions", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });

  it("returns an equal copy when from equals to", () => {
    const items = ["a", "b"];
    const moved = moveItem(items, 1, 1);
    expect(moved).toEqual(items);
    expect(moved).not.toBe(items);
  });

  it("leaves the input untouched", () => {
    const items = ["a", "b", "c"];
    moveItem(items, 0, 2);
    expect(items).toEqual(["a", "b", "c"]);
  });

  it("keeps object identity, so id-keyed references survive", () => {
    const choices = [{ id: "x" }, { id: "y" }];
    const moved = moveItem(choices, 0, 1);
    expect(moved[1]).toBe(choices[0]);
  });
});

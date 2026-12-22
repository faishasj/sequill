import { getGridIndex } from "@utils";

describe("getGridIndex", () => {
  it("moves by column and by row", () => {
    expect(getGridIndex("ArrowRight", 2, 12, 2)).toBe(3);
    expect(getGridIndex("ArrowLeft", 3, 12, 2)).toBe(2);
    expect(getGridIndex("ArrowDown", 3, 12, 2)).toBe(5);
    expect(getGridIndex("ArrowUp", 3, 12, 2)).toBe(1);
  });

  it("stays put at the grid's edges", () => {
    expect(getGridIndex("ArrowLeft", 0, 5, 2)).toBe(0);
    expect(getGridIndex("ArrowUp", 1, 5, 2)).toBe(1);
    expect(getGridIndex("ArrowRight", 4, 5, 2)).toBe(4);
    expect(getGridIndex("ArrowDown", 3, 5, 2)).toBe(3);
  });

  it("leaves other keys alone", () => {
    expect(getGridIndex("Home", 3, 12, 2)).toBeNull();
    expect(getGridIndex("toString", 3, 12, 2)).toBeNull();
  });
});

import { resizePane } from "@utils";

const bounds = { min: 100, max: 500 };

describe("resizePane", () => {
  it("grows a start-anchored pane as the pointer moves forward", () => {
    expect(resizePane(300, 40, bounds)).toBe(340);
  });

  it("grows an end-anchored pane as the pointer moves back", () => {
    expect(resizePane(300, -40, { ...bounds, invert: true })).toBe(340);
    expect(resizePane(300, 40, { ...bounds, invert: true })).toBe(260);
  });

  it("clamps to the minimum", () => {
    expect(resizePane(300, -1000, bounds)).toBe(100);
  });

  it("clamps to the maximum", () => {
    expect(resizePane(300, 1000, bounds)).toBe(500);
  });

  it("returns the start size for a zero-length drag", () => {
    expect(resizePane(300, 0, bounds)).toBe(300);
  });
});

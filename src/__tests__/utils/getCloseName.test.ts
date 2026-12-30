import { getCloseName } from "@utils";

describe("getCloseName", () => {
  it.each([
    ["nigth", "night"],
    ["nght", "night"],
    ["nighht", "night"],
    ["nicht", "night"],
    ["NIGHT", "night"],
    ["forrrest", "forest"],
  ])("finds the name %s misspells", (name, expected) => {
    expect(getCloseName(name, ["cave", "forest", "night"])).toBe(expected);
  });

  it("picks the closest of several names", () => {
    expect(getCloseName("lantren", ["lanterns", "lantern"])).toBe("lantern");
  });

  it("finds none for an unlike name, or a short one that differs by more than case", () => {
    expect(getCloseName("river", ["cave", "night"])).toBeNull();
    expect(getCloseName("mp", ["hp"])).toBeNull();
    expect(getCloseName("HP", ["hp"])).toBe("hp");
    expect(getCloseName("night", [])).toBeNull();
  });
});

import { findNearestNode, NodePoint } from "@utils";

const at = (id: string, x: number, y: number): NodePoint => ({ id, x, y });
const origin = at("from", 0, 0);

describe("findNearestNode", () => {
  it.each([
    ["right", at("r", 100, 0)],
    ["left", at("l", -100, 0)],
    ["up", at("u", 0, -100)],
    ["down", at("d", 0, 100)],
  ] as const)("moves %s to the node lying that way", (direction, expected) => {
    const candidates = [at("r", 100, 0), at("l", -100, 0), at("u", 0, -100), at("d", 0, 100)];
    expect(findNearestNode(origin, candidates, direction)).toBe(expected.id);
  });

  it("returns null when nothing lies in that direction", () => {
    expect(findNearestNode(origin, [at("l", -100, 0)], "right")).toBeNull();
  });

  it("returns null with no other nodes", () => {
    expect(findNearestNode(origin, [origin], "down")).toBeNull();
  });

  it("ignores the starting node even when it is among the candidates", () => {
    expect(findNearestNode(origin, [origin, at("r", 50, 0)], "right")).toBe("r");
  });

  it("prefers a node in line over a nearer one off to the side", () => {
    const inLine = at("inline", 200, 0);
    const offAxis = at("diagonal", 120, 90);
    expect(findNearestNode(origin, [offAxis, inLine], "right")).toBe("inline");
  });

  it("picks the closer of two nodes in line", () => {
    expect(findNearestNode(origin, [at("far", 300, 0), at("near", 100, 0)], "right")).toBe("near");
  });

  it("excludes nodes outside the cone even if they are closest", () => {
    // Drift 250 > 2 × 100 along the axis: too far sideways to count as "right".
    expect(findNearestNode(origin, [at("steep", 100, 250)], "right")).toBeNull();
  });

  it("skips nodes level with the start on the travel axis", () => {
    expect(findNearestNode(origin, [at("level", 0, 80)], "right")).toBeNull();
  });
});

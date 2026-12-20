import { newNode, newPath, newPortalRefNode, Node, Path } from "@models";
import { getBoundingBox, getNodeBox, getPortalExtraction, PortalExtraction } from "@utils";

const node = (id: string, x = 0, data: Partial<Node["data"]> = {}): Node => {
  const n = newNode();
  return { ...n, id, position: { x, y: 0 }, height: 100, data: { ...n.data, ...data } };
};
const path = (source: string, target: string): Path => ({
  ...newPath(),
  id: `${source}-${target}`,
  source,
  target,
});

const extract = (
  nodes: Node[],
  paths: Path[],
  selectedIds: string[],
  startNodeId = "start",
) => getPortalExtraction({ nodes, paths, selectedIds, startNodeId, portalId: "portal" });

const success = (result: PortalExtraction) => {
  if ("error" in result) throw new Error(result.error);
  return result;
};

/** start → a → b → end, with a and b selected unless a test says otherwise. */
const chain = () => ({
  nodes: [node("start", 0), node("a", 300), node("b", 600), node("end", 900)],
  paths: [path("start", "a"), path("a", "b"), path("b", "end")],
});

describe("getPortalExtraction", () => {
  describe("with one way in and one way out", () => {
    it("moves the selection into the portal, entered where paths came in", () => {
      const { nodes, paths } = chain();
      const result = success(extract(nodes, paths, ["a", "b"]));
      expect(result.nodes.map((n) => [n.id, n.data.portalMembership, n.data.isPortalEntry])).toEqual([
        ["a", "portal", true],
        ["b", "portal", false],
      ]);
    });

    it("leaves a ref to the portal in the selection's graph", () => {
      const { nodes, paths } = chain();
      const { ref } = success(extract(nodes, paths, ["a", "b"]));
      expect(ref.data).toMatchObject({ isPortalRef: true, portalId: "portal" });
      expect(ref.data.portalMembership).toBeUndefined();
    });

    it("adds a content-free exit inside the portal", () => {
      const { nodes, paths } = chain();
      const { exit } = success(extract(nodes, paths, ["a", "b"]));
      expect(exit.data).toMatchObject({
        isForkNode: true,
        isPortalExit: true,
        portalMembership: "portal",
      });
    });

    it("sends paths coming in to the ref and paths going out to the exit", () => {
      const { nodes, paths } = chain();
      const { ref, exit, retargeted } = success(extract(nodes, paths, ["a", "b"]));
      expect(retargeted.map((p) => [p.id, p.target])).toEqual([
        ["start-a", ref.id],
        ["b-end", exit.id],
      ]);
    });

    it("returns from the ref to where the selection used to lead", () => {
      const { nodes, paths } = chain();
      const { ref, added } = success(extract(nodes, paths, ["a", "b"]));
      expect(added).toHaveLength(1);
      expect(added[0]).toMatchObject({ source: ref.id, target: "end", data: { conditions: [] } });
    });

    it("leaves paths inside the selection alone", () => {
      const { nodes, paths } = chain();
      const { retargeted } = success(extract(nodes, paths, ["a", "b"]));
      expect(retargeted.map((p) => p.id)).not.toContain("a-b");
    });

    it("places the ref at the selection's centre and the exit to its right", () => {
      const { nodes, paths } = chain();
      const { ref, exit } = success(extract(nodes, paths, ["a", "b"]));
      const bounds = getBoundingBox(
        nodes.filter((n) => n.id === "a" || n.id === "b").map((n) => getNodeBox(n, paths)),
      );
      expect(ref.position.x).toBe((bounds.left + bounds.right) / 2);
      expect(getNodeBox(exit, []).x - getNodeBox(exit, []).width / 2).toBeGreaterThan(bounds.right);
    });

    it("merges several paths into the same node and to the same destination", () => {
      const nodes = [node("start"), node("x"), node("a"), node("b"), node("end")];
      const paths = [path("start", "a"), path("x", "a"), path("a", "end"), path("b", "end"), path("a", "b")];
      const result = success(extract(nodes, paths, ["a", "b"]));
      expect(result.retargeted).toHaveLength(4);
      expect(result.added).toHaveLength(1);
      expect(result.nodes.filter((n) => n.data.isPortalEntry).map((n) => n.id)).toEqual(["a"]);
    });
  });

  it("adds no exit or return path when nothing leaves the selection", () => {
    const nodes = [node("start"), node("a"), node("b")];
    const result = success(extract(nodes, [path("start", "a"), path("a", "b")], ["a", "b"]));
    expect(result.exit).toBeUndefined();
    expect(result.added).toEqual([]);
  });

  it("marks no entry when nothing comes into the selection", () => {
    const nodes = [node("start"), node("a"), node("b")];
    const result = success(extract(nodes, [path("a", "b")], ["a", "b"]));
    expect(result.nodes.some((n) => n.data.isPortalEntry)).toBe(false);
  });

  it("keeps the ref in the portal the selection came from", () => {
    const nodes = [node("a", 0, { portalMembership: "outer" })];
    const { ref } = success(extract(nodes, [], ["a"]));
    expect(ref.data.portalMembership).toBe("outer");
  });

  describe("refuses", () => {
    const refusal = (result: PortalExtraction) => ("error" in result ? result.error : null);

    it("an empty selection", () => {
      expect(refusal(extract([node("a")], [], []))).toMatch(/select/i);
    });

    it("the start node", () => {
      expect(refusal(extract([node("start")], [], ["start"]))).toMatch(/start node/);
    });

    it.each(["isPortalEntry", "isPortalExit"] as const)("a node with %s", (flag) => {
      const nodes = [node("a", 0, { [flag]: true, portalMembership: "outer" })];
      expect(refusal(extract(nodes, [], ["a"]))).toMatch(/entry and exits must stay/);
    });

    it("paths coming into two different nodes", () => {
      const nodes = [node("start"), node("x"), node("a"), node("b")];
      const paths = [path("start", "a"), path("x", "b")];
      expect(refusal(extract(nodes, paths, ["a", "b"]))).toMatch(
        /Paths enter the selection at 2 nodes/,
      );
    });

    it("paths leaving for two different nodes", () => {
      const nodes = [node("start"), node("a"), node("x"), node("y")];
      const paths = [path("a", "x"), path("a", "y")];
      expect(refusal(extract(nodes, paths, ["a"]))).toMatch(
        /Paths leave the selection for 2 different nodes/,
      );
    });

    it("paths coming into a portal ref", () => {
      const ref = { ...newPortalRefNode("other"), id: "r" };
      const nodes = [node("start"), ref];
      expect(refusal(extract(nodes, [path("start", "r")], ["r"]))).toMatch(
        /portal node can't be another portal's entry/,
      );
    });
  });
});

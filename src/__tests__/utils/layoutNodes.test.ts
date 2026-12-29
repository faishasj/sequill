/**
 * @jest-environment jsdom
 */
import { Node, Path } from "@models";
import { getNodeBox, layoutNodes, moveCommentsWithNodes, NodeBox } from "@utils";
import { node, path } from "../fixtures/storyBuilder";

const at = (id: string, x = 0, y = 0): Node => ({ ...node(id, id), position: { x, y }, width: 200, height: 100 });

const layOut = async (nodes: Node[], paths: Path[], firstId?: string) => {
  const positions = await layoutNodes(nodes, paths, firstId);
  const boxes = nodes.map((n) => getNodeBox({ ...n, position: positions.get(n.id) ?? n.position }, paths));
  return Object.fromEntries(boxes.map((b) => [b.id, b]));
};

const overlaps = (a: NodeBox, b: NodeBox) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 && a.y < b.y + b.height && b.y < a.y + a.height;

describe("layoutNodes", () => {
  it("puts each node to the right of the one that leads to it", async () => {
    const { a, b, c } = await layOut([at("c"), at("b"), at("a")], [path("a", "b"), path("b", "c")]);
    expect(a.x + a.width / 2).toBeLessThan(b.x - b.width / 2);
    expect(b.x + b.width / 2).toBeLessThan(c.x - c.width / 2);
    expect(a.y).toBe(b.y);
  });

  it.each([
    [["top", "bottom"]],
    [["bottom", "top"]],
  ])("stacks branches in the order their paths leave the node: %s", async (order) => {
    const nodes = [at("a"), at("top"), at("bottom")];
    const boxes = await layOut(nodes, order.map((id) => path("a", id)));
    expect(boxes[order[0]].y).toBeLessThan(boxes[order[1]].y);
  });

  it("keeps nodes apart, with those no path reaches", async () => {
    const nodes = ["a", "b", "c", "d", "e"].map((id) => at(id));
    const boxes = Object.values(await layOut(nodes, [path("a", "b"), path("a", "c")]));
    boxes.forEach((box, i) => boxes.slice(i + 1).forEach((other) => expect(overlaps(box, other)).toBe(false)));
  });

  it("starts from the first node, even when paths loop back to it", async () => {
    const nodes = [at("x"), at("y"), at("b"), at("c"), at("start")];
    const paths = [path("x", "y"), path("b", "c"), path("c", "start"), path("start", "b")];
    const { start, b, c, x } = await layOut(nodes, paths, "start");
    expect(start.x).toBeLessThan(b.x);
    expect(b.x).toBeLessThan(c.x);
    expect(start.y).toBeLessThan(x.y);
  });

  it("keeps the top left corner where it was", async () => {
    const boxes = Object.values(await layOut([at("a", 700, 300), at("b", 500, 900)], [path("a", "b")]));
    expect(Math.min(...boxes.map((b) => b.x - b.width / 2))).toBe(400);
    expect(Math.min(...boxes.map((b) => b.y))).toBe(300);
  });

  it("ignores paths from a node to itself or to nodes left out", async () => {
    const { a, b } = await layOut([at("a"), at("b")], [path("a", "a"), path("a", "elsewhere"), path("a", "b")]);
    expect(a.x).toBeLessThan(b.x);
  });

  it("moves nothing the second time", async () => {
    const nodes = [at("a"), at("b"), at("c")];
    const paths = [path("a", "b"), path("a", "c")];
    const positions = await layoutNodes(nodes, paths);
    const moved = nodes.map((n) => ({ ...n, position: positions.get(n.id) ?? n.position }));
    expect((await layoutNodes(moved, paths)).size).toBe(0);
  });

  it("leaves a single node alone", async () => {
    expect((await layoutNodes([at("a", 50, 50)], [])).size).toBe(0);
  });
});

describe("moveCommentsWithNodes", () => {
  const box = (id: string, x: number, y: number): NodeBox => ({ id, x, y, width: 100, height: 100 });
  const nodes = [box("a", 0, 0), box("b", 1000, 0)];

  it("moves a comment as far as its nearest node", () => {
    const positions = new Map([
      ["a", { x: 10, y: 20 }],
      ["b", { x: 0, y: 500 }],
    ]);
    const moved = moveCommentsWithNodes([box("nearA", 0, 150), box("nearB", 850, 0)], nodes, positions);
    expect(Object.fromEntries(moved)).toEqual({ nearA: { x: 10, y: 170 }, nearB: { x: -150, y: 500 } });
  });

  it("leaves a comment whose nearest node stays, or with no nodes", () => {
    const positions = new Map([["b", { x: 0, y: 500 }]]);
    expect(moveCommentsWithNodes([box("nearA", 0, 150)], nodes, positions).size).toBe(0);
    expect(moveCommentsWithNodes([box("alone", 0, 150)], [], positions).size).toBe(0);
  });
});

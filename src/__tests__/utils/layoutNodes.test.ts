/**
 * @jest-environment jsdom
 */
import { Node, Path } from "@models";
import { getNodeBox, groupCommentsByNode, layoutNodes, NodeBox } from "@utils";
import { node, path } from "../fixtures/storyBuilder";

const at = (id: string, x = 0, y = 0): Node => ({ ...node(id, id), position: { x, y }, width: 200, height: 100 });

const layOut = async (nodes: Node[], paths: Path[], firstId?: string) => {
  const positions = await layoutNodes(nodes, paths, { firstId });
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

const box = (id: string, x: number, y: number, width = 100, height = 100): NodeBox => ({ id, x, y, width, height });

describe("comments in a layout", () => {
  const nodes = [at("a", 0, 0), at("b", 0, 400), at("c", 0, 800)];
  const paths = [path("a", "b"), path("a", "c")];
  const comments = [box("left", -400, 400, 350, 160), box("right", 400, 400, 120, 48), box("far", 3000, 820, 200, 80)];

  const layOutAll = async (startNodes: Node[], startComments: NodeBox[]) => {
    const nodeBoxes = startNodes.map((n) => getNodeBox(n, paths));
    const positions = await layoutNodes(startNodes, paths, { comments: groupCommentsByNode(startComments, nodeBoxes) });
    const place = <T extends { id: string }>(item: T) => ({ ...item, ...positions.get(item.id) });
    return { positions, nodes: nodeBoxes.map(place), comments: startComments.map(place) };
  };

  it("sit above their node, clear of everything else", async () => {
    const laidOut = await layOutAll(nodes, comments);
    const boxes = [...laidOut.nodes, ...laidOut.comments];
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect([a.id, b.id, overlaps(a, b)]).toEqual([a.id, b.id, false])));
    const [, b, c] = laidOut.nodes;
    const [left, right, far] = laidOut.comments;
    expect(left.y + left.height).toBeLessThan(b.y);
    expect(right.y + right.height).toBeLessThan(b.y);
    expect(far.y + far.height).toBeLessThan(c.y);
    expect(far.x + far.width / 2).toBe(c.x + c.width / 2);
  });

  it("stay put the second time", async () => {
    const laidOut = await layOutAll(nodes, comments);
    const moved = nodes.map((n) => ({ ...n, position: laidOut.positions.get(n.id) ?? n.position }));
    expect((await layOutAll(moved, laidOut.comments)).positions.size).toBe(0);
  });
});

describe("groupCommentsByNode", () => {
  it("gives each comment to the node nearest its edges", () => {
    const nodes = [box("a", 0, 0), box("wide", 1000, 0, 1200)];
    const comments = [box("nearA", 0, 150), box("nearWide", 280, 0)];
    expect(groupCommentsByNode(comments, nodes)).toEqual(
      new Map([
        ["a", [comments[0]]],
        ["wide", [comments[1]]],
      ]),
    );
  });

  it("returns nothing for a graph with no nodes", () => {
    expect(groupCommentsByNode([box("alone", 0, 0)], []).size).toBe(0);
  });
});

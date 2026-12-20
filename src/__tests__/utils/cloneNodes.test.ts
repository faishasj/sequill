import { COMMENT_COLOR, newComment, newNode, newPath, Node, Path } from "@models";
import { cloneNodes, getNodeClipboard, parseNodeClipboard } from "@utils";

const node = (id: string, data: Partial<Node["data"]> = {}): Node => {
  const n = newNode();
  return { ...n, id, position: { x: 10, y: 20 }, data: { ...n.data, ...data } };
};
const path = (source: string, target: string): Path => ({
  ...newPath(),
  id: `${source}-${target}`,
  source,
  target,
});

describe("getNodeClipboard", () => {
  it("keeps the chosen nodes and only the paths between them", () => {
    const clip = getNodeClipboard(
      [node("a"), node("b"), node("c")],
      [path("a", "b"), path("b", "c"), path("c", "a")],
      ["a", "b"],
    );
    expect(clip.nodes.map((n) => n.id)).toEqual(["a", "b"]);
    expect(clip.paths.map((p) => p.id)).toEqual(["a-b"]);
  });

  it("drops canvas-only state", () => {
    const clip = getNodeClipboard(
      [{ ...node("a"), selected: true, dragging: false, measured: { width: 1, height: 2 } }],
      [{ ...path("a", "a"), selected: true }],
      ["a"],
    );
    expect(clip.nodes[0]).not.toHaveProperty("selected");
    expect(clip.nodes[0]).not.toHaveProperty("measured");
    expect(clip.paths[0]).not.toHaveProperty("selected");
  });
});

describe("parseNodeClipboard", () => {
  it("round-trips a clipboard", () => {
    const clip = getNodeClipboard([node("a")], [], ["a"]);
    expect(parseNodeClipboard(JSON.stringify(clip))).toEqual(clip);
  });

  it.each([
    ["text that isn't JSON", "hello"],
    ["JSON of another shape", '{"nodes":"a"}'],
    ["a clipboard with no nodes", '{"nodes":[],"paths":[]}'],
    ["null", "null"],
  ])("rejects %s", (_, text) => {
    expect(parseNodeClipboard(text)).toBeNull();
  });
});

describe("cloneNodes", () => {
  const clip = { nodes: [node("a"), node("b")], paths: [path("a", "b")] };

  it("gives copies fresh ids and rewires their paths to the copies", () => {
    const copy = cloneNodes(clip, { x: 0, y: 0 }, undefined);
    const [a, b] = copy.nodes;
    expect([a.id, b.id]).not.toContain("a");
    expect([a.id, b.id]).not.toContain("b");
    expect(copy.paths).toHaveLength(1);
    expect(copy.paths[0].id).not.toBe("a-b");
    expect(copy.paths[0]).toMatchObject({ source: a.id, target: b.id });
  });

  it("drops the anchor, which must stay unique, and keeps the tags", () => {
    const tagged = { nodes: [node("a", { anchor: "cave", tags: ["night"] })], paths: [] as Path[] };
    const [copy] = cloneNodes(tagged, { x: 0, y: 0 }, undefined).nodes;
    expect(copy.data).not.toHaveProperty("anchor");
    expect(copy.data.tags).toEqual(["night"]);
  });

  it("offsets positions", () => {
    const copy = cloneNodes(clip, { x: 32, y: -16 }, undefined);
    expect(copy.nodes[0].position).toEqual({ x: 42, y: 4 });
  });

  it("drops paths to nodes that weren't copied", () => {
    const copy = cloneNodes({ nodes: [node("a")], paths: [path("a", "z")] }, { x: 0, y: 0 }, undefined);
    expect(copy.paths).toEqual([]);
  });

  it("moves copies into the target graph", () => {
    const copy = cloneNodes(
      { nodes: [node("a", { portalMembership: "p1" })], paths: [] },
      { x: 0, y: 0 },
      "p2",
    );
    expect(copy.nodes[0].data.portalMembership).toBe("p2");
  });

  it("never copies the start or a portal entry", () => {
    const copy = cloneNodes(
      { nodes: [node("a", { isStartNode: true, isPortalEntry: true })], paths: [] },
      { x: 0, y: 0 },
      "p1",
    );
    expect(copy.nodes[0].data).toMatchObject({ isStartNode: false, isPortalEntry: false });
  });

  it("keeps portal exits only inside a portal", () => {
    const exits = { nodes: [node("a", { isPortalExit: true })], paths: [] as Path[] };
    expect(cloneNodes(exits, { x: 0, y: 0 }, "p1").nodes[0].data.isPortalExit).toBe(true);
    expect(cloneNodes(exits, { x: 0, y: 0 }, undefined).nodes[0].data.isPortalExit).toBe(false);
  });
});

describe("comments on the clipboard", () => {
  const note = (id: string, portalMembership?: string) => ({
    ...newComment({ x: 5, y: 6 }, portalMembership),
    id,
    text: id,
    color: COMMENT_COLOR.BLUE,
  });

  it("getNodeClipboard keeps only the chosen comments", () => {
    const clip = getNodeClipboard([node("a")], [], ["a"], [note("c1"), note("c2")], ["c2"]);
    expect(clip.comments?.map((c) => c.id)).toEqual(["c2"]);
  });

  it("parseNodeClipboard round-trips comments and accepts a clipboard of comments alone", () => {
    const clip = getNodeClipboard([], [], [], [note("c1")], ["c1"]);
    expect(parseNodeClipboard(JSON.stringify(clip))).toEqual(clip);
  });

  it("parseNodeClipboard reads a clipboard from before comments as having none", () => {
    const text = JSON.stringify({ nodes: [node("a")], paths: [] });
    expect(parseNodeClipboard(text)?.comments).toEqual([]);
  });

  it("parseNodeClipboard rejects a clipboard with neither nodes nor comments", () => {
    expect(parseNodeClipboard('{"nodes":[],"paths":[],"comments":[]}')).toBeNull();
  });

  it("cloneNodes gives copies fresh ids, offsets them and moves them into the graph", () => {
    const [copy] = cloneNodes(
      { nodes: [], paths: [], comments: [note("c1", "old-portal")] },
      { x: 32, y: 32 },
      "new-portal",
    ).comments;
    expect(copy.id).not.toBe("c1");
    expect(copy.position).toEqual({ x: 37, y: 38 });
    expect(copy.portalMembership).toBe("new-portal");
    expect(copy).toMatchObject({ text: "c1", color: COMMENT_COLOR.BLUE, width: 200, height: 80 });
  });

  it("cloneNodes leaves portalMembership out of copies on the main graph", () => {
    const [copy] = cloneNodes(
      { nodes: [], paths: [], comments: [note("c1", "old-portal")] },
      { x: 0, y: 0 },
      undefined,
    ).comments;
    expect("portalMembership" in copy).toBe(false);
  });
});

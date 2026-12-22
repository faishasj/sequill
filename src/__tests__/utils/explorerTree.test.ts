import { newComment, Node, Portal, StoryComment } from "@models";
import {
  ExplorerRow,
  getBranchesTo,
  getExplorerRows,
  getPortalPlacements,
  parseExplorerFilter,
} from "@utils";
import { node, portalRef } from "../fixtures/storyBuilder";

const portal = (id: string, name = id): Portal => ({ id, name });

const comment = (id: string, text: string, portalMembership?: string): StoryComment => ({
  ...newComment({ x: 0, y: 0 }, portalMembership),
  id,
  text,
});

const inPortal = (portalMembership: string) => ({ portalMembership });

const setup = (nodes: Node[], portals: Portal[], comments: StoryComment[] = []) => {
  const graphs = [null, ...portals.map((p) => p.id)].map((portalId) => ({
    portalId,
    nodes: nodes.filter((n) => (n.data.portalMembership ?? null) === portalId),
    comments: comments.filter((c) => (c.portalMembership ?? null) === portalId),
  }));
  const placements = getPortalPlacements(graphs, portals);
  const rows = (filter = "", openState: Record<string, boolean> = {}) =>
    getExplorerRows({
      graphs,
      portals,
      placements,
      filter: parseExplorerFilter(filter),
      isOpen: (id, defaultOpen) => openState[id] ?? defaultOpen,
    });
  return { placements, rows };
};

const outline = (rows: ExplorerRow[]) =>
  rows.map((row) => {
    const name =
      row.kind === "node"
        ? row.node.id
        : row.kind === "comment"
          ? row.comment.id
          : row.kind === "portal"
            ? row.portal.id
            : "(empty)";
    const toggle = "branch" in row && row.branch ? (row.branch.open ? "- " : "+ ") : "";
    return `${"  ".repeat(row.depth - 1)}${toggle}${name}`;
  });

describe("getExplorerRows", () => {
  const nested = () =>
    setup(
      [
        node("start", "Start"),
        portalRef("callsInn", "inn"),
        node("end", "End"),
        node("bar", "Bar", inPortal("inn")),
        portalRef("callsCellar", "cellar", inPortal("inn")),
        node("barrel", "Barrel", inPortal("cellar")),
      ],
      [portal("inn", "The Inn"), portal("cellar", "The Cellar")],
      [comment("todo", "Todo"), comment("smell", "Describe the smell", "cellar")],
    );

  it("nests a portal's nodes and comments under the node that places it", () => {
    const rows = nested().rows();
    expect(outline(rows.main)).toEqual([
      "start",
      "- callsInn",
      "  bar",
      "  - callsCellar",
      "    barrel",
      "    smell",
      "end",
      "todo",
    ]);
    expect(rows.unused).toEqual([]);
  });

  it("hides what's under a closed portal", () => {
    expect(outline(nested().rows("", { callsInn: false }).main)).toEqual([
      "start",
      "+ callsInn",
      "end",
      "todo",
    ]);
  });

  it("starts a portal open at its shallowest placement and closed at the others", () => {
    const { rows } = setup(
      [
        portalRef("callsInn", "inn"),
        portalRef("callsCellar", "cellar"),
        portalRef("callsCellarAgain", "cellar"),
        portalRef("innCallsCellar", "cellar", inPortal("inn")),
        node("barrel", "Barrel", inPortal("cellar")),
      ],
      [portal("inn"), portal("cellar")],
    );
    expect(outline(rows().main)).toEqual([
      "- callsInn",
      "  + innCallsCellar",
      "- callsCellar",
      "  barrel",
      "+ callsCellarAgain",
    ]);
    const opened = rows("", { callsCellarAgain: true }).main;
    expect(outline(opened).slice(-2)).toEqual(["- callsCellarAgain", "  barrel"]);
    expect(new Set(opened.map((r) => r.key)).size).toBe(opened.length);
  });

  it("doesn't nest a portal inside itself", () => {
    const { rows } = setup(
      [
        portalRef("callsA", "a"),
        portalRef("aCallsA", "a", inPortal("a")),
        portalRef("aCallsB", "b", inPortal("a")),
        portalRef("bCallsA", "a", inPortal("b")),
      ],
      [portal("a"), portal("b")],
    );
    const open = { callsA: true, aCallsA: true, aCallsB: true, bCallsA: true };
    expect(outline(rows("", open).main)).toEqual([
      "- callsA",
      "  aCallsA",
      "  - aCallsB",
      "    bCallsA",
    ]);
  });

  it("lists a node whose portal was deleted without a branch", () => {
    const [row] = setup([portalRef("lost", "gone")], []).rows().main;
    expect(row).toMatchObject({ kind: "node", portal: undefined, branch: undefined });
  });

  it("marks an empty graph", () => {
    expect(outline(setup([portalRef("callsInn", "inn")], [portal("inn")]).rows().main)).toEqual([
      "- callsInn",
      "  (empty)",
    ]);
    expect(outline(setup([], []).rows().main)).toEqual(["(empty)"]);
  });

  it("lists portals the main graph doesn't lead to separately", () => {
    const { rows } = setup(
      [
        portalRef("atticCallsBox", "box", inPortal("attic")),
        node("letter", "Letter", inPortal("box")),
        portalRef("xCallsY", "y", inPortal("x")),
        portalRef("yCallsX", "x", inPortal("y")),
      ],
      [portal("x"), portal("y"), portal("box"), portal("attic")],
    );
    expect(outline(rows().unused)).toEqual([
      "- attic",
      "  - atticCallsBox",
      "    letter",
      "- x",
      "  - xCallsY",
      "    yCallsX",
    ]);
  });

  describe("with a filter", () => {
    it("keeps the portals that lead to a match", () => {
      expect(outline(nested().rows("barrel").main)).toEqual([
        "- callsInn",
        "  - callsCellar",
        "    barrel",
      ]);
      expect(outline(nested().rows("smell").main)).toEqual([
        "- callsInn",
        "  - callsCellar",
        "    smell",
      ]);
    });

    it("keeps everything directly in a portal whose name matches", () => {
      expect(outline(nested().rows("the inn").main)).toEqual([
        "- callsInn",
        "  bar",
        "  callsCellar",
      ]);
    });

    it("finds tagged nodes in a portal and leaves out comments", () => {
      const { rows } = setup(
        [
          node("start", "Start"),
          portalRef("callsInn", "inn"),
          node("bar", "Bar", { ...inPortal("inn"), tags: ["night"] }),
          node("room", "Room", inPortal("inn")),
        ],
        [portal("inn", "The Inn")],
        [comment("todo", "Todo", "inn")],
      );
      expect(outline(rows("#night").main)).toEqual(["- callsInn", "  bar"]);
      expect(outline(rows("the inn #night").main)).toEqual(["- callsInn", "  bar"]);
    });

    it("doesn't keep a portal for a match elsewhere in the main graph", () => {
      expect(outline(nested().rows("start").main)).toEqual(["start"]);
    });

    it("leaves out unused portals without a match", () => {
      const { rows } = setup(
        [node("trunk", "Trunk", inPortal("attic"))],
        [portal("attic", "Attic"), portal("shed", "Shed")],
      );
      expect(outline(rows("trunk").unused)).toEqual(["- attic", "  trunk"]);
      expect(outline(rows("shed").unused)).toEqual(["shed"]);
      expect(outline(rows("trunk").main)).toEqual(["(empty)"]);
    });
  });
});

describe("getBranchesTo", () => {
  const { placements } = setup(
    [
      portalRef("callsInn", "inn"),
      portalRef("callsCellar", "cellar", inPortal("inn")),
      portalRef("atticCallsBox", "box", inPortal("attic")),
    ],
    [portal("inn"), portal("cellar"), portal("attic"), portal("box")],
  );

  it.each([
    [null, ["main"]],
    ["cellar", ["callsCellar", "callsInn", "main"]],
    ["box", ["atticCallsBox", "attic", "unused"]],
  ])("%s → %j", (portalId, branches) => {
    expect(getBranchesTo(portalId, placements)).toEqual(branches);
  });
});

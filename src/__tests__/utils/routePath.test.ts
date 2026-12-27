import {
  ACTION,
  COMPARATOR,
  newForkNode,
  newNode,
  newPath,
  newPortalRefNode,
  NodeData,
  Path,
  PATH_TYPE,
} from "@models";
import {
  APPROACH_HEIGHT,
  assignLanes,
  getActionCount,
  getExitActionCount,
  getFixedNodeHeight,
  getNodeFrameHeight,
  getNodeMinHeight,
  getNodeResizeUpdate,
  getNodeRowCount,
  getPortOffsetY,
  getEntrySide,
  getRunDirection,
  getUnwiredButtons,
  groupPathsBySource,
  LANE_GAP,
  LANE_OFFSET,
  MIN_RUN,
  NODE_BORDER_WIDTH,
  NODE_ROW_HEIGHT,
  Rect,
  routeOutgoingPaths,
  routePath,
} from "@utils";
import { link, linkedProse, path } from "../fixtures/storyBuilder";

const buttonNode = (...ids: string[]): NodeData => ({
  ...newNode(PATH_TYPE.BUTTON).data,
  pathOptions: { buttons: ids.map((id) => ({ id, label: id.toUpperCase() })) },
});

const pathSelecting = (buttonId: string): Path => {
  const path = newPath();
  path.data.conditions = [
    { variable: "response", comparator: COMPARATOR.EQUAL_TO, value: buttonId },
  ];
  return path;
};

describe("getNodeFrameHeight", () => {
  it("is the stored height without rows", () => {
    expect(getNodeFrameHeight(200, 0)).toBe(200);
  });

  it("adds one row height per footer row, plus the footer's top border", () => {
    expect(getNodeFrameHeight(200, 1)).toBe(200 + 1 + NODE_ROW_HEIGHT);
    expect(getNodeFrameHeight(200, 3) - getNodeFrameHeight(200, 2)).toBe(NODE_ROW_HEIGHT);
  });

  it("keeps room for the title strip when the stored height is smaller", () => {
    expect(getNodeFrameHeight(0, 0)).toBe(getNodeMinHeight(0));
    expect(getNodeFrameHeight(0, 4)).toBe(getNodeMinHeight(4));
  });
});

describe("getFixedNodeHeight", () => {
  it("is just the title strip for a fork node", () => {
    expect(getFixedNodeHeight(newForkNode().data)).toBe(getNodeMinHeight(0));
  });

  it("is the title strip plus one row for a portal ref node", () => {
    expect(getFixedNodeHeight(newPortalRefNode("p").data)).toBe(
      getNodeMinHeight(0) + NODE_ROW_HEIGHT,
    );
  });

  it("is undefined for a node whose body resizes", () => {
    expect(getFixedNodeHeight(newNode().data)).toBeUndefined();
    expect(getFixedNodeHeight(buttonNode("a"))).toBeUndefined();
  });
});

describe("getNodeResizeUpdate", () => {
  const from = { x: 100, y: 50, width: 200, height: 150 };

  it("is null when the size hasn't changed", () => {
    expect(getNodeResizeUpdate(newNode().data, 0, from, { ...from })).toBeNull();
  });

  it("moves the node when its top or left edge moves", () => {
    const to = { x: 80, y: 30, width: 240, height: 170 };
    expect(getNodeResizeUpdate(newNode().data, 0, from, to)).toEqual({
      position: { x: 80, y: 30 },
      width: 240,
      height: 170,
    });
  });

  it("stores the height without the footer, so a width-only resize keeps it", () => {
    const frame = { ...from, height: getNodeFrameHeight(150, 2) };
    const update = getNodeResizeUpdate(newNode().data, 2, frame, { ...frame, width: 260 });
    expect(update).toMatchObject({ width: 260, height: 150 });
  });

  it.each([newForkNode(), newPortalRefNode("p")])("leaves a fixed height out", ({ data }) => {
    const update = getNodeResizeUpdate(data, 1, from, { ...from, width: 260 });
    expect(update).toEqual({ position: { x: 100, y: 50 }, width: 260 });
  });
});

describe("getNodeMinHeight", () => {
  it("needs no footer allowance without rows", () => {
    expect(getNodeMinHeight(1) - getNodeMinHeight(0)).toBe(NODE_ROW_HEIGHT + 1);
  });
});

describe("getNodeRowCount", () => {
  it("counts unwired buttons and outgoing paths", () => {
    expect(getNodeRowCount(buttonNode("a", "b", "c"), [pathSelecting("b"), newPath()])).toBe(4);
  });

  it("counts every action in on-enter and on-exit groups", () => {
    const set = { action: ACTION.SET, variable: "v", value: "" };
    const data: NodeData = {
      ...newNode().data,
      onEnter: [{ actions: [set, set] }, { actions: [set] }],
      onExit: [{ actions: [set] }],
    };
    expect(getNodeRowCount(data, [newPath()])).toBe(5);
  });

  it("is zero for a node with no paths or buttons", () => {
    expect(getNodeRowCount(newNode().data, [])).toBe(0);
  });
});

describe("getActionCount", () => {
  const set = { action: ACTION.SET, variable: "v", value: "" };

  it("counts on-enter and on-exit actions", () => {
    const data: NodeData = { ...newNode().data, onEnter: [{ actions: [set] }], onExit: [{ actions: [set, set] }] };
    expect(getActionCount(data)).toBe(3);
    expect(getExitActionCount(data)).toBe(2);
  });

  it.each([
    ["an end node", { isEndNode: true }],
    ["a portal exit", { isPortalExit: true }],
  ])("leaves out the on-exit actions of %s, which never run or show", (_label, role) => {
    const data: NodeData = {
      ...newNode().data,
      ...role,
      onEnter: [{ actions: [set] }],
      onExit: [{ actions: [set] }],
    };
    expect(getActionCount(data)).toBe(1);
    expect(getExitActionCount(data)).toBe(0);
  });
});

describe("getPortOffsetY", () => {
  it("centres the last row on the frame's bottom row", () => {
    expect(getPortOffsetY(100, 1, 2)).toBe(100 - NODE_BORDER_WIDTH - NODE_ROW_HEIGHT / 2);
  });

  it("stacks earlier rows above it", () => {
    expect(getPortOffsetY(100, 0, 2)).toBe(100 - NODE_BORDER_WIDTH - 1.5 * NODE_ROW_HEIGHT);
  });

  it("lifts the path rows above the on-exit rows", () => {
    expect(getPortOffsetY(100, 1, 2, 3)).toBe(100 - NODE_BORDER_WIDTH - 3.5 * NODE_ROW_HEIGHT);
  });
});

describe("getUnwiredButtons", () => {
  it("lists buttons no path selects", () => {
    const data = buttonNode("a", "b", "c");
    expect(getUnwiredButtons(data, [pathSelecting("b")]).map((b) => b.id)).toEqual(["a", "c"]);
  });

  it("lists links no path selects after the buttons", () => {
    const data = {
      ...buttonNode("a"),
      content: linkedProse(link("l1", "left"), link("l2", "right")),
    };
    expect(getUnwiredButtons(data, [pathSelecting("l1")]).map((b) => b.id)).toEqual(["a", "l2"]);
  });

  it("lists a Text node's links that no path selects", () => {
    const data = { ...newNode(PATH_TYPE.TEXT).data, content: linkedProse(link("l1", "go"), link("l2", "stay")) };
    expect(getUnwiredButtons(data, [pathSelecting("l1")]).map((b) => b.id)).toEqual(["l2"]);
  });

  it("lists no links on an Auto node", () => {
    const data = { ...newNode(PATH_TYPE.AUTO).data, content: linkedProse(link("l", "go")) };
    expect(getUnwiredButtons(data, [])).toEqual([]);
  });

  it.each([
    ["an end node", { isEndNode: true }],
    ["a portal exit", { isPortalExit: true }],
  ])("lists none for %s, which has no paths", (_label, role) => {
    expect(getUnwiredButtons({ ...buttonNode("a"), ...role }, [])).toEqual([]);
  });

  it("ignores buttons left on a node that no longer uses them", () => {
    const data = { ...buttonNode("a"), pathType: PATH_TYPE.TEXT };
    expect(getUnwiredButtons(data, [])).toEqual([]);
  });
});

const from = { x: 100, y: 50 };
const rect = (x: number, y: number, width = 100, height = 100): Rect => ({ x, y, width, height });

describe("getEntrySide", () => {
  it("enters the left edge of a target clear of the first lane", () => {
    expect(getEntrySide(from, rect(from.x + LANE_OFFSET + MIN_RUN, 0))).toBe("left");
  });

  it("enters the top edge of a target that starts any closer", () => {
    expect(getEntrySide(from, rect(from.x + LANE_OFFSET + MIN_RUN - 1, 0))).toBe("top");
  });
});

describe("getRunDirection", () => {
  it.each<[string, Rect, ReturnType<typeof getRunDirection>]>([
    ["a left edge level with the port", rect(200, 20), null],
    ["a left edge below the port", rect(200, 100), "down"],
    ["a left edge above the port", rect(200, -200), "up"],
    ["a top edge below the port", rect(60, 200), "down"],
    ["a top edge above the port", rect(0, -200), "up"],
  ])("runs to %s", (_case, target, expected) => {
    expect(getRunDirection(from, target)).toBe(expected);
  });
});

describe("assignLanes", () => {
  it("puts lower rising rows further out", () => {
    expect(assignLanes(["up", "up", "up"])).toEqual([0, 1, 2]);
  });

  it("puts upper falling rows further out", () => {
    expect(assignLanes(["down", "down", "down"])).toEqual([2, 1, 0]);
  });

  it("puts falling rows beyond every rising row", () => {
    expect(assignLanes(["down", "up", "down", "up"])).toEqual([3, 0, 2, 1]);
  });

  it("gives rows with a run their own lane", () => {
    const lanes = assignLanes(["up", "down", "down", "up", "down"]);
    expect(new Set(lanes).size).toBe(lanes.length);
  });

  it("spends no lane on rows without a run", () => {
    expect(assignLanes([null, "down", null, "up"])).toEqual([0, 1, 0, 0]);
  });
});

describe("routePath", () => {
  describe("into a left edge", () => {
    it("runs straight across when the port is level with the edge", () => {
      expect(routePath(from, rect(200, 20), 0)).toBe("M100 50 H200");
    });

    it("jogs along its lane to the nearest point on the edge", () => {
      expect(routePath(from, rect(200, 100), 0)).toBe("M100 50 H116 V112 H200");
    });

    it("keeps an outer lane clear of the target", () => {
      expect(routePath(from, rect(150, 100), 3)).toBe(`M100 50 H${150 - MIN_RUN} V112 H150`);
    });
  });

  describe("into a top edge", () => {
    it("drops straight in when the lane is over the target", () => {
      expect(routePath(from, rect(60, 200, 120, 80), 0)).toBe("M100 50 H116 V200");
    });

    it("crosses over to the nearest point of a target off to the side", () => {
      expect(routePath(from, rect(-200, 200), 0)).toBe(
        `M100 50 H116 V${200 - APPROACH_HEIGHT} H-112 V200`,
      );
    });

    it("passes a target above to its right instead of cutting through it", () => {
      expect(routePath(from, rect(0, -200, 200, 100), 0)).toBe(
        `M100 50 H${200 + LANE_OFFSET} V${-200 - APPROACH_HEIGHT} H188 V-200`,
      );
    });

    it("loops a self-connection over the node's own top", () => {
      expect(routePath({ x: 200, y: 80 }, rect(100, 0), 0)).toBe(
        `M200 80 H216 V${-APPROACH_HEIGHT} H188 V0`,
      );
    });

    it("centres the entry on a target too narrow for its margins", () => {
      expect(routePath(from, rect(60, 200, 20, 20), 0)).toBe(
        `M100 50 H116 V${200 - APPROACH_HEIGHT} H70 V200`,
      );
    });
  });

  it("offsets each lane by the lane gap", () => {
    expect(routePath(from, rect(60, 200, 200, 80), 2)).toBe(`M100 50 H${116 + 2 * LANE_GAP} V200`);
  });
});

describe("groupPathsBySource", () => {
  it("keeps each node's paths in evaluation order", () => {
    const paths = [path("a", "c"), path("b", "c"), path("a", "b")];
    expect([...groupPathsBySource(paths)]).toEqual([
      ["a", [paths[0], paths[2]]],
      ["b", [paths[1]]],
    ]);
  });
});

describe("routeOutgoingPaths", () => {
  const source = { x: 0, y: 0, width: 100, height: 100 };
  const below = { x: 300, y: 300, width: 100, height: 100 };

  it("starts each path at its own row, in its own lane", () => {
    expect(routeOutgoingPaths(source, [below, below])).toEqual(["M100 66 H126 V312 H300", "M100 88 H116 V312 H300"]);
  });

  it("keeps a missing target's row but gives it no lane", () => {
    expect(routeOutgoingPaths(source, [below, undefined])).toEqual(["M100 66 H116 V312 H300", null]);
  });

  it("leaves room for the rows below", () => {
    expect(routeOutgoingPaths(source, [below], 2)).toEqual(["M100 44 H116 V312 H300"]);
  });
});

import { newForkNode, newNode, newPortalRefNode, Node, NodeData, PATH_TYPE } from "@models";
import { getNodeKind } from "@utils";

const nodeWith = (flags: Partial<NodeData>): Node => {
  const node = newNode();
  node.data = { ...node.data, ...flags };
  return node;
};

describe("getNodeKind", () => {
  it.each<[PATH_TYPE, string]>([
    [PATH_TYPE.TEXT, "text"],
    [PATH_TYPE.BUTTON, "choice"],
    [PATH_TYPE.AUTO, "auto"],
  ])("shows a plain %s node's path type, untagged and muted", (pathType, glyph) => {
    expect(getNodeKind(newNode(pathType))).toEqual({ glyph, tone: "textMuted" });
  });

  it("shows a role's icon instead of the path type", () => {
    expect(getNodeKind(nodeWith({ isEndNode: true, pathType: PATH_TYPE.BUTTON })).glyph).toBe("end");
  });

  it.each<[string, Node, string, string]>([
    ["start", nodeWith({ isStartNode: true }), "START", "green"],
    ["end", nodeWith({ isEndNode: true }), "END", "red"],
    ["fork", newForkNode(), "FORK", "magenta"],
    ["random fork", nodeWith({ isForkNode: true, random: true }), "RANDOM", "magenta"],
    ["portal reference", newPortalRefNode("p1"), "PORTAL", "cyan"],
    ["portal entry", nodeWith({ isPortalEntry: true }), "ENTRY", "cyan"],
    ["portal exit", nodeWith({ isPortalExit: true }), "EXIT", "cyan"],
  ])("identifies a %s node", (_label, node, tag, tone) => {
    expect(getNodeKind(node)).toMatchObject({ tag, tone });
  });

  it("lets start win over a portal role on the same node", () => {
    expect(getNodeKind(nodeWith({ isStartNode: true, isPortalEntry: true })).tag).toBe("START");
  });

  it("tags a fork that is a portal exit as an exit", () => {
    const fork = newForkNode();
    expect(getNodeKind({ data: { ...fork.data, isPortalExit: true } }).tag).toBe("EXIT");
  });

  it("keeps a fork that is a portal entry tagged as a fork", () => {
    const fork = newForkNode();
    expect(getNodeKind({ data: { ...fork.data, isPortalEntry: true } }).tag).toBe("FORK");
  });

  it("needs only the node's data", () => {
    expect(getNodeKind({ data: newForkNode().data }).tag).toBe("FORK");
  });
});

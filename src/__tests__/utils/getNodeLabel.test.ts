import {
  CustomElement,
  newForkNode,
  newNode,
  newPortalRefNode,
  Node,
} from "@models";
import { getNodeLabel, getUnnamedLabel } from "@utils";

const withContent = (children: CustomElement["children"]): Node => {
  const node = newNode();
  node.data.content = { children };
  return node;
};

const paragraph = (...texts: string[]): CustomElement => ({
  type: "paragraph",
  children: texts.map((text) => ({ text })),
});

describe("getNodeLabel", () => {
  it("uses the first block's text", () => {
    const node = withContent([paragraph("The door is locked."), paragraph("Knock?")]);
    expect(getNodeLabel(node)).toBe("The door is locked.");
  });

  it("uses the first branch's text when the content opens with a conditional", () => {
    const node = withContent([
      {
        type: "conditional",
        children: [
          { type: "branch", conditions: [], children: [paragraph("Welcome back.")] },
          { type: "branch", conditions: [], children: [paragraph("Hello.")] },
        ],
      },
    ]);
    expect(getNodeLabel(node)).toBe("Welcome back.");
  });

  it("joins formatted runs and nested elements into plain text", () => {
    const node = withContent([
      {
        type: "bulleted-list",
        children: [{ type: "list-item", children: [{ text: "A " }, { text: "bold", bold: true }, { text: " move" }] }],
      },
    ]);
    expect(getNodeLabel(node)).toBe("A bold move");
  });

  it("skips empty blocks and collapses whitespace", () => {
    const node = withContent([paragraph("   "), paragraph("  Waves \n crash  ")]);
    expect(getNodeLabel(node)).toBe("Waves crash");
  });

  it("truncates long text with an ellipsis", () => {
    const node = withContent([paragraph("x".repeat(80))]);
    const label = getNodeLabel(node);

    expect(label).toHaveLength(48);
    expect(label.endsWith("…")).toBe(true);
  });

  it("labels a node without text as untitled", () => {
    expect(getNodeLabel(withContent([paragraph("")]))).toBe("Untitled node");
    const empty = newNode();
    empty.data.content = undefined;
    expect(getNodeLabel(empty)).toBe("Untitled node");
  });

  it("labels fork nodes by role", () => {
    expect(getNodeLabel(newForkNode())).toBe("Fork");
  });

  it("labels a silent portal exit (a fork) as an exit", () => {
    const exit = newForkNode();
    exit.data.isPortalExit = true;
    expect(getNodeLabel(exit)).toBe("Exit");
  });

  it("names the portal a portal reference calls", () => {
    const ref = newPortalRefNode("p1");
    expect(getNodeLabel(ref, [{ id: "p1", name: "Keeper's Log" }])).toBe("Keeper's Log");
  });

  it("flags a portal reference whose portal no longer exists", () => {
    expect(getNodeLabel(newPortalRefNode("gone"), [])).toBe("Missing portal");
  });

  describe("with a name", () => {
    const named = (name: string): Node => {
      const node = withContent([paragraph("The door is locked.")]);
      node.data.name = name;
      return node;
    };

    it("prefers the name over the content", () => {
      expect(getNodeLabel(named("Lighthouse Door"))).toBe("Lighthouse Door");
    });

    it("trims and collapses whitespace in the name", () => {
      expect(getNodeLabel(named("  Lighthouse \n Door "))).toBe("Lighthouse Door");
    });

    it("falls back to the content when the name is blank", () => {
      expect(getNodeLabel(named("   "))).toBe("The door is locked.");
    });

    it("truncates a long name like content", () => {
      const label = getNodeLabel(named("y".repeat(80)));
      expect(label).toHaveLength(48);
      expect(label.endsWith("…")).toBe(true);
    });

    it("prefers the name over a fork's role", () => {
      const fork = newForkNode();
      fork.data.name = "Crossroads";
      expect(getNodeLabel(fork)).toBe("Crossroads");
      fork.data.isPortalExit = true;
      expect(getNodeLabel(fork)).toBe("Crossroads");
    });

    it("falls back to a fork's role when the name is blank", () => {
      const fork = newForkNode();
      fork.data.name = "   ";
      expect(getNodeLabel(fork)).toBe("Fork");
    });

    it("keeps the portal's name for portal references", () => {
      const ref = newPortalRefNode("p1");
      ref.data.name = "Call log";
      expect(getNodeLabel(ref, [{ id: "p1", name: "Keeper's Log" }])).toBe("Keeper's Log");
    });
  });
});

describe("getUnnamedLabel", () => {
  it("ignores the name", () => {
    const node = withContent([paragraph("The door is locked.")]);
    node.data.name = "Lighthouse Door";
    expect(getUnnamedLabel(node)).toBe("The door is locked.");
  });

  it("ignores a fork's name", () => {
    const fork = newForkNode();
    fork.data.name = "Crossroads";
    expect(getUnnamedLabel(fork)).toBe("Fork");
    fork.data.isPortalExit = true;
    expect(getUnnamedLabel(fork)).toBe("Exit");
  });

  it("labels a node without text as untitled", () => {
    expect(getUnnamedLabel(withContent([]))).toBe("Untitled node");
  });
});

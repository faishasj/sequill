import { newNode, Node } from "@models";
import { getAnchorError, getNodeTags, getStoryTags, getTagError, isCssIdentifier, RESERVED_TAGS } from "@utils";
import { blocksNode, branch, conditional } from "../fixtures/storyBuilder";

const node = (id: string, data: Partial<Node["data"]> = {}): Node => {
  const n = newNode();
  return { ...n, id, data: { ...n.data, ...data } };
};

describe("isCssIdentifier", () => {
  it.each(["hp", "Has_key", "-x", "_y", "a-1"])("accepts %s", (name) => {
    expect(isCssIdentifier(name)).toBe(true);
  });

  it.each(["$gold", "2nd", "-2", "a b", "café", ""])("rejects %j", (name) => {
    expect(isCssIdentifier(name)).toBe(false);
  });
});

describe("getAnchorError", () => {
  const nodes = [node("a", { anchor: "cave" }), node("b")];

  it.each(["cave2", "Cave_Mouth", "_hidden", "-x", "a-b-c"])("accepts %s", (anchor) => {
    expect(getAnchorError(anchor, nodes, "b")).toBeNull();
  });

  it.each(["2cave", "two words", "-2", "--", "cave.mouth", 'say"hi', ""])("rejects %j", (anchor) => {
    expect(getAnchorError(anchor, nodes, "b")).toMatch(/Start with a letter or _/);
  });

  it("rejects another node's anchor", () => {
    expect(getAnchorError("cave", nodes, "b")).toBe("Another node already uses this anchor.");
  });

  it("accepts the node's own anchor", () => {
    expect(getAnchorError("cave", nodes, "a")).toBeNull();
  });
});

describe("getTagError", () => {
  it.each(["night", "scene_1", "-dim"])("accepts %s", (tag) => {
    expect(getTagError(tag)).toBeNull();
  });

  it.each(["3d", "two words", "a.b"])("rejects %j", (tag) => {
    expect(getTagError(tag)).toMatch(/Start with a letter or _/);
  });

  it.each(RESERVED_TAGS)("rejects the page's own class %s", (tag) => {
    expect(getTagError(tag)).toBe(`The story page already uses “${tag}” as a CSS class.`);
  });
});

describe("getStoryTags", () => {
  it("lists every tag once, sorted", () => {
    const nodes = [node("a", { tags: ["night", "forest"] }), node("b"), node("c", { tags: ["forest", "day"] })];
    expect(getStoryTags(nodes)).toEqual(["day", "forest", "night"]);
  });
});

describe("getStoryTags in prose", () => {
  it("includes tags on text and blocks, inside conditionals too", () => {
    const tagged = blocksNode("a", [
      { type: "paragraph", tags: ["letter"], children: [{ text: "x", tags: ["shout"] }] },
      conditional(branch([], { type: "paragraph", children: [{ text: "y", tags: ["whisper"] }] })),
    ]);
    expect(getStoryTags([tagged, node("b", { tags: ["night"] })])).toEqual(["letter", "night", "shout", "whisper"]);
  });
});

describe("getNodeTags", () => {
  it("lists the node's tags, then its prose's", () => {
    const tagged = blocksNode("a", [{ type: "paragraph", tags: ["letter"], children: [{ text: "x" }] }], {
      tags: ["night"],
    });
    expect(getNodeTags(tagged)).toEqual(["night", "letter"]);
  });

  it("is empty for an untagged node", () => {
    expect(getNodeTags(node("b"))).toEqual([]);
  });
});

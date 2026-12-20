import { newComment } from "@models";
import {
  isExplorerFilterActive,
  matchesCommentFilter,
  matchesFilterTags,
  matchesFilterText,
  parseExplorerFilter,
  toggleFilterTag,
} from "@utils";
import { blocksNode, node } from "../fixtures/storyBuilder";

describe("parseExplorerFilter", () => {
  it("reads plain text as lowercase text", () => {
    expect(parseExplorerFilter("  Dark Cave ")).toEqual({ text: "dark cave", tags: [] });
  });

  it("takes #terms as tags, anywhere in the field", () => {
    expect(parseExplorerFilter("#Night cave #forest")).toEqual({
      text: "cave",
      tags: ["night", "forest"],
    });
  });

  it("keeps a bare # as text", () => {
    expect(parseExplorerFilter("# cave")).toEqual({ text: "# cave", tags: [] });
  });

  it("is empty for a blank field", () => {
    expect(parseExplorerFilter("   ")).toEqual({ text: "", tags: [] });
  });
});

describe("isExplorerFilterActive", () => {
  it.each([
    ["", false],
    ["  ", false],
    ["cave", true],
    ["#night", true],
  ])("%j → %s", (value, active) => {
    expect(isExplorerFilterActive(parseExplorerFilter(value))).toBe(active);
  });
});

describe("matchesFilterText", () => {
  it("matches a label containing the text, ignoring case", () => {
    expect(matchesFilterText("The Dark Cave", parseExplorerFilter("dark"))).toBe(true);
    expect(matchesFilterText("Forest", parseExplorerFilter("dark"))).toBe(false);
  });

  it("matches everything when the filter has only tags", () => {
    expect(matchesFilterText("Forest", parseExplorerFilter("#night"))).toBe(true);
  });
});

describe("matchesFilterTags", () => {
  const tagged = node("a", "Cave", { tags: ["Night", "cave"] });
  const prose = blocksNode("b", [
    { type: "paragraph", children: [{ text: "Boo", tags: ["shout"] }] },
  ]);

  it("matches every node when the filter has no tags", () => {
    expect(matchesFilterTags(node("c", "Plain"), parseExplorerFilter("cave"))).toBe(true);
  });

  it("matches a node's own tags, ignoring case", () => {
    expect(matchesFilterTags(tagged, parseExplorerFilter("#night"))).toBe(true);
  });

  it("matches tags in the node's prose", () => {
    expect(matchesFilterTags(prose, parseExplorerFilter("#shout"))).toBe(true);
  });

  it("needs every tag of the filter", () => {
    expect(matchesFilterTags(tagged, parseExplorerFilter("#night #cave"))).toBe(true);
    expect(matchesFilterTags(tagged, parseExplorerFilter("#night #day"))).toBe(false);
  });

  it("matches whole tags, not prefixes", () => {
    expect(matchesFilterTags(tagged, parseExplorerFilter("#nig"))).toBe(false);
  });
});

describe("matchesCommentFilter", () => {
  const comment = { ...newComment(), text: "TODO: hint at\nthe Keeper's name" };

  it("matches any line of the text, ignoring case", () => {
    expect(matchesCommentFilter(comment, parseExplorerFilter("keeper"))).toBe(true);
    expect(matchesCommentFilter(comment, parseExplorerFilter("todo"))).toBe(true);
    expect(matchesCommentFilter(comment, parseExplorerFilter("lantern"))).toBe(false);
  });

  it("matches every comment, empty ones too, without a filter", () => {
    expect(matchesCommentFilter(newComment(), parseExplorerFilter(""))).toBe(true);
  });

  it("hides comments from a tag filter, since they carry no tags", () => {
    expect(matchesCommentFilter(comment, parseExplorerFilter("#keeper"))).toBe(false);
  });
});

describe("toggleFilterTag", () => {
  it("appends the tag to the field", () => {
    expect(toggleFilterTag("cave ", "night")).toBe("cave #night");
    expect(toggleFilterTag("", "night")).toBe("#night");
  });

  it("removes the tag when the field has it, ignoring case", () => {
    expect(toggleFilterTag("#Night cave #day", "night")).toBe("cave #day");
  });
});

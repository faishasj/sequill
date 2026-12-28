import { newForkNode, newNode, newPath, newPortalRefNode, Story } from "@models";
import { hasProperties, isContentless, isPathless, normalizeStory } from "@utils";
import { minimalStory } from "../fixtures/stories";

describe("isContentless", () => {
  it.each([
    ["a fork", true, newForkNode().data],
    ["a portal ref", true, newPortalRefNode("p").data],
    ["a content node", false, newNode().data],
  ])("for %s is %s", (_label, expected, data) => {
    expect(isContentless(data)).toBe(expected);
  });
});

describe("hasProperties", () => {
  it.each([
    ["a content node", true, newNode().data],
    ["a content node in a portal", true, { ...newNode().data, portalMembership: "p" }],
    ["a fork in a portal", true, { ...newForkNode().data, portalMembership: "p" }],
    ["a silent exit", true, { ...newForkNode().data, portalMembership: "p", isPortalExit: true }],
    ["a fork on the main graph", true, newForkNode().data],
    ["a portal ref", true, newPortalRefNode("p").data],
    ["a portal ref in a portal", true, { ...newPortalRefNode("p").data, portalMembership: "q" }],
    ["a portal ref whose portal is missing", false, newPortalRefNode("gone").data],
  ])("for %s is %s", (_label, expected, data) => {
    expect(hasProperties(data, [{ id: "p", name: "The Inn" }])).toBe(expected);
  });
});

describe("isPathless", () => {
  it.each([
    ["an end node", true, { ...newNode().data, isEndNode: true }],
    ["a portal exit", true, { ...newNode().data, isPortalExit: true }],
    ["a silent (fork) exit", true, { ...newForkNode().data, isPortalExit: true }],
    ["a portal entry", false, { ...newNode().data, isPortalEntry: true }],
    ["a fork", false, newForkNode().data],
  ])("for %s is %s", (_label, expected, data) => {
    expect(isPathless(data)).toBe(expected);
  });
});

describe("normalizeStory", () => {
  it("returns the same story when no path leaves a pathless node", () => {
    expect(normalizeStory(minimalStory)).toBe(minimalStory);
  });

  it("blanks a title that isn't text", () => {
    const story = { ...minimalStory, title: { unexpected: "object" } } as unknown as Story;
    expect(normalizeStory(story).title).toBe("");
  });

  it("drops only paths leaving end nodes and portal exits", () => {
    const exit = { ...newNode(), data: { ...newNode().data, isPortalExit: true } };
    const [start, end] = minimalStory.nodes;
    const story = {
      ...minimalStory,
      nodes: [...minimalStory.nodes, exit],
      paths: [
        ...minimalStory.paths,
        { ...newPath(), source: end.id, target: start.id },
        { ...newPath(), source: exit.id, target: start.id },
      ],
    };
    expect(normalizeStory(story).paths).toEqual(minimalStory.paths);
  });
});

describe("normalizeStory and error messages", () => {
  it("drops the English error message new stories used to save, so the page's default shows", () => {
    const story = normalizeStory({ ...minimalStory, errorMessages: ["Sorry, I didn't get that."] });
    expect("errorMessages" in story).toBe(false);
    expect("errorMessages" in normalizeStory({ ...minimalStory, errorMessages: [] })).toBe(false);
  });

  it("keeps the story's own messages", () => {
    expect(normalizeStory(minimalStory).errorMessages).toEqual(["Try again."]);
  });
});

describe("normalizeStory and the old Cursor setting", () => {
  it("drops a cursor and moves a custom one into custom CSS", () => {
    const old = { ...minimalStory, cursor: "$ " } as typeof minimalStory;
    const story = normalizeStory(old);
    expect("cursor" in story).toBe(false);
    expect(story.customCss).toContain('content: "$ "');
  });
});

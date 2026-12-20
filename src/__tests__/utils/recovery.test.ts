import { parseRecovery, serializeRecovery } from "@utils";
import { minimalStory } from "../fixtures/stories";

describe("recovery copy", () => {
  it("round-trips a story that has never been saved", () => {
    const json = serializeRecovery({ story: minimalStory, filePath: null });
    expect(parseRecovery(json)).toEqual({ story: minimalStory, filePath: null });
  });

  it("round-trips a story's file path", () => {
    const json = serializeRecovery({ story: minimalStory, filePath: "/stories/a.sequill" });
    expect(parseRecovery(json)?.filePath).toBe("/stories/a.sequill");
  });

  it("is null when there's no copy", () => {
    expect(parseRecovery(null)).toBeNull();
    expect(parseRecovery("")).toBeNull();
  });

  it("is null for a copy that doesn't parse", () => {
    expect(parseRecovery('{"v":1,"story":')).toBeNull();
  });

  it("is null for a copy from another version", () => {
    const json = JSON.stringify({ v: 2, story: minimalStory, filePath: null });
    expect(parseRecovery(json)).toBeNull();
  });

  it("is null when the story or file path has the wrong shape", () => {
    expect(parseRecovery(JSON.stringify({ v: 1, story: [], filePath: null }))).toBeNull();
    expect(parseRecovery(JSON.stringify({ v: 1, story: { nodes: [] }, filePath: null }))).toBeNull();
    expect(
      parseRecovery(JSON.stringify({ v: 1, story: minimalStory, filePath: 42 })),
    ).toBeNull();
    expect(parseRecovery(JSON.stringify({ v: 1, story: minimalStory }))).toBeNull();
  });
});

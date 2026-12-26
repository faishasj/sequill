import { getStoryJson } from "@utils";
import { node, story } from "../fixtures/storyBuilder";

describe("getStoryJson", () => {
  it("writes each story once in a row, and each edit afresh", () => {
    const first = story([node("a", "A")], []);
    const stringify = jest.spyOn(JSON, "stringify");
    try {
      expect(JSON.parse(getStoryJson(first))).toEqual(first);
      expect(getStoryJson(first)).toBe(getStoryJson(first));
      expect(stringify).toHaveBeenCalledTimes(1);
      const edited = { ...first, title: "Edited" };
      expect(JSON.parse(getStoryJson(edited)).title).toBe("Edited");
      expect(JSON.parse(getStoryJson(first)).title).toBe("Test");
    } finally {
      stringify.mockRestore();
    }
  });
});

import { exampleStories } from "../../examples";
import { isStoryData } from "@utils";
import { demoStory, minimalStory } from "../fixtures/stories";

describe("isStoryData", () => {
  it("accepts the fixtures and every example", () => {
    for (const story of [minimalStory, demoStory, ...exampleStories]) {
      expect({ title: story.title, ok: isStoryData(JSON.parse(JSON.stringify(story))) }).toEqual({
        title: story.title,
        ok: true,
      });
    }
  });

  it("refuses what isn't an object with lists of nodes, paths and variables", () => {
    expect(isStoryData(null)).toBe(false);
    expect(isStoryData([])).toBe(false);
    expect(isStoryData({ nodes: [], paths: [] })).toBe(false);
    expect(isStoryData({ ...minimalStory, paths: {} })).toBe(false);
  });

  it("refuses a story that loading can't read", () => {
    const node = minimalStory.nodes[0];
    expect(isStoryData({ ...minimalStory, nodes: [null] })).toBe(false);
    expect(isStoryData({ ...minimalStory, nodes: [{ ...node, data: undefined }] })).toBe(false);
  });

  it("refuses sounds that aren't a list of named sounds, whatever state their files are in", () => {
    const withSounds = (sounds: unknown) => isStoryData({ ...minimalStory, sounds });
    expect(withSounds([{ id: "s1", name: "rain", data: null }])).toBe(true);
    for (const sounds of [{}, null, [null], [{ id: "s1" }], [{ name: "rain" }]]) expect(withSounds(sounds)).toBe(false);
  });

  it("refuses images that aren't a list of named images with data", () => {
    const withImages = (images: unknown) => isStoryData({ ...minimalStory, images });
    expect(withImages([{ id: "i1", name: "Hall", data: "data:image/png;base64,AAAA" }])).toBe(true);
    for (const images of [{}, null, [null], [{ id: "i1", name: "Hall" }]]) expect(withImages(images)).toBe(false);
  });

  it("leaves the rest of a story's fields to the editor", () => {
    expect(isStoryData({ ...minimalStory, script: 1, portals: [null] })).toBe(true);
  });
});

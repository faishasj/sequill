import { DEFAULT_NEW_NODE, DEFAULT_NEW_STORY, PATH_TYPE } from "@models";
import { initialStory, newStory } from "../../store/initial";

describe("newStory", () => {
  it("starts on its one node, set up by the New nodes settings", () => {
    const story = newStory({ ...DEFAULT_NEW_NODE, pathType: PATH_TYPE.BUTTON, width: 260, ignorePunctuation: true });
    expect(story.nodes).toHaveLength(1);
    const [start] = story.nodes;
    expect(story.startNodeId).toBe(start.id);
    expect(start.data.pathType).toBe(PATH_TYPE.BUTTON);
    expect(start.width).toBe(260);
    expect(start.data.pathOptions).toEqual({ ignorePunctuation: true });
  });

  it("takes its meaning model and minimum from the New stories settings", () => {
    const story = newStory(DEFAULT_NEW_NODE, { meaningModel: "mdbr-leaf-mt", meaningThreshold: 70 });
    expect(story.meaningModel).toBe("mdbr-leaf-mt");
    expect(story.meaningThreshold).toBe(70);
  });

  it("takes Typewriter and Remember progress from the New stories settings", () => {
    const story = newStory(DEFAULT_NEW_NODE, { typewriter: true, typewriterSpeed: 40, rememberProgress: false });
    expect(story.typewriter).toBe(true);
    expect(story.typewriterSpeed).toBe(40);
    expect(story.rememberProgress).toBe(false);
  });

  it("leaves the meaning and Reader settings out by default", () => {
    const story = newStory(DEFAULT_NEW_NODE, DEFAULT_NEW_STORY);
    for (const key of ["meaningModel", "meaningThreshold", "typewriter", "typewriterSpeed", "rememberProgress", "language", "restartLabel"]) {
      expect(key in story).toBe(false);
    }
  });

  it("saves no error messages, so the page's default shows", () => {
    expect("errorMessages" in newStory(DEFAULT_NEW_NODE)).toBe(false);
  });

  it("takes its title and theme from the New story dialog", () => {
    const story = newStory(DEFAULT_NEW_NODE, DEFAULT_NEW_STORY, { title: "  Last Train to Harrow ", theme: "gloam" });
    expect(story.title).toBe("Last Train to Harrow");
    expect(story.theme).toBe("gloam");
  });

  it("is Untitled when the title is left blank", () => {
    expect(newStory(DEFAULT_NEW_NODE, DEFAULT_NEW_STORY, { title: "  " }).title).toBe("Untitled");
  });

  it("gives each new story its own start node", () => {
    expect(newStory(DEFAULT_NEW_NODE).startNodeId).not.toBe(newStory(DEFAULT_NEW_NODE).startNodeId);
  });

  it("matches the store's initial story with the default settings", () => {
    const { nodes, startNodeId: _start, ...rest } = newStory(DEFAULT_NEW_NODE);
    const { nodes: initialNodes, startNodeId: _initialStart, ...initialRest } = initialStory;
    expect(rest).toEqual(initialRest);
    expect(nodes[0].data).toEqual(initialNodes[0].data);
  });
});

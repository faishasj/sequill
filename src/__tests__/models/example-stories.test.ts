import { ACTION } from "@models";
import { exampleStories } from "../../examples";
import { getAnchorError, getContentTags, getTagError } from "@utils";
import { buildRunStory } from "../../lib/engine";

describe("example stories", () => {
  it("exports 5 stories", () => {
    expect(exampleStories).toHaveLength(5);
  });

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — has required Story fields",
    (_title, story) => {
      expect(story.title).toBeTruthy();
      expect(Array.isArray(story.nodes)).toBe(true);
      expect(Array.isArray(story.paths)).toBe(true);
      expect(Array.isArray(story.variables)).toBe(true);
      expect(typeof story.startNodeId).toBe("string");
      expect(story.theme).toBeTruthy();
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — startNodeId references an existing node",
    (_title, story) => {
      const nodeIds = new Set(story.nodes.map((n) => n.id));
      expect(nodeIds.has(story.startNodeId)).toBe(true);
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — each portal ref node has a matching portal",
    (_title, story) => {
      const portalIds = new Set((story.portals ?? []).map((p) => p.id));
      const portalRefNodes = story.nodes.filter((n) => n.data.isPortalRef);
      for (const node of portalRefNodes) {
        expect(portalIds.has(node.data.portalId ?? "")).toBe(true);
      }
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — each portalMembership value references an existing portal",
    (_title, story) => {
      const portalIds = new Set((story.portals ?? []).map((p) => p.id));
      const nodesWithMembership = story.nodes.filter(
        (n) => n.data.portalMembership,
      );
      for (const node of nodesWithMembership) {
        expect(portalIds.has(node.data.portalMembership ?? "")).toBe(true);
      }
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — each portal has exactly one entry node",
    (_title, story) => {
      for (const portal of story.portals ?? []) {
        const entryNodes = story.nodes.filter(
          (n) => n.data.isPortalEntry && n.data.portalMembership === portal.id,
        );
        expect(entryNodes).toHaveLength(1);
      }
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — each portal has at least one exit node",
    (_title, story) => {
      for (const portal of story.portals ?? []) {
        const exitNodes = story.nodes.filter(
          (n) => n.data.isPortalExit && n.data.portalMembership === portal.id,
        );
        expect(exitNodes.length).toBeGreaterThanOrEqual(1);
      }
    },
  );

  it("at least one example story has a fork node", () => {
    const hasForkNode = exampleStories.some((story) =>
      story.nodes.some((n) => n.data.isForkNode),
    );
    expect(hasForkNode).toBe(true);
  });

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — has at least one portal ref node",
    (_title, story) => {
      const portalRefs = story.nodes.filter((n) => n.data.isPortalRef);
      expect(portalRefs.length).toBeGreaterThanOrEqual(1);
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — has at least one end node",
    (_title, story) => {
      const endNodes = story.nodes.filter((n) => n.data.isEndNode);
      expect(endNodes.length).toBeGreaterThanOrEqual(1);
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — theme matches the story file",
    (_title, story) => {
      const validThemes = [
        "inkwell",
        "phosphor",
        "chatter",
        "spotlight",
        "bitquest",
      ];
      expect(validThemes).toContain(story.theme);
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — fork and portal ref nodes store no height",
    (_title, story) => {
      const fixed = story.nodes.filter(
        (n) => n.data.isForkNode || n.data.isPortalRef,
      );
      for (const node of fixed) {
        expect(node.height).toBeUndefined();
      }
    },
  );

  it.each(exampleStories.map((s) => [s.title, s]))(
    "%s — anchors are unique CSS identifiers and tags are valid",
    (_title, story) => {
      for (const node of story.nodes) {
        if (node.data.anchor !== undefined) {
          expect(getAnchorError(node.data.anchor, story.nodes, node.id)).toBeNull();
        }
        for (const tag of node.data.tags ?? []) expect(getTagError(tag)).toBeNull();
        for (const tag of getContentTags(node.data.content)) expect(getTagError(tag)).toBeNull();
      }
    },
  );

  it("at least one example story uses anchors, tags and custom CSS", () => {
    expect(
      exampleStories.some(
        (story) =>
          story.customCss &&
          story.nodes.some((n) => n.data.anchor) &&
          story.nodes.some((n) => n.data.tags?.length),
      ),
    ).toBe(true);
  });

  it("at least one example story styles prose tags and page variables in its custom CSS", () => {
    expect(
      exampleStories.some((story) => {
        const tags = story.nodes.flatMap((n) => getContentTags(n.data.content));
        const names = buildRunStory(story).pageVariables.map((v) => v.name);
        return (
          tags.some((tag) => story.customCss?.includes(`.${tag}`)) &&
          names.some((name) => story.customCss?.includes(`data-var-${name}`)) &&
          names.some((name) => story.customCss?.includes(`--var-${name}`))
        );
      }),
    ).toBe(true);
  });

  it("at least one example story uses randomness, path weights, number bounds and the counters", () => {
    expect(
      exampleStories.some((story) => {
        const json = JSON.stringify(story);
        return (
          story.nodes.some((n) => n.data.random) &&
          story.paths.some((p) => p.data?.weight !== undefined) &&
          json.includes('"random":true,"children"') &&
          json.includes(`"action":"${ACTION.RANDOM}"`) &&
          json.includes(`"action":"${ACTION.SHUFFLE}"`) &&
          json.includes("random(") &&
          story.variables.some((v) => v.min !== undefined || v.max !== undefined) &&
          json.includes('"variable":"visits"') &&
          json.includes("{{turns}}")
        );
      }),
    ).toBe(true);
  });

  it("at least one example story's script calls back from expressions, set by function and conditions, and draws on the page", () => {
    expect(
      exampleStories.some((story) => {
        const json = JSON.stringify(story);
        const script = story.script ?? "";
        const defined = Array.from(script.matchAll(/sequill\.define\("(\w+)"/g), (m) => m[1]);
        return (
          defined.some((name) => json.includes(`"value":"${name}(`)) &&
          json.includes(`"action":"${ACTION.CALL}"`) &&
          json.includes('"function":"') &&
          ['on("render"', "get(", "random("].every((call) =>
            script.includes(`sequill.${call}`),
          )
        );
      }),
    ).toBe(true);
  });

  it("each story has a unique theme", () => {
    const themes = exampleStories.map((s) => s.theme);
    const uniqueThemes = new Set(themes);
    expect(uniqueThemes.size).toBe(exampleStories.length);
  });
});

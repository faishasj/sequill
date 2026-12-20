import { VARIABLE_TYPE } from "@models";
import { RESERVED_TAGS, PAGE_IDS, PAGE_STATES, StoryHooks, getHookCompletions } from "@utils";

const hooks: StoryHooks = {
  anchors: ["bridge", "cave"],
  nodeTags: ["night"],
  tags: ["night", "shout"],
  variables: [
    { name: "hp", type: VARIABLE_TYPE.NUMBER },
    { name: "weather", type: VARIABLE_TYPE.TEXT },
  ],
};

const labels = (text: string) => getHookCompletions(text, hooks)?.options.map((o) => o.label);

describe("getHookCompletions", () => {
  describe("attribute values", () => {
    it("offers anchors after data-anchor=, quoted or not", () => {
      expect(labels('[data-anchor="')).toEqual(["bridge", "cave"]);
      expect(labels("[data-anchor=ca")).toEqual(["bridge", "cave"]);
    });

    it("offers only node tags after data-tags~=", () => {
      expect(labels('body[data-tags~="')).toEqual(["night"]);
    });

    it("offers page states after data-state=", () => {
      expect(labels('body[data-state="')).toEqual(PAGE_STATES);
    });

    it("offers variable names after data-var-", () => {
      expect(labels("body[data-var-")).toEqual(["hp", "weather"]);
    });
  });

  it("offers the page's attributes after [", () => {
    expect(labels("body[")).toEqual(["data-anchor", "data-tags", "data-state", "data-var-hp", "data-var-weather"]);
  });

  it("offers tags then page classes after .", () => {
    expect(labels("p.")).toEqual(["night", "shout", ...RESERVED_TAGS]);
  });

  it("offers page ids after #", () => {
    expect(labels("#")).toEqual(PAGE_IDS);
  });

  describe("in a declaration", () => {
    it("offers Number variables in var()", () => {
      expect(labels(".bar { width: var(--")).toEqual(["--var-hp"]);
    });

    it("offers nothing after # or .", () => {
      expect(getHookCompletions("p { color: #", hooks)).toBeNull();
      expect(getHookCompletions("p { margin: 1.", hooks)).toBeNull();
    });
  });

  it("offers nothing in a comment", () => {
    expect(getHookCompletions("/* .", hooks)).toBeNull();
  });

  it("starts the completion at the typed prefix", () => {
    const text = '[data-anchor="ca';
    expect(getHookCompletions(text, hooks)?.from).toBe(text.length - 2);
    expect(getHookCompletions(".bar { width: var(--var-h", hooks)?.from).toBe(".bar { width: var(".length);
  });

  it("offers nothing when the story has none of the hooks asked for", () => {
    expect(getHookCompletions('[data-anchor="', { ...hooks, anchors: [] })).toBeNull();
  });
});

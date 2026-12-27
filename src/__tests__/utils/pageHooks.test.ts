/**
 * @jest-environment jsdom
 */
import { VARIABLE_TYPE } from "@models";
import {
  PAGE_HOOKS,
  PAGE_IDS,
  PAGE_STATES,
  RESERVED_TAGS,
  getPageVariables,
  getStoryHookList,
  getStoryHooks,
} from "@utils";
import { InputMode, RunState, RunStory } from "../../lib/engine";
import { createStoryView, getStoryBodyHtml } from "../../lib/story-view";
import { mapVariable, node, numberVariable, textVariable } from "../fixtures/storyBuilder";

const runStory: RunStory = {
  nodes: { n: { id: "n", pathType: "TEXT", content: [], transitions: [] } },
  startNodeId: "n",
  variables: {},
  pageVariables: [],
  variableNames: {},
  bounds: {},
  replaceNode: false,
  typewriter: false,
  typewriterSpeed: 190,
  display: {
    list: { separator: ", ", lastSeparator: ", ", empty: "" },
    number: { thousands: "", decimalMark: "." },
    map: { keySeparator: ": ", separator: ", ", empty: "" },
  },
  meaningThreshold: 25,
  errorMessages: [],
  images: {},
  sounds: [],
};

const stateIn = (inputMode: InputMode): RunState => ({
  currentNodeId: "n",
  variables: {},
  outputLog: [],
  inputMode,
  buttons: [],
  callStack: [],
  ...(inputMode === "pending" ? { pending: { content: "", nodeId: "n", delay: 10, then: "text", buttons: [] } } : {}),
});

const taggedText = (id: string, text: string, tags: string[]) =>
  ({
    ...node(id, ""),
    data: { ...node(id, "").data, content: { children: [{ type: "paragraph", children: [{ text, tags }] }] } },
  }) as ReturnType<typeof node>;

describe("page contract", () => {
  beforeEach(() => {
    document.body.innerHTML = getStoryBodyHtml("Title", "", undefined, "Mute");
    window.scrollTo = jest.fn();
  });

  it("lists exactly the ids the page markup writes", () => {
    const ids = Array.from(document.body.querySelectorAll("[id]"), (el) => el.id);
    expect(ids.sort()).toEqual([...PAGE_IDS].sort());
  });

  it("only offers id hooks the page has", () => {
    PAGE_HOOKS.filter((h) => h.selector.startsWith("#")).forEach((hook) => {
      expect(document.querySelector(hook.selector.split(" ")[0])).not.toBeNull();
    });
  });

  it("lists exactly the data-state values the view writes", () => {
    const view = createStoryView(document, { submit: jest.fn(), restart: jest.fn(), skip: jest.fn() });
    const modes: InputMode[] = ["text", "button", "auto", "pending", "ended"];
    const written = modes.map((mode) => {
      view.render(stateIn(mode), runStory);
      return document.body.getAttribute("data-state");
    });
    expect(written).toEqual(PAGE_STATES);
  });

  it("offers a state hook for every state", () => {
    const states = PAGE_HOOKS.filter((h) => h.group === "state").map((h) => h.selector);
    expect(states).toEqual(PAGE_STATES.map((s) => `body[data-state="${s}"]`));
  });

  it("marks an entry typing while the typewriter types it", () => {
    window.matchMedia = jest.fn(() => ({ matches: false }) as MediaQueryList);
    const view = createStoryView(document, { submit: jest.fn(), restart: jest.fn(), skip: jest.fn() });
    const state = { ...stateIn("text"), outputLog: [{ type: "node-content" as const, content: "Hi", nodeId: "n" }] };
    view.render(state, { ...runStory, typewriter: true }, true, true);
    expect(document.querySelector(".node.typing")).not.toBeNull();
    expect(PAGE_HOOKS.some((h) => h.selector === ".typing")).toBe(true);
  });

  it("puts a caret where the typewriter types next", () => {
    window.matchMedia = jest.fn(() => ({ matches: false }) as MediaQueryList);
    const view = createStoryView(document, { submit: jest.fn(), restart: jest.fn(), skip: jest.fn() });
    const state = { ...stateIn("text"), outputLog: [{ type: "node-content" as const, content: "Hi", nodeId: "n" }] };
    view.render(state, { ...runStory, typewriter: true }, true, true);
    expect(document.querySelector(".node.typing .caret")).not.toBeNull();
    expect(PAGE_HOOKS.some((h) => h.selector === ".caret")).toBe(true);
  });

  it("offers a class hook for every reserved class", () => {
    const selectors = PAGE_HOOKS.map((h) => h.selector);
    RESERVED_TAGS.forEach((tag) => expect(selectors.some((s) => s.includes(`.${tag}`))).toBe(true));
  });
});

describe("getPageVariables", () => {
  it("leaves out magic variables, maps and names that aren't CSS identifiers, in story order", () => {
    const variables = [
      numberVariable("hp"),
      mapVariable("trust", VARIABLE_TYPE.NUMBER),
      textVariable("$gold"),
      { ...textVariable("response"), isMagic: true },
      textVariable("weather"),
    ];
    expect(getPageVariables(variables).map((v) => v.name)).toEqual(["hp", "weather"]);
  });
});

describe("getStoryHooks", () => {
  const nodes = [
    node("a", "Cave", { anchor: "cave", tags: ["night", "dark"] }),
    node("b", "Bridge", { anchor: "bridge" }),
    taggedText("c", "Shout", ["shout"]),
  ];

  it("sorts anchors and tags, and keeps node tags apart from prose tags", () => {
    const hooks = getStoryHooks({ nodes, variables: [] });
    expect(hooks.anchors).toEqual(["bridge", "cave"]);
    expect(hooks.nodeTags).toEqual(["dark", "night"]);
    expect(hooks.tags).toEqual(["dark", "night", "shout"]);
  });

  it("lists page variables with their types", () => {
    const hooks = getStoryHooks({ nodes: [], variables: [numberVariable("hp"), mapVariable("m", VARIABLE_TYPE.TEXT)] });
    expect(hooks.variables).toEqual([{ name: "hp", type: VARIABLE_TYPE.NUMBER }]);
  });
});

describe("getStoryHookList", () => {
  const list = getStoryHookList({
    anchors: ["cave"],
    nodeTags: ["night"],
    tags: ["night", "shout"],
    variables: [
      { name: "hp", type: VARIABLE_TYPE.NUMBER },
      { name: "weather", type: VARIABLE_TYPE.TEXT },
    ],
  });
  const selectors = list.map((h) => h.selector);

  it("offers an anchor on its entries and on body", () => {
    expect(selectors).toEqual(expect.arrayContaining(['.node[data-anchor="cave"]', 'body[data-anchor="cave"]']));
  });

  it("offers body[data-tags] only for tags a node carries", () => {
    expect(selectors).toEqual(expect.arrayContaining([".night", 'body[data-tags~="night"]', ".shout"]));
    expect(selectors).not.toContain('body[data-tags~="shout"]');
  });

  it("offers --var- only for Number variables", () => {
    expect(selectors).toEqual(expect.arrayContaining(["body[data-var-hp]", "var(--var-hp)", "body[data-var-weather]"]));
    expect(selectors).not.toContain("var(--var-weather)");
  });
});

/**
 * @jest-environment jsdom
 */
import { COMPARATOR, PATH_TYPE } from "@models";
import { buildRunStory, engine, MusicChange, OutputEntry, RunNode, RunState, RunStory } from "../../lib/engine";
import { createPlayer, createStoryView, getStoryBodyHtml, StateCause, StoryView, StoryViewEvents } from "../../lib/story-view";
import { visibleText } from "../fixtures/playExport";
import { node, numberVariable, path, responseMeans, story as storyOf } from "../fixtures/storyBuilder";

const entry = (content: string, type: OutputEntry["type"] = "node-content"): OutputEntry => ({
  type,
  content,
  nodeId: "n",
});

const runState = (outputLog: OutputEntry[], extra: Partial<RunState> = {}): RunState => ({
  currentNodeId: "n",
  variables: {},
  outputLog,
  inputMode: "text",
  buttons: [],
  callStack: [],
  ...extra,
});

const runNode = (id: string, extra: Partial<RunNode> = {}): RunNode => ({
  id,
  pathType: "TEXT",
  content: [],
  transitions: [],
  ...extra,
});

const story = (...nodes: RunNode[]): RunStory => ({
  nodes: Object.fromEntries(nodes.map((n) => [n.id, n])),
  startNodeId: nodes.length ? nodes[0].id : "n",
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
});

/** Mounts a view on a fresh page whose reader prefers reduced motion when `reduceMotion` is set. */
let mounted: StoryView;
const mount = (events?: StoryViewEvents, reduceMotion = false) => {
  if (mounted) mounted.destroy();
  document.body.getAttributeNames().forEach((name) => document.body.removeAttribute(name));
  document.body.innerHTML = getStoryBodyHtml("Title", "");
  window.scrollTo = jest.fn();
  window.matchMedia = jest.fn((query) => ({ matches: reduceMotion && query.includes("reduce") }) as MediaQueryList);
  const onSubmit = jest.fn();
  const onRestart = jest.fn();
  const onSkip = jest.fn();
  const view = createStoryView(document, { submit: onSubmit, restart: onRestart, skip: onSkip }, events);
  mounted = view;
  const output = () =>
    Array.from(document.querySelectorAll("#output > div")).map((el) => el.textContent);
  const shown = () => Array.from(document.querySelectorAll("#output > div"), visibleText);
  return { view, onSubmit, onRestart, onSkip, output, shown };
};

describe("createStoryView", () => {
  it("appends only entries added since the last render", () => {
    const { view, output } = mount();
    const first = entry("A");
    view.render(runState([first]), story());
    const firstEl = document.querySelector("#output > div");
    view.render(runState([first, entry("B")]), story());
    expect(output()).toEqual(["A", "B"]);
    expect(document.querySelector("#output > div")).toBe(firstEl);
  });

  it("redraws when the log is shorter, as after stepping back", () => {
    const { view, output } = mount();
    const a = entry("A");
    view.render(runState([a, entry("B")]), story());
    view.render(runState([a]), story());
    expect(output()).toEqual(["A"]);
  });

  it("redraws when the log was replaced, as after a restart or replace-node", () => {
    const { view, output } = mount();
    view.render(runState([entry("A")]), story());
    view.render(runState([entry("C")]), story());
    expect(output()).toEqual(["C"]);
  });

  it("escapes the reader's reply but not node content", () => {
    const { view } = mount();
    view.render(runState([entry("<b>bold</b>"), entry("<i>hi</i>", "user-response")]), story());
    const [content, reply] = Array.from(document.querySelectorAll("#output > div"));
    expect(content.querySelector("b")).not.toBeNull();
    expect(reply.textContent).toBe("<i>hi</i>");
  });

  it.each([
    ["text", true, false],
    ["button", false, true],
    ["auto", false, false],
    ["pending", false, false],
    ["ended", false, false],
  ] as const)("in %s mode shows text input %s and buttons %s", (inputMode, text, buttons) => {
    const { view } = mount();
    view.render(runState([], { inputMode, buttons: [{ id: "b", label: "B" }] }), story());
    const shown = (id: string) =>
      document.getElementById("input").style.display !== "none" &&
      document.getElementById(id).style.display !== "none";
    expect(shown("textrow")).toBe(text);
    expect(shown("buttons")).toBe(buttons);
  });

  it("submits typed text on Enter and clears the field", () => {
    const { view, onSubmit } = mount();
    view.render(runState([]), story());
    const text = document.getElementById("text") as HTMLInputElement;
    text.value = "hello";
    text.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(onSubmit).toHaveBeenCalledWith("hello");
    expect(text.value).toBe("");
  });

  it("hides the input on a Choice node with links but no buttons", () => {
    const { view } = mount();
    view.render(runState([], { inputMode: "button" }), story());
    expect(document.getElementById("input").style.display).toBe("none");
  });

  it("submits a button's id when clicked", () => {
    const { view, onSubmit } = mount();
    view.render(runState([], { inputMode: "button", buttons: [{ id: "b1", label: "Go" }] }), story());
    (document.querySelector("#buttons button") as HTMLButtonElement).click();
    expect(onSubmit).toHaveBeenCalledWith("b1");
  });

  it("asks to start over when Restart is clicked", () => {
    const { onRestart, onSubmit } = mount();
    (document.getElementById("restart") as HTMLButtonElement).click();
    expect(onRestart).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  describe("links", () => {
    const linked = (nodeId = "n") => ({
      ...entry('<p>Go <a class="link" data-choice="l1">left</a></p>'),
      nodeId,
    });
    const links = () => Array.from(document.querySelectorAll("#output a.link"));

    it("submits the link's choice id when clicked on the current node", () => {
      const { view, onSubmit } = mount();
      view.render(runState([linked()], { inputMode: "button" }), story());
      (links()[0] as HTMLAnchorElement).click();
      expect(onSubmit).toHaveBeenCalledWith("l1");
    });

    it("stays live after an error entry", () => {
      const { view, onSubmit } = mount();
      view.render(runState([linked(), entry("No", "error")], { inputMode: "button" }), story());
      (links()[0] as HTMLAnchorElement).click();
      expect(onSubmit).toHaveBeenCalledWith("l1");
    });

    it("goes inert once the run has moved to another node", () => {
      const { view, onSubmit } = mount();
      const first = linked("a");
      view.render(runState([first], { currentNodeId: "a", inputMode: "button" }), story());
      view.render(
        runState([first, linked("b")], { currentNodeId: "b", inputMode: "button" }),
        story(),
      );
      const [old, current] = links();
      expect(old.hasAttribute("href")).toBe(false);
      expect(current.hasAttribute("href")).toBe(true);
      (old as HTMLAnchorElement).click();
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("is live on a node waiting for text, beside the reply field", () => {
      const { view, onSubmit } = mount();
      view.render(runState([linked()], { inputMode: "text" }), story());
      (links()[0] as HTMLAnchorElement).click();
      expect(onSubmit).toHaveBeenCalledWith("l1");
      expect((document.getElementById("textrow") as HTMLElement).style.display).toBe("");
    });

    it.each(["auto", "pending", "ended"] as const)("is inert in %s mode", (inputMode) => {
      const { view, onSubmit } = mount();
      view.render(runState([linked()], { inputMode }), story());
      (links()[0] as HTMLAnchorElement).click();
      expect(links()[0].hasAttribute("href")).toBe(false);
      expect(onSubmit).not.toHaveBeenCalled();
    });
  });

  describe("page contract", () => {
    const tagged = story(
      runNode("cave", { anchor: "cave", tags: ["night", "forest"] }),
      runNode("plain"),
    );
    const nodeEntry = (nodeId: string) => ({ ...entry("x"), nodeId });
    const body = () => ({
      anchor: document.body.getAttribute("data-anchor"),
      tags: document.body.getAttribute("data-tags"),
      state: document.body.getAttribute("data-state"),
    });

    it("writes a node's tags as classes and its anchor and tags as data attributes", () => {
      const { view } = mount();
      view.render(runState([nodeEntry("cave")], { currentNodeId: "cave" }), tagged);
      const el = document.querySelector("#output > div");
      expect(el.className).toBe("node night forest current");
      expect(el.id).toBe("cave");
      expect(el.getAttribute("data-anchor")).toBe("cave");
      expect(el.getAttribute("data-tags")).toBe("night forest");
    });

    it("writes only the node class when the node has no anchor or tags", () => {
      const { view } = mount();
      view.render(runState([nodeEntry("plain")], { currentNodeId: "plain" }), tagged);
      const el = document.querySelector("#output > div");
      expect(el.className).toBe("node current");
      expect(el.hasAttribute("data-anchor")).toBe(false);
      expect(el.hasAttribute("data-tags")).toBe(false);
    });

    it("draws an entry whose node was deleted mid-run with only the node class", () => {
      const { view, output } = mount();
      view.render(runState([nodeEntry("gone")], { currentNodeId: "gone" }), tagged);
      expect(output()).toEqual(["x"]);
      expect(document.querySelector("#output > div").className).toBe("node current");
      expect(body()).toEqual({ anchor: null, tags: null, state: "text" });
    });

    it("puts the current node's anchor and tags on the body, and removes them for a node without", () => {
      const { view } = mount();
      const first = nodeEntry("cave");
      view.render(runState([first], { currentNodeId: "cave" }), tagged);
      expect(body()).toEqual({ anchor: "cave", tags: "night forest", state: "text" });
      view.render(runState([first, nodeEntry("plain")], { currentNodeId: "plain" }), tagged);
      expect(body()).toEqual({ anchor: null, tags: null, state: "text" });
    });

    it("reflects the node being delayed before its content shows", () => {
      const { view, output } = mount();
      view.render(runState([], { currentNodeId: "cave", inputMode: "pending" }), tagged);
      expect(output()).toEqual([]);
      expect(body()).toEqual({ anchor: "cave", tags: "night forest", state: "delay" });
    });

    it.each([
      ["text", "text"],
      ["button", "choice"],
      ["auto", "auto"],
      ["pending", "delay"],
      ["ended", "ended"],
    ] as const)("sets data-state for %s mode to %s", (inputMode, state) => {
      const { view } = mount();
      view.render(runState([], { inputMode }), tagged);
      expect(body().state).toBe(state);
    });
  });

  describe("current entry", () => {
    const nodeEntry = (nodeId: string) => ({ ...entry(nodeId), nodeId });
    const current = () =>
      Array.from(document.querySelectorAll("#output > .current")).map((el) => el.textContent);

    it("marks the latest entry of the current node, and moves on with the run", () => {
      const { view } = mount();
      const a = nodeEntry("a");
      view.render(runState([a], { currentNodeId: "a" }), story());
      expect(current()).toEqual(["a"]);
      view.render(runState([a, entry("go", "user-response"), nodeEntry("b")], { currentNodeId: "b" }), story());
      expect(current()).toEqual(["b"]);
    });

    it("marks only the latest entry of a revisited node", () => {
      const { view } = mount();
      const log = [nodeEntry("a"), nodeEntry("b"), { ...entry("again"), nodeId: "a" }];
      view.render(runState(log, { currentNodeId: "a" }), story());
      expect(current()).toEqual(["again"]);
    });

    it("stays on the node's entry after an error", () => {
      const { view } = mount();
      view.render(runState([nodeEntry("a"), entry("Sorry", "error")], { currentNodeId: "a" }), story());
      expect(current()).toEqual(["a"]);
    });

    it("marks no entry while the next node is delayed", () => {
      const { view } = mount();
      const a = nodeEntry("a");
      view.render(runState([a], { currentNodeId: "a" }), story());
      view.render(runState([a], { currentNodeId: "a", inputMode: "pending" }), story());
      expect(current()).toEqual([]);
    });
  });

  describe("variables on the body", () => {
    const withVariables = (variables: RunState["variables"], names: string[]): [RunState, RunStory] => [
      runState([], { variables }),
      { ...story(), pageVariables: names.map((name) => ({ id: `id-${name}`, name })) },
    ];
    const attr = (name: string) => document.body.getAttribute(`data-var-${name}`);
    const prop = (name: string) => document.body.style.getPropertyValue(`--var-${name}`);

    it("writes each type as a data attribute, and numbers as a custom property too", () => {
      const { view } = mount();
      view.render(
        ...withVariables(
          {
            "id-name": { id: "id-name", type: "TEXT", value: "Ada" },
            "id-hp": { id: "id-hp", type: "NUMBER", value: 7 },
            "id-lit": { id: "id-lit", type: "BOOLEAN", value: false },
            "id-bag": { id: "id-bag", type: "LIST", value: ["lamp", "key"] },
          },
          ["name", "hp", "lit", "bag"],
        ),
      );
      expect([attr("name"), attr("hp"), attr("lit"), attr("bag")]).toEqual(["Ada", "7", "false", "lamp key"]);
      expect(prop("hp")).toBe("7");
      expect(prop("name")).toBe("");
    });

    it("updates values as the run changes them", () => {
      const { view } = mount();
      view.render(...withVariables({ "id-hp": { id: "id-hp", type: "NUMBER", value: 7 } }, ["hp"]));
      view.render(...withVariables({ "id-hp": { id: "id-hp", type: "NUMBER", value: 3 } }, ["hp"]));
      expect(attr("hp")).toBe("3");
      expect(prop("hp")).toBe("3");
    });

    it("removes a variable that is no longer on the page, as after a rename mid-run", () => {
      const { view } = mount();
      const hp = { "id-hp": { id: "id-hp", type: "NUMBER", value: 7 } };
      view.render(...withVariables(hp, ["hp"]));
      view.render(...withVariables(hp, []));
      expect(document.body.hasAttribute("data-var-hp")).toBe(false);
      expect(prop("hp")).toBe("");
    });

    it("skips a page variable missing from the run's variables", () => {
      const { view } = mount();
      view.render(...withVariables({}, ["hp"]));
      expect(document.body.hasAttribute("data-var-hp")).toBe(false);
    });
  });
});

describe("createStoryView events", () => {
  const tagged = story(runNode("cave", { anchor: "cave", tags: ["night"] }), runNode("plain"));
  const nodeEntry = (nodeId: string) => ({ ...entry(nodeId), nodeId });

  it("reports each node entry as it's inserted, with its element", () => {
    const entries: string[] = [];
    const { view } = mount({ entry: (el, info) => entries.push(`${el.textContent} ${JSON.stringify(info)}`) });
    const cave = nodeEntry("cave");
    view.render(runState([cave], { currentNodeId: "cave" }), tagged);
    view.render(runState([cave, entry("me", "user-response"), nodeEntry("plain")], { currentNodeId: "plain" }), tagged);
    expect(entries).toEqual([
      'cave {"nodeId":"cave","anchor":"cave","tags":["night"]}',
      'plain {"nodeId":"plain","tags":[]}',
    ]);
  });

  it("reports entries again when a redraw inserts them again", () => {
    const entry = jest.fn();
    const { view } = mount({ entry });
    const cave = nodeEntry("cave");
    view.render(runState([cave, nodeEntry("plain")], { currentNodeId: "plain" }), tagged);
    view.render(runState([cave], { currentNodeId: "cave" }), tagged);
    expect(entry).toHaveBeenCalledTimes(3);
  });

  it("reports the current node and the page state after each render", () => {
    const render = jest.fn();
    const { view } = mount({ render });
    view.render(runState([nodeEntry("cave")], { currentNodeId: "cave", inputMode: "button" }), tagged);
    expect(render).toHaveBeenCalledWith({ nodeId: "cave", anchor: "cave", tags: ["night"], state: "choice" });
  });
});

describe("createStoryView typewriter", () => {
  const typed = { ...story(), typewriter: true };
  const typing = () => Array.from(document.querySelectorAll("#output > .typing"), (el) => el.textContent);

  it("types a new entry out a few characters at a time, keeping all its text on the page", () => {
    const { view, shown, output } = mount();
    view.render(runState([entry("<p>Hello</p>")]), typed, true, true);
    expect(shown()).toEqual([""]);
    expect(output()).toEqual(["Hello"]);
    expect(typing()).toEqual(["Hello"]);
    expect(view.type(2)).toBe(true);
    expect(shown()).toEqual(["He"]);
    expect(view.type(3)).toBe(false);
    expect(shown()).toEqual(["Hello"]);
    expect(typing()).toEqual([]);
    expect(document.querySelector("#output span")).toBeNull();
  });

  it("types entries in order, across text nodes and inside links, and finishes each entry's typing class", () => {
    const { view, shown } = mount();
    view.render(runState([entry('<p>ab</p><p><a class="link" data-choice="x">cd</a></p>'), entry("ef", "error")]), typed, true, true);
    view.type(3);
    expect(shown()).toEqual(["abc", ""]);
    expect(document.querySelector("a.link").textContent).toBe("cd");
    view.type(1);
    expect(shown()).toEqual(["abcd", ""]);
    expect(typing()).toEqual(["ef"]);
  });

  it("keeps one caret after the text typing now, and takes it off the page when typing ends", () => {
    const { view } = mount();
    view.render(runState([entry('<p>ab</p><p><a class="link" data-choice="x">cd</a></p>')]), typed, true, true);
    const carets = () => document.querySelectorAll(".caret");
    const caret = () => document.querySelector(".caret");
    expect(carets()).toHaveLength(1);
    expect(caret().getAttribute("aria-hidden")).toBe("true");
    expect(caret().textContent).toBe("");
    view.type(1);
    expect(caret().previousSibling.textContent).toBe("a");
    expect(caret().nextSibling.textContent).toBe("b");
    view.type(2);
    expect(caret().parentElement.matches("a.link")).toBe(true);
    expect(caret().previousSibling.textContent).toBe("c");
    expect(carets()).toHaveLength(1);
    view.type(1);
    expect(caret()).toBeNull();
  });

  it.each([
    ["finishTyping", (view: StoryView) => view.finishTyping()],
    ["a redraw", (view: StoryView) => view.render(runState([entry("A")]), { ...story(), typewriter: true }, true, false)],
  ])("takes the caret off the page on %s", (_, act) => {
    const { view } = mount();
    view.render(runState([entry("Hello"), entry("Bye")]), typed, true, true);
    act(view);
    expect(document.querySelector(".caret")).toBeNull();
  });

  it("adds no caret when entries show whole", () => {
    const { view } = mount();
    view.render(runState([entry("Hello")]), story(), true, true);
    expect(document.querySelector(".caret")).toBeNull();
  });

  it("never types the reader's echoed reply", () => {
    const { view, shown } = mount();
    view.render(runState([entry("me", "user-response"), entry("No", "error")]), typed, true, true);
    expect(shown()).toEqual(["me", ""]);
  });

  it("never shows half a surrogate pair", () => {
    const { view, shown } = mount();
    view.render(runState([entry("😀ab")]), typed, true, true);
    view.type(1);
    expect(shown()).toEqual(["😀"]);
  });

  it.each([
    ["the typewriter is off", story(), true, false],
    ["the render isn't animated, as on resuming", typed, false, false],
    ["the reader prefers reduced motion", typed, true, true],
  ])("shows new entries whole when %s", (_, s, animate, reduceMotion) => {
    const { view, shown } = mount(undefined, reduceMotion);
    view.render(runState([entry("Hello")]), s, true, animate);
    expect(shown()).toEqual(["Hello"]);
    expect(view.typing()).toBe(false);
  });

  it("shows text still typing whole before appending new entries", () => {
    const { view, shown } = mount();
    const first = entry("Hello");
    view.render(runState([first]), typed, true, true);
    view.render(runState([first, entry("me", "user-response"), entry("Bye")]), typed, true, true);
    expect(shown()).toEqual(["Hello", "me", ""]);
    expect(typing()).toEqual(["Bye"]);
  });

  it("keeps typing through a render that adds nothing", () => {
    const { view, shown } = mount();
    const state = runState([entry("Hello")]);
    view.render(state, typed, true, true);
    view.type(2);
    view.render({ ...state }, typed, true, true);
    expect(shown()).toEqual(["He"]);
    expect(view.typing()).toBe(true);
  });

  it("drops typing in progress on a redraw", () => {
    const { view, shown } = mount();
    const a = entry("A");
    view.render(runState([a, entry("Bee")]), typed, true, true);
    view.render(runState([a]), typed, true, false);
    expect(shown()).toEqual(["A"]);
    expect(view.typing()).toBe(false);
  });

  it("shows all untyped text at once on finishTyping", () => {
    const { view, shown } = mount();
    view.render(runState([entry("Hello"), entry("Bye")]), typed, true, true);
    view.finishTyping();
    expect(shown()).toEqual(["Hello", "Bye"]);
    expect(typing()).toEqual([]);
    expect(view.typing()).toBe(false);
  });

  it("gives entry handlers the whole text before it types, and types what they add", () => {
    const seen: string[] = [];
    const { view, shown } = mount({
      entry: (el) => {
        seen.push(visibleText(el));
        el.append(" (new)");
      },
    });
    view.render(runState([entry("Hello")]), typed, true, true);
    expect(seen).toEqual(["Hello"]);
    view.type(100);
    expect(shown()).toEqual(["Hello (new)"]);
  });

  it("asks to skip on a click or key before it acts on it, but not on a lone modifier", () => {
    const { view, onSkip, onSubmit } = mount();
    view.render(runState([], { inputMode: "button", buttons: [{ id: "b", label: "B" }] }), typed);
    document.getElementById("b").click();
    expect(onSkip.mock.invocationCallOrder[0]).toBeLessThan(onSubmit.mock.invocationCallOrder[0]);
    const text = document.getElementById("text");
    text.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
    expect(onSkip).toHaveBeenCalledTimes(1);
    text.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    expect(onSkip).toHaveBeenCalledTimes(2);
  });

  it("doesn't ask to skip when the sound button is clicked or pressed", () => {
    const { onSkip } = mount();
    document.getElementById("restart").insertAdjacentHTML("beforebegin", `<button id="sound"><svg></svg></button>`);
    document.querySelector("#sound svg").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    document.getElementById("sound").dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
    expect(onSkip).not.toHaveBeenCalled();
  });

  it("stops asking to skip once destroyed", () => {
    const { view, onSkip } = mount();
    view.destroy();
    document.body.click();
    expect(onSkip).not.toHaveBeenCalled();
  });
});

describe("createStoryView scrolling", () => {
  // jsdom has no layout: the window is 500px high and scrolls a page `scrollHeight` high to
  // `scrollTop`, entries sit at the page y their text names in `tops`, and the caret at `caretY`.
  const page = document.documentElement;
  let scrollTop = 0;
  let scrollHeight = 2000;
  let caretY = 0;
  let tops: Record<string, number> = {};
  const typed = { ...story(), typewriter: true };

  beforeEach(() => {
    scrollTop = 0;
    scrollHeight = 2000;
    caretY = 0;
    tops = {};
    Object.defineProperty(page, "scrollHeight", { get: () => scrollHeight, configurable: true });
    Object.defineProperty(window, "pageYOffset", { get: () => scrollTop, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: 500, configurable: true });
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const y = (this.classList.contains("caret") ? caretY : tops[this.textContent]) - scrollTop;
      return { top: y, bottom: y + 20 } as DOMRect;
    });
    jest.spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
      return (this.classList.contains("caret") || this.textContent in tops ? [{}] : []) as unknown as DOMRectList;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete (page as unknown as Record<string, unknown>).scrollHeight;
  });

  const reply = runState([entry("A"), entry("me", "user-response"), entry("B")]);

  /** Mounts a view on a page whose `scrollTo` moves `scrollTop`. */
  const mountPage = () => {
    const mounted = mount();
    window.scrollTo = jest.fn((_x: number, y: number) => {
      scrollTop = y;
    }) as unknown as typeof window.scrollTo;
    return mounted;
  };

  it("scrolls text shown whole to the end, but never past the reply that started the step", () => {
    tops = { A: 0, me: 800, B: 850 };
    mountPage().view.render(reply, story());
    expect(scrollTop).toBe(800);
  });

  it("scrolls a step that fits to the end", () => {
    tops = { A: 0, me: 300, B: 350 };
    scrollHeight = 700;
    mountPage().view.render(reply, story());
    expect(scrollTop).toBe(200);
  });

  it("scrolls back up to a new step's reply", () => {
    tops = { A: 0, me: 300, B: 350 };
    const { view } = mountPage();
    view.render(runState([entry("A")]), story());
    scrollTop = 1500;
    view.render(reply, story());
    expect(scrollTop).toBe(300);
  });

  it("starts typed text at its start, follows the text as it types, then shows the end", () => {
    tops = { "Hello there": 0 };
    const { view } = mountPage();
    view.render(runState([entry("Hello there")]), typed, true, true);
    expect(scrollTop).toBe(0);
    caretY = 900;
    view.type(1);
    expect(scrollTop).toBe(420);
    view.type(100);
    expect(scrollTop).toBe(1500);
  });

  it("shows skipped text from where the typing had got to", () => {
    tops = { "Hello there": 0 };
    const { view } = mountPage();
    view.render(runState([entry("Hello there")]), typed, true, true);
    caretY = 600;
    view.finishTyping();
    expect(scrollTop).toBe(600);
  });

  it("follows again when the page is resized, unless the reader scrolled away", () => {
    tops = { A: 0, me: 800, B: 850 };
    scrollHeight = 400;
    mountPage().view.render(reply, story());
    expect(scrollTop).toBe(0);
    scrollHeight = 2000;
    window.dispatchEvent(new Event("resize"));
    expect(scrollTop).toBe(800);
    scrollTop = 100;
    window.dispatchEvent(new Event("resize"));
    expect(scrollTop).toBe(100);
  });
});

describe("createStoryView focus", () => {
  it("focuses the reply field only when asked to", () => {
    const { view } = mount();
    const text = document.getElementById("text");
    view.render(runState([entry("A")]), story(), false);
    expect(document.activeElement).not.toBe(text);
    view.render(runState([entry("A")]), story());
    expect(document.activeElement).toBe(text);
  });
});

describe("createStoryView choice keys", () => {
  const choices = {
    inputMode: "button" as const,
    buttons: [
      { id: "b1", label: "One" },
      { id: "b2", label: "Two" },
      { id: "b3", label: "Three" },
    ],
  };
  const press = (key: string, target: EventTarget = document.activeElement, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };
  const focused = () => (document.activeElement as HTMLButtonElement).value;

  afterEach(() => {
    (document.activeElement as HTMLElement).blur();
  });

  it("moves into the choices from the page: Down or Right to the first, Up or Left to the last", () => {
    const { view } = mount();
    view.render(runState([], choices), story());
    expect(press("ArrowDown", document.body).defaultPrevented).toBe(true);
    expect(focused()).toBe("b1");
    (document.activeElement as HTMLElement).blur();
    press("ArrowUp", document.body);
    expect(focused()).toBe("b3");
    (document.activeElement as HTMLElement).blur();
    press("ArrowRight", document.body);
    expect(focused()).toBe("b1");
    (document.activeElement as HTMLElement).blur();
    press("ArrowLeft", document.body);
    expect(focused()).toBe("b3");
  });

  it("steps through the choices in list order and stops at either end", () => {
    const { view } = mount();
    view.render(runState([], choices), story());
    document.getElementById("b1").focus();
    press("ArrowDown");
    expect(focused()).toBe("b2");
    press("ArrowRight");
    expect(focused()).toBe("b3");
    press("ArrowDown");
    expect(focused()).toBe("b3");
    press("ArrowUp");
    press("ArrowLeft");
    press("ArrowLeft");
    expect(focused()).toBe("b1");
  });

  it("flips Left and Right on a right-to-left page", () => {
    const { view } = mount();
    document.getElementById("buttons").style.direction = "rtl";
    view.render(runState([], choices), story());
    document.getElementById("b2").focus();
    press("ArrowLeft");
    expect(focused()).toBe("b3");
    press("ArrowRight");
    press("ArrowRight");
    expect(focused()).toBe("b1");
  });

  it.each([
    ["with a modifier", () => press("ArrowDown", document.body, { altKey: true })],
    ["from the reply field", () => press("ArrowDown", document.getElementById("text"))],
    ["from Restart", () => press("ArrowDown", document.getElementById("restart"))],
    [
      "already handled by a script",
      () => {
        const claim = (e: Event) => e.preventDefault();
        document.addEventListener("keydown", claim, true);
        press("ArrowDown", document.body);
        document.removeEventListener("keydown", claim, true);
      },
    ],
  ])("leaves an arrow key alone %s", (_case, send) => {
    const { view } = mount();
    view.render(runState([], choices), story());
    send();
    expect(document.querySelector("#buttons button:focus")).toBeNull();
  });

  it("leaves arrow keys to scroll the page when no choices show", () => {
    const { view } = mount();
    view.render(runState([], { inputMode: "button" }), story());
    expect(press("ArrowDown", document.body).defaultPrevented).toBe(false);
    view.render(runState([], { inputMode: "pending", buttons: choices.buttons }), story());
    expect(press("ArrowDown", document.body).defaultPrevented).toBe(false);
  });

  it("focuses the next choices after a keyboard pick, unless focus is withheld when they show", () => {
    const { view } = mount();
    view.render(runState([], choices), story());
    document.getElementById("b2").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    view.render(runState([], { inputMode: "pending" }), story());
    view.render(runState([], choices), story());
    expect(focused()).toBe("b1");
    document.getElementById("b1").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    (document.activeElement as HTMLElement).blur();
    view.render(runState([], choices), story(), false);
    view.render(runState([], choices), story());
    expect(document.querySelector("#buttons button:focus")).toBeNull();
  });

  it("keeps a focused choice focused when the same choices are drawn again", () => {
    const { view } = mount();
    view.render(runState([], choices), story());
    document.getElementById("b2").focus();
    view.render(runState([entry("A")], choices), story());
    expect(focused()).toBe("b2");
  });

  it("leaves focus alone after a choice picked with the mouse", () => {
    const { view } = mount();
    view.render(runState([], choices), story());
    document.getElementById("b2").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
    view.render(runState([], choices), story());
    expect(document.querySelector("#buttons button:focus")).toBeNull();
  });

  it("stops handling arrow keys once destroyed", () => {
    const { view } = mount();
    view.render(runState([], choices), story());
    view.destroy();
    press("ArrowDown", document.body);
    expect(document.querySelector("#buttons button:focus")).toBeNull();
  });
});

describe("createPlayer", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const setup = (events?: StoryViewEvents) => {
    const { view, output } = mount(events);
    const causes: StateCause[] = [];
    const errors: string[] = [];
    const onRestart = jest.fn();
    const plays: string[] = [];
    const player = createPlayer(
      engine,
      view,
      (_s, cause) => causes.push(cause),
      (m) => errors.push(m),
      onRestart,
      undefined,
      (id) => plays.push(id),
    );
    return { player, causes, errors, output, onRestart, plays };
  };
  const hp = (state: RunState) => state.variables[Object.keys(state.variables).find((k) => k.endsWith("hp"))].value;

  const runStory = buildRunStory(
    storyOf(
      [node("a", "Start"), node("b", "Wait", { delay: 500 }), node("c", "hp {{hp}}", { pathType: PATH_TYPE.AUTO })],
      [path("a", "b"), path("b", "c")],
      { variables: [{ ...numberVariable("hp", 5), max: 10 }] },
    ),
  );

  it("reports each state with what caused it", () => {
    const { player, causes } = setup();
    player.start(runStory);
    player.submit("go");
    jest.advanceTimersByTime(500);
    expect(causes).toEqual(["start", "reply", "reveal"]);
  });

  it("ignores a reply that changes nothing", () => {
    const { player, causes } = setup();
    player.start(runStory);
    player.submit("   ");
    expect(causes).toEqual(["start"]);
  });

  it("sets a variable, clamped, without restarting a delay", () => {
    const { player, causes } = setup();
    player.start(runStory);
    player.submit("go");
    jest.advanceTimersByTime(300);
    const id = runStory.variableNames.hp.id;
    player.set(id, 99, "hp");
    expect(hp(player.state())).toBe(10);
    jest.advanceTimersByTime(200);
    expect(causes).toEqual(["start", "reply", "script", "reveal"]);
  });

  it("reports a value of the wrong type and keeps the state", () => {
    const { player, errors, causes } = setup();
    player.start(runStory);
    player.set(runStory.variableNames.hp.id, "lots", "hp");
    expect(errors).toEqual(['set("hp") got a value of the wrong type']);
    expect(causes).toEqual(["start"]);
  });

  it("holds a set or reply made during a render until the render finishes", () => {
    let once = true;
    const order: string[] = [];
    const ctx = setup({
      render: (info) => {
        order.push(`render ${info.nodeId}`);
        if (!once) return;
        once = false;
        ctx.player.reply("go");
        order.push("asked");
      },
    });
    ctx.player.start(runStory);
    expect(order).toEqual(["render a", "asked", "render b"]);
    expect(ctx.causes).toEqual(["start", "reply"]);
  });

  it("replies to a Choice node with the label of a choice", () => {
    const choices = buildRunStory(
      storyOf(
        [
          node("a", "Pick", {
            pathType: PATH_TYPE.BUTTON,
            pathOptions: { buttons: [{ id: "b1", label: "Left" }] },
          }),
          node("b", "Went left"),
        ],
        [path("a", "b", [{ variable: "response", comparator: COMPARATOR.EQUAL_TO, value: "b1" }])],
      ),
    );
    const { player, output } = setup();
    player.start(choices);
    player.reply("Left");
    expect(output().at(-1)).toBe("Went left");
  });

  it("redraws with an edited story and keeps the run", () => {
    const { player, causes } = setup();
    player.start(runStory);
    const before = player.state();
    player.setStory({ ...runStory, nodes: { ...runStory.nodes, a: { ...runStory.nodes.a, anchor: "dock" } } });
    expect(player.state()).toBe(before);
    expect(document.body.getAttribute("data-anchor")).toBe("dock");
    expect(causes).toEqual(["start"]);
  });

  it("resumes a saved state", () => {
    const { player, causes, output } = setup();
    player.start(runStory);
    const saved = player.state();
    player.submit("go");
    player.resume(runStory, saved);
    expect(output()).toEqual(["Start"]);
    expect(causes).toEqual(["start", "reply", "resume"]);
  });

  it("restores a state saved from an earlier version of the story, or refuses one that no longer fits", () => {
    const { player, causes, output } = setup();
    player.start(runStory);
    player.submit("go");
    const saved = JSON.parse(JSON.stringify(player.state()));
    const fresh = setup();
    expect(fresh.player.restore(runStory, saved)).toBe(true);
    expect(fresh.output()).toEqual(output());
    expect(fresh.causes).toEqual(["resume"]);
    const withoutB = { ...runStory, nodes: { a: runStory.nodes.a, c: runStory.nodes.c } };
    expect(setup().player.restore(withoutB, saved)).toBe(false);
    expect(causes).toEqual(["start", "reply"]);
  });

  const playRain: MusicChange = { action: "PLAY_MUSIC", sound: "rain" };

  it("changes the music without moving on, and not when the same one plays", () => {
    const { player, causes } = setup({ render: () => player.changeMusic(playRain) });
    player.start(runStory);
    expect(player.state()).toMatchObject({ currentNodeId: "a", music: [{ id: "rain" }] });
    player.changeMusic(playRain);
    expect(causes).toEqual(["start", "script"]);
    player.submit("go");
    expect(player.state()).toMatchObject({ currentNodeId: "b", music: [{ id: "rain" }] });
  });

  it("plays a sound a render asked for once its state is reported", () => {
    const { player, causes, plays } = setup({
      render: () => {
        player.play("door");
        expect(plays).toEqual([]);
      },
    });
    player.start(runStory);
    expect(plays).toEqual(["door"]);
    expect(causes).toEqual(["start"]);
  });

  it("leaves the music and sounds alone while handlers run for a resumed state", () => {
    const { player, plays } = setup({
      render: ({ nodeId }) => {
        player.play("ding");
        player.changeMusic(nodeId === "a" ? playRain : { action: "STOP_MUSIC" });
        if (hp(player.state()) !== 7) player.set(runStory.variableNames.hp.id, 7, "hp");
      },
    });
    player.start(runStory);
    const saved = { ...player.state(), music: [{ id: "calm" }], variables: runStory.variables };
    plays.length = 0;
    player.resume(runStory, saved);
    expect(plays).toEqual([]);
    expect(player.state().music).toEqual([{ id: "calm" }]);
    expect(hp(player.state())).toBe(7);
    player.play("door");
    expect(plays).toEqual(["door"]);
  });

  it("plays what handlers ask for when one replies to a resumed state", () => {
    let replies = false;
    const { player, plays } = setup({
      render: ({ nodeId }) => {
        if (replies && nodeId === "a") player.reply("go");
        player.play(nodeId);
      },
    });
    player.start(runStory);
    const saved = player.state();
    plays.length = 0;
    replies = true;
    player.resume(runStory, saved);
    expect(plays).toEqual(["b"]);
  });

  it("asks to restart once a render in progress finishes", () => {
    let once = true;
    const ctx = setup({
      render: () => {
        if (!once) return;
        once = false;
        ctx.player.restart();
        expect(ctx.onRestart).not.toHaveBeenCalled();
      },
    });
    ctx.player.start(runStory);
    expect(ctx.onRestart).toHaveBeenCalledTimes(1);
  });
});


describe("createPlayer warming texts for meaning", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /** A player whose `warm` holds each call until the test releases it. */
  const setup = () => {
    const { view, output } = mount();
    const causes: StateCause[] = [];
    const calls: { texts: string[]; done: () => void }[] = [];
    const player = createPlayer(engine, view, (_s, cause) => causes.push(cause), jest.fn(), jest.fn(), (texts, done) =>
      calls.push({ texts, done }),
    );
    return { player, causes, calls, output };
  };
  const meaningStory = buildRunStory(
    storyOf(
      [node("a", "Where?"), node("n", "North."), node("d", "Door.")],
      [path("a", "n", [responseMeans("go north")]), path("a", "d", [responseMeans("open the door")])],
    ),
  );

  it("warms the node's phrases while it waits for a reply", () => {
    const { player, calls } = setup();
    player.start(meaningStory);
    expect(calls.map((c) => c.texts)).toEqual([["go north", "open the door"]]);
  });

  it("submits a reply once its texts are warm, ignoring replies meanwhile", () => {
    const { player, causes, calls } = setup();
    player.start(meaningStory);
    player.submit("go north");
    player.submit("open the door");
    expect(calls.map((c) => c.texts)).toEqual([
      ["go north", "open the door"],
      ["go north", "go north", "open the door"],
    ]);
    expect(causes).toEqual(["start"]);
    calls[1].done();
    expect(causes).toEqual(["start", "reply"]);
    expect(player.state().currentNodeId).toBe("n");
  });

  it("drops a reply when the run moved on while it warmed", () => {
    const { player, causes, calls } = setup();
    player.start(meaningStory);
    player.submit("go north");
    player.start(meaningStory, "d");
    calls[1].done();
    expect(causes).toEqual(["start", "start"]);
    expect(player.state().currentNodeId).toBe("d");
  });

  it("takes other replies once the run moves on from one still warming", () => {
    const { player, calls } = setup();
    player.start(meaningStory);
    player.submit("go north");
    player.start(meaningStory, "d");
    player.start(meaningStory);
    player.submit("open the door");
    calls[1].done();
    expect(player.state().currentNodeId).toBe("a");
    calls[calls.length - 1].done();
    expect(player.state().currentNodeId).toBe("d");
  });

  it("keeps a reply in its field, locked, while it warms", () => {
    const { player, calls } = setup();
    const text = document.getElementById("text") as HTMLInputElement;
    player.start(meaningStory);
    player.submit("go north");
    expect(text).toMatchObject({ value: "go north", readOnly: true });
    calls[1].done();
    expect(text).toMatchObject({ value: "", readOnly: false });
  });
});

describe("createPlayer typewriter", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const setup = () => {
    const { view, shown } = mount();
    const causes: StateCause[] = [];
    const player = createPlayer(engine, view, (_s, cause) => causes.push(cause), jest.fn(), jest.fn());
    return { player, causes, shown };
  };

  // x types for 32 ms, then moves on to y, which shows after a 100 ms delay.
  const typed = buildRunStory(
    storyOf(
      [node("x", "Hello", { pathType: PATH_TYPE.AUTO }), node("y", "Later", { delay: 100 }), node("z", "End")],
      [path("x", "y"), path("y", "z")],
      { typewriter: true, variables: [numberVariable("hp", 5)] },
    ),
  );
  /** When x moves on: the fake clock runs a 0 ms timer set during a tick 1 ms later. */
  const TYPED = 33;

  it("types 3 characters every 16 ms", () => {
    const { player, shown } = setup();
    player.start(typed);
    expect(shown()).toEqual([""]);
    jest.advanceTimersByTime(16);
    expect(shown()).toEqual(["Hel"]);
    jest.advanceTimersByTime(16);
    expect(shown()).toEqual(["Hello"]);
  });

  it.each([
    [10, 100, ["H", "He", "Hel"]],
    [60, 17, ["H", "He", "Hel"]],
    [125, 16, ["He", "Hell", "Hello"]],
    [100, 16, ["H", "Hel", "Hell"]],
  ])("types %i characters a second", (typewriterSpeed, tick, steps) => {
    const { player, shown } = setup();
    player.start({ ...typed, typewriterSpeed });
    steps.forEach((step) => {
      jest.advanceTimersByTime(tick - 1);
      expect(shown()).not.toEqual([step]);
      jest.advanceTimersByTime(1);
      expect(shown()).toEqual([step]);
    });
  });

  it("types the rest at a speed changed part way", () => {
    const { player, shown } = setup();
    player.start({ ...typed, typewriterSpeed: 10 });
    jest.advanceTimersByTime(100);
    player.setStory({ ...typed, typewriterSpeed: 250 });
    jest.advanceTimersByTime(100);
    expect(shown()).toEqual(["Hello"]);
  });

  it("moves on from an Auto node, and starts a delay, only once typing finishes", () => {
    const { player, causes } = setup();
    player.start(typed);
    jest.advanceTimersByTime(31);
    expect(causes).toEqual(["start"]);
    jest.advanceTimersByTime(TYPED - 31);
    expect(causes).toEqual(["start", "advance"]);
    jest.advanceTimersByTime(99);
    expect(causes).toEqual(["start", "advance"]);
    jest.advanceTimersByTime(1);
    expect(causes).toEqual(["start", "advance", "reveal"]);
  });

  it("shows everything on skip and starts the step's timer at once", () => {
    const { player, causes, shown } = setup();
    player.start(typed);
    player.skip();
    expect(shown()).toEqual(["Hello"]);
    jest.advanceTimersByTime(0);
    expect(causes).toEqual(["start", "advance"]);
  });

  it("leaves a delay alone on a skip while nothing types", () => {
    const { player, causes } = setup();
    player.start(typed);
    jest.advanceTimersByTime(TYPED + 50);
    player.skip();
    jest.advanceTimersByTime(50);
    expect(causes).toEqual(["start", "advance", "reveal"]);
  });

  it("shows earlier text whole on a reply and types the new entry", () => {
    const { player, shown } = setup();
    player.start(typed);
    jest.advanceTimersByTime(TYPED + 100 + 16);
    expect(shown()).toEqual(["Hello", "Lat"]);
    player.submit("go");
    expect(shown()).toEqual(["Hello", "Later", "go", ""]);
    jest.advanceTimersByTime(16);
    expect(shown()).toEqual(["Hello", "Later", "go", "End"]);
  });

  it("shows a resumed state whole", () => {
    const { player } = setup();
    player.start(typed);
    jest.advanceTimersByTime(TYPED + 100);
    const fresh = setup();
    fresh.player.resume(typed, player.state());
    expect(fresh.shown()).toEqual(["Hello", "Later"]);
  });

  it("keeps typing through a script's set", () => {
    const { player, shown, causes } = setup();
    player.start(typed);
    jest.advanceTimersByTime(16);
    player.set(typed.variableNames.hp.id, 7, "hp");
    expect(shown()).toEqual(["Hel"]);
    jest.advanceTimersByTime(16);
    expect(shown()).toEqual(["Hello"]);
    jest.advanceTimersByTime(TYPED - 32);
    expect(causes).toEqual(["start", "script", "advance"]);
  });
});

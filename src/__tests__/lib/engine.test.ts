import {
  ACTION,
  ActionGroup,
  COMPARATOR,
  CONNECTIVE,
  newSoundAction,
  Node,
  Path,
  PATH_TYPE,
  Story,
  VARIABLE_TYPE,
} from "@models";
import { buildRunStory, createEngine, engine, RunState } from "../../lib/engine";
import { createRuntimeScope } from "../../lib/runtime";
import { meaningEngine, scoredEngine, transformerEngine } from "../fixtures/meaning";
import { demoStory, minimalStory } from "../fixtures/stories";
import {
  add,
  blocksNode,
  branch,
  conditional,
  fork,
  link,
  linkNode,
  listVariable,
  mapVariable,
  node,
  numberVariable,
  paragraph,
  path,
  playMusic,
  playSound,
  setMusicVolume,
  portalRef,
  responseIs,
  responseMeans,
  set,
  sound,
  stopMusic,
  story,
  textMeans,
  textVariable,
} from "../fixtures/storyBuilder";
import { log, playWith, seededEngine, settle } from "../fixtures/run";

const play = (s: Story, ...replies: string[]) => playWith(engine, s, ...replies);

const vars = (state: RunState, id: string) => state.variables[id].value;

describe("buildRunStory", () => {
  it("creates a node for every story node", () => {
    expect(Object.keys(buildRunStory(minimalStory).nodes)).toEqual(["start", "end"]);
  });

  it("rewrites {{name}} in prose to the variable id", () => {
    expect(buildRunStory(minimalStory).nodes["start"].content[0]).toContain("Hello {{var1}}");
  });

  it("carries a node's anchor and tags, leaving out an empty tag list", () => {
    const run = buildRunStory(
      story([node("a", "A", { anchor: "cave", tags: ["night"] }), node("b", "B", { tags: [] })], []),
    );
    expect(run.nodes["a"]).toMatchObject({ anchor: "cave", tags: ["night"] });
    expect(run.nodes["b"].anchor).toBeUndefined();
    expect(run.nodes["b"].tags).toBeUndefined();
  });

  it("puts story variables on the page except maps and names that aren't CSS identifiers, in story order", () => {
    const run = buildRunStory(
      story([node("a", "A")], [], {
        variables: [
          numberVariable("hp"),
          mapVariable("trust", VARIABLE_TYPE.NUMBER),
          textVariable("$gold"),
          textVariable("name"),
        ],
      }),
    );
    expect(run.pageVariables).toEqual([
      { id: "hp", name: "hp" },
      { id: "name", name: "name" },
    ]);
  });

  it("leaves magic variables off the page", () => {
    const run = buildRunStory(minimalStory);
    expect(run.pageVariables.map((v) => v.id)).not.toContain("response");
  });

  it("leaves a {{placeholder}} naming no variable as written", () => {
    const run = buildRunStory(story([node("a", "Hi {{nobody}}")], []));
    expect(run.nodes["a"].content[0]).toContain("Hi {{nobody}}");
  });

  it("builds transitions from paths in order", () => {
    expect(buildRunStory(minimalStory).nodes["start"].transitions).toEqual([
      { to: "end", requires: [] },
    ]);
  });

  it("gives end nodes and portal exits no transitions", () => {
    const run = buildRunStory(
      story(
        [node("a", "A", { isEndNode: true }), node("x", "X", { isPortalExit: true }), node("b", "B")],
        [path("a", "b"), path("x", "b")],
      ),
    );
    expect(run.nodes["a"].transitions).toEqual([]);
    expect(run.nodes["x"].transitions).toEqual([]);
  });

  it("resolves each portal ref to its portal's entry", () => {
    const run = buildRunStory(
      story([portalRef("r", "P"), node("e", "E", { portalMembership: "P", isPortalEntry: true })], []),
    );
    expect(run.nodes["r"].portalEntryId).toBe("e");
  });

  it("includes magic and story variables at their initial values", () => {
    const run = buildRunStory(demoStory);
    expect(run.variables["response"].value).toBe("");
    expect(run.variables["lastNode"]).toBeDefined();
    expect(run.variables["nextNode"]).toBeDefined();
    expect(run.variables["variable3"].value).toEqual(["torch", "dirt"]);
  });

  it("defaults the error messages when the story has none", () => {
    const run = buildRunStory(story([node("a", "A")], [], { errorMessages: undefined }));
    expect(run.errorMessages).toEqual(["Sorry, I didn't get that."]);
  });

  it("turns the typewriter on only when the story does", () => {
    expect(buildRunStory(story([node("a", "A")], [], { typewriter: true })).typewriter).toBe(true);
    expect(buildRunStory(story([node("a", "A")], [])).typewriter).toBe(false);
  });

  it.each([
    [undefined, 190],
    [40, 40],
    [0, 1],
    [-5, 1],
    [5000, 1000],
    [NaN, 190],
    ["fast", 190],
  ])("reads a typewriter speed of %p as %i", (typewriterSpeed, expected) => {
    const run = buildRunStory(story([node("a", "A")], [], { typewriterSpeed: typewriterSpeed as number }));
    expect(run.typewriterSpeed).toBe(expected);
  });
});

describe("list format", () => {
  const listStory = (extra: Partial<Story> = {}) =>
    story(
      [
        linkNode("a", ["You carry {{bag}}. ", link("l1", "Drop {{bag}}")], { onExit: set("seen", "{{bag}}") }),
        node("b", "Dropped"),
      ],
      [path("a", "b", [responseIs("l1")])],
      { variables: [listVariable("bag", ["rope", "bread", "water"]), textVariable("seen")], ...extra },
    );
  const sentence = { lastSeparator: " and ", empty: "nothing" };

  it("fills in the story's formats, with defaults for the parts it leaves out", () => {
    expect(buildRunStory(listStory()).display).toEqual({
      list: { separator: ", ", lastSeparator: ", ", empty: "" },
      number: { thousands: "", decimalMark: "." },
      map: { keySeparator: ": ", separator: ", ", empty: "" },
    });
    expect(
      buildRunStory(listStory({ listFormat: sentence, numberFormat: { decimals: 2 }, mapFormat: { empty: "none" } }))
        .display,
    ).toEqual({
      list: { separator: ", ", lastSeparator: " and ", empty: "nothing" },
      number: { decimals: 2, thousands: "", decimalMark: "." },
      map: { keySeparator: ": ", separator: ", ", empty: "none" },
    });
  });

  it("shows lists in prose with a space after each comma by default", () => {
    expect(log(play(listStory()).state)).toEqual([
      "node-content: You carry rope, bread, water. Drop rope, bread, water",
    ]);
  });

  it("formats lists in prose and a clicked link's label, but not in action values", () => {
    const s = listStory({ listFormat: sentence });
    expect(log(play(s).state)).toEqual(["node-content: You carry rope, bread and water. Drop rope, bread and water"]);
    const { state } = play(s, "l1");
    expect(log(state)[1]).toBe("user-response: Drop rope, bread and water");
    expect(vars(state, "seen")).toBe("rope,bread,water");
    expect(engine.choiceId(buildRunStory(s), play(s).state, "Drop rope, bread and water")).toBe("l1");
  });
});

describe("number and map formats", () => {
  const purse = (extra: Partial<Story> = {}) =>
    story(
      [
        linkNode("a", ["Gold: {{gold}}. Trust: {{trust}}. ", link("l1", "Pay {{gold}}")], {
          onExit: set("seen", "{{gold}}"),
        }),
        node("b", "Paid"),
      ],
      [path("a", "b", [responseIs("l1")])],
      {
        variables: [
          numberVariable("gold", 1234.5),
          mapVariable("trust", VARIABLE_TYPE.NUMBER, { ada: 2, bo: 0.25 }),
          textVariable("seen"),
        ],
        ...extra,
      },
    );

  it("shows numbers and maps as they were by default", () => {
    expect(log(play(purse()).state)).toEqual(["node-content: Gold: 1234.5. Trust: ada: 2, bo: 0.25. Pay 1234.5"]);
  });

  it("formats numbers and maps in prose and a clicked link's label, but not in action values", () => {
    const s = purse({
      numberFormat: { decimals: 0, thousands: "," },
      mapFormat: { keySeparator: " ", separator: " / " },
    });
    expect(log(play(s).state)).toEqual(["node-content: Gold: 1,235. Trust: ada 2 / bo 0. Pay 1,235"]);
    const { state } = play(s, "l1");
    expect(log(state)[1]).toBe("user-response: Pay 1,235");
    expect(vars(state, "seen")).toBe("1234.5");
  });
});

describe("transformResponse", () => {
  it.each([
    ["no options", "Hello!", undefined, "Hello!"],
    ["ignoreCapitalisation", "Hello", { ignoreCapitalisation: true }, "hello"],
    ["ignorePunctuation", "hello!", { ignorePunctuation: true }, "hello"],
    ["both", "Hello, World!", { ignoreCapitalisation: true, ignorePunctuation: true }, "hello world"],
    ["a slash with ignorePunctuation", "and/or", { ignorePunctuation: true }, "andor"],
    ["whitespace", "  hello   world ", undefined, "hello world"],
  ])("handles %s", (_label, input, options, expected) => {
    expect(engine.transformResponse(input, options)).toBe(expected);
  });
});

describe("starting a run", () => {
  it("shows the start node and waits for its path type", () => {
    const { state } = play(minimalStory);
    expect(state.currentNodeId).toBe("start");
    expect(state.inputMode).toBe("text");
    expect(log(state)).toEqual(["node-content: Hello "]);
  });

  it("runs the start node's On enter before showing its content", () => {
    const s = story([node("a", "v={{v}}", { onEnter: set("v", "set") })], [], {
      variables: [textVariable("v", "init")],
    });
    expect(log(play(s).state)).toEqual(["node-content: v=set"]);
  });

  it("shows a {{placeholder}} naming no variable as written", () => {
    expect(log(play(story([node("a", "Hi {{nobody}}")], [])).state)).toEqual(["node-content: Hi {{nobody}}"]);
  });

  it("holds the start node's content for its delay", () => {
    const runStory = buildRunStory(story([node("a", "A", { delay: 500 })], []));
    const state = engine.start(runStory);
    expect(state.inputMode).toBe("pending");
    expect(state.pending.delay).toBe(500);
    expect(state.outputLog).toEqual([]);
    expect(engine.reveal(state).inputMode).toBe("text");
  });

  it("routes through a start fork", () => {
    const { state } = play(story([fork("f"), node("a", "A")], [path("f", "a")]));
    expect(state.currentNodeId).toBe("a");
    expect(log(state)).toEqual(["node-content: A"]);
  });

  it("starts at another node when given one", () => {
    const runStory = buildRunStory(demoStory);
    const state = engine.start(runStory, "node7");
    expect(state.inputMode).toBe("button");
    expect(state.buttons).toHaveLength(2);
  });

  it("ends at once on an end node", () => {
    expect(engine.start(buildRunStory(minimalStory), "end").inputMode).toBe("ended");
  });
});

describe("a text reply", () => {
  const caseStory = story(
    [
      node("a", "Say", { pathOptions: { ignoreCapitalisation: true, ignorePunctuation: true } }),
      node("b", "You said {{response}}"),
    ],
    [path("a", "b", [responseIs("hello world")])],
  );

  it("matches paths against the transformed reply", () => {
    expect(play(caseStory, "Hello, World!").state.currentNodeId).toBe("b");
  });

  it("transforms a path's value like the reply, so capitals and punctuation in it still match", () => {
    const s = story(
      [
        node("a", "Say", { pathOptions: { ignoreCapitalisation: true, ignorePunctuation: true } }),
        node("b", "B"),
      ],
      [path("a", "b", [responseIs("Hello, World!")])],
    );
    expect(play(s, "hello world").state.currentNodeId).toBe("b");
    expect(play(s, "HELLO WORLD").state.currentNodeId).toBe("b");
  });

  it("transforms only what each option turns on", () => {
    const s = story(
      [node("a", "Say", { pathOptions: { ignoreCapitalisation: true } }), node("b", "B")],
      [path("a", "b", [responseIs("Hello!")])],
    );
    expect(play(s, "hello!").state.currentNodeId).toBe("b");
    expect(play(s, "hello").state.currentNodeId).toBe("a");
  });

  it("compares a path's value exactly without either option", () => {
    const s = story([node("a", "Say"), node("b", "B")], [path("a", "b", [responseIs("Hello")])]);
    expect(play(s, "hello").state.currentNodeId).toBe("a");
  });

  it("keeps what the reader typed in the echo and in response", () => {
    expect(log(play(caseStory, "Hello, World!").state)).toEqual([
      "node-content: Say",
      "user-response: Hello, World!",
      "node-content: You said Hello, World!",
    ]);
  });

  it("gives On exit what the reader typed", () => {
    const s = story(
      [node("a", "Say", { pathOptions: { ignoreCapitalisation: true }, onExit: set("v", "{{response}}") }), node("b", "B")],
      [path("a", "b")],
      { variables: [textVariable("v")] },
    );
    expect(vars(play(s, "Alice").state, "v")).toBe("Alice");
  });

  it("collapses whitespace in what the reader typed", () => {
    expect(log(play(minimalStory, "  two   words ").state)[1]).toBe("user-response: two words");
  });

  it("matches a value written over lines against the reply, whose whitespace is collapsed", () => {
    const s = story([node("a", "Say"), node("b", "B")], [path("a", "b", [responseIs("open\nsesame")])]);
    expect(play(s, "open sesame").state.currentNodeId).toBe("b");
  });

  it("ignores an empty reply", () => {
    const runStory = buildRunStory(minimalStory);
    const state = engine.start(runStory);
    expect(engine.submit(runStory, state, "   ")).toBe(state);
  });

  it("echoes the reply and shows an error when no path matches, staying put", () => {
    const { state } = play(caseStory, "nope");
    expect(state.currentNodeId).toBe("a");
    expect(state.inputMode).toBe("text");
    expect(log(state).slice(1)).toEqual(["user-response: nope", "error: Error"]);
  });

  it("picks the error message at random from the whole list", () => {
    const s = { ...caseStory, errorMessages: ["One", "Two", "Three"] };
    expect(log(playWith(seededEngine(0.5), s, "nope").state).at(-1)).toBe("error: Two");
  });

  it("leaves the state it was given untouched", () => {
    const runStory = buildRunStory(caseStory);
    const state = engine.start(runStory);
    const snapshot = JSON.stringify(state);
    engine.submit(runStory, state, "hello world");
    expect(JSON.stringify(state)).toBe(snapshot);
  });
});

describe("a choice reply", () => {
  const choiceStory = story(
    [
      node("a", "Pick", {
        pathType: PATH_TYPE.BUTTON,
        pathOptions: { buttons: [{ id: "b1", label: "Left" }, { id: "b2", label: "Right" }] },
        onExit: set("seen", "{{response}}"),
      }),
      node("b", "Picked {{response}}"),
    ],
    [path("a", "b", [responseIs("b2")])],
    { variables: [textVariable("seen")] },
  );

  it("matches paths and runs On exit with the button id, then holds the label", () => {
    const { state } = play(choiceStory, "b2");
    expect(vars(state, "seen")).toBe("b2");
    expect(vars(state, "response")).toBe("Right");
    expect(log(state).slice(1)).toEqual(["user-response: Right", "node-content: Picked Right"]);
  });

  it("keeps the buttons after a reply that matches no path", () => {
    const { state } = play(choiceStory, "b1");
    expect(state.inputMode).toBe("button");
    expect(state.buttons).toHaveLength(2);
    expect(log(state).slice(1)).toEqual(["user-response: Left", "error: Error"]);
  });
});

describe("a link reply", () => {
  const linkStory = story(
    [
      linkNode("a", ["Ask ", link("l1", "{{name}}"), " or ", link("l2", "leave")], {
        pathOptions: { buttons: [{ id: "b1", label: "Wait" }] },
        onExit: set("seen", "{{response}}"),
      }),
      node("b", "Picked {{response}}"),
      node("c", "Waited"),
    ],
    [path("a", "b", [responseIs("l1")]), path("a", "c", [responseIs("b1")])],
    { variables: [textVariable("seen"), textVariable("name", "Ada")] },
  );

  it("builds the node's links with {{name}} rewritten to variable ids", () => {
    expect(buildRunStory(linkStory).nodes["a"].links).toEqual([
      { id: "l1", label: "{{name}}" },
      { id: "l2", label: "leave" },
    ]);
  });

  it("leaves links off nodes without any", () => {
    expect(buildRunStory(linkStory).nodes["b"].links).toBeUndefined();
  });

  it("waits for a choice and offers only the buttons in the bar", () => {
    const { state } = play(linkStory);
    expect(state.inputMode).toBe("button");
    expect(state.buttons).toEqual([{ id: "b1", label: "Wait" }]);
  });

  it("matches paths and runs On exit with the link id, then echoes and holds its shown label", () => {
    const { state } = play(linkStory, "l1");
    expect(vars(state, "seen")).toBe("l1");
    expect(vars(state, "response")).toBe("Ada");
    expect(log(state).slice(1)).toEqual(["user-response: Ada", "node-content: Picked Ada"]);
  });

  it("still takes the node's buttons", () => {
    const { state } = play(linkStory, "b1");
    expect(log(state).slice(1)).toEqual(["user-response: Wait", "node-content: Waited"]);
  });

  it("keeps waiting after a link that matches no path", () => {
    const { state } = play(linkStory, "l2");
    expect(state.inputMode).toBe("button");
    expect(log(state).slice(1)).toEqual(["user-response: leave", "error: Error"]);
  });
});

describe("a link on a Text node", () => {
  const linkIs = (id: string) => ({ ...responseIs(id), choice: true as const });
  const textLinkStory = (paths = [
    path("a", "b", [linkIs("l1")]),
    path("a", "c", [responseIs("open the door")]),
  ]) =>
    story(
      [
        linkNode("a", ["A ", link("l1", "{{name}}"), " stands by the door"], {
          pathType: PATH_TYPE.TEXT,
          pathOptions: { ignoreCapitalisation: true },
          onExit: set("seen", "{{response}}"),
        }),
        node("b", "Asked {{response}}"),
        node("c", "Opened"),
        node("d", "Otherwise"),
      ],
      paths,
      { variables: [textVariable("seen"), textVariable("name", "Ada")] },
    );

  it("waits for text with the reply field", () => {
    const { state } = play(textLinkStory());
    expect(state.inputMode).toBe("text");
  });

  it("follows the link's path on a click, running On exit with its id and echoing its shown label", () => {
    const { state } = play(textLinkStory(), "l1");
    expect(vars(state, "seen")).toBe("l1");
    expect(vars(state, "response")).toBe("Ada");
    expect(log(state).slice(1)).toEqual(["user-response: Ada", "node-content: Asked Ada"]);
  });

  it("still matches typed replies against text paths", () => {
    const { state } = play(textLinkStory(), "Open the door");
    expect(log(state).slice(1)).toEqual(["user-response: Open the door", "node-content: Opened"]);
  });

  it("never matches a typed reply against a link's path, even its id or label", () => {
    const { state } = play(textLinkStory(), "Ada");
    expect(state.inputMode).toBe("text");
    expect(log(state).slice(1)).toEqual(["user-response: Ada", "error: Error"]);
  });

  it("never matches a click against a text path, even one that would hold for its id", () => {
    const s = textLinkStory([
      path("a", "c", [{ variable: "response", comparator: COMPARATOR.NOT_EQUAL_TO, value: "x" }]),
      path("a", "b", [linkIs("l1")]),
    ]);
    const { state } = play(s, "l1");
    expect(log(state).slice(1)).toEqual(["user-response: Ada", "node-content: Asked Ada"]);
  });

  it("follows an unconditional path on a click, as a Choice node does", () => {
    const { state } = play(textLinkStory([path("a", "d")]), "l1");
    expect(log(state).slice(1)).toEqual(["user-response: Ada", "node-content: Otherwise"]);
  });

  it("keeps waiting after a click that matches no path", () => {
    const { state } = play(textLinkStory([path("a", "c", [responseIs("open the door")])]), "l1");
    expect(state.inputMode).toBe("text");
    expect(log(state).slice(1)).toEqual(["user-response: Ada", "error: Error"]);
  });

  it("holds a link's condition in an OR group only on its click", () => {
    const s = textLinkStory([
      path("a", "b", [linkIs("l1"), { ...responseIs("ask"), connective: CONNECTIVE.OR }]),
    ]);
    expect(log(play(s, "l1").state).slice(1)).toEqual(["user-response: Ada", "node-content: Asked Ada"]);
    expect(log(play(s, "ASK").state).slice(1)).toEqual(["user-response: ASK", "node-content: Asked ASK"]);
  });
});

describe("moving between nodes", () => {
  it("keeps response through forks and Auto nodes", () => {
    const s = story(
      [node("a", "Say"), fork("f"), node("m", "Auto", { pathType: PATH_TYPE.AUTO }), node("b", "You said {{response}}")],
      [path("a", "f"), path("f", "m"), path("m", "b")],
    );
    expect(log(play(s, "hello").state)).toEqual([
      "node-content: Say",
      "user-response: hello",
      "node-content: Auto",
      "node-content: You said hello",
    ]);
  });

  it.each([
    ["a fork", fork("next")],
    ["a portal ref", portalRef("next", "P")],
  ])("echoes the reply when the next node is %s", (_label, next) => {
    const s = story(
      [node("a", "Say"), next, node("e", "Entry", { portalMembership: "P", isPortalEntry: true }), node("b", "B")],
      [path("a", "next"), path("next", "b")],
    );
    expect(log(play(s, "hello").state)[1]).toBe("user-response: hello");
  });

  it("sets lastNode and nextNode before the left node's On exit and the new node's On enter", () => {
    const s = story(
      [
        node("a", "A", { onExit: set("exitSaw", "{{nextNode}}") }),
        fork("f", { onExit: set("forkExitSaw", "{{nextNode}}") }),
        node("b", "B", { onEnter: set("enterSaw", "{{lastNode}}") }),
      ],
      [path("a", "f"), path("f", "b")],
      { variables: [textVariable("exitSaw"), textVariable("forkExitSaw"), textVariable("enterSaw")] },
    );
    const { state } = play(s, "go");
    expect(vars(state, "exitSaw")).toBe("f");
    expect(vars(state, "forkExitSaw")).toBe("b");
    expect(vars(state, "enterSaw")).toBe("f");
  });

  it("holds delayed content after a fork, hiding the input until it shows", () => {
    const s = story([node("a", "A"), fork("f"), node("b", "B", { delay: 300 })], [path("a", "f"), path("f", "b")]);
    const runStory = buildRunStory(s);
    const waiting = engine.submit(runStory, engine.start(runStory), "go");
    expect(waiting.inputMode).toBe("pending");
    expect(log(waiting)).toEqual(["node-content: A", "user-response: go"]);
    expect(log(engine.reveal(waiting)).at(-1)).toBe("node-content: B");
  });

  it("advances an Auto node along its first matching path", () => {
    const s = story([node("a", "Auto", { pathType: PATH_TYPE.AUTO }), node("b", "B")], [path("a", "b")]);
    const runStory = buildRunStory(s);
    const atAuto = engine.start(runStory);
    expect(atAuto.inputMode).toBe("auto");
    expect(engine.advance(runStory, atAuto).currentNodeId).toBe("b");
  });

  it("leaves the state it was given untouched when advancing", () => {
    const s = story(
      [node("a", "Auto", { pathType: PATH_TYPE.AUTO, onExit: add("n", 1) }), node("b", "B")],
      [path("a", "b")],
      { variables: [numberVariable("n")] },
    );
    const runStory = buildRunStory(s);
    const atAuto = engine.start(runStory);
    engine.advance(runStory, atAuto);
    expect(vars(atAuto, "n")).toBe(0);
  });

  it("ends the run after too many moves without input", () => {
    const s = story([fork("f"), fork("g")], [path("f", "g"), path("g", "f")]);
    expect(play(s).state.inputMode).toBe("ended");
  });
});

describe("endings", () => {
  it("shows an end node's content and ends", () => {
    const { state } = play(minimalStory, "anything");
    expect(state.inputMode).toBe("ended");
    expect(log(state).at(-1)).toBe("node-content: Done");
  });

  it("holds an end node's content for its delay before ending", () => {
    const s = story([node("a", "A"), node("z", "Z", { isEndNode: true, delay: 100 })], [path("a", "z")]);
    const runStory = buildRunStory(s);
    const waiting = engine.submit(runStory, engine.start(runStory), "go");
    expect(waiting.pending.then).toBe("ended");
  });

  it.each([
    ["a fork", fork("x")],
    ["an Auto node", node("x", "Auto", { pathType: PATH_TYPE.AUTO })],
  ])("ends quietly when %s has no matching path", (_label, x) => {
    const s = story([node("a", "A"), x, node("b", "B")], [path("a", "x"), path("x", "b", [responseIs("zzz")])]);
    const { state } = play(s, "go");
    expect(state.inputMode).toBe("ended");
    expect(log(state).some((l) => l.startsWith("error"))).toBe(false);
  });
});

describe("portals", () => {
  // a → ref → [entry → exit] → after
  const portalStory = (exit = node("x", "Exit", { isPortalExit: true, portalMembership: "P" }), extra: Partial<Story> = {}) =>
    story(
      [
        node("a", "Main"),
        portalRef("r", "P", { onEnter: add("n", 1), onExit: add("n", 10) }),
        node("e", "Entry from {{lastNode}}", { isPortalEntry: true, portalMembership: "P" }),
        exit,
        node("after", "After, from {{lastNode}}"),
      ],
      [path("a", "r"), path("r", "after"), path("e", "x")],
      { variables: [numberVariable("n")], ...extra },
    );

  it("enters at the portal's entry, with the ref as lastNode", () => {
    const { state } = play(portalStory(), "go");
    expect(state.currentNodeId).toBe("e");
    expect(state.callStack).toEqual(["r"]);
    expect(vars(state, "n")).toBe(1);
    expect(log(state).at(-1)).toBe("node-content: Entry from r");
  });

  it("shows an exit's content, then returns along the ref's paths", () => {
    const { state } = play(portalStory(), "go", "on");
    expect(log(state).slice(-3)).toEqual([
      "user-response: on",
      "node-content: Exit",
      "node-content: After, from x",
    ]);
    expect(state.callStack).toEqual([]);
  });

  it("runs the ref's On exit on return", () => {
    expect(vars(play(portalStory(), "go", "on").state, "n")).toBe(11);
  });

  it("runs an exit's On enter but not its On exit", () => {
    const exit = node("x", "Exit", {
      isPortalExit: true,
      portalMembership: "P",
      onEnter: add("n", 100),
      onExit: add("n", 1000),
    });
    expect(vars(play(portalStory(exit), "go", "on").state, "n")).toBe(111);
  });

  it("ignores an exit's path type", () => {
    const exit = node("x", "Exit", {
      isPortalExit: true,
      portalMembership: "P",
      pathType: PATH_TYPE.BUTTON,
      pathOptions: { buttons: [{ id: "b", label: "B" }] },
    });
    expect(play(portalStory(exit), "go", "on").state.currentNodeId).toBe("after");
  });

  it("holds an exit's content for its delay before returning", () => {
    const exit = node("x", "Exit", { isPortalExit: true, portalMembership: "P", delay: 200 });
    const runStory = buildRunStory(portalStory(exit));
    const atEntry = settle(runStory, engine.submit(runStory, engine.start(runStory), "go"));
    const waiting = engine.submit(runStory, atEntry, "on");
    expect(waiting.inputMode).toBe("pending");
    expect(engine.reveal(waiting).inputMode).toBe("auto");
  });

  it("returns at once through a silent (fork) exit", () => {
    const exit = fork("x", { isPortalExit: true, portalMembership: "P" });
    const { state } = play(portalStory(exit), "go", "on");
    expect(log(state).slice(-2)).toEqual(["user-response: on", "node-content: After, from x"]);
  });

  it("honours a delay on the node after the return", () => {
    const s = portalStory(fork("x", { isPortalExit: true, portalMembership: "P" }));
    s.nodes[4] = node("after", "After", { delay: 400 });
    const runStory = buildRunStory(s);
    const atEntry = settle(runStory, engine.submit(runStory, engine.start(runStory), "go"));
    expect(engine.submit(runStory, atEntry, "on").pending?.nodeId).toBe("after");
  });

  it("clears the output once per step with replace-node, keeping the echo", () => {
    const { state } = play(portalStory(undefined, { replaceNode: true }), "go");
    expect(log(state)).toEqual(["user-response: go", "node-content: Entry from r"]);
  });

  it("ends when the ref has no matching path on return", () => {
    const s = portalStory();
    s.paths[1] = path("r", "after", [responseIs("zzz")]);
    expect(play(s, "go", "on").state.inputMode).toBe("ended");
  });

  it("ends when the portal has no entry", () => {
    const s = portalStory();
    s.nodes[2] = node("e", "Entry", { portalMembership: "P" });
    expect(play(s, "go").state.inputMode).toBe("ended");
  });

  it("ends at an exit reached with nothing to return to", () => {
    const runStory = buildRunStory(portalStory());
    const state = settle(runStory, engine.submit(runStory, engine.start(runStory, "e"), "on"));
    expect(state.inputMode).toBe("ended");
  });

  it.each([
    ["a text node", PATH_TYPE.TEXT],
    ["a choice node", PATH_TYPE.BUTTON],
    ["an Auto node", PATH_TYPE.AUTO],
  ])("runs the ref's On enter once when reached from %s", (_label, pathType) => {
    const s = portalStory();
    s.nodes[0] = node("a", "Main", {
      pathType,
      pathOptions: pathType === PATH_TYPE.BUTTON ? { buttons: [{ id: "go", label: "Go" }] } : undefined,
    });
    const { state } = play(s, ...(pathType === PATH_TYPE.AUTO ? [] : ["go"]));
    expect(state.currentNodeId).toBe("e");
    expect(vars(state, "n")).toBe(1);
  });

  it("supports nested portals", () => {
    const s = story(
      [
        node("a", "Main"),
        portalRef("r1", "P"),
        portalRef("r2", "Q", { isPortalEntry: true, portalMembership: "P" }),
        node("q", "Inner", { isPortalEntry: true, portalMembership: "Q" }),
        fork("qx", { isPortalExit: true, portalMembership: "Q" }),
        fork("px", { isPortalExit: true, portalMembership: "P" }),
        node("after", "After"),
      ],
      [path("a", "r1"), path("r1", "after"), path("r2", "px"), path("q", "qx")],
    );
    const { state } = play(s, "go", "deep");
    expect(state.currentNodeId).toBe("after");
    expect(state.callStack).toEqual([]);
  });
});

describe("conditional content", () => {
  const mood = textVariable("mood", "calm");
  const moodIs = (value: string) => ({ variable: "mood", comparator: COMPARATOR.EQUAL_TO, value });
  const shown = (blocks: Parameters<typeof blocksNode>[1], data = {}, variables = [mood]) =>
    log(play(story([blocksNode("a", blocks, data)], [], { variables })).state);

  it("joins blocks outside conditionals into one run and turns each conditional into its branches", () => {
    const run = buildRunStory(
      story(
        [
          blocksNode("a", [
            paragraph("A"),
            paragraph("B"),
            conditional(branch([moodIs("calm")], paragraph("{{mood}}")), branch([], paragraph("C"))),
            paragraph("D"),
          ]),
        ],
        [],
        { variables: [{ ...mood, id: "mood-id" }] },
      ),
    );
    const [before, cond, after] = run.nodes["a"].content;
    expect(before).toMatch(/A.*B/);
    expect(after).toContain("D");
    expect(cond).toEqual({
      branches: [
        { requires: [moodIs("calm")], content: [expect.stringContaining("{{mood-id}}")] },
        { requires: [], content: [expect.stringContaining("C")] },
      ],
    });
  });

  it("rewrites names in branch condition keys to ids", () => {
    const trust = mapVariable("trust", VARIABLE_TYPE.NUMBER, {}, "trust-id");
    const npc = { ...textVariable("npc", "ada"), id: "npc-id" };
    const condition = { variable: "trust-id", key: "{{npc}}", comparator: COMPARATOR.EXISTS, value: "" };
    const run = buildRunStory(
      story([blocksNode("a", [conditional(branch([condition], paragraph("A")))])], [], { variables: [trust, npc] }),
    );
    expect(run.nodes["a"].content[0]).toMatchObject({ branches: [{ requires: [{ key: "{{npc-id}}" }] }] });
  });

  it("shows the first branch whose conditions hold, with the text around it", () => {
    const blocks = [
      paragraph("Before"),
      conditional(branch([moodIs("angry")], paragraph("Angry")), branch([moodIs("calm")], paragraph("Calm")), branch([], paragraph("Other"))),
      paragraph("After"),
    ];
    expect(shown(blocks)).toEqual(["node-content: BeforeCalmAfter"]);
  });

  it("falls back to the branch without conditions", () => {
    const blocks = [conditional(branch([moodIs("angry")], paragraph("Angry")), branch([], paragraph("Other")))];
    expect(shown(blocks)).toEqual(["node-content: Other"]);
  });

  it("shows nothing for a conditional none of whose branches hold", () => {
    const blocks = [paragraph("A"), conditional(branch([moodIs("angry")], paragraph("Angry")))];
    expect(shown(blocks)).toEqual(["node-content: A"]);
  });

  it("tests nested conditionals inside the branch shown", () => {
    const blocks = [
      conditional(
        branch([moodIs("calm")], paragraph("Calm"), conditional(branch([moodIs("calm")], paragraph(" and still")))),
        branch([], conditional(branch([], paragraph("Hidden")))),
      ),
    ];
    expect(shown(blocks)).toEqual(["node-content: Calm and still"]);
  });

  it("tests conditions after the node's On enter", () => {
    const blocks = [conditional(branch([moodIs("angry")], paragraph("Angry")), branch([], paragraph("Calm")))];
    expect(shown(blocks, { onEnter: set("mood", "angry") })).toEqual(["node-content: Angry"]);
  });

  it("leaves links in hidden branches out of the page", () => {
    const blocks = [
      conditional(
        branch([moodIs("angry")], { type: "paragraph", children: [link("fight", "Fight")] }),
        branch([], { type: "paragraph", children: [link("talk", "Talk")] }),
      ),
    ];
    const run = buildRunStory(story([blocksNode("a", blocks, { pathType: PATH_TYPE.BUTTON })], [], { variables: [mood] }));
    const { outputLog } = engine.start(run);
    expect(outputLog[0].content).toContain('data-choice="talk"');
    expect(outputLog[0].content).not.toContain('data-choice="fight"');
  });
});

describe("map variables", () => {
  const visits = mapVariable("visits", VARIABLE_TYPE.NUMBER, {}, "visits-id");
  const npc = { ...textVariable("npc", "ada"), id: "npc-id" };

  it("rewrites map entries in prose to variable ids", () => {
    const run = buildRunStory(
      story([node("a", "{{visits[npc]}} {{visits.ada}} {{visits[nextNode]}} {{visits[nobody]}}")], [], {
        variables: [visits, npc],
      }),
    );
    expect(run.nodes["a"].content[0]).toContain(
      "{{visits-id[npc-id]}} {{visits-id.ada}} {{visits-id[nextNode]}} {{visits[nobody]}}",
    );
  });

  it("rewrites names in action and condition keys to ids, leaving ids alone", () => {
    const condition = { variable: "visits-id", key: "{{npc}}", comparator: COMPARATOR.EXISTS, value: "" };
    const run = buildRunStory(
      story(
        [
          node("a", "A", {
            onEnter: [{ actions: [{ variable: "visits-id", key: "{{npc}}-{{npc-id}}", action: ACTION.ADD, value: 1 }] }],
          }),
          node("b", "B"),
        ],
        [path("a", "b", [condition])],
        { variables: [visits, npc] },
      ),
    );
    expect(run.nodes["a"].onEnter?.[0].actions[0].key).toBe("{{npc-id}}-{{npc-id}}");
    expect(run.nodes["a"].transitions[0].requires[0].key).toBe("{{npc-id}}");
    expect(run.variables["visits-id"]).toMatchObject({ type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.NUMBER });
  });

  it("counts visits per node, keyed by the node entered", () => {
    const countVisit = [{ actions: [{ variable: "visits-id", key: "{{nextNode}}", action: ACTION.ADD, value: 1 }] }];
    const s = story(
      [node("a", "Visit {{visits[nextNode]}}", { onEnter: countVisit })],
      [path("a", "a", [responseIs("again")])],
      { variables: [visits] },
    );
    const { state } = play(s, "again", "again");
    expect(log(state).filter((l) => l.startsWith("node-content"))).toEqual([
      "node-content: Visit 1",
      "node-content: Visit 2",
      "node-content: Visit 3",
    ]);
    expect(vars(state, "visits-id")).toEqual({ a: 3 });
  });

  it("leaves an earlier state's map unchanged when a later step updates it", () => {
    const s = story(
      [node("a", "A"), node("b", "B", { onEnter: [{ actions: [{ variable: "visits-id", key: "b", action: ACTION.ADD, value: 1 }] }] })],
      [path("a", "b")],
      { variables: [visits] },
    );
    const runStory = buildRunStory(s);
    const before = settle(runStory, engine.start(runStory));
    const after = settle(runStory, engine.submit(runStory, before, "go"));
    expect(vars(before, "visits-id")).toEqual({});
    expect(vars(after, "visits-id")).toEqual({ b: 1 });
  });
});

describe("buildRunStory for built-ins", () => {
  it("rewrites names typed in action and condition values, and in a random action's upper end", () => {
    const hp = { ...numberVariable("hp"), id: "hp-id" };
    const s = story(
      [
        node("a", "A", {
          onEnter: [
            {
              actions: [{ variable: "hp-id", action: ACTION.RANDOM, value: "{{hp}} - 1", to: "{{hp}} * 2" }],
              conditions: [{ variable: "hp-id", comparator: COMPARATOR.GEQ_TO, value: "{{hp}} + 1" }],
            },
          ],
        }),
        node("b", "B"),
      ],
      [path("a", "b", [{ variable: "hp-id", comparator: COMPARATOR.LESS_THAN, value: "max({{hp}}, 3)" }])],
      { variables: [hp] },
    );
    const run = buildRunStory(s);
    expect(run.nodes["a"].onEnter[0].actions[0]).toMatchObject({ value: "{{hp-id}} - 1", to: "{{hp-id}} * 2" });
    expect(run.nodes["a"].onEnter[0].conditions[0].value).toBe("{{hp-id}} + 1");
    expect(run.nodes["a"].transitions[0].requires[0].value).toBe("max({{hp-id}}, 3)");
  });

  it("collects the bounds of Number variables and Number maps", () => {
    const run = buildRunStory(
      story([node("a", "A")], [], {
        variables: [
          { ...numberVariable("hp"), min: 0, max: 10 },
          numberVariable("gold"),
          { ...mapVariable("trust", VARIABLE_TYPE.NUMBER), max: 5 },
        ],
      }),
    );
    expect(run.bounds).toEqual({ hp: { min: 0, max: 10 }, trust: { min: undefined, max: 5 } });
  });

  it("marks only forks as random", () => {
    const run = buildRunStory(story([fork("f", { random: true }), node("a", "A", { random: true })], []));
    expect(run.nodes["f"].random).toBe(true);
    expect(run.nodes["a"].random).toBeUndefined();
  });

  it("carries path weights on random forks only", () => {
    const weighted = { ...path("f", "a"), data: { ...path("f", "a").data, weight: 3 } };
    const s = (random?: boolean) =>
      story([fork("f", { random }), node("a", "A"), node("b", "B")], [weighted, path("f", "b")]);
    expect(buildRunStory(s(true)).nodes["f"].transitions.map((t) => t.weight)).toEqual([3, undefined]);
    expect(buildRunStory(s(false)).nodes["f"].transitions.map((t) => t.weight)).toEqual([undefined, undefined]);
  });

  it("carries a conditional's random flag", () => {
    const run = buildRunStory(
      story([blocksNode("a", [{ ...conditional(branch([], paragraph("x"))), random: true }])], []),
    );
    expect(run.nodes["a"].content[0]).toMatchObject({ random: true });
  });
});

describe("randomness", () => {
  const n = (value: number) => numberVariable("n", value);
  const nIs = (value: number) => ({ variable: "n", comparator: COMPARATOR.EQUAL_TO, value });

  it("follows a random path among a random fork's matching paths", () => {
    const s = story(
      [node("a", "A"), fork("f", { random: true }), node("b", "B"), node("c", "C"), node("d", "D")],
      [path("a", "f"), path("f", "b", [nIs(1)]), path("f", "c", [nIs(2)]), path("f", "d")],
      { variables: [n(1)] },
    );
    expect(playWith(seededEngine(0), s, "go").state.currentNodeId).toBe("b");
    expect(playWith(seededEngine(0.99), s, "go").state.currentNodeId).toBe("d");
  });

  describe("weighted random forks", () => {
    const weighted = (p: ReturnType<typeof path>, weight: number) => ({ ...p, data: { ...p.data, weight } });
    const seventyThirty = (conditions: ReturnType<typeof nIs>[] = []) =>
      story(
        [node("a", "A"), fork("f", { random: true }), node("b", "B"), node("c", "C")],
        [path("a", "f"), weighted(path("f", "b", conditions), 70), weighted(path("f", "c"), 30)],
        { variables: [n(1)] },
      );

    it("follows each path in proportion to its weight", () => {
      expect(playWith(seededEngine(0.69), seventyThirty(), "go").state.currentNodeId).toBe("b");
      expect(playWith(seededEngine(0.7), seventyThirty(), "go").state.currentNodeId).toBe("c");
    });

    it("counts a path without a weight as 1", () => {
      const s = story(
        [node("a", "A"), fork("f", { random: true }), node("b", "B"), node("c", "C")],
        [path("a", "f"), weighted(path("f", "b"), 3), path("f", "c")],
      );
      expect(playWith(seededEngine(0.74), s, "go").state.currentNodeId).toBe("b");
      expect(playWith(seededEngine(0.75), s, "go").state.currentNodeId).toBe("c");
    });

    it("leaves paths whose conditions fail out of the total", () => {
      expect(playWith(seededEngine(0), seventyThirty([nIs(2)]), "go").state.currentNodeId).toBe("c");
    });

    it("ignores weights on a fork that isn't random", () => {
      const s = story(
        [node("a", "A"), fork("f"), node("b", "B"), node("c", "C")],
        [path("a", "f"), weighted(path("f", "b"), 1), weighted(path("f", "c"), 99)],
      );
      expect(playWith(seededEngine(), s, "go").state.currentNodeId).toBe("b");
    });
  });

  it("ends the run when none of a random fork's paths match", () => {
    const s = story(
      [node("a", "A"), fork("f", { random: true }), node("b", "B")],
      [path("a", "f"), path("f", "b", [nIs(2)])],
      { variables: [n(1)] },
    );
    expect(playWith(seededEngine(), s, "go").state.inputMode).toBe("ended");
  });

  it("rolls a random value in a path condition each time it's checked, in order", () => {
    const rollsAtMost = { variable: "n", comparator: COMPARATOR.GEQ_TO, value: "random(1, 10)" };
    const s = story(
      [node("a", "A"), fork("f"), node("b", "B"), node("c", "C"), node("d", "D")],
      [path("a", "f"), path("f", "b", [rollsAtMost]), path("f", "c", [rollsAtMost]), path("f", "d")],
      { variables: [n(5)] },
    );
    // 0.9 rolls 10 (5 ≥ 10 fails), 0.1 rolls 2 (5 ≥ 2 holds).
    expect(playWith(seededEngine(0.9, 0.1), s, "go").state.currentNodeId).toBe("c");
  });

  it("rolls a random value in an action group's condition", () => {
    const lucky = [
      {
        conditions: [{ variable: "n", comparator: COMPARATOR.GEQ_TO, value: "random(1, 10)" }],
        actions: [{ variable: "won", action: ACTION.SET, value: "yes" }],
      },
    ];
    const s = story([node("a", "A", { onEnter: lucky })], [], { variables: [n(5), textVariable("won", "no")] });
    expect(vars(playWith(seededEngine(0.1), s).state, "won")).toBe("yes");
    expect(vars(playWith(seededEngine(0.9), s).state, "won")).toBe("no");
  });

  it("sets a variable to random in On enter", () => {
    const roll = [{ actions: [{ variable: "n", action: ACTION.RANDOM, value: 1, to: 6 }] }];
    const s = story([node("a", "Rolled {{n}}", { onEnter: roll })], [], { variables: [n(0)] });
    expect(log(playWith(seededEngine(0.5), s).state)).toEqual(["node-content: Rolled 4"]);
  });

  it("shows a random branch of random conditional text", () => {
    const s = story(
      [blocksNode("a", [{ ...conditional(branch([], paragraph("Rain")), branch([], paragraph("Sun"))), random: true }])],
      [],
    );
    expect(log(playWith(seededEngine(0.99), s).state)).toEqual(["node-content: Sun"]);
  });
});

describe("visits and turns", () => {
  const loop = () =>
    story(
      [node("a", "A {{visits[nextNode]}}"), node("b", "B")],
      [path("a", "b", [responseIs("go")]), path("b", "a", [responseIs("back")])],
    );

  it("counts an arrival before On enter and the content, so a first visit reads 1", () => {
    const seen = [{ actions: [{ variable: "seen", action: ACTION.SET, value: "{{visits[nextNode]}}" }] }];
    const s = story([node("a", "Visit {{visits[nextNode]}}", { onEnter: seen })], [], {
      variables: [numberVariable("seen")],
    });
    const { state } = play(s);
    expect(vars(state, "seen")).toBe(1);
    expect(log(state)).toEqual(["node-content: Visit 1"]);
  });

  it("counts revisits per node", () => {
    const { state } = play(loop(), "go", "back");
    expect(vars(state, "visits")).toEqual({ a: 2, b: 1 });
    expect(log(state).at(-1)).toBe("node-content: A 2");
  });

  it("counts forks, portal refs and portal nodes on the way through", () => {
    const s = story(
      [
        node("a", "A"),
        fork("f"),
        portalRef("r", "P"),
        node("e", "Entry", { isPortalEntry: true, portalMembership: "P" }),
      ],
      [path("a", "f"), path("f", "r")],
    );
    expect(vars(play(s, "go").state, "visits")).toEqual({ a: 1, f: 1, r: 1, e: 1 });
  });

  it("counts turns only for replies that move the run", () => {
    const { state } = play(loop(), "nope", "go", "back", "again?");
    expect(vars(state, "turns")).toBe(2);
  });

  it("doesn't count an Auto move as a turn", () => {
    const s = story(
      [node("a", "A"), node("b", "B", { pathType: PATH_TYPE.AUTO }), node("c", "Turn {{turns}}")],
      [path("a", "b"), path("b", "c")],
    );
    expect(log(play(s, "go").state).at(-1)).toBe("node-content: Turn 1");
  });

  it("rewinds with an earlier state", () => {
    const runStory = buildRunStory(loop());
    const before = settle(runStory, engine.start(runStory));
    const after = settle(runStory, engine.submit(runStory, before, "go"));
    expect(vars(before, "visits")).toEqual({ a: 1 });
    expect(vars(before, "turns")).toBe(0);
    expect(vars(after, "visits")).toEqual({ a: 1, b: 1 });
    expect(vars(after, "turns")).toBe(1);
  });

  it("clamps through the story's bounds", () => {
    const s = story([node("a", "A", { onEnter: add("hp", 50) })], [], {
      variables: [{ ...numberVariable("hp", 5), min: 0, max: 10 }],
    });
    expect(vars(play(s).state, "hp")).toBe(10);
  });
});

describe("script support", () => {
  const scriptStory = story(
    [
      linkNode("a", ["Ask ", link("l1", "{{name}}")], { pathOptions: { buttons: [{ id: "b1", label: "Wait" }] } }),
      node("b", "End", { isEndNode: true }),
    ],
    [path("a", "b", [responseIs("l1")])],
    {
      variables: [
        { ...numberVariable("hp", 5), min: 0, max: 10 },
        textVariable("name", "Ada"),
        { ...mapVariable("trust", VARIABLE_TYPE.NUMBER), max: 3 },
      ],
    },
  );
  const runStory = buildRunStory(scriptStory);

  it("names story and prose magic variables for scripts, marking magic ones", () => {
    expect(runStory.variableNames.hp).toEqual({ id: "hp" });
    expect(runStory.variableNames.turns).toEqual({ id: "turns", magic: true });
    expect(runStory.variableNames.visits).toEqual({ id: "visits", magic: true });
  });

  describe("setVariable", () => {
    it("returns a new state with the value clamped, leaving the old one alone", () => {
      const state = engine.start(runStory);
      const next = engine.setVariable(runStory, state, "hp", 99);
      expect(vars(next, "hp")).toBe(10);
      expect(vars(state, "hp")).toBe(5);
    });

    it("clamps each entry of a Number map", () => {
      const next = engine.setVariable(runStory, engine.start(runStory), "trust", { ada: 9, bo: 1 });
      expect(vars(next, "trust")).toEqual({ ada: 3, bo: 1 });
    });

    it("returns null for a value of the wrong type or an unknown variable", () => {
      const state = engine.start(runStory);
      expect(engine.setVariable(runStory, state, "hp", "lots")).toBeNull();
      expect(engine.setVariable(runStory, state, "trust", { ada: "x" })).toBeNull();
      expect(engine.setVariable(runStory, state, "mana", 1)).toBeNull();
    });
  });

  describe("choiceId", () => {
    it("finds a button or a link by the label the reader sees", () => {
      const state = engine.start(runStory);
      expect(engine.choiceId(runStory, state, "Wait")).toBe("b1");
      expect(engine.choiceId(runStory, state, "Ada")).toBe("l1");
      expect(engine.choiceId(runStory, state, "{{name}}")).toBeUndefined();
    });

    it("finds nothing while the run isn't waiting for a choice", () => {
      const ended = play(scriptStory, "l1").state;
      expect(engine.choiceId(runStory, ended, "Wait")).toBeUndefined();
    });
  });
});

describe("restoring a saved state", () => {
  const saved = story(
    [node("a", "Start"), node("b", "Middle {{hp}}"), node("c", "End", { isEndNode: true })],
    [path("a", "b"), path("b", "c")],
    { variables: [numberVariable("hp", 5), textVariable("name", "Ada"), textVariable("old", "x")] },
  );
  /** The state after one reply, saved and reloaded as JSON. */
  const save = () => JSON.parse(JSON.stringify(play(saved, "go").state)) as RunState;

  it("resumes an unchanged story where it was", () => {
    const state = save();
    expect(engine.restore(buildRunStory(saved), state)).toEqual(state);
  });

  it("starts fresh when a node the run continues from was deleted", () => {
    const withNodes = (ids: string[]) =>
      buildRunStory({ ...saved, nodes: saved.nodes.filter((n) => ids.includes(n.id)) });
    const state = save();
    expect(engine.restore(withNodes(["a", "c"]), state)).toBeNull();
    expect(engine.restore(withNodes(["a", "b"]), { ...state, callStack: ["gone"] })).toBeNull();
    const pending = { content: "", nodeId: "gone", delay: 10, then: "text" as const, buttons: [] as RunState["buttons"] };
    expect(engine.restore(withNodes(["a", "b"]), { ...state, inputMode: "pending", pending })).toBeNull();
  });

  it("gives new variables their initial value and drops deleted ones", () => {
    const edited = buildRunStory({
      ...saved,
      variables: [numberVariable("hp", 5), textVariable("name", "Ada"), numberVariable("gold", 3)],
    });
    const state = save();
    state.variables.name.value = "Bo";
    const restored = engine.restore(edited, state);
    expect(vars(restored, "name")).toBe("Bo");
    expect(vars(restored, "gold")).toBe(3);
    expect(restored.variables.old).toBeUndefined();
  });

  it("keeps the initial value when a variable's type changed, and clamps to new bounds", () => {
    const edited = buildRunStory({
      ...saved,
      variables: [{ ...numberVariable("hp", 5), max: 3 }, numberVariable("name", 1)],
    });
    const state = save();
    state.variables.hp.value = 9;
    const restored = engine.restore(edited, state);
    expect(vars(restored, "hp")).toBe(3);
    expect(vars(restored, "name")).toBe(1);
  });

  it("keeps the built-ins: visits, turns and the nodes moved between", () => {
    const restored = engine.restore(buildRunStory(saved), save());
    expect(vars(restored, "visits")).toEqual({ a: 1, b: 1 });
    expect(vars(restored, "turns")).toBe(1);
    expect(vars(restored, "lastNode")).toBe("a");
    expect(vars(restored, "nextNode")).toBe("b");
    expect(vars(restored, "response")).toBe("go");
  });
});

describe("sound", () => {
  const sounds = [sound("rain", { name: "Rainfall", volume: 60 }), sound("storm"), sound("creak")];
  const run = (nodes: Node[], paths: Path[], extra: Partial<Story> = {}) =>
    buildRunStory(story(nodes, paths, { sounds, ...extra }));

  it("builds each sound's name and volume, without its data", () => {
    expect(run([node("a", "A")], []).sounds).toEqual([
      { id: "rain", name: "Rainfall", volume: 60 },
      { id: "storm", name: "storm", volume: 100 },
      { id: "creak", name: "creak", volume: 100 },
    ]);
  });

  it("leaves out a sound whose data isn't a sound file's", () => {
    const odd = [sound("rain", { data: "https://example.com/rain.mp3" })];
    expect(buildRunStory(story([node("a", "A")], [], { sounds: odd })).sounds).toEqual([]);
  });

  it("layers music across nodes until each track is stopped", () => {
    const s = run(
      [
        node("a", "A", { onEnter: playMusic("rain") }),
        node("b", "B"),
        node("c", "C", { onEnter: playMusic("storm") }),
        node("d", "D", { onEnter: [...playMusic("rain"), ...playMusic("creak")] }),
        node("e", "E", { onEnter: stopMusic("rain") }),
        node("f", "F", { onEnter: stopMusic() }),
      ],
      [path("a", "b"), path("b", "c"), path("c", "d"), path("d", "e"), path("e", "f")],
    );
    const heard = [engine.start(s)];
    ["1", "2", "3", "4", "5"].forEach((reply) => heard.push(engine.submit(s, heard[heard.length - 1], reply)));
    expect(heard.map((state) => state.music.map((track) => track.id))).toEqual([
      ["rain"],
      ["rain"],
      ["rain", "storm"],
      ["rain", "storm", "creak"],
      ["storm", "creak"],
      [],
    ]);
  });

  it("sets a playing track's volume, from an expression and within 0 to 200, until it stops", () => {
    const s = run(
      [
        node("a", "A", { onEnter: [...playMusic("rain"), ...playMusic("storm"), ...setMusicVolume("rain", "{{n}} * 2")] }),
        node("b", "B", { onEnter: [...playMusic("rain"), ...setMusicVolume("storm", "250"), ...setMusicVolume("creak", "5")] }),
        node("c", "C", { onEnter: [...setMusicVolume("rain", ""), ...setMusicVolume("rain", "1 / 0")] }),
        node("d", "D", { onEnter: [...stopMusic("rain"), ...playMusic("rain")] }),
      ],
      [path("a", "b"), path("b", "c"), path("c", "d")],
      { variables: [numberVariable("n", 10)] },
    );
    const heard = [engine.start(s)];
    ["1", "2", "3"].forEach((reply) => heard.push(engine.submit(s, heard[heard.length - 1], reply)));
    expect(heard.map((state) => state.music)).toEqual([
      [{ id: "rain", volume: 20 }, { id: "storm" }],
      [{ id: "rain", volume: 20 }, { id: "storm", volume: 200 }],
      [{ id: "rain", volume: 20 }, { id: "storm", volume: 200 }],
      [{ id: "storm", volume: 200 }, { id: "rain" }],
    ]);
  });

  it("plays each one-off sound once in the step that reaches it", () => {
    const s = run(
      [
        node("a", "A", { onExit: playSound("creak") }),
        node("m", "M", { pathType: PATH_TYPE.AUTO, onEnter: playSound("storm"), onExit: playSound("creak"), delay: 10 }),
        node("b", "B", { onEnter: playSound("creak") }),
      ],
      [path("a", "m"), path("m", "b")],
    );
    const start = engine.start(s);
    expect(start.cues).toBeUndefined();
    const replied = engine.submit(s, start, "go");
    expect(replied.cues).toEqual(["creak"]);
    const revealed = engine.reveal(replied);
    expect(revealed.cues).toEqual(["storm"]);
    expect(engine.advance(s, revealed).cues).toEqual(["creak"]);
  });

  it("holds a delayed node's own On enter sounds and music until its text", () => {
    const s = run(
      [
        node("a", "A", { onExit: playSound("creak") }),
        node("f", "", { isForkNode: true, onEnter: playSound("storm"), delay: 10 }),
        node("b", "B", { onEnter: [...playSound("creak"), ...playMusic("rain")], delay: 10 }),
      ],
      [path("a", "f"), path("f", "b")],
    );
    const replied = engine.submit(s, engine.start(s), "go");
    expect(replied.cues).toEqual(["creak", "storm"]);
    expect(replied.music).toBeUndefined();
    const saved = JSON.parse(JSON.stringify(replied));
    const shown = { cues: ["creak"], music: [{ id: "rain" }] };
    expect(engine.reveal(replied)).toMatchObject(shown);
    expect(engine.reveal(engine.restore(s, saved))).toMatchObject(shown);
  });

  it("changes music in order when a delayed node's text shows, and at once for On exit", () => {
    const s = run(
      [
        node("a", "A", { onEnter: [...playMusic("rain"), ...playMusic("creak")], onExit: stopMusic("creak") }),
        node("b", "B", {
          onEnter: [
            ...stopMusic(),
            ...playMusic("storm"),
            ...setMusicVolume("storm", "{{n}} * 2"),
            ...setMusicVolume("storm", "1 / 0"),
          ],
          delay: 10,
        }),
      ],
      [path("a", "b")],
      { variables: [numberVariable("n", 10)] },
    );
    const replied = engine.submit(s, engine.start(s), "go");
    expect(replied.music).toEqual([{ id: "rain" }]);
    const saved = JSON.parse(JSON.stringify(replied));
    const shown = [{ id: "storm", volume: 20 }];
    expect(engine.reveal(replied).music).toEqual(shown);
    expect(engine.reveal(engine.restore(s, saved)).music).toEqual(shown);
  });

  it("applies held music on top of a script's change during the delay", () => {
    const s = run([node("a", "A", { onEnter: playMusic("rain"), delay: 10 })], []);
    const changed = engine.changeMusic(engine.start(s), { action: "PLAY_MUSIC", sound: "storm" });
    expect(engine.reveal(changed).music).toEqual([{ id: "storm" }, { id: "rain" }]);
  });

  it("plays nothing for a reply that matches no path", () => {
    const s = run([node("a", "A", { onEnter: playSound("creak") }), node("b", "B")], [path("a", "b", [responseIs("go")])]);
    const start = engine.start(s);
    expect(start.cues).toEqual(["creak"]);
    expect(engine.submit(s, start, "stay").cues).toBeUndefined();
  });

  it("runs sound actions in order with variable actions, when the conditions hold", () => {
    const onEnter: ActionGroup[] = [
      { actions: [{ variable: "n", action: ACTION.SET, value: 1 }] },
      {
        actions: [newSoundAction(ACTION.PLAY_MUSIC, "rain"), { variable: "n", action: ACTION.ADD, value: 1 }],
        conditions: [{ variable: "n", comparator: COMPARATOR.EQUAL_TO, value: 1 }],
      },
      {
        actions: [newSoundAction(ACTION.PLAY_MUSIC, "storm")],
        conditions: [{ variable: "n", comparator: COMPARATOR.EQUAL_TO, value: 1 }],
      },
    ];
    const state = engine.start(run([node("a", "A", { onEnter })], [], { variables: [numberVariable("n")] }));
    expect(state.music).toEqual([{ id: "rain" }]);
    expect(state.variables["n"].value).toBe(2);
  });

  it("ignores a deleted sound and an unfinished action", () => {
    const s = run(
      [
        node("a", "A", { onEnter: playMusic("rain") }),
        node("b", "B", { onEnter: [...playMusic("gone"), ...playSound("gone"), ...playSound(""), ...stopMusic("")] }),
      ],
      [path("a", "b")],
    );
    const state = engine.submit(s, engine.start(s), "go");
    expect(state.music).toEqual([{ id: "rain" }]);
    expect(state.cues).toBeUndefined();
  });

  it("changes the music for a script, without replaying the step's sounds", () => {
    const s = run([node("a", "A", { onEnter: playSound("creak") })], []);
    const start = engine.start(s);
    const playing = engine.changeMusic(start, { action: "PLAY_MUSIC", sound: "rain" });
    expect(playing).toMatchObject({ music: [{ id: "rain" }], currentNodeId: "a" });
    expect(playing.cues).toBeUndefined();
    const quiet = engine.changeMusic(playing, { action: "SET_MUSIC_VOLUME", sound: "rain", volume: 30 });
    expect(quiet.music).toEqual([{ id: "rain", volume: 30 }]);
    expect(engine.changeMusic(quiet, { action: "STOP_MUSIC" }).music).toEqual([]);
    expect(playing.music).toEqual([{ id: "rain" }]);
    expect(start.music).toBeUndefined();
  });

  it("returns the same state for a change of music that makes no difference", () => {
    const s = run([node("a", "A", { onEnter: [...playMusic("rain"), ...setMusicVolume("rain", "30")] })], []);
    const state = engine.start(s);
    expect(engine.changeMusic(state, { action: "PLAY_MUSIC", sound: "rain" })).toBe(state);
    expect(engine.changeMusic(state, { action: "SET_MUSIC_VOLUME", sound: "rain", volume: 30 })).toBe(state);
    expect(engine.changeMusic(state, { action: "STOP_MUSIC", sound: "storm" })).toBe(state);
    const silent = engine.start(run([node("a", "A")], []));
    expect(engine.changeMusic(silent, { action: "STOP_MUSIC" })).toBe(silent);
  });

  it("restores a save's music, unless its sound is gone", () => {
    const onEnter = [...playMusic("rain"), ...setMusicVolume("rain", "30"), ...playMusic("storm"), ...playSound("creak")];
    const nodes = [node("a", "A", { onEnter })];
    const s = run(nodes, []);
    const saved = JSON.parse(JSON.stringify(engine.start(s)));
    expect(engine.restore(s, saved).music).toEqual([{ id: "rain", volume: 30 }, { id: "storm" }]);
    expect(engine.restore(s, saved).cues).toBeUndefined();
    expect(engine.restore(run(nodes, [], { sounds: [sound("storm")] }), saved).music).toEqual([{ id: "storm" }]);
  });

  it("restores a save from before the story had sounds", () => {
    const s = run([node("a", "A")], []);
    const { music: _music, cues: _cues, ...saved } = JSON.parse(JSON.stringify(engine.start(s)));
    expect(engine.restore(s, saved).music).toBeUndefined();
  });
});

describe("means conditions", () => {
  const lantern = (data = {}, extra: Partial<Story> = {}) =>
    story(
      [node("a", "A dark room.", data), node("take", "Taken."), node("light", "Lit."), node("other", "Hm.")],
      [
        path("a", "take", [responseMeans("take the lantern")]),
        path("a", "light", [responseMeans("light the lantern")]),
      ],
      extra,
    );

  it("follows the path whose phrase is closest in meaning, not the first that passes", () => {
    const { engine: eng } = scoredEngine({ "grab the lamp": { "take the lantern": 0.4, "light the lantern": 0.6 } });
    expect(log(playWith(eng, lantern(), "grab the lamp").state)).toContain("node-content: Lit.");
  });

  it("follows no path when no phrase reaches the story's threshold", () => {
    const { engine: eng } = scoredEngine({ dance: { "take the lantern": 0.24, "light the lantern": 0.1 } });
    const { state } = playWith(eng, lantern(), "dance");
    expect(state.currentNodeId).toBe("a");
    expect(log(state).slice(-2)).toEqual(["user-response: dance", "error: Error"]);
  });

  it("reads the threshold in percent, the node's before the story's", () => {
    const at = (s: Story) =>
      playWith(scoredEngine({ "grab it": { "take the lantern": 0.5 } }).engine, s, "grab it").state.currentNodeId;
    expect(at(lantern({}, { meaningThreshold: 50 }))).toBe("take");
    expect(at(lantern({}, { meaningThreshold: 51 }))).toBe("a");
    expect(at(lantern({ pathOptions: { meaningThreshold: 60 } }, { meaningThreshold: 10 }))).toBe("a");
    expect(at(lantern({ pathOptions: { meaningThreshold: 40 } }, { meaningThreshold: 90 }))).toBe("take");
  });

  it("scores the reply as typed against each distinct phrase once, filled in", () => {
    const s = story(
      [node("a", "Who?"), node("b", "B"), node("c", "C")],
      [
        path("a", "b", [responseMeans("hello {{name}}")]),
        path("a", "c", [responseMeans("hello  {{name}}"), { ...responseMeans("bye"), connective: CONNECTIVE.OR }]),
      ],
      { variables: [textVariable("name", "Ada")] },
    );
    const { engine: eng, calls } = scoredEngine({ "Hi, ADA!": { "hello Ada": 0.9 } });
    const { state } = playWith(eng, s, "Hi, ADA!");
    expect(calls).toEqual([["Hi, ADA!", ["hello Ada", "bye"]]]);
    // Both paths hold "hello Ada", so the first wins.
    expect(state.currentNodeId).toBe("b");
  });

  it("keeps first-match order for other conditions, and needs a path's other conditions to hold", () => {
    const s = story(
      [node("a", "A"), node("exact", "Exact"), node("take", "Taken"), node("else", "Else")],
      [
        path("a", "exact", [responseIs("xyzzy")]),
        path("a", "take", [
          responseMeans("take the lantern"),
          { variable: "has", comparator: COMPARATOR.EQUAL_TO, value: "no" },
        ]),
        path("a", "else"),
      ],
      { variables: [textVariable("has", "yes")] },
    );
    const scores = { xyzzy: { "take the lantern": 0.9 }, "grab lamp": { "take the lantern": 0.9 } };
    expect(playWith(scoredEngine(scores).engine, s, "xyzzy").state.currentNodeId).toBe("exact");
    expect(playWith(scoredEngine(scores).engine, s, "grab lamp").state.currentNodeId).toBe("else");
  });

  it("never holds for a link's click, and a typed reply never holds a link's condition", () => {
    const s = story(
      [linkNode("a", ["Go ", link("l1", "north")], { pathType: PATH_TYPE.TEXT }), node("b", "B"), node("c", "C")],
      [path("a", "b", [{ ...responseIs("l1"), choice: true }]), path("a", "c", [responseMeans("go north")])],
    );
    const { engine: eng, calls } = scoredEngine({ "head north": { "go north": 0.7 } });
    expect(playWith(eng, s, "l1").state.currentNodeId).toBe("b");
    expect(calls).toEqual([]);
    expect(playWith(eng, s, "head north").state.currentNodeId).toBe("c");
  });

  it("matches like = after ignore capitalization and punctuation without a model", () => {
    const s = lantern({ pathOptions: { ignoreCapitalisation: true, ignorePunctuation: true } });
    expect(play(s, "Light the lantern!").state.currentNodeId).toBe("light");
    expect(play(s, "grab the lamp").state.currentNodeId).toBe("a");
  });

  it("falls back to = when the model fails, reporting why", () => {
    const errors: string[] = [];
    const eng = createEngine(
      createRuntimeScope({
        similarity: () => {
          throw new Error("model broke");
        },
        onError: (m) => errors.push(m),
      }),
    );
    expect(playWith(eng, lantern(), "take the lantern").state.currentNodeId).toBe("take");
    expect(errors).toEqual(["model broke"]);
  });

  it("matches the last reply on a fork, at the story's threshold rather than the Text node's", () => {
    const s = story(
      [node("a", "A", { pathOptions: { meaningThreshold: 90 } }), fork("f"), node("b", "B"), node("c", "C")],
      [path("a", "f"), path("f", "b", [responseMeans("greet them")]), path("f", "c")],
      { meaningThreshold: 50 },
    );
    const { engine: eng } = scoredEngine({ hello: { "greet them": 0.5 }, bye: { "greet them": 0.49 } });
    expect(playWith(eng, s, "hello").state.currentNodeId).toBe("b");
    expect(playWith(eng, s, "bye").state.currentNodeId).toBe("c");
  });

  it("never holds on a Choice node's response, which is the choice's ID", () => {
    const s = story(
      [
        node("a", "A", { pathType: PATH_TYPE.BUTTON, pathOptions: { buttons: [{ id: "n", label: "North" }] } }),
        node("b", "B"),
        node("c", "C"),
      ],
      [path("a", "b", [responseMeans("go north")]), path("a", "c")],
    );
    const { engine: eng, calls } = scoredEngine({ n: { "go north": 1 } });
    expect(playWith(eng, s, "n").state.currentNodeId).toBe("c");
    expect(calls).toEqual([]);
  });

  it("never holds in On exit after a choice or a link's click, when response is an ID, but does after a typed reply", () => {
    const onExit = [
      { actions: [{ variable: "asked", action: ACTION.SET, value: "yes" }], conditions: [responseMeans("ask for help")] },
    ];
    const ending = (a: Node) =>
      story([a, node("b", "B")], [path(a.id, "b")], { variables: [textVariable("asked", "no")] });
    const chosen = node("a", "A", {
      pathType: PATH_TYPE.BUTTON,
      pathOptions: { buttons: [{ id: "id", label: "Help!" }] },
      onExit,
    });
    const linked = linkNode("a", ["Call ", link("id", "for help")], { pathType: PATH_TYPE.TEXT, onExit });
    const { engine: eng, calls } = scoredEngine({ id: { "ask for help": 1 }, "help me": { "ask for help": 1 } });
    expect(vars(playWith(eng, ending(chosen), "id").state, "asked")).toBe("no");
    expect(vars(playWith(eng, ending(linked), "id").state, "asked")).toBe("no");
    expect(calls).toEqual([]);
    expect(vars(playWith(eng, ending(linked), "help me").state, "asked")).toBe("yes");
  });

  describe("on a variable", () => {
    const moods = { glad: { happy: 0.5, relieved: 0.8 }, meh: { happy: 0.1, relieved: 0.2 } };
    const forked = (mood: string, extra: Partial<Story> = {}) =>
      story(
        [fork("f"), node("happy", "Happy"), node("relieved", "Relieved"), node("else", "Else")],
        [
          path("f", "happy", [textMeans("mood", "happy")]),
          path("f", "relieved", [textMeans("mood", "relieved")]),
          path("f", "else"),
        ],
        { variables: [textVariable("mood", mood)], ...extra },
      );

    it("follows the path whose phrase is closest, or the next that holds when none reaches the threshold", () => {
      const { engine: eng, calls } = scoredEngine(moods);
      expect(playWith(eng, forked("glad")).state.currentNodeId).toBe("relieved");
      expect(playWith(eng, forked("meh")).state.currentNodeId).toBe("else");
      expect(playWith(eng, forked("glad", { meaningThreshold: 81 })).state.currentNodeId).toBe("else");
      expect(calls[0]).toEqual(["glad", ["happy", "relieved"]]);
    });

    it("scores nothing until a means condition is reached, then its phrases once", () => {
      const s = forked("glad");
      const { engine: eng, calls } = scoredEngine(moods);
      const early = { ...s, paths: [path("f", "else"), ...s.paths] };
      const blocked = {
        ...s,
        paths: [
          path("f", "happy", [
            { variable: "mood", comparator: COMPARATOR.EQUAL_TO, value: "x" },
            textMeans("mood", "happy"),
          ]),
          path("f", "else"),
        ],
      };
      playWith(eng, early);
      playWith(eng, blocked);
      expect(calls).toEqual([]);
      playWith(eng, s);
      expect(calls).toHaveLength(1);
    });

    it("never matches blank text", () => {
      const { engine: eng, calls } = scoredEngine({ "": { happy: 1, relieved: 1 } });
      expect(playWith(eng, forked("  ")).state.currentNodeId).toBe("else");
      expect(calls).toEqual([]);
    });

    it("matches like = without a model", () => {
      expect(play(forked("relieved")).state.currentNodeId).toBe("relieved");
      expect(play(forked("Relieved")).state.currentNodeId).toBe("else");
    });

    it("competes only with phrases for the same variable or map entry", () => {
      const s = story(
        [node("a", "A"), node("b", "B"), node("c", "C")],
        [
          path("a", "b", [responseMeans("go north"), textMeans("mood", "happy"), { ...textMeans("notes", "danger"), key: "{{door}}" }]),
          path("a", "c", [responseMeans("go south"), textMeans("mood", "sad"), { ...textMeans("notes", "safety"), key: "yard" }]),
        ],
        {
          variables: [
            textVariable("mood", "glad"),
            textVariable("door", "cellar"),
            mapVariable("notes", VARIABLE_TYPE.TEXT, { cellar: "keep out", yard: "all clear" }),
          ],
        },
      );
      const { engine: eng, calls } = scoredEngine({
        "head north": { "go north": 0.7 },
        glad: { happy: 0.7 },
        "keep out": { danger: 0.7 },
      });
      expect(playWith(eng, s, "head north").state.currentNodeId).toBe("b");
      expect(calls).toEqual([
        ["head north", ["go north", "go south"]],
        ["glad", ["happy", "sad"]],
        ["keep out", ["danger"]],
      ]);
    });

    it("shows the closest branch of a conditional", () => {
      const s = story(
        [
          blocksNode("a", [
            conditional(
              branch([textMeans("mood", "happy")], paragraph("You smile.")),
              branch([textMeans("mood", "relieved")], paragraph("You breathe out.")),
            ),
          ]),
        ],
        [],
        { variables: [textVariable("mood", "glad")] },
      );
      expect(log(playWith(scoredEngine(moods).engine, s).state)[0]).toContain("You breathe out.");
    });

    it("tests each group of actions on its own", () => {
      const group = (phrase: string) => ({
        actions: [{ variable: "hp", action: ACTION.ADD, value: 1 }],
        conditions: [textMeans("mood", phrase)],
      });
      const s = story([node("a", "A", { onEnter: [group("happy"), group("relieved"), group("angry")] })], [], {
        variables: [textVariable("mood", "glad"), numberVariable("hp")],
      });
      expect(vars(playWith(scoredEngine(moods).engine, s).state, "hp")).toBe(2);
    });

    it("is false on a variable that isn't text", () => {
      const s = { ...forked("glad"), variables: [numberVariable("mood", 1)] };
      const { engine: eng, calls } = scoredEngine({ 1: { happy: 1 } });
      expect(playWith(eng, s).state.currentNodeId).toBe("else");
      expect(calls).toEqual([]);
    });
  });

  it("matches sample replies with the shipped model", () => {
    const s = story(
      [node("a", "A crossroads."), node("n", "North."), node("d", "Door."), node("l", "Lantern.")],
      [
        path("a", "n", [responseMeans("go north")]),
        path("a", "d", [responseMeans("open the door")]),
        path("a", "l", [responseMeans("take the lantern")]),
      ],
    );
    expect(playWith(meaningEngine(), s, "head north").state.currentNodeId).toBe("n");
    expect(playWith(meaningEngine(), s, "unlock the door").state.currentNodeId).toBe("d");
    expect(playWith(meaningEngine(), s, "pick up the lantern").state.currentNodeId).toBe("l");
    expect(playWith(meaningEngine(), s, "what is this place").state.currentNodeId).toBe("a");
  });

  it("plays with the transformer model at its own minimum", () => {
    const s = lantern({}, { meaningModel: "mdbr-leaf-mt" });
    expect(log(playWith(transformerEngine(), s, "pick up the lantern").state)).toContain("node-content: Taken.");
    expect(log(playWith(transformerEngine(), s, "turn on the lamp").state)).toContain("node-content: Lit.");
    expect(playWith(transformerEngine(), s, "sing a song").state.currentNodeId).toBe("a");
  });

  describe("meaningTexts", () => {
    const run = buildRunStory(lantern());
    const waiting = engine.start(run);

    it("lists the node's phrases while it waits for a typed reply", () => {
      expect(engine.meaningTexts(run, waiting)).toEqual(["take the lantern", "light the lantern"]);
    });

    it("lists what the next step may check, up to the nodes it can stop at, nearest first", () => {
      const means = (phrase: string) => [textMeans("mood", phrase)];
      const actions = (phrase: string) => set("mood", "x").map((group) => ({ ...group, conditions: means(phrase) }));
      const run = buildRunStory(
        story(
          [
            node("a", "A", { onExit: actions("on exit") }),
            fork("f"),
            node("auto", "Auto", { pathType: PATH_TYPE.AUTO }),
            portalRef("ref", "inn"),
            node("in", "In", { portalMembership: "inn", isPortalEntry: true, pathType: PATH_TYPE.AUTO }),
            node("out", "Out", { portalMembership: "inn", isPortalExit: true }),
            blocksNode("b", [conditional(branch(means("in the text"), paragraph("Hi")))], { onEnter: actions("on enter") }),
            node("later", "Later"),
          ],
          [
            path("a", "f", [responseMeans("leave")]),
            path("f", "auto", means("at the fork")),
            path("f", "ref"),
            path("auto", "a"),
            path("ref", "b", means("on return")),
            path("in", "out", means("inside {{mood}}")),
            path("b", "later", means("a step away")),
          ],
          { variables: [textVariable("mood", "it")], portals: [{ id: "inn", name: "Inn" }] },
        ),
      );
      expect(engine.meaningTexts(run, engine.start(run))).toEqual([
        "leave",
        "on exit",
        "at the fork",
        "on return",
        "inside it",
        "on enter",
        "in the text",
      ]);
      expect(engine.meaningTexts(run, engine.start(run), "go")).toEqual(["go", "leave"]);
    });

    it("lists what follows every portal a step can return through", () => {
      const run = buildRunStory(
        story(
          [
            portalRef("outer", "house"),
            portalRef("inner", "room", { portalMembership: "house", isPortalEntry: true }),
            node("in", "In", { portalMembership: "room", isPortalEntry: true }),
            node("roomExit", "Out", { portalMembership: "room", isPortalExit: true }),
            node("houseExit", "Out", { portalMembership: "house", isPortalExit: true }),
            node("b", "B"),
          ],
          [
            path("in", "roomExit"),
            path("inner", "houseExit", [textMeans("mood", "leave the room")]),
            path("outer", "b", [textMeans("mood", "leave the house")]),
          ],
          {
            variables: [textVariable("mood")],
            portals: [
              { id: "house", name: "House" },
              { id: "room", name: "Room" },
            ],
          },
        ),
      );
      const state = engine.start(run);
      expect(state.callStack).toEqual(["outer", "inner"]);
      expect(engine.meaningTexts(run, state)).toEqual(["leave the room", "leave the house"]);
    });

    it("lists what follows a choice", () => {
      const run = buildRunStory(
        story(
          [linkNode("a", [link("l", "go")]), fork("f"), node("b", "B")],
          [path("a", "f"), path("f", "b", [textMeans("mood", "happy")])],
          { variables: [textVariable("mood")] },
        ),
      );
      expect(engine.meaningTexts(run, engine.start(run))).toEqual(["happy"]);
    });

    it("puts the reply first, as it will be scored", () => {
      expect(engine.meaningTexts(run, waiting, "  grab   the lamp ")).toEqual([
        "grab the lamp",
        "take the lantern",
        "light the lantern",
      ]);
    });

    it("lists nothing for a blank reply, a link's click or a node that isn't waiting for text", () => {
      expect(engine.meaningTexts(run, waiting, "   ")).toEqual([]);
      const linked = buildRunStory(
        story(
          [linkNode("a", ["Go ", link("go-north", "north")], { pathType: PATH_TYPE.TEXT }), node("b", "B")],
          [path("a", "b", [responseMeans("go north")])],
        ),
      );
      expect(engine.meaningTexts(linked, engine.start(linked), "go-north")).toEqual([]);
      const ended = buildRunStory(story([node("a", "The end.", { isEndNode: true })], []));
      expect(engine.meaningTexts(ended, engine.start(ended))).toEqual([]);
    });
  });

  it("builds the story's threshold, its model's when unset", () => {
    expect(buildRunStory(lantern()).meaningThreshold).toBe(25);
    expect(buildRunStory(lantern({}, { meaningModel: "mdbr-leaf-mt" })).meaningThreshold).toBe(65);
    expect(buildRunStory(lantern({}, { meaningModel: "gone" })).meaningThreshold).toBe(25);
    expect(buildRunStory(lantern({}, { meaningThreshold: 40 })).meaningThreshold).toBe(40);
  });
});

import {
  ACTION,
  COMPARATOR,
  Condition,
  CONNECTIVE,
  Node,
  PATH_TYPE,
  Portal,
  Story,
  VARIABLE_TYPE,
} from "@models";
import { countProblems, getStoryProblems, getVariableUses, ProblemGroup } from "@utils";
import { exampleStories } from "../../examples";
import {
  blocksNode,
  branch,
  conditional,
  fork,
  link,
  linkNode,
  mapVariable,
  node,
  numberVariable,
  paragraph,
  path,
  playMusic,
  playSound,
  setMusicVolume,
  portalRef,
  prose,
  responseIs,
  responseMeans,
  set,
  sound,
  stopMusic,
  story,
  textMeans,
  textVariable,
} from "../fixtures/storyBuilder";

const end = (id: string) => node(id, "The end", { isEndNode: true });
const auto = (id: string) => node(id, "…", { pathType: PATH_TYPE.AUTO });
const choice = (id: string, labels: string[]) =>
  node(id, "Pick one", {
    pathType: PATH_TYPE.BUTTON,
    pathOptions: { buttons: labels.map((label) => ({ id: `b-${label}`, label })) },
  });
const chose = (label: string) => responseIs(`b-${label}`);
const moodIs = (value: string): Condition => ({ variable: "mood", comparator: COMPARATOR.EQUAL_TO, value });
const or = (c: Condition): Condition => ({ ...c, connective: CONNECTIVE.OR });

const portal = (id: string): Portal => ({ id, name: id });
const inside = (portalId: string, n: Node): Node => ({
  ...n,
  data: { ...n.data, portalMembership: portalId },
});
/** A portal `p` whose entry `p-in` leads to its exit `p-out`. */
const returningPortal = () => [
  inside("p", node("p-in", "Inside", { isPortalEntry: true })),
  inside("p", node("p-out", "Leaving", { isPortalExit: true })),
];

const messages = (groups: ProblemGroup[], key: string) =>
  groups.find((g) => g.key === key)?.problems.map((p) => p.message) ?? [];
const problemsOf = (s: Story, key: string) => messages(getStoryProblems(s), key);

describe("getStoryProblems", () => {
  it("finds nothing in a story that runs from start to end", () => {
    expect(getStoryProblems(story([node("a", "Hi"), end("z")], [path("a", "z")]))).toEqual([]);
  });

  describe("dead ends", () => {
    it("reports a content node with no paths out as an error on its Paths tab", () => {
      const [problem] = getStoryProblems(story([node("a", "Hi")], []))[0].problems;
      expect(problem).toEqual({ severity: "error", message: "Dead end: no outgoing paths", tab: "paths" });
    });

    it("reports a fork with no paths out", () => {
      const s = story([node("a", "Hi"), fork("f")], [path("a", "f")]);
      expect(problemsOf(s, "node:f")).toEqual(["Dead end: no outgoing paths"]);
    });

    it("accepts end nodes and portal exits without paths", () => {
      const s = story(
        [node("a", "Hi"), portalRef("r", "p"), end("z"), ...returningPortal()],
        [path("a", "r"), path("r", "z"), path("p-in", "p-out")],
        { portals: [portal("p")] },
      );
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("reports a ref with no path on return when its portal has an exit", () => {
      const s = story([node("a", "Hi"), portalRef("r", "p"), ...returningPortal()], [path("a", "r"), path("p-in", "p-out")], {
        portals: [portal("p")],
      });
      expect(problemsOf(s, "node:r")).toEqual(["Dead end: no path on return"]);
    });

    it("accepts a ref with no paths when its portal never returns", () => {
      const s = story(
        [node("a", "Hi"), portalRef("r", "p"), inside("p", node("p-in", "Inside", { isPortalEntry: true, isEndNode: true }))],
        [path("a", "r")],
        { portals: [portal("p")] },
      );
      expect(getStoryProblems(s)).toEqual([]);
    });
  });

  describe("unconditional paths", () => {
    it("reports the paths below an always path as never taken", () => {
      const s = story([node("a", "Hi"), end("y"), end("z")], [path("a", "y"), path("a", "z", [responseIs("x")]), path("a", "z", [responseIs("w")])]);
      expect(problemsOf(s, "node:a")).toEqual(["2 paths below “always” are never taken"]);
    });

    it("names an otherwise path, and one skipped path in the singular", () => {
      const s = story([node("a", "Hi"), end("y"), end("z")], [path("a", "y", [responseIs("x")]), path("a", "z"), path("a", "y", [responseIs("w")])]);
      expect(problemsOf(s, "node:a")).toEqual(["1 path below “otherwise” is never taken"]);
    });

    it("names an Auto node's unconditional path continue", () => {
      const s = story([auto("a"), end("y"), end("z")], [path("a", "y"), path("a", "z", [moodIs("calm")])], {
        variables: [textVariable("mood")],
      });
      expect(problemsOf(s, "node:a")).toEqual(["1 path below “continue” is never taken"]);
    });

    it("warns when a fork, Auto node or ref can match no path", () => {
      const s = story(
        [node("a", "Hi"), fork("f"), auto("u"), portalRef("r", "p"), end("z"), ...returningPortal()],
        [
          path("a", "f"),
          path("f", "u", [moodIs("calm")]),
          path("u", "r", [moodIs("calm")]),
          path("r", "z", [moodIs("calm")]),
          path("p-in", "p-out"),
        ],
        { variables: [textVariable("mood")], portals: [portal("p")] },
      );
      const noMatch = "No otherwise path: the run ends when no condition matches";
      expect(problemsOf(s, "node:f")).toEqual([noMatch]);
      expect(problemsOf(s, "node:u")).toEqual([noMatch]);
      expect(problemsOf(s, "node:r")).toEqual([noMatch]);
    });

    it.each([
      ["less than / at least", COMPARATOR.LESS_THAN, COMPARATOR.GEQ_TO, 2],
      ["greater than / at most", COMPARATOR.GREATER_THAN, COMPARATOR.LEQ_TO, 2],
      ["contains / lacks", COMPARATOR.CONTAINS, COMPARATOR.NOT_CONTAINS, "sword"],
      ["is / is not", COMPARATOR.EQUAL_TO, COMPARATOR.NOT_EQUAL_TO, "calm"],
    ])("accepts a fork whose paths are %s the same value", (_, first, second, value) => {
      const s = story(
        [node("a", "Hi"), fork("f"), end("y"), end("z")],
        [
          path("a", "f"),
          path("f", "y", [{ variable: "mood", comparator: first, value }]),
          path("f", "z", [{ variable: "mood", comparator: second, value }]),
        ],
        { variables: [textVariable("mood")] },
      );
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("accepts a fork on a boolean being true and false", () => {
      const isTrue = (value: boolean): Condition => ({ variable: "key", comparator: COMPARATOR.EQUAL_TO, value });
      const s = story(
        [node("a", "Hi"), fork("f"), end("y"), end("z")],
        [path("a", "f"), path("f", "y", [isTrue(true)]), path("f", "z", [isTrue(false)])],
        { variables: [{ id: "key", name: "key", type: VARIABLE_TYPE.BOOLEAN, initialValue: false }] },
      );
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("still warns when the paths leave a gap", () => {
      const s = story(
        [node("a", "Hi"), fork("f"), end("y"), end("z")],
        [
          path("a", "f"),
          path("f", "y", [{ variable: "mood", comparator: COMPARATOR.LESS_THAN, value: 2 }]),
          path("f", "z", [{ variable: "mood", comparator: COMPARATOR.GREATER_THAN, value: 2 }]),
        ],
        { variables: [textVariable("mood")] },
      );
      expect(problemsOf(s, "node:f")).toEqual(["No otherwise path: the run ends when no condition matches"]);
    });

    it("lets a Text node's replies all be conditional", () => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z", [responseIs("yes")])]);
      expect(getStoryProblems(s)).toEqual([]);
    });
  });

  describe("choices", () => {
    it("reports a Choice node without choices as an error", () => {
      const s = story([choice("a", []), end("z")], [path("a", "z")]);
      expect(problemsOf(s, "node:a")).toEqual(["No choices or links: the reader can't continue"]);
    });

    it("reports each choice no path selects", () => {
      const s = story([choice("a", ["North", "Rocks"]), end("z")], [path("a", "z", [chose("North")])]);
      expect(problemsOf(s, "node:a")).toEqual(["Choice [Rocks] has no path"]);
    });

    it("counts an unconditional path as selecting every choice", () => {
      const s = story([choice("a", ["North", "Rocks"]), end("z")], [path("a", "z", [chose("North")]), path("a", "z")]);
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("counts each side of an or", () => {
      const s = story([choice("a", ["North", "Rocks"]), end("z")], [path("a", "z", [chose("North"), or(chose("Rocks"))])]);
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("counts a path gated only on another variable as able to select any choice", () => {
      const s = story([choice("a", ["North"]), end("z")], [path("a", "z", [moodIs("calm")])], {
        variables: [textVariable("mood")],
      });
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("counts links as choices", () => {
      const s = story([linkNode("a", ["Go ", link("l", "on")]), end("z")], [path("a", "z", [responseIs("l")])]);
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("reports each link no path selects", () => {
      const s = story(
        [linkNode("a", [link("l1", "left"), link("l2", "right")]), end("z")],
        [path("a", "z", [responseIs("l1")])],
      );
      expect(problemsOf(s, "node:a")).toEqual(["Link [right] has no path"]);
    });

    it("reports a path that selects a deleted link", () => {
      const s = story(
        [linkNode("a", [link("l1", "left")]), end("z")],
        [path("a", "z", [responseIs("l1")]), path("a", "z", [responseIs("gone")])],
      );
      expect(problemsOf(s, "node:a")).toEqual(["Path selects a deleted choice"]);
    });

    it.each([
      ["an Auto node", { pathType: PATH_TYPE.AUTO }, "Path type is Auto: links can't be clicked"],
      ["an end node", { isEndNode: true }, "Links on an end node can't be clicked"],
      ["a portal exit", { isPortalExit: true }, "Links on a portal exit can't be clicked"],
    ])("reports links on %s, which can't be clicked", (_label, data, message) => {
      const s = story([linkNode("a", [link("l", "go")], data), end("z")], [path("a", "z")]);
      expect(problemsOf(s, "node:a")).toContain(message);
    });

    it.each([
      ["an Auto node, on the Paths tab where its path type is", { pathType: PATH_TYPE.AUTO }, "paths"],
      ["an end node, on the Content tab where its links are", { isEndNode: true }, "content"],
      ["a portal exit, on the Content tab where its links are", { isPortalExit: true }, "content"],
    ])("reports links on %s", (_label, data, tab) => {
      const s = story([linkNode("a", [link("l", "go")], data), end("z")], [path("a", "z")]);
      const problem = getStoryProblems(s)
        .flatMap((g) => g.problems)
        .find((p) => p.message.includes("can't be clicked"));
      expect(problem?.tab).toBe(tab);
    });

    describe("on a Text node", () => {
      const text = { pathType: PATH_TYPE.TEXT };
      const linkIs = (id: string) => ({ ...responseIs(id), choice: true as const });

      it("takes its links as clickable, with nothing to report when each has a path", () => {
        const s = story(
          [linkNode("a", [link("l", "go")], text), end("z")],
          [path("a", "z", [linkIs("l")]), path("a", "z", [responseIs("go")])],
        );
        expect(getStoryProblems(s)).toEqual([]);
      });

      it("reports a link that only text paths could take, since a click never matches them", () => {
        const s = story(
          [linkNode("a", [link("l", "go")], text), end("z")],
          [path("a", "z", [responseIs("go")]), path("a", "z", [{ ...responseIs("x"), comparator: COMPARATOR.NOT_EQUAL_TO }])],
        );
        expect(problemsOf(s, "node:a")).toEqual(["Link [go] has no path"]);
      });

      it("counts an unconditional path as taking every link", () => {
        const s = story([linkNode("a", [link("l", "go")], text), end("z")], [path("a", "z", [responseIs("go")]), path("a", "z")]);
        expect(getStoryProblems(s)).toEqual([]);
      });

      it("reports a path whose link was deleted, but not a text path", () => {
        const s = story(
          [linkNode("a", [link("l", "go")], text), end("z")],
          [path("a", "z", [linkIs("l")]), path("a", "z", [linkIs("gone")]), path("a", "z", [responseIs("gone")])],
        );
        expect(problemsOf(s, "node:a")).toEqual(["Path selects a deleted choice"]);
      });
    });

    it("reports a path that selects a deleted choice", () => {
      const s = story([choice("a", ["North"]), end("z")], [path("a", "z", [chose("North")]), path("a", "z", [chose("Gone")])]);
      expect(problemsOf(s, "node:a")).toEqual(["Path selects a deleted choice"]);
    });
  });

  describe("means conditions", () => {
    const text = { pathType: PATH_TYPE.TEXT };

    it("accepts means on a Text node's reply", () => {
      const s = story([node("a", "Hi", text), end("z")], [path("a", "z", [responseMeans("grab the lamp")]), path("a", "z")]);
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("reports a means condition without a phrase", () => {
      const s = story([node("a", "Hi", text), end("z")], [path("a", "z", [responseMeans("  ")]), path("a", "z")]);
      expect(problemsOf(s, "node:a")).toEqual(["Path condition has no phrase"]);
    });

    it("accepts means on any text: a variable, a map's entry, the last reply on a fork", () => {
      const s = story(
        [fork("f", { onEnter: [{ ...set("mood", "glad")[0], conditions: [textMeans("mood", "sad")] }] }), end("z")],
        [
          path("f", "z", [textMeans("mood", "happy")]),
          path("f", "z", [{ ...textMeans("notes", "a warning"), key: "door" }]),
          path("f", "z", [responseMeans("go north")]),
          path("f", "z"),
        ],
        { variables: [textVariable("mood"), mapVariable("notes", VARIABLE_TYPE.TEXT)] },
      );
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("reports a means condition without a phrase in actions and conditional text", () => {
      const blank = [textMeans("mood", " ")];
      const s = story(
        [
          blocksNode("a", [conditional(branch(blank, paragraph("Hi")))], {
            isEndNode: true,
            onEnter: [{ ...set("mood", "glad")[0], conditions: blank }],
          }),
        ],
        [],
        { variables: [textVariable("mood")] },
      );
      expect(problemsOf(s, "node:a")).toEqual([
        "Content condition has no phrase",
        "On enter condition has no phrase",
      ]);
    });

    it("reports means on a Choice node's response in On exit, but not a Text node's", () => {
      const onExit = set("mood", "glad").map((group) => ({ ...group, conditions: [responseMeans("go north")] }));
      const s = story(
        [choice("a", ["North"]), node("t", "Hi", { ...text, onExit }), end("z")].map((n) =>
          n.id === "a" ? { ...n, data: { ...n.data, onExit } } : n,
        ),
        [path("a", "t", [chose("North")]), path("t", "z")],
        { variables: [textVariable("mood")] },
      );
      expect(problemsOf(s, "node:a")).toEqual(["On exit condition can never be met: only text can match by meaning"]);
      expect(problemsOf(s, "node:t")).toEqual([]);
    });

    it("reports means on what isn't text: a Choice node's response, a link's condition, a number, the last node", () => {
      const s = story(
        [choice("a", ["North"]), fork("f"), fork("g"), linkNode("t", [link("l", "go")], text), end("z")],
        [
          path("a", "f", [chose("North")]),
          path("a", "z", [responseMeans("go north")]),
          path("f", "g", [textMeans("hp", "healthy")]),
          path("f", "z"),
          path("g", "t", [textMeans("lastNode", "a")]),
          path("g", "z"),
          path("t", "z", [{ ...responseMeans("go"), choice: true }]),
          path("t", "z"),
        ],
        { variables: [numberVariable("hp")] },
      );
      const never = "Path condition can never be met: only text can match by meaning";
      ["a", "f", "g", "t"].forEach((id) => expect(problemsOf(s, `node:${id}`)).toContain(never));
    });
  });

  describe("variable references", () => {
    it("reports a path condition on a deleted variable as an error on the Paths tab", () => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z", [moodIs("calm")])]);
      expect(getStoryProblems(s)[0].problems).toEqual([
        { severity: "error", message: "Path condition uses a deleted variable", tab: "paths" },
      ]);
    });

    it("reports On enter and On exit actions on deleted variables on the Actions tab", () => {
      const s = story([node("a", "Hi", { onEnter: set("gone", 1), onExit: set("gone", 2) }), end("z")], [path("a", "z")]);
      expect(getStoryProblems(s)[0].problems).toEqual([
        { severity: "error", message: "On enter action uses a deleted variable", tab: "actions" },
        { severity: "error", message: "On exit action uses a deleted variable", tab: "actions" },
      ]);
    });

    it("reports a condition or action with no variable chosen as a warning", () => {
      const s = story(
        [node("a", "Hi", { onEnter: [{ actions: [{ variable: "", action: ACTION.SET, value: "" }] }] }), end("z")],
        [path("a", "z", [moodIs("calm"), { ...moodIs("calm"), variable: "" }])],
        { variables: [textVariable("mood")] },
      );
      expect(problemsOf(s, "node:a")).toEqual(["Path condition has no variable", "On enter action has no variable"]);
    });

    it("ignores On exit on an end node, which never runs", () => {
      const s = story([node("a", "Hi"), node("z", "Bye", { isEndNode: true, onExit: set("gone", 1) })], [path("a", "z")]);
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("accepts conditions on magic variables", () => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z", [{ variable: "lastNode", comparator: COMPARATOR.EQUAL_TO, value: "a" }])]);
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("reports each unknown {{name}} in prose once, on the Content tab", () => {
      const s = story([node("a", "{{keeper}} says {{response}}, {{keeper}} and {{score}}"), end("z")], [path("a", "z")], {
        variables: [numberVariable("score")],
      });
      expect(getStoryProblems(s)[0].problems).toEqual([
        { severity: "warning", message: "{{keeper}} doesn't name a variable: the reader sees it as written", tab: "content" },
      ]);
    });

    it("accepts map entries in prose and reports unknown ones", () => {
      const s = story(
        [node("a", "{{trust[npc]}} {{trust.ada}} {{trust[nobody]}} {{nope.ada}} {{npc.ada}}"), end("z")],
        [path("a", "z")],
        { variables: [mapVariable("trust", VARIABLE_TYPE.NUMBER), textVariable("npc")] },
      );
      expect(problemsOf(s, "node:a")).toEqual([
        "{{trust[nobody]}} doesn't name a variable: the reader sees it as written",
        "{{nope.ada}} doesn't name a variable: the reader sees it as written",
        "{{npc.ada}} doesn't name a variable: the reader sees it as written",
      ]);
    });

    it("reports a condition or action on a map with no key as a warning", () => {
      const onMap = { variable: "trust", comparator: COMPARATOR.EXISTS, value: "" };
      const s = story(
        [node("a", "Hi", { onEnter: [{ actions: [{ variable: "trust", key: " ", action: ACTION.ADD, value: 1 }] }] }), end("z")],
        [path("a", "z", [onMap, { ...onMap, key: "ada" }])],
        { variables: [mapVariable("trust", VARIABLE_TYPE.NUMBER)] },
      );
      expect(problemsOf(s, "node:a")).toEqual(["Path condition has no key", "On enter action has no key"]);
    });

    it("doesn't read prose on forks", () => {
      const s = story([node("a", "Hi"), fork("f", { content: prose("{{x}}") }), end("z")], [path("a", "f"), path("f", "z")]);
      expect(getStoryProblems(s)).toEqual([]);
    });
  });

  describe("conditional content", () => {
    const mood = textVariable("mood");
    const withContent = (blocks: Parameters<typeof blocksNode>[1], data = {}) =>
      story([blocksNode("a", blocks, data), end("z")], [path("a", "z")], { variables: [mood] });

    it("finds nothing in a conditional with an otherwise branch", () => {
      const s = withContent([conditional(branch([moodIs("calm")], paragraph("Calm")), branch([], paragraph("Other")))]);
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("checks branch conditions like path conditions, on the Content tab", () => {
      const s = withContent([
        conditional(
          branch([{ variable: "gone", comparator: COMPARATOR.EQUAL_TO, value: 1 }], paragraph("A")),
          branch([{ variable: "", comparator: "" as COMPARATOR, value: "" }], paragraph("B")),
        ),
      ]);
      const problems = getStoryProblems(s).find((g) => g.key === "node:a")?.problems;
      expect(problems).toEqual([
        { severity: "error", message: "Content condition uses a deleted variable", tab: "content" },
        { severity: "warning", message: "Content condition has no variable", tab: "content" },
      ]);
    });

    it("checks conditionals nested in a branch", () => {
      const s = withContent([
        conditional(branch([], conditional(branch([{ variable: "gone", comparator: COMPARATOR.EQUAL_TO, value: 1 }], paragraph("A"))))),
      ]);
      expect(problemsOf(s, "node:a")).toEqual(["Content condition uses a deleted variable"]);
    });

    it("warns about branches below one without conditions", () => {
      const s = withContent([
        conditional(branch([moodIs("calm")], paragraph("A")), branch([], paragraph("B")), branch([moodIs("x")], paragraph("C"))),
        conditional(branch([], paragraph("D")), branch([], paragraph("E")), branch([], paragraph("F"))),
      ]);
      expect(problemsOf(s, "node:a")).toEqual([
        "1 branch below “otherwise” never shows",
        "2 branches below “always” never show",
      ]);
    });

    it("reads {{…}} in every branch", () => {
      const s = withContent([conditional(branch([moodIs("calm")], paragraph("A")), branch([], paragraph("{{nobody}}")))]);
      expect(problemsOf(s, "node:a")).toEqual(["{{nobody}} doesn't name a variable: the reader sees it as written"]);
    });

    describe("links on a Choice node without buttons", () => {
      const choiceWith = (...blocks: Parameters<typeof blocksNode>[1]) =>
        story([blocksNode("a", blocks, { pathType: PATH_TYPE.BUTTON }), end("z")], [path("a", "z")], { variables: [mood] });
      const linkIn = (id: string) => ({ type: "paragraph" as const, children: [link(id, id)] });
      const stuck = "Conditions can hide all links: the reader may get stuck";

      it("warns when every link is in a branch that may not show", () => {
        const s = choiceWith(paragraph("Pick"), conditional(branch([moodIs("calm")], linkIn("talk"))));
        expect(problemsOf(s, "node:a")).toEqual([stuck]);
      });

      it("warns when a branch that can show has no link", () => {
        const s = choiceWith(conditional(branch([moodIs("calm")], linkIn("talk")), branch([], paragraph("Nothing"))));
        expect(problemsOf(s, "node:a")).toEqual([stuck]);
      });

      it("accepts a link in every branch up to one without conditions", () => {
        const s = choiceWith(
          conditional(branch([moodIs("calm")], linkIn("talk")), branch([], linkIn("fight")), branch([moodIs("x")], paragraph("Never"))),
        );
        expect(problemsOf(s, "node:a")).not.toContain(stuck);
      });

      it("accepts a link outside conditionals", () => {
        const s = choiceWith(linkIn("leave"), conditional(branch([moodIs("calm")], linkIn("talk"))));
        expect(problemsOf(s, "node:a")).not.toContain(stuck);
      });
    });
  });

  describe("unused variables", () => {
    it("reports a variable nothing reads or sets", () => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z")], { variables: [numberVariable("score")] });
      expect(getStoryProblems(s)).toEqual([
        { key: "variable:score", subject: { kind: "variable", variableId: "score" }, problems: [{ severity: "warning", message: "Never used" }] },
      ]);
    });

    it.each([
      ["prose", node("a", "Score: {{score}}"), []],
      ["an action", node("a", "Hi", { onEnter: set("score", 1) }), []],
      ["an action's value", node("a", "Hi", { onEnter: set("other", "{{score}}") }), []],
      ["a path condition", node("a", "Hi"), [{ variable: "score", comparator: COMPARATOR.EQUAL_TO, value: 1 }]],
      [
        "a content condition",
        blocksNode("a", [conditional(branch([{ variable: "score", comparator: COMPARATOR.EQUAL_TO, value: 1 }], paragraph("Hi")))]),
        [],
      ],
      ["prose in a branch", blocksNode("a", [conditional(branch([], paragraph("{{score}}")))]), []],
    ])("counts a variable used in %s", (_, start, conditions) => {
      const s = story([start, end("z")], [path("a", "z", conditions as Condition[])], {
        variables: [numberVariable("score"), numberVariable("other")],
      });
      expect(messages(getStoryProblems(s), "variable:score")).toEqual([]);
    });

    it.each([
      ["a prose entry", node("a", "{{visits[npc]}}"), []],
      ["an action key", node("a", "Hi", { onEnter: [{ actions: [{ variable: "visits", key: "{{npc}}", action: ACTION.ADD, value: 1 }] }] }), []],
      ["a condition key", node("a", "Hi"), [{ variable: "visits", key: "{{npc}}", comparator: COMPARATOR.EXISTS, value: "" }]],
    ])("counts a map and its key variable used in %s", (_, start, conditions) => {
      const s = story([start, end("z")], [path("a", "z", conditions as Condition[])], {
        variables: [mapVariable("visits", VARIABLE_TYPE.NUMBER), textVariable("npc")],
      });
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("counts a variable an action's value names by id, as the inspector stores it", () => {
      const s = story([node("a", "Hi", { onEnter: set("other", "{{score-id}}") }), end("z")], [path("a", "z")], {
        variables: [{ ...numberVariable("score"), id: "score-id" }, numberVariable("other")],
      });
      expect(messages(getStoryProblems(s), "variable:score-id")).toEqual([]);
    });
  });

  describe("reachability", () => {
    it("reports main-graph nodes no path from the start reaches", () => {
      const s = story([node("a", "Hi"), end("z"), node("lost", "Lost"), end("lost-end")], [path("a", "z"), path("lost", "lost-end")]);
      const groups = getStoryProblems(s);
      expect(messages(groups, "node:lost")).toEqual(["Unreachable from the start node"]);
      expect(messages(groups, "node:lost-end")).toEqual(["Unreachable from the start node"]);
      expect(messages(groups, "node:a")).toEqual([]);
    });

    it("reports portal nodes no path from the entry reaches", () => {
      const s = story(
        [node("a", "Hi"), portalRef("r", "p"), end("z"), ...returningPortal(), inside("p", node("p-lost", "Lost", { isPortalExit: true }))],
        [path("a", "r"), path("r", "z"), path("p-in", "p-out")],
        { portals: [portal("p")] },
      );
      expect(messages(getStoryProblems(s), "node:p-lost")).toEqual(["Unreachable from the portal entry"]);
    });

    it("doesn't follow paths out of pathless nodes", () => {
      const s = story([node("a", "Hi"), end("z"), end("after")], [path("a", "z"), path("z", "after")]);
      expect(messages(getStoryProblems(s), "node:after")).toEqual(["Unreachable from the start node"]);
    });
  });

  describe("portals", () => {
    it("reports a portal without an entry as an error", () => {
      const s = story([node("a", "Hi"), portalRef("r", "p"), end("z")], [path("a", "r"), path("r", "z")], {
        portals: [portal("p")],
      });
      expect(getStoryProblems(s)).toEqual([
        {
          key: "portal:p",
          subject: { kind: "portal", portalId: "p" },
          problems: [{ severity: "error", message: "No portal entry: the run ends when it enters this portal" }],
        },
      ]);
    });

    it("warns when a portal has no exit but a ref expects a return", () => {
      const s = story(
        [node("a", "Hi"), portalRef("r", "p"), end("z"), inside("p", node("p-in", "Inside", { isPortalEntry: true, isEndNode: true }))],
        [path("a", "r"), path("r", "z")],
        { portals: [portal("p")] },
      );
      expect(problemsOf(s, "portal:p")).toEqual(["No portal exit: the run can't leave this portal"]);
      expect(problemsOf(s, "node:r")).toEqual([]);
    });

    it("warns about a portal no ref calls", () => {
      const s = story([node("a", "Hi"), end("z"), ...returningPortal()], [path("a", "z"), path("p-in", "p-out")], {
        portals: [portal("p")],
      });
      expect(problemsOf(s, "portal:p")).toEqual(["Never used: not placed on a graph"]);
    });

    it("reports a ref to a deleted portal without checking its paths", () => {
      const s = story([node("a", "Hi"), portalRef("r", "gone")], [path("a", "r")]);
      expect(problemsOf(s, "node:r")).toEqual(["Calls a deleted portal"]);
    });
  });

  it("reports a story whose start node is missing", () => {
    const s = story([node("a", "Hi", { isEndNode: true })], [], { startNodeId: "gone" });
    expect(problemsOf(s, "story")).toEqual(["No start node"]);
  });

  describe("built-ins", () => {
    const hp = numberVariable("hp");

    it("warns about Number expressions that don't parse, in conditions, actions and a random's upper end", () => {
      const s = story(
        [
          node("a", "Hi", {
            onEnter: [
              { actions: [{ variable: "hp", action: ACTION.SET, value: "{{hp}} *" }] },
              { actions: [{ variable: "hp", action: ACTION.RANDOM, value: 1, to: "6)" }] },
            ],
          }),
          end("z"),
        ],
        [path("a", "z", [{ variable: "hp", comparator: COMPARATOR.GEQ_TO, value: "random(1)" }])],
        { variables: [hp] },
      );
      expect(problemsOf(s, "node:a")).toEqual([
        "Path condition has an invalid expression “random(1)”",
        "On enter action has an invalid expression “{{hp}} *”",
        "On enter action has an invalid expression “6)”",
      ]);
    });

    it("leaves valid expressions and Text values alone", () => {
      const s = story(
        [
          node("a", "Hi", {
            onEnter: [{ actions: [{ variable: "name", action: ACTION.SET, value: "a - (" }] }],
          }),
          end("z"),
        ],
        [path("a", "z", [{ variable: "hp", comparator: COMPARATOR.GEQ_TO, value: "{{hp}} + random(1, 6)" }])],
        { variables: [hp, textVariable("name")] },
      );
      expect(problemsOf(s, "node:a")).toEqual([]);
    });

    it("knows visits and turns, and warns when visits counts a deleted node", () => {
      const visitsTo = (key: string): Condition => ({ variable: "visits", key, comparator: COMPARATOR.GEQ_TO, value: 1 });
      const s = story(
        [node("a", "Turn {{turns}}"), end("z")],
        [
          path("a", "z", [visitsTo("a"), visitsTo("{{nextNode}}")]),
          path("a", "z", [visitsTo("gone"), { variable: "turns", comparator: COMPARATOR.LESS_THAN, value: 3 }]),
        ],
      );
      expect(problemsOf(s, "node:a")).toEqual(["Path condition counts visits to a deleted node"]);
    });

    it("warns when a condition on last node or next node names a deleted node", () => {
      const nodeIs = (variable: string, value: string): Condition => ({ variable, comparator: COMPARATOR.EQUAL_TO, value });
      const s = story(
        [node("a", "Hi"), end("z")],
        [
          path("a", "z", [nodeIs("lastNode", "a"), nodeIs("nextNode", "{{lastNode}}")]),
          path("a", "z", [nodeIs("nextNode", "gone")]),
        ],
      );
      expect(problemsOf(s, "node:a")).toEqual(["Path condition names a deleted node"]);
    });

    it("doesn't call a random fork's paths never taken", () => {
      const s = story(
        [node("a", "Hi"), fork("f", { random: true }), end("y"), end("z")],
        [path("a", "f"), path("f", "y"), path("f", "z")],
      );
      expect(problemsOf(s, "node:f")).toEqual([]);
    });

    it("still warns when every path of a random fork has conditions", () => {
      const s = story(
        [node("a", "Hi"), fork("f", { random: true }), end("y")],
        [path("a", "f"), path("f", "y", [moodIs("calm")])],
        { variables: [textVariable("mood")] },
      );
      expect(problemsOf(s, "node:f")).toEqual(["No otherwise path: the run ends when no condition matches"]);
    });

    it("doesn't call a random conditional's branches hidden", () => {
      const s = story(
        [blocksNode("a", [{ ...conditional(branch([], paragraph("A")), branch([], paragraph("B"))), random: true }]), end("z")],
        [path("a", "z")],
      );
      expect(problemsOf(s, "node:a")).toEqual([]);
    });
  });

  describe("custom CSS", () => {
    it("lists hooks the story doesn't have as warnings, with their line", () => {
      const s = story([end("a")], [], { customCss: "p {}\n.nigth {}" });
      expect(getStoryProblems(s)).toEqual([
        {
          key: "css",
          subject: { kind: "css" },
          problems: [{ severity: "warning", message: "Line 2: No node or text has the tag “nigth”." }],
        },
      ]);
    });

    it("has no group when every hook exists", () => {
      const s = story([end("a")], [], { customCss: ".node.current { opacity: 1 }" });
      expect(getStoryProblems(s)).toEqual([]);
    });
  });

  describe("script", () => {
    const script = 'sequill.define("damage", (n) => n * 2);\nsequill.define("canCraft", () => true);';

    it("lists a syntax error with its line, and functions named like built-ins", () => {
      const s = story([end("a")], [], { script: 'sequill.define("max", () => 1);\nsequill.define(' });
      expect(getStoryProblems(s)).toEqual([
        {
          key: "script",
          subject: { kind: "script" },
          problems: [
            { severity: "error", message: "Line 2: Syntax error: the script ends too soon. Check for a missing bracket." },
            { severity: "warning", message: "Line 1: “max” is a built-in function: expressions ignore this one. Give it another name." },
          ],
        },
      ]);
    });

    it("accepts the script's functions in expressions, set by function and function conditions", () => {
      const s = story(
        [
          node("a", "Hi", {
            onEnter: [
              {
                actions: [
                  { variable: "hp", action: ACTION.SUBTRACT, value: "damage({{hp}})" },
                  { variable: "hp", action: ACTION.CALL, value: "damage" },
                ],
              },
            ],
          }),
          end("z"),
        ],
        [path("a", "z", [{ function: "canCraft" }])],
        { variables: [numberVariable("hp")], script },
      );
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("warns about functions the script doesn't define, and missing names", () => {
      const s = story(
        [
          node("a", "Hi", {
            onEnter: [
              {
                actions: [
                  { variable: "hp", action: ACTION.SUBTRACT, value: "damag({{hp}})" },
                  { variable: "hp", action: ACTION.CALL, value: "heal" },
                  { variable: "hp", action: ACTION.CALL, value: "" },
                ],
              },
            ],
          }),
          end("z"),
        ],
        [path("a", "z", [{ function: "canFly" }, { function: "" }])],
        { variables: [numberVariable("hp")], script },
      );
      expect(problemsOf(s, "node:a")).toEqual([
        "Path condition calls “canFly”, which the script doesn't define",
        "Path condition has no function",
        "On enter action has an invalid expression “damag({{hp}})”",
        "On enter action calls “heal”, which the script doesn't define",
        "On enter action has no function",
      ]);
    });

    it("doesn't count a function condition as a variable use", () => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z", [{ function: "canCraft" }])], {
        variables: [numberVariable("hp")],
        script,
      });
      expect(problemsOf(s, "variable:hp")).toEqual(["Never used"]);
    });
  });

  describe("sounds", () => {
    const megabytes = (count: number) => `data:audio/wav;base64,${"A".repeat((count * 4_000_000) / 3)}`;

    it("finds nothing wrong with sounds a node plays, or with stopping the music", () => {
      const s = story(
        [node("a", "Hi", { onEnter: playMusic("rain"), onExit: playSound("door") }), { ...end("z"), data: { ...end("z").data, onEnter: stopMusic() } }],
        [path("a", "z")],
        { sounds: [sound("rain"), sound("door")] },
      );
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("reports actions with no sound or a deleted one, instead of the variable they don't have", () => {
      const s = story([node("a", "Hi", { onEnter: playMusic(undefined), onExit: playSound("gone") }), end("z")], [path("a", "z")]);
      expect(problemsOf(s, "node:a")).toEqual(["On exit action uses a deleted sound", "On enter action has no sound"]);
    });

    it("checks the sound and volume that Stop music and Set volume name", () => {
      const onEnter = [
        ...playMusic("rain"),
        ...stopMusic(""),
        ...stopMusic("gone"),
        ...setMusicVolume("rain", "{{mood}}"),
        ...setMusicVolume("rain", ""),
        ...setMusicVolume("rain", "2 +"),
      ];
      const s = story([node("a", "Hi", { onEnter }), end("z")], [path("a", "z")], {
        sounds: [sound("rain")],
        variables: [numberVariable("mood")],
      });
      expect(getStoryProblems(s).map((group) => group.key)).toEqual(["node:a"]);
      expect(problemsOf(s, "node:a")).toEqual([
        "On enter action uses a deleted sound",
        "On enter action has no sound",
        "On enter action has no volume",
        "On enter action has an invalid volume “2 +”",
      ]);
    });

    it("counts a sound as used only where it's played", () => {
      const nodes = [node("a", "Hi", { onEnter: [...stopMusic("rain"), ...setMusicVolume("rain", "5")] }), end("z")];
      expect(problemsOf(story(nodes, [path("a", "z")], { sounds: [sound("rain")] }), "sound:rain")).toEqual(["Never used"]);
    });

    it("warns about a one-off sound on entering the start node only", () => {
      const s = story(
        [node("a", "Hi", { onEnter: playSound("door") }), node("b", "In", { onEnter: playSound("door") }), end("z")],
        [path("a", "b"), path("b", "z")],
        { sounds: [sound("door")] },
      );
      expect(problemsOf(s, "node:a")).toEqual([
        "On enter sound may not play: browsers hold sounds until the reader first clicks or types",
      ]);
      expect(problemsOf(s, "node:b")).toEqual([]);
    });

    it("reports sounds nothing plays, counting names the script writes", () => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z")], {
        sounds: [sound("rain"), sound("door")],
        script: "sequill.on('render', () => sequill.play('door'));",
      });
      expect(getStoryProblems(s)).toEqual([
        { key: "sound:rain", subject: { kind: "sound", soundId: "rain" }, problems: [{ severity: "warning", message: "Never used" }] },
      ]);
    });

    it("finds a sound's name escaped in the script", () => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z")], {
        sounds: [sound("dog's bark")],
        script: "sequill.play('dog\\'s bark');",
      });
      expect(getStoryProblems(s)).toEqual([]);
    });

    it("counts names in a script with a syntax error", () => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z")], { sounds: [sound("door")], script: "sequill.play('door'" });
      expect(problemsOf(s, "sound:door")).toEqual([]);
    });

    it("warns when the script plays a name no sound has", () => {
      const s = story([node("a", "Hi", { onEnter: playMusic("rain") }), end("z")], [path("a", "z")], {
        sounds: [sound("rain")],
        script: "sequill.playMusic('rain');\nsequill.play('door');",
      });
      expect(problemsOf(s, "script")).toEqual(["Line 2: No sound is named “door”."]);
    });

    it("warns about large files and a large total", () => {
      const nodes = [node("a", "Hi", { onEnter: playMusic("rain") }), end("z")];
      const large = story(nodes, [path("a", "z")], { sounds: [sound("rain", { data: megabytes(6) })] });
      expect(problemsOf(large, "sound:rain")).toEqual(["Large file (6 MB): slows down saving"]);
      expect(problemsOf(large, "story")).toEqual([]);
      const many = { ...large, sounds: [1, 2, 3, 4, 5].map((n) => sound(`s${n}`, { data: megabytes(4.5) })) };
      expect(problemsOf(many, "story")).toEqual(["Sounds total 23 MB: slows down saving"]);
    });

    it.each([undefined, null, 5])("still checks a story whose file has %p for a sound's data", (data) => {
      const s = story([node("a", "Hi"), end("z")], [path("a", "z")], { sounds: [sound("rain", { data: data as unknown as string })] });
      expect(problemsOf(s, "sound:rain")).toEqual(["Never used"]);
    });
  });

  describe("grouping", () => {
    it("puts custom CSS between the story and its nodes", () => {
      const s = story([node("a", "Hi")], [], { startNodeId: "gone", customCss: ".nigth {}" });
      expect(getStoryProblems(s).map((g) => g.key)).toEqual(["story", "css", "node:a"]);
    });

    it("orders groups story, main graph, each portal then its nodes, variables", () => {
      const s = story(
        [node("a", "{{nope}}"), portalRef("r", "p", { onEnter: set("gone", 1) }), inside("p", node("p-in", "Inside"))],
        [path("a", "r")],
        { startNodeId: "gone", portals: [portal("p")], variables: [numberVariable("score")] },
      );
      expect(getStoryProblems(s).map((g) => g.key)).toEqual([
        "story",
        "node:a",
        "node:r",
        "portal:p",
        "node:p-in",
        "variable:score",
      ]);
    });

    it("lists a group's errors before its warnings", () => {
      const s = story([node("a", "{{nope}}")], []);
      expect(getStoryProblems(s)[0].problems.map((p) => p.message)).toEqual([
        "Dead end: no outgoing paths",
        "{{nope}} doesn't name a variable: the reader sees it as written",
      ]);
    });
  });
});

describe("built-in examples", () => {
  it.each(exampleStories.map((s) => [s.title, s] as const))("%s has no problems", (_, example) => {
    expect(getStoryProblems(example)).toEqual([]);
  });
});

describe("countProblems", () => {
  it("counts errors and warnings across groups", () => {
    const s = story([node("a", "{{nope}}"), node("lost", "Lost")], []);
    expect(countProblems(getStoryProblems(s))).toEqual({ errors: 2, warnings: 2 });
  });
});

describe("getVariableUses", () => {
  const scoreIs = (value: number): Condition => ({ variable: "score", comparator: COMPARATOR.EQUAL_TO, value });
  const usesOf = (s: Story, id: string) => [...(getVariableUses(s).get(id) ?? [])];

  it("lists each node using a variable once, however many times it's used there", () => {
    const s = story(
      [node("a", "{{score}} and {{score}}", { onEnter: set("score", 1) }), node("b", "{{score}}"), end("z")],
      [path("a", "b", [scoreIs(1)]), path("b", "z")],
      { variables: [numberVariable("score")] },
    );
    expect(usesOf(s, "score")).toEqual(["a", "b"]);
  });

  it("records a path condition against the path's source node", () => {
    const s = story([node("a", "Hi"), end("z")], [path("a", "z", [scoreIs(1)])], {
      variables: [numberVariable("score")],
    });
    expect(usesOf(s, "score")).toEqual(["a"]);
  });

  it("records a map's key variable against the node that names it", () => {
    const s = story([node("a", "{{visits[npc]}}"), end("z")], [path("a", "z")], {
      variables: [mapVariable("visits", VARIABLE_TYPE.NUMBER), textVariable("npc")],
    });
    expect(usesOf(s, "npc")).toEqual(["a"]);
  });

  it("has no entry for a variable the Problems tab reports as never used", () => {
    const s = story([node("a", "Hi"), end("z")], [path("a", "z")], { variables: [numberVariable("score")] });
    expect(getVariableUses(s).has("score")).toBe(false);
    expect(messages(getStoryProblems(s), "variable:score")).toEqual(["Never used"]);
  });

  it("ignores nodes of a deleted portal", () => {
    const s = story([node("a", "Hi"), end("z"), inside("gone", node("g", "{{score}}"))], [path("a", "z")], {
      variables: [numberVariable("score")],
    });
    expect(getVariableUses(s).has("score")).toBe(false);
  });
});

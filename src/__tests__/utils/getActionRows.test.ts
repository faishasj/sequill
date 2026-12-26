import {
  Action,
  ACTION,
  ActionGroup,
  COMPARATOR,
  CONNECTIVE,
  LastNodeVariable,
  NextNodeVariable,
  newNode,
  NodeData,
  PATH_TYPE,
  Variable,
  VARIABLE_TYPE,
} from "@models";
import { getActionRows } from "@utils";
import { playMusic, playSound, setMusicVolume, sound, stopMusic } from "../fixtures/storyBuilder";

const variables: Variable[] = [
  { id: "v-key", name: "hasKey", type: VARIABLE_TYPE.BOOLEAN, initialValue: false },
  { id: "v-gold", name: "gold", type: VARIABLE_TYPE.NUMBER, initialValue: 0 },
  { id: "v-name", name: "name", type: VARIABLE_TYPE.TEXT, initialValue: "" },
  { id: "v-bag", name: "bag", type: VARIABLE_TYPE.LIST, initialValue: [] },
  { id: "v-visits", name: "visits", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.NUMBER, initialValue: {} },
  { id: "v-notes", name: "notes", type: VARIABLE_TYPE.MAP, valueType: VARIABLE_TYPE.TEXT, initialValue: {} },
];

const act = (variable: string, action: ACTION, value: Action["value"]): Action => ({ variable, action, value });

const nodeWith = (onEnter?: ActionGroup[], onExit?: ActionGroup[]): NodeData => ({
  ...newNode().data,
  onEnter,
  onExit,
});

const rows = (data: NodeData) =>
  getActionRows(data, variables).map((r) => ({ phase: r.phase, text: r.parts.map((p) => p.text).join("") }));

const textOf = (action: Action) => rows(nodeWith([{ actions: [action] }]))[0].text;

describe("getActionRows", () => {
  it("labels sound actions with a note and the sound, with their conditions", () => {
    const sounds = [sound("rain", { name: "Rainfall" })];
    const data = nodeWith(
      [...playMusic("rain"), ...stopMusic("rain"), ...stopMusic(), ...setMusicVolume("rain", "40"), ...setMusicVolume("rain", "")],
      [
        { ...playSound("rain")[0], conditions: [{ variable: "v-key", comparator: COMPARATOR.EQUAL_TO, value: true }] },
        ...playSound("gone"),
      ],
    );
    const actionRows = getActionRows(data, variables, undefined, sounds);
    expect(actionRows.map((r) => r.parts.map((p) => p.text).join(""))).toEqual([
      "♫ Rainfall",
      "♫ stop Rainfall",
      "♫ stop all",
      "♫ Rainfall ← 40%",
      "♫ Rainfall ← ?%",
      "♪ Rainfall if hasKey = true",
      "♪ ?",
    ]);
  });

  it("labels set by function with the function's name", () => {
    expect(textOf(act("v-name", ACTION.CALL, "pickName"))).toBe("name ← ƒ pickName");
    expect(textOf(act("v-name", ACTION.CALL, ""))).toBe("name ← ƒ ?");
  });

  it("is empty without actions", () => {
    expect(rows(nodeWith())).toEqual([]);
    expect(rows(nodeWith([{ actions: [] }], []))).toEqual([]);
  });

  it("lists on-enter actions before on-exit ones, one row per action", () => {
    const data = nodeWith(
      [{ actions: [act("v-key", ACTION.SET, true)] }, { actions: [act("v-gold", ACTION.ADD, 5)] }],
      [{ actions: [act("v-name", ACTION.SET, "Ada")] }],
    );
    expect(rows(data)).toEqual([
      { phase: "enter", text: "hasKey ← true" },
      { phase: "enter", text: "gold += 5" },
      { phase: "exit", text: 'name ← "Ada"' },
    ]);
  });

  it.each([
    ["an end node", { isEndNode: true }],
    ["a portal exit", { isPortalExit: true }],
  ])("lists no on-exit rows for %s, which runs none", (_label, role) => {
    const data = {
      ...nodeWith([{ actions: [act("v-key", ACTION.SET, true)] }], [{ actions: [act("v-gold", ACTION.ADD, 5)] }]),
      ...role,
    };
    expect(rows(data)).toEqual([{ phase: "enter", text: "hasKey ← true" }]);
  });

  it.each([
    ["set", act("v-gold", ACTION.SET, 3), "gold ← 3"],
    ["add", act("v-gold", ACTION.ADD, 5), "gold += 5"],
    ["subtract", act("v-gold", ACTION.SUBTRACT, 5), "gold −= 5"],
    ["multiply", act("v-gold", ACTION.MULTIPLY, 2), "gold ×= 2"],
    ["divide", act("v-gold", ACTION.DIVIDE, 2), "gold ÷= 2"],
    ["and", act("v-key", ACTION.AND, true), "hasKey ∧= true"],
    ["or", act("v-key", ACTION.OR, true), "hasKey ∨= true"],
    ["not", act("v-key", ACTION.NOT, true), "hasKey ← ¬true"],
    ["append to text", act("v-name", ACTION.APPEND, "!"), 'name += "!"'],
    ["text over lines, on one", act("v-name", ACTION.SET, "Hello.\nGoodbye."), 'name ← "Hello.↵Goodbye."'],
    ["append to a list", act("v-bag", ACTION.APPEND, "key"), 'bag += "key"'],
    ["remove from a list", act("v-bag", ACTION.REMOVE, "key"), 'bag −= "key"'],
    ["a random number", { ...act("v-gold", ACTION.RANDOM, 1), to: "{{v-gold}} + 6" }, "gold ← ⚄ 1–{{v-gold}} + 6"],
    ["a random number with no upper end", act("v-gold", ACTION.RANDOM, 1), "gold ← ⚄ 1–?"],
    ["a random item", act("v-name", ACTION.RANDOM, ["Ada", "Bo"]), "name ← ⚄ [Ada, Bo]"],
    ["a shuffle", act("v-bag", ACTION.SHUFFLE, ""), "bag ⇄"],
    ["an expression", act("v-gold", ACTION.ADD, "random(1, 6) * 2"), "gold += random(1, 6) * 2"],
  ])("formats %s", (_case, action, expected) => {
    expect(textOf(action)).toBe(expected);
  });

  it.each([
    ["no variable", act("", ACTION.SET, 1), "?"],
    ["a deleted variable", act("v-missing", ACTION.SET, 1), "? ← 1"],
    ["no action", act("v-gold", "" as ACTION, 1), "gold ?"],
    ["an empty number", act("v-gold", ACTION.SET, ""), "gold ← ?"],
    ["an empty text", act("v-name", ACTION.SET, ""), 'name ← ""'],
  ])("marks %s", (_case, action, expected) => {
    expect(textOf(action)).toBe(expected);
  });

  it("suffixes a conditional group's conditions to each of its actions", () => {
    const data = nodeWith([
      {
        actions: [act("v-gold", ACTION.ADD, 5), act("v-key", ACTION.SET, false)],
        conditions: [
          { variable: "v-key", comparator: COMPARATOR.EQUAL_TO, value: true },
          { variable: "v-gold", comparator: COMPARATOR.LESS_THAN, value: 10, connective: CONNECTIVE.AND },
          { variable: "v-name", comparator: COMPARATOR.EQUAL_TO, value: "Ada", connective: CONNECTIVE.OR },
        ],
      },
    ]);
    const suffix = ' if (hasKey = true and gold < 10) or name = "Ada"';
    expect(rows(data).map((r) => r.text)).toEqual([`gold += 5${suffix}`, `hasKey ← false${suffix}`]);
  });

  it("tags the variable name with its type", () => {
    const [row] = getActionRows(nodeWith([{ actions: [act("v-key", ACTION.SET, true)] }]), variables);
    expect(row.parts[0]).toEqual({ text: "hasKey", variableType: VARIABLE_TYPE.BOOLEAN });
  });

  describe("magic variable conditions", () => {
    const choiceNodeWith = (onEnter?: ActionGroup[], onExit?: ActionGroup[]): NodeData => ({
      ...nodeWith(onEnter, onExit),
      pathType: PATH_TYPE.BUTTON,
      pathOptions: { buttons: [{ id: "b1", label: "Walk north" }] },
    });

    const when = (variable: string, value: string): ActionGroup => ({
      actions: [act("v-gold", ACTION.ADD, 5)],
      conditions: [{ variable, comparator: COMPARATOR.EQUAL_TO, value }],
    });

    it("labels last node on enter and next node on exit", () => {
      const data = nodeWith([when(LastNodeVariable.id, "n1")], [when(NextNodeVariable.id, "n2")]);
      expect(rows(data).map((r) => r.text)).toEqual([
        "gold += 5 if last node = n1",
        "gold += 5 if next node = n2",
      ]);
    });

    it("labels an on-enter response condition as the last response, not this node's choice", () => {
      const data = choiceNodeWith([when("response", "Walk north")]);
      expect(rows(data)[0].text).toBe('gold += 5 if last response = "Walk north"');
    });

    it("labels an on-exit response condition on a choice node by its button", () => {
      const data = choiceNodeWith(undefined, [when("response", "b1")]);
      expect(rows(data)[0].text).toBe("gold += 5 if [Walk north]");
    });
  });
});

describe("map entry actions", () => {
  it("labels the entry and formats the value as the entry type", () => {
    expect(textOf({ ...act("v-visits", ACTION.ADD, 1), key: "{{v-name}}" })).toBe("visits[name] += 1");
    expect(textOf({ ...act("v-notes", ACTION.SET, "hi"), key: "ada" })).toBe('notes.ada ← "hi"');
  });

  it("labels a nextNode key by phase: this node on enter, next node on exit", () => {
    const action = { ...act("v-visits", ACTION.ADD, 1), key: `{{${NextNodeVariable.id}}}` };
    expect(rows(nodeWith([{ actions: [action] }], [{ actions: [action] }]))).toEqual([
      { phase: "enter", text: "visits[this node] += 1" },
      { phase: "exit", text: "visits[next node] += 1" },
    ]);
  });

  it("labels unset without a value", () => {
    expect(textOf({ ...act("v-notes", ACTION.UNSET, ""), key: "ada" })).toBe("notes.ada ← ∅");
  });
});

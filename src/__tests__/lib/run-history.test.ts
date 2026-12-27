import { PATH_TYPE, Story } from "@models";
import { buildRunStory, engine, RunState } from "../../lib/engine";
import {
  EMPTY_RUN_HISTORY,
  keepShownImages,
  MAX_RUN_HISTORY,
  reduceRunHistory,
  RunHistory,
} from "../../lib/run-history";
import { add, node, numberVariable, path, story } from "../fixtures/storyBuilder";

// a (text) → m (Auto, delayed, On exit n += 2) → b (text) → c
const autoStory: Story = story(
  [
    node("a", "A"),
    node("m", "M", { pathType: PATH_TYPE.AUTO, delay: 500, onExit: add("n", 2) }),
    node("b", "B"),
    node("c", "C"),
  ],
  [path("a", "m"), path("m", "b"), path("b", "c")],
  { variables: [numberVariable("n")] },
);
const runStory = buildRunStory(autoStory);

const reply = (history: RunHistory, text: string): RunHistory => {
  let s: RunState = engine.submit(runStory, history.state, text);
  if (s === history.state) return history;
  let h = reduceRunHistory(history, { type: "posted", state: s, cause: "reply" });
  for (let i = 0; i < 100 && (s.inputMode === "pending" || s.inputMode === "auto"); i++) {
    const cause = s.inputMode === "pending" ? "reveal" : "advance";
    s = cause === "reveal" ? engine.reveal(s) : engine.advance(runStory, s);
    h = reduceRunHistory(h, { type: "posted", state: s, cause });
  }
  return h;
};
const started = () =>
  reduceRunHistory(EMPTY_RUN_HISTORY, { type: "posted", state: engine.start(runStory), cause: "start" });

describe("posted states", () => {
  it("start with no history", () => {
    const { state, past } = reduceRunHistory(reply(started(), "go"), {
      type: "posted",
      state: engine.start(runStory, "b"),
      cause: "start",
    });
    expect(state.currentNodeId).toBe("b");
    expect(past).toEqual([]);
  });

  it("record the state each reply was given in", () => {
    const atStart = started();
    const atB = reply(atStart, "go");
    expect(atB.state.currentNodeId).toBe("b");
    expect(atB.past).toEqual([atStart.state]);
  });

  it("record nothing for revealed content, Auto moves, script changes or a resume", () => {
    const atB = reply(started(), "go");
    const changed = engine.setVariable(runStory, atB.state, "n", 9);
    const afterScript = reduceRunHistory(atB, { type: "posted", state: changed, cause: "script" });
    expect(afterScript.state).toBe(changed);
    expect(afterScript.past).toBe(atB.past);
    expect(reduceRunHistory(afterScript, { type: "posted", state: atB.state, cause: "resume" }).past).toBe(atB.past);
  });

  it(`keep the last ${MAX_RUN_HISTORY} states`, () => {
    let h = started();
    for (let i = 0; i < MAX_RUN_HISTORY + 5; i++)
      h = reduceRunHistory(h, { type: "posted", state: h.state, cause: "reply" });
    expect(h.past).toHaveLength(MAX_RUN_HISTORY);
  });
});

describe("stepBack", () => {
  it("steps back past an Auto node to the last reply, undoing its On exit", () => {
    const atB = reply(started(), "go");
    expect(atB.state.variables["n"].value).toBe(2);

    const back = reduceRunHistory(atB, { type: "stepBack" });
    expect(back.state.currentNodeId).toBe("a");
    expect(back.state.inputMode).toBe("text");
    expect(back.state.variables["n"].value).toBe(0);
    expect(back.past).toEqual([]);
  });

  it("steps back one reply at a time", () => {
    const atC = reply(reply(started(), "go"), "on");
    const back = reduceRunHistory(atC, { type: "stepBack" });
    expect(back.state.currentNodeId).toBe("b");
    expect(back.past).toHaveLength(1);
  });

  it("does nothing with no history", () => {
    const atStart = started();
    expect(reduceRunHistory(atStart, { type: "stepBack" })).toBe(atStart);
  });
});

describe("clear", () => {
  it("drops the state and history", () => {
    expect(reduceRunHistory(reply(started(), "go"), { type: "clear" })).toBe(EMPTY_RUN_HISTORY);
  });
});

describe("keepShownImages", () => {
  const showing = (reference: string): RunState => ({
    ...engine.start(runStory),
    outputLog: [{ type: "node-content", nodeId: "a", content: `<img src="sequill-picture:${reference}"></img>` }],
  });
  const kept = (history: RunHistory) => keepShownImages({ "9-2": "new" }, { "9-1": "old", "9-2": "stale" }, history);

  it("keeps an image a step still shows, or can be stepped back to", () => {
    const both = { "9-1": "old", "9-2": "new" };
    expect(kept({ state: showing("9-1"), past: [] })).toEqual(both);
    expect(kept({ state: showing("9-2"), past: [showing("9-1")] })).toEqual(both);
  });

  it("keeps one that is still waiting to appear", () => {
    const { outputLog, ...state } = showing("9-1");
    const pending = { content: outputLog[0].content, nodeId: "a", delay: 500, then: "text" as const, buttons: [] as [] };
    expect(kept({ state: { ...state, outputLog: [], pending }, past: [] })).toHaveProperty("9-1");
  });

  it("drops the rest", () => {
    expect(kept({ state: showing("9-12"), past: [] })).toEqual({ "9-2": "new" });
    expect(kept(EMPTY_RUN_HISTORY)).toEqual({ "9-2": "new" });
  });
});

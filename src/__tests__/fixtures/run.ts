import { Story } from "@models";
import { buildRunStory, createEngine, Engine, engine, RunState, RunStory } from "../../lib/engine";
import { createRuntimeScope } from "../../lib/runtime";
import { createScriptHost } from "../../lib/script-host";

/** A random source returning `rolls` in order, failing the test when they run out. */
export const rolling = (rolls: number[]) => () => {
  if (!rolls.length) throw new Error("ran out of rolls");
  return rolls.shift();
};

export const seededEngine = (...rolls: number[]): Engine => createEngine(createRuntimeScope({ random: rolling(rolls) }));

/**
 * `seededEngine` with `story`'s script run first, so the engine can call its functions. Nothing is
 * drawn, so `on` handlers never run; a script error fails the test.
 */
export const scriptedEngine = (story: Story, ...rolls: number[]): Engine => {
  const random = rolling(rolls);
  const script = createScriptHost(random, (message) => {
    throw new Error(message);
  });
  new Function("sequill", story.script ?? "")(script.sequill);
  const runStory = buildRunStory(story);
  script.connect({
    story: () => runStory,
    state: () => null,
    set: () => {
      throw new Error("set() outside a run");
    },
    reply: () => {
      throw new Error("reply() outside a run");
    },
    restart: () => {
      throw new Error("restart() outside a run");
    },
    play: () => {
      throw new Error("play() outside a run");
    },
    setMusic: () => {
      throw new Error("playMusic() or stopMusic() outside a run");
    },
  });
  return createEngine(createRuntimeScope(script.host));
};

export const settle = (runStory: RunStory, state: RunState, eng: Engine = engine): RunState => {
  let s = state;
  for (let i = 0; i < 100; i++) {
    if (s.inputMode === "pending") s = eng.reveal(s);
    else if (s.inputMode === "auto") s = eng.advance(runStory, s);
    else return s;
  }
  throw new Error("run never settled");
};

export const playWith = (eng: Engine, s: Story, ...replies: string[]) => {
  const runStory = buildRunStory(s);
  let state = settle(runStory, eng.start(runStory), eng);
  for (const reply of replies) state = settle(runStory, eng.submit(runStory, state, reply), eng);
  return { runStory, state };
};

export const log = (state: RunState) =>
  state.outputLog.map((e) => `${e.type}: ${e.content.replace(/<[^>]+>/g, "")}`);
